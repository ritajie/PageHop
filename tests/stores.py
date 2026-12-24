"""Check upload archives without using a publisher's credentials."""
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import struct
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from scripts.package import extension_files, install_archives, zip_bytes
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
    assert 'browser_specific_settings' not in json.loads(common['manifest.json'])
    assert zip_bytes(common) == zip_bytes(extension_files('chrome-edge'))


def check_install_archives():
    archives = dict(install_archives())
    with ZipFile(BytesIO(archives.pop('PageHop.zip'))) as archive:
        files = extension_files('chrome-edge')
        assert 'manifest.json' in archive.namelist()
        assert {name: archive.read(name) for name in archive.namelist()} == files
    for suffix, target in (('', 'chrome-edge'), ('-Firefox', 'firefox'), ('-Safari', 'safari')):
        with ZipFile(BytesIO(archives.pop(f'Install-PageHop{suffix}.zip'))) as archive:
            assert 'manifest.json' not in archive.namelist()
            for name, data in extension_files(target).items():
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
print('Store manifests, reproducible ZIP and CRX3 signature passed')
