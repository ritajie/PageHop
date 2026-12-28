"""Run with PYTHONPATH=. python3 tests/regression_old.py in a full checkout."""
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from scripts import regression_old as old


class UpgradeFixture(unittest.TestCase):
    def test_historical_packages(self):
        source = subprocess.check_output([
            'git', '--no-replace-objects', '-c', 'protocol.allow=never', 'show',
            old.COMMIT + ':outputs/PageHop/game.js',
        ])
        with TemporaryDirectory() as tmp:
            for browser in old.ARCHIVES:
                with self.subTest(browser=browser):
                    dest = Path(tmp) / browser
                    metadata = old.prepare(dest, browser)
                    manifest = json.loads((dest / 'manifest.json').read_bytes())
                    self.assertEqual(metadata['version'], '0.12.4')
                    self.assertEqual(manifest['version'], metadata['version'])
                    self.assertEqual((dest / 'game.js').read_bytes(), source)
                    self.assertFalse((dest / 'usage.js').exists())
                    self.assertIn('pagehop.check', (dest / 'start.js').read_text())
                    self.assertIn('version.json', (dest / 'manual.js').read_text())
                    if browser == 'chromium':
                        self.assertEqual(metadata['id'], 'lnbgmaflbofedbnmmdogjkijiapenoae')
                        self.assertEqual(manifest['background'], {'service_worker': 'manual.js'})
                    else:
                        self.assertIn('manual.js', manifest['background']['scripts'])
                        self.assertNotIn('key', manifest)
                        self.assertIn('gecko' if browser == 'firefox' else 'safari',
                                      manifest['browser_specific_settings'])

    def test_existing_files_are_not_changed(self):
        with TemporaryDirectory() as tmp:
            keep = Path(tmp) / 'manifest.json'
            keep.write_text('existing')
            with self.assertRaisesRegex(SystemExit, 'empty destination'):
                old.prepare(Path(tmp))
            self.assertEqual(keep.read_text(), 'existing')

    def test_no_fallback_to_current_source(self):
        with TemporaryDirectory() as tmp, patch.object(old, 'COMMIT', '0' * 40):
            with self.assertRaisesRegex(SystemExit, 'full checkout'):
                old.prepare(Path(tmp))
            self.assertFalse(list(Path(tmp).iterdir()))

    def test_version_order(self):
        self.assertLess(old.version('0.12.4'), old.version('0.12.10'))
        self.assertEqual(old.version('0.12.4'), old.version('0.12.4.0'))

    def test_same_version_prevents_a_false_upgrade(self):
        package = old.build('chromium')
        with TemporaryDirectory() as tmp, patch.object(old, 'ROOT', Path(tmp)), \
                patch.object(old, 'build', return_value=package):
            current = old.ROOT / 'outputs/PageHop/manifest.json'
            current.parent.mkdir(parents=True)
            current.write_text('{"version":"0.12.4"}')
            with self.assertRaisesRegex(SystemExit, 'must be older'):
                old.prepare(old.ROOT / 'old')
            self.assertFalse((old.ROOT / 'old').exists())


if __name__ == '__main__':
    unittest.main()
