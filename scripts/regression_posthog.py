"""Match sanitized PageHop event receipts to PostHog EU. Never submit events."""
import argparse
from collections import Counter
from http.client import HTTPException
import json
import os
from pathlib import Path
import re
import time
from urllib.error import HTTPError, URLError
from urllib.request import build_opener, HTTPRedirectHandler, Request


UUID = re.compile(r'[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}')
ROUND = re.compile(r'[0-9]{1,10}(?:-[0-9]{1,10}){3}')
GAME = {'game_start', 'game_restart', 'game_revive', 'game_end'}
EVENTS = {
    'home': {'site_visit', 'demo_click', 'store_click', 'download_click'},
    'demo': {'site_visit', 'releases_click'} | GAME,
    'manual': GAME,
}


def expected_events(rows):
    """Accept only the small projection saved by the browser test."""
    if not isinstance(rows, list) or not 1 <= len(rows) <= 500:
        raise ValueError
    expected = {}
    for row in rows:
        if not isinstance(row, dict) or row.keys() - {'uuid', 'distinct_id', 'event', 'channel', 'version'}:
            raise ValueError
        uid, did, name, channel, version = (
            row.get(k) or '' for k in ('uuid', 'distinct_id', 'event', 'channel', 'version'))
        if not all(isinstance(s, str) for s in (uid, did, name, channel, version)):
            raise ValueError
        pattern = ROUND if channel == 'manual' else UUID
        if not UUID.fullmatch(uid) or not pattern.fullmatch(did) or name not in EVENTS.get(channel, ()):
            raise ValueError
        if version and not re.fullmatch(r'[0-9]{1,5}(?:\.[0-9]{1,5}){0,3}', version):
            raise ValueError
        fields = (did, name, channel, version)
        # A retry has the same UUID and payload. It should yield one stored event.
        if expected.setdefault(uid, fields) != fields:
            raise ValueError
    return expected


def hogql(expected):
    # Both identifiers are syntax-checked above. The second predicate also finds
    # unexpected duplicates emitted under a new UUID during the same round.
    uuids = ', '.join(f"'{uid}'" for uid in expected)
    ids = ', '.join(f"'{did}'" for did in sorted({fields[0] for fields in expected.values()}))
    return f"""SELECT toString(uuid), distinct_id, event, properties.channel, properties.version
FROM events
WHERE timestamp >= now() - INTERVAL 24 HOUR
  AND (toString(uuid) IN ({uuids}) OR distinct_id IN ({ids}))
ORDER BY timestamp
LIMIT 501"""


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def query(sql, project, token):
    payload = {'query': {'kind': 'HogQLQuery', 'query': sql}, 'refresh': 'force_blocking'}
    req = Request(f'https://eu.posthog.com/api/projects/{project}/query/',
                  data=json.dumps(payload).encode(),
                  headers={'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json'})
    with build_opener(NoRedirect()).open(req, timeout=20) as response:
        body = json.load(response)
    if (not isinstance(body, dict) or body.get('error') or not isinstance(body.get('results'), list)
            or body.get('hasMore')):
        raise ValueError
    return body['results']


def compare(expected, results):
    if not isinstance(results, list):
        raise ValueError
    seen = Counter()
    matched = Counter()
    unexpected = mismatch = 0
    for row in results:
        if (not isinstance(row, list) or len(row) != 5
                or not all(isinstance(value, str) for value in row[:4])
                or row[4] is not None and not isinstance(row[4], str)):
            raise ValueError
        uid, did, event, channel, version = row
        if uid not in expected:
            unexpected += 1
            continue
        seen[uid] += 1
        fields = expected[uid]
        if (did, event, channel) != fields[:3] or (fields[3] and version != fields[3]):
            mismatch += 1
        else:
            matched[f'{channel}.{event}'] += 1
    missing = [fields for uid, fields in expected.items() if not seen[uid]]
    return {
        'expected': len(expected), 'received': len(results), 'matched': dict(matched),
        'missing': dict(Counter(f'{f[2]}.{f[1]}' for f in missing)),
        'duplicates': sum(n - 1 for n in seen.values()),
        'unexpected': unexpected, 'mismatched': mismatch,
    }


def check(args):
    if args.sql_only and not args.sql:
        return 2, {'reason': '--sql-only requires --sql FILE'}
    try:
        expected = expected_events(json.loads(args.events.read_text(encoding='utf-8')))
        sql = hogql(expected)
        if args.sql:
            if args.sql.resolve() in (args.events.resolve(), args.results and args.results.resolve()):
                return 2, {'reason': 'SQL output must differ from input files'}
            args.sql.write_text(sql + '\n', encoding='utf-8')
    except (OSError, ValueError):
        return 2, {'reason': 'Missing or invalid sanitized events, or SQL file not writable'}
    if args.sql_only:
        return 0, {'status': 'pending', 'expected': len(expected)}
    if not args.results:
        project = os.getenv('PAGEHOP_POSTHOG_PROJECT_ID', '')
        token = os.getenv('PAGEHOP_POSTHOG_READ_KEY', '')
        if not re.fullmatch('[0-9]+', project) or not re.fullmatch('phx_[a-zA-Z0-9_-]+', token):
            return 2, {'reason': 'Set PAGEHOP_POSTHOG_PROJECT_ID and PAGEHOP_POSTHOG_READ_KEY (query:read)'}
    deadline = time.monotonic() + args.wait
    while True:
        try:
            rows = json.loads(args.results.read_text(encoding='utf-8')) if args.results else query(sql, project, token)
            report = compare(expected, rows)
        except HTTPError as e:
            return 2, {'reason': f'PostHog EU query HTTP {e.code}'}
        except (OSError, URLError, HTTPException, ValueError):
            if args.results:
                return 2, {'reason': 'Missing or invalid PostHog result rows'}
            return 2, {'reason': 'PostHog EU query unavailable or invalid response'}
        if report['duplicates'] or report['unexpected'] or report['mismatched']:
            return 1, report
        if not report['missing']:
            return 0, report
        remaining = deadline - time.monotonic()
        if args.results or remaining <= 0:
            return 1, report
        time.sleep(min(15, remaining))


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('events', type=Path, help='JSON list of uuid, distinct_id, event, channel and optional version')
    parser.add_argument('--sql', type=Path, help='also save the scoped SQL for manual checking in PostHog')
    offline = parser.add_mutually_exclusive_group()
    offline.add_argument('--sql-only', action='store_true', help='write --sql FILE without querying PostHog')
    offline.add_argument('--results', type=Path, help='check exported JSON rows locally without querying PostHog')
    parser.add_argument('--wait', type=int, default=300, help='seconds to retry missing rows, default 300')
    code, report = check(parser.parse_args(argv))
    print(json.dumps({'status': ('passed', 'failed', 'blocked')[code], **report}))
    return code


if __name__ == '__main__':
    raise SystemExit(main())
