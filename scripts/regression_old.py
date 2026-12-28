"""Rebuild a known update-capable PageHop manual install from local Git."""
import argparse
import base64
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
# Reviewed 0.12.4 source and packager. Never execute an arbitrary revision.
COMMIT = 'dc7aaa5a9e3fa01262890e14cfbc34b2ee428903'
ARCHIVES = {
    'chromium': 'PageHop.zip',
    'firefox': 'Install-PageHop-Firefox.zip',
    'safari': 'Install-PageHop-Safari.zip',
}


def build(target):
    source = subprocess.run([
        'git', '--no-replace-objects', '-c', 'protocol.allow=never', 'archive',
        '--format=zip', COMMIT, 'LICENSE', 'scripts/package.py', 'web/assets/browser.js',
        'outputs/PageHop', 'outputs/试玩.html', 'outputs/安装说明.txt',
    ], cwd=ROOT, capture_output=True, env={**os.environ, 'GIT_NO_LAZY_FETCH': '1'})
    if source.returncode:
        raise SystemExit(f'Cannot read PageHop 0.12.4 at {COMMIT} from local Git. '
                         'Use a full checkout with this commit and its files.')
    with TemporaryDirectory() as tmp:
        with ZipFile(BytesIO(source.stdout)) as files:
            files.extractall(tmp)
        subprocess.run([sys.executable, '-I', 'scripts/package.py'], cwd=tmp,
                       stdout=subprocess.DEVNULL, check=True)
        return (Path(tmp) / 'outputs' / ARCHIVES[target]).read_bytes()


def version(value):
    parts = [int(n) for n in value.split('.')]
    return parts + [0] * (4 - len(parts))


def prepare(dest, target='chromium'):
    if dest.is_symlink() or (dest.exists() and (not dest.is_dir() or any(dest.iterdir()))):
        raise SystemExit(f'Expected an empty destination directory: {dest}')
    current = json.loads((ROOT / 'outputs/PageHop/manifest.json').read_bytes())
    data = build(target)
    prefix = '' if target == 'chromium' else 'PageHop/'
    with ZipFile(BytesIO(data)) as archive:
        manifest = json.loads(archive.read(prefix + 'manifest.json'))
        if version(manifest['version']) >= version(current['version']):
            raise SystemExit('The historical version must be older than the working tree.')
        if b'pagehop.check' not in archive.read(prefix + 'start.js') or \
                b'version.json' not in archive.read(prefix + 'manual.js'):
            raise SystemExit('Missing manual update check in the historical package.')
        extension_id = None
        if target == 'chromium':
            if manifest['key'] != current['key']:
                raise SystemExit('The historical package has a different extension key.')
            digest = sha256(base64.b64decode(manifest['key'])).hexdigest()
            extension_id = ''.join(chr(97 + int(c, 16)) for c in digest[:32])
        elif target == 'firefox':
            extension_id = manifest['browser_specific_settings']['gecko']['id']
        for name in archive.namelist():
            if name.startswith(prefix):
                path = dest / name[len(prefix):]
                path.parent.mkdir(parents=True, exist_ok=True)
                with path.open('xb') as output:
                    output.write(archive.read(name))
    return dict(commit=COMMIT, target=target, version=manifest['version'],
                current_version=current['version'], id=extension_id,
                path=str(dest.resolve()), archive=ARCHIVES[target], sha256=sha256(data).hexdigest())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('dest', type=Path, help='New or empty directory for the unpacked extension')
    parser.add_argument('--target', choices=ARCHIVES, default='chromium')
    args = parser.parse_args()
    print(json.dumps(prepare(args.dest, args.target)))
