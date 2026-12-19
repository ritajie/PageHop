"""Build the private 360 submission ZIP using the publisher's persistent RSA key."""
import hashlib
from pathlib import Path
import re
import struct
import subprocess
from tempfile import TemporaryDirectory


def field(number, data):
    """Length-delimited protobuf field (Chromium components/crx_file/crx3.proto)."""
    def varint(n):
        return bytes([n]) if n < 128 else bytes([128 | (n & 127)]) + varint(n >> 7)
    return varint((number << 3) | 2) + varint(len(data)) + data


def sign_crx(archive, key):
    def openssl(*args, data=b''):
        return subprocess.run(['openssl', *args], input=data, stdout=subprocess.PIPE,
                              check=True).stdout

    public = openssl('pkey', '-in', key, '-pubout', '-outform', 'DER')
    signed = field(1, hashlib.sha256(public).digest()[:16])
    payload = b'CRX3 SignedData\x00' + struct.pack('<I', len(signed)) + signed + archive
    signature = openssl('dgst', '-sha256', '-sign', key, data=payload)
    header = field(2, field(1, public) + field(2, signature)) + field(10000, signed)
    return b'Cr24' + struct.pack('<II', 3, len(header)) + header + archive


def png(source, width, height):
    with TemporaryDirectory() as temp:
        target = Path(temp) / 'resized.png'
        subprocess.run(['sips', '-s', 'format', 'png', '-z', str(height), str(width),
                        source, '--out', target], check=True, stdout=subprocess.DEVNULL)
        data = target.read_bytes()
        if data[:8] != b'\x89PNG\r\n\x1a\n' or struct.unpack('>II', data[16:24]) != (width, height):
            raise SystemExit(f'Invalid resized image: {source}')
        return data


def submission(archive, out, version):
    config = Path.home() / '.config' / 'pagehop'
    key = config / '360.pem'
    contact = config / '360-email.txt'
    if not key.is_file() or not contact.is_file():
        raise SystemExit(f'Restore 360.pem and 360-email.txt in {config} (see 发布清单.md)')
    email = contact.read_text(encoding='utf-8').strip()
    if not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+', email):
        raise SystemExit('Invalid 360 contact email')
    store = out / 'store'
    text = (store / '360.txt').read_text(encoding='utf-8')
    text = text.format(version=version, email=email).replace('\n', '\r\n')
    return {
        'PageHop.crx': sign_crx(archive, key),
        'PageHop.txt': text.encode('utf-8-sig'),
        'icon.png': png(out / 'PageHop/128.png', 96, 96),
        'gameplay.png': png(store / 'gameplay-1280x800.jpg', 560, 350),
        'card.png': png(store / 'card-1280x800.jpg', 560, 350),
    }
