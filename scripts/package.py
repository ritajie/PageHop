"""Validate PageHop and build separate, reproducible store and manual install ZIPs."""
import argparse
import base64
import hashlib
from io import BytesIO
import json
from pathlib import Path
import re
import struct
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

OUT = Path(__file__).resolve().parents[1] / 'outputs'
EXT = OUT / 'PageHop'
FILES = ('manifest.json', 'language.js', 'game.js', 'worker.js', 'start.js',
         '_locales/zh_CN/messages.json', '_locales/en/messages.json',
         '16.png', '32.png', '48.png', '128.png')
MANUAL_FILES = ('manual.js', 'version.js', 'usage.js')
HOME = 'https://ritajie.github.io/PageHop/'


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def validate():
    for name in FILES + MANUAL_FILES:
        path = EXT / name
        require(path.is_file() and not path.is_symlink(), f'Invalid file: {name}')
    m = json.loads((EXT / 'manifest.json').read_text(encoding='utf-8'))
    require(m['manifest_version'] == 3, 'Expected Manifest V3')
    version = m['version']
    require(re.fullmatch(r'(0|[1-9]\d*)(\.(0|[1-9]\d*)){0,3}', version)
            and 0 < max(map(int, version.split('.'))) <= 65535, 'Invalid version')
    require(m['default_locale'] == 'zh_CN', 'Check default locale')
    keys = None
    for locale in ('zh_CN', 'en'):
        messages = json.loads((EXT / '_locales' / locale / 'messages.json').read_text(encoding='utf-8'))
        require(keys is None or keys == messages.keys(), 'Mismatched locale keys')
        keys = messages.keys()
        require(all(entry['message'].strip() for entry in messages.values()), 'Empty translation')
        for field, limit in [(m['name'], 75), (m['description'], 132), (m['action']['default_title'], 132)]:
            match = re.fullmatch(r'__MSG_(\w+)__', field)
            require(match and len(messages[match[1]]['message']) <= limit, f'Check {locale} {field}')
    require(set(m['permissions']) == {'activeTab', 'scripting', 'storage'} and not m.get('host_permissions'),
            'Review permission changes and privacy disclosures')
    require(m['background'] == {'service_worker': 'manual.js'}, 'Missing manual worker')
    require(m['externally_connectable'] == {'matches': [HOME + '*']}, 'Check homepage access')
    digest = hashlib.sha256(base64.b64decode(m['key'], validate=True)).hexdigest()
    extension_id = ''.join(chr(97 + int(c, 16)) for c in digest[:32])
    site = (OUT.parent / 'web/assets/browser.js').read_text(encoding='utf-8')
    require(f"const manualId = '{extension_id}'" in site, 'Homepage must target the manual extension ID')
    require('content_scripts' not in m and 'options_ui' not in m,
            'PageHop should only launch from the toolbar')
    for size in (16, 32, 48, 128):
        name = f'{size}.png'
        require(m['icons'][str(size)] == m['action']['default_icon'][str(size)] == name,
                f'Invalid icon reference: {name}')
        data = (EXT / name).read_bytes()
        require(data.startswith(b'\x89PNG\r\n\x1a\n') and
                struct.unpack('>II', data[16:24]) == (size, size), f'Invalid icon: {name}')
    print('Validated PageHop', version)
    return version


def extension_files(target, *, manual=False):
    names = FILES + MANUAL_FILES if manual else FILES
    files = {name: (EXT / name).read_bytes() for name in names}
    files['LICENSE'] = (OUT.parent / 'LICENSE').read_bytes()
    manifest = json.loads(files['manifest.json'])
    if not manual:
        files['start.js'] = Path(__file__).with_name('store-start.js').read_bytes()
        require(not any(b'posthog' in data.lower() or b'phc_' in data for data in files.values()),
                'Store packages must not include analytics')
    if target != 'chrome-edge' or not manual:
        del manifest['key'], manifest['externally_connectable']
    if target == 'chrome-edge':
        if not manual:
            manifest['background'] = {'service_worker': 'worker.js'}
            files['manifest.json'] = (json.dumps(manifest, indent=2) + '\n').encode()
        return files

    del manifest['minimum_chrome_version']
    scripts = ['worker.js', 'version.js', 'usage.js', 'manual.js'] if manual else ['worker.js']
    manifest['background'] = {'scripts': scripts}
    # CSS Custom Highlight API is required for the text effects.
    if target == 'firefox':
        manifest['browser_specific_settings'] = {'gecko': {
            'id': 'pagehop@ritajie.github.io',
            'strict_min_version': '140.0',
            'data_collection_permissions': {'required': ['none'], **(
                {'optional': ['technicalAndInteraction', 'locationInfo']} if manual else {})},
        }}
    elif target == 'safari':
        manifest['browser_specific_settings'] = {'safari': {'strict_min_version': '17.2'}}
    else:
        raise ValueError(target)
    files['manifest.json'] = (json.dumps(manifest, indent=2) + '\n').encode()
    return files


def zip_bytes(files):
    buffer = BytesIO()
    with ZipFile(buffer, 'w') as archive:
        for entry, data in files.items():
            info = ZipInfo(entry, (1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data, compress_type=ZIP_DEFLATED)
    with ZipFile(buffer) as archive:
        require(archive.testzip() is None and archive.namelist() == list(files), 'Bad archive')
        for entry, data in files.items():
            require(archive.read(entry) == data, f'Bad entry: {entry}')
    return buffer.getvalue()


def install_archives():
    for target, suffix in (('chrome-edge', ''), ('firefox', '-Firefox'), ('safari', '-Safari')):
        extension = extension_files(target, manual=True)
        if target == 'chrome-edge':
            # The extensions page looks for manifest.json at the root of a dropped ZIP.
            yield 'PageHop.zip', zip_bytes(extension)
        files = {f'PageHop/{name}': data for name, data in extension.items()}
        if target == 'chrome-edge':
            files.update({p: (OUT / p).read_bytes() for p in ('试玩.html', '安装说明.txt')})
        yield f'Install-PageHop{suffix}.zip', zip_bytes(files)


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix('.tmp.zip')
    temp.write_bytes(data)
    temp.replace(path)
    print(hashlib.sha256(data).hexdigest(), path.relative_to(OUT.parent))


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--check', action='store_true')
    mode.add_argument('--with-360', action='store_true')
    parser.add_argument('--version-file', type=Path, help='Write version.json alongside the website ZIPs')
    args = parser.parse_args()
    version = validate()
    prefix = f'PageHop-{version}'
    files = extension_files('chrome-edge')
    packages = {'chrome-edge': zip_bytes(files)}
    for target in ('firefox', 'safari'):
        packages[target] = zip_bytes(extension_files(target))
    if args.check:
        return
    if args.with_360:
        from store360 import submission
        packages['360'] = zip_bytes(submission(packages['chrome-edge'], OUT, version))
        require(len(packages['360']) < 10_000_000, '360 ZIP exceeds 10 MB')

    for target, data in packages.items():
        save(OUT / 'stores' / version / f'{prefix}-{target}.zip', data)
    save(OUT / f'{prefix}-store.zip', packages['chrome-edge'])
    for name, data in install_archives():
        save(OUT / name, data)
    if args.version_file:
        args.version_file.parent.mkdir(parents=True, exist_ok=True)
        args.version_file.write_text(json.dumps({'version': version}) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
