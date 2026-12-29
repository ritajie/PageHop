"""Check upload archives without using a publisher's credentials."""
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import struct
import subprocess
from tempfile import TemporaryDirectory
from unittest.mock import patch
from zipfile import ZipFile

from scripts.package import extension_files, main, zip_bytes
from scripts.store360 import sign_crx


def check_manifests():
    common = extension_files('chrome-edge')
    for target in ('firefox', 'safari'):
        files = extension_files(target)
        with ZipFile(BytesIO(zip_bytes(files))) as archive:
            assert set(archive.namelist()) == set(common)
            for name, data in common.items():
                if name != 'manifest.json':
                    assert archive.read(name) == data
            manifest = json.loads(archive.read('manifest.json'))
        assert 'minimum_chrome_version' not in manifest
        assert manifest['background'] == {'scripts': ['worker.js']}
        settings = manifest['browser_specific_settings']
        if target == 'firefox':
            assert set(settings) == {'gecko'}
            assert settings['gecko']['id'] == 'pagehop@ritajie.github.io'
            assert settings['gecko']['data_collection_permissions'] == {'required': ['none']}
        else:
            assert set(settings) == {'safari'}
    for target in ('chrome-edge', 'firefox', 'safari'):
        store = extension_files(target)
        manual = extension_files(target, manual=True)
        assert 'manual.js' not in store and 'version.js' not in store
        extras = {'manual.js', 'version.js', 'usage.js'}
        assert {'options.js', 'options.html'}.isdisjoint(set(manual) | set(store))
        assert extras <= manual.keys() and not extras.intersection(store)
        assert b'eu.i.posthog.com' in manual['usage.js']
        assert all(marker not in data.lower() for data in store.values()
                   for marker in [b'posthog', b'phc_', b'pagehop.usage', b'pagehop.round', b'game_start'])
        m = json.loads(manual['manifest.json'])
        s = json.loads(store['manifest.json'])
        assert 'externally_connectable' not in s and 'key' not in s
        assert s['version'] == m['version']
        assert 'options_ui' not in m
        assert 'options_ui' not in s
        assert s['permissions'] == m['permissions'] == ['activeTab', 'scripting', 'storage']
        if target == 'firefox':
            assert m['browser_specific_settings']['gecko']['data_collection_permissions'] == {
                'required': ['none'], 'optional': ['technicalAndInteraction', 'locationInfo']}
        if target == 'chrome-edge':
            assert m['key'] and m['externally_connectable']['matches'] == ['https://ritajie.github.io/PageHop/*']
            assert m['background'] == {'service_worker': 'manual.js'}
            assert s['background'] == {'service_worker': 'worker.js'}
        else:
            assert 'externally_connectable' not in m and 'key' not in m
            assert m['background'] == {'scripts': ['worker.js', 'version.js', 'usage.js', 'manual.js']}
    assert 'browser_specific_settings' not in json.loads(common['manifest.json'])
    assert zip_bytes(common) == zip_bytes(extension_files('chrome-edge'))


def check_install_archives():
    archives = {}

    def capture(path, data):
        if path.name == 'PageHop.zip' or path.name.startswith('Install-PageHop'):
            archives[path.name] = data

    # Run the Pages packaging path without replacing local build artifacts.
    with TemporaryDirectory() as temp:
        endpoint = Path(temp) / 'dist/version.json'
        with patch('sys.argv', ['package.py', '--version-file', str(endpoint)]), patch('scripts.package.save', capture):
            main()
        metadata = json.loads(endpoint.read_text(encoding='utf-8'))
    for name, data in archives.items():
        with ZipFile(BytesIO(data)) as archive:
            prefix = '' if name == 'PageHop.zip' else 'PageHop/'
            manifest = json.loads(archive.read(prefix + 'manifest.json'))
            assert metadata == {'version': manifest['version']}
    with ZipFile(BytesIO(archives.pop('PageHop.zip'))) as archive:
        files = extension_files('chrome-edge', manual=True)
        assert 'manifest.json' in archive.namelist()
        assert {name: archive.read(name) for name in archive.namelist()} == files
    for suffix, target in (('', 'chrome-edge'), ('-Firefox', 'firefox'), ('-Safari', 'safari')):
        with ZipFile(BytesIO(archives.pop(f'Install-PageHop{suffix}.zip'))) as archive:
            assert 'manifest.json' not in archive.namelist()
            for name, data in extension_files(target, manual=True).items():
                assert archive.read(f'PageHop/{name}') == data
            if target == 'chrome-edge':
                assert 'Install-PageHop.zip' in archive.read('安装说明.txt').decode()
                assert '试玩.html' in archive.namelist()
    assert not archives


def check_crx():
    with TemporaryDirectory() as temp:
        key = Path(temp) / 'test.pem'
        subprocess.run(['openssl', 'genrsa', '-out', key, '2048'],
                       stderr=subprocess.PIPE, check=True)
        archive = zip_bytes(extension_files('chrome-edge'))
        crx = sign_crx(archive, key)
        magic, version, size = struct.unpack('<4sII', crx[:12])
        assert (magic, version) == (b'Cr24', 3)
        assert crx[12+size:] == archive
        header = crx[12:12+size]
        # RSA-2048 SPKI and signature use two-byte protobuf lengths.
        assert header[:6] == b'\x12\xac\x04\x0a\xa6\x02'
        public = header[6:300]
        assert header[300:303] == b'\x12\x80\x02'
        signature = Path(temp) / 'signature'
        signature.write_bytes(header[303:559])
        assert header[559:] == b'\x82\xf1\x04\x12\x0a\x10' + sha256(public).digest()[:16]
        pem = Path(temp) / 'public.pem'
        subprocess.run(['openssl', 'pkey', '-pubin', '-inform', 'DER', '-out', pem],
                       input=public, check=True)
        payload = b'CRX3 SignedData\0\x12\0\0\0' + header[-18:] + archive
        subprocess.run(['openssl', 'dgst', '-sha256', '-verify', pem, '-signature', signature],
                       input=payload, check=True)


check_manifests()
check_install_archives()
check_crx()
print('Pages version, manual ZIPs, store manifests, reproducible ZIP and CRX3 signature passed')
