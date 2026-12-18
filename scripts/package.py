"""Validate PageHop and build separate, reproducible store and demo ZIPs."""
import hashlib
import json
from pathlib import Path
import re
import struct
import sys
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

OUT = Path(__file__).resolve().parents[1] / 'outputs'
EXT = OUT / 'PageHop'
FILES = ('manifest.json', 'game.js', 'idle.js', 'worker.js', 'start.js',
         '_locales/zh_CN/messages.json', '_locales/en/messages.json',
         'options.html', 'options.js', '16.png', '32.png', '48.png', '128.png')


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def validate():
    for name in FILES:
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
    require(m['options_ui']['page'] == 'options.html', 'Missing options page')
    require(m['background']['service_worker'] == 'worker.js', 'Missing toolbar worker')
    require(m['content_scripts'] == [dict(matches=['http://*/*', 'https://*/*'],
                                          js=['game.js', 'idle.js'], run_at='document_start')],
            'Review site access and content scripts')
    for size in (16, 32, 48, 128):
        name = f'{size}.png'
        require(m['icons'][str(size)] == m['action']['default_icon'][str(size)] == name,
                f'Invalid icon reference: {name}')
        data = (EXT / name).read_bytes()
        require(data.startswith(b'\x89PNG\r\n\x1a\n') and
                struct.unpack('>II', data[16:24]) == (size, size), f'Invalid icon: {name}')
    print('Validated PageHop', version)
    return version


def build(name, sources):
    path = OUT / name
    temp = path.with_suffix('.tmp.zip')
    with ZipFile(temp, 'w') as archive:
        for entry, source in sources.items():
            info = ZipInfo(entry, (1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, source.read_bytes(), compress_type=ZIP_DEFLATED)
    with ZipFile(temp) as archive:
        require(archive.testzip() is None and archive.namelist() == list(sources), 'Bad archive')
        for entry, source in sources.items():
            require(archive.read(entry) == source.read_bytes(), f'Bad entry: {entry}')
    temp.replace(path)
    print(hashlib.sha256(path.read_bytes()).hexdigest(), name)


if __name__ == '__main__':
    version = validate()
    if '--check' not in sys.argv:
        files = {name: EXT / name for name in FILES}
        files['LICENSE'] = OUT.parent / 'LICENSE'
        build(f'PageHop-{version}-store.zip', files)
        demo = {f'PageHop/{key}': value for key, value in files.items()}
        demo.update({p: OUT / p for p in ('试玩.html', '安装说明.txt')})
        build('PageHop-Demo.zip', demo)
