"""Run with PYTHONPATH=. python3 tests/regression_posthog.py. No real API calls."""
import json
from io import BytesIO, StringIO
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

from scripts import regression_posthog as ph

EVENT = {
    'uuid': 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',
    'distinct_id': '123-234-345-456',
    'event': 'game_start', 'channel': 'manual', 'version': '0.12.5',
}
ROW = list(EVENT.values())


class PostHogTest(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        self.args = SimpleNamespace(events=root / 'events.json', sql=root / 'test.sql', wait=0,
                                    results=None, sql_only=False)
        self.args.events.write_text(json.dumps([EVENT, EVENT]))
        env = patch.dict(os.environ, PAGEHOP_POSTHOG_PROJECT_ID='404', PAGEHOP_POSTHOG_READ_KEY='phx_example')
        env.start()
        self.addCleanup(env.stop)
        opener = patch.object(ph, 'build_opener')
        self.opener = opener.start()
        self.addCleanup(opener.stop)
        self.request = self.opener.return_value.open

    def test_query_and_retry(self):
        self.args.wait = 30
        self.request.side_effect = (BytesIO(json.dumps({'results': rows}).encode()) for rows in [[], [ROW]])
        with patch.object(ph.time, 'sleep') as sleep:
            code, report = ph.check(self.args)
        sleep.assert_called_once()
        self.assertEqual((code, report['received'], report['expected']), (0, 1, 1))
        self.assertEqual(report['matched'], {'manual.game_start': 1})
        req = self.request.call_args.args[0]
        self.assertEqual(req.full_url, 'https://eu.posthog.com/api/projects/404/query/')
        sql = json.loads(req.data)['query']['query']
        self.assertEqual(sql, self.args.sql.read_text().strip())
        self.assertNotIn('phx_', sql + str(report))
        self.assertIn(EVENT['uuid'], sql)
        self.assertIn(EVENT['distinct_id'], sql)
        self.assertIsNone(ph.NoRedirect().redirect_request())

    def test_blocked_without_read_access(self):
        os.environ['PAGEHOP_POSTHOG_READ_KEY'] = 'phc_example'
        self.assertEqual(ph.check(self.args)[0], 2)
        self.request.assert_not_called()
        self.assertTrue(self.args.sql.exists())

    def cli(self, *flags):
        with patch('sys.stdout', new_callable=StringIO) as stdout:
            code = ph.main([str(self.args.events), *map(str, flags)])
        self.request.assert_not_called()
        return code, json.loads(stdout.getvalue())['status']

    def test_generate_sql_offline_is_pending(self):
        self.assertEqual(self.cli('--sql-only'), (2, 'blocked'))
        self.assertEqual(self.cli('--sql-only', '--sql', self.args.events), (2, 'blocked'))
        self.assertEqual(self.cli('--sql-only', '--sql', self.args.sql), (0, 'pending'))
        self.assertIn(EVENT['uuid'], self.args.sql.read_text())

    def test_connector_results_offline(self):
        entry = dict(EVENT, channel='demo', distinct_id=EVENT['uuid'], version=None)
        self.args.events.write_text(json.dumps([entry]))
        path = self.args.events.with_name('results.json')
        self.assertEqual(self.cli('--results', path), (2, 'blocked'))
        row = list(entry.values())
        with patch.object(ph.time, 'sleep', side_effect=AssertionError):
            for rows, expected in [([row], (0, 'passed')), ([], (1, 'failed')),
                                   ([row, row], (1, 'failed')), ([row[:4]], (2, 'blocked')),
                                   ({'results': [row]}, (2, 'blocked'))]:
                path.write_text(json.dumps(rows))
                self.assertEqual(self.cli('--results', path), expected)

    def test_denied_and_bad_responses_are_not_missing_events(self):
        self.request.side_effect = [HTTPError('', 403, 'sensitive', {}, None),
                                   BytesIO(b'{"error":"sensitive"}'), BytesIO(b'{"results":[[]]}')]
        for _ in range(3):
            code, report = ph.check(self.args)
            self.assertEqual(code, 2)
            self.assertNotIn('sensitive', str(report))

    def test_mismatch_missing_duplicate_and_new_uuid(self):
        for rows, cause in [([], 'missing'), ([ROW, ROW], 'duplicates'),
                            ([ROW, ['unexpected', *ROW[1:]]], 'unexpected'),
                            ([[*ROW[:3], 'demo', ROW[4]]], 'mismatched'),
                            ([[*ROW[:4], '0.12.4']], 'mismatched')]:
            self.request.return_value = BytesIO(json.dumps({'results': rows}).encode())
            code, report = ph.check(self.args)
            self.assertEqual(code, 1)
            self.assertTrue(report[cause])

    def test_sanitized_input_only(self):
        for rows in [[], [dict(EVENT, distinct_id="x' OR 1=1")], [dict(EVENT, api_key='sensitive')],
                     [EVENT, dict(EVENT, event='game_end')]]:
            self.assertRaises(ValueError, ph.expected_events, rows)
        for channel, event in [('home', 'site_visit'), ('demo', 'game_start')]:
            entry = dict(EVENT, channel=channel, event=event, distinct_id=EVENT['uuid'])
            entry.pop('version')
            ph.expected_events([entry])


if __name__ == '__main__':
    unittest.main()
