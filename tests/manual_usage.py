"""Exercise the manual ZIPs built in memory or staged for publication."""
from io import BytesIO
import json
from pathlib import Path
import subprocess
import sys
from zipfile import ZipFile


def check_archive(name, source, version):
    prefix = '' if name == 'PageHop.zip' else 'PageHop/'
    with ZipFile(source) as archive:
        manifest = json.loads(archive.read(prefix + 'manifest.json'))
        scripts = {path[len(prefix):]: archive.read(path).decode('utf-8')
                   for path in archive.namelist() if path.startswith(prefix) and path.endswith('.js')}
    if manifest['version'] != version:
        raise ValueError(f'{name}: expected version {version}, got {manifest["version"]}')
    subprocess.run(['node', 'tests/helpers/manual-usage.cjs', name],
                   input=json.dumps({'manifest': manifest, 'scripts': scripts}), text=True,
                   check=True, timeout=15)


def main():
    version = json.loads(Path('outputs/PageHop/manifest.json').read_text(encoding='utf-8'))['version']
    if len(sys.argv) > 1:
        directory = Path(sys.argv[1])
        paths = [directory / 'PageHop.zip', *directory.glob('Install-PageHop*.zip')]
        archives = {path.name: path for path in paths}
    else:
        from scripts.package import install_archives
        archives = {name: BytesIO(data) for name, data in install_archives()}

    expected = {'PageHop.zip', 'Install-PageHop.zip', 'Install-PageHop-Firefox.zip', 'Install-PageHop-Safari.zip'}
    if archives.keys() != expected:
        raise ValueError(f'Unexpected or missing manual ZIPs: {archives.keys() ^ expected}')
    for name, source in archives.items():
        check_archive(name, source, version)


if __name__ == '__main__':
    main()
