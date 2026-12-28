"""Exercise the packaged Firefox add-on using an isolated, headless Marionette session."""
import argparse
import base64
from contextlib import contextmanager, suppress
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import tempfile
from threading import Thread
import time
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]
ID = 'pagehop@ritajie.github.io'
BUTTON = f'.unified-extensions-item-action-button[data-extensionid="{ID}"]'
# No extension scripts, injected helpers, or external requests on the host.
HOST = b'''<!doctype html><meta charset=utf-8><title>Firefox test</title>
<style>body{margin:120px;font:24px system-ui} p{margin-top:80px}</style>
<input autofocus placeholder="Type here"><p data-pagehop-start>PageHop browser test</p>
<p>Text and links must still work after the game exits.</p>'''
GAME = '''const roots = [...document.documentElement.children]
  .map(el => el.shadowRoot).filter(r => r?.querySelector('#hop'));
const root = roots[0], robot = root?.querySelector('div[style*="width: 40px"]');'''


class Blocked(Exception):
    pass


def check(ok, message):
    if not ok:
        raise AssertionError(message)


def wait(test, message, timeout=8):
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        result = test()
        if result:
            return result
        time.sleep(.1)
    raise AssertionError(message)


class Host(BaseHTTPRequestHandler):
    """Serve one test page and reject all external HTTPS proxy connections."""

    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path != '/':
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type', 'text/html')
        self.end_headers()
        self.wfile.write(HOST)

    def do_CONNECT(self):
        host = self.path.split(':')[0]
        if host in ('ritajie.github.io', 'eu.i.posthog.com'):
            self.server.attempts.append(host)
        self.send_error(403)


class Firefox:
    """A small client for Firefox's built-in, loopback-only Marionette protocol."""

    def __init__(self, sock):
        self.sock = sock
        self.file = sock.makefile('rb')
        self.seq = 0
        check(self.read()['marionetteProtocol'] == 3, 'Unsupported Marionette protocol')
        self.caps = self.call('WebDriver:NewSession', capabilities={'alwaysMatch': {}})['capabilities']

    def read(self):
        digits = bytearray()
        while True:
            c = self.file.read(1)
            if c == b':':
                return json.loads(self.file.read(int(digits)))
            if not c.isdigit() or len(digits) > 9:
                raise RuntimeError('Unexpected Marionette response')
            digits.extend(c)

    def call(self, method, **args):
        self.seq += 1
        request = json.dumps([0, self.seq, method, args]).encode()
        self.sock.sendall(str(len(request)).encode() + b':' + request)
        kind, seq, error, result = self.read()
        check((kind, seq) == (1, self.seq), 'Unexpected Marionette command ID')
        if error:
            raise RuntimeError(f'{method}: {error["error"]} {error["message"][:300]}')
        return result['value'] if isinstance(result, dict) and 'value' in result else result

    def js(self, script, *args):
        return self.call('WebDriver:ExecuteScript', script=script, args=args, newSandbox=True)

    @contextmanager
    def browser_ui(self):
        self.call('Marionette:SetContext', value='chrome')
        try:
            yield
        finally:
            self.call('Marionette:SetContext', value='content')

    def click(self, script, *args):
        reference = self.js(script, *args)
        check(reference, 'Missing Firefox click target: ' + script.split('return ')[-1])
        self.call('WebDriver:ElementClick', id=reference['element-6066-11e4-a52e-4f735466cecf'])

    def action(self):
        with self.browser_ui():
            self.click('return document.getElementById("unified-extensions-button")')
            wait(lambda: self.js('return !!document.querySelector(arguments[0])?.getClientRects().length',
                                 BUTTON), 'Firefox did not show the PageHop action')
            self.click('return document.querySelector(arguments[0])', BUTTON)

    def addon(self):
        with self.browser_ui():
            return self.js('''const policy = WebExtensionPolicy.getByID(arguments[0]);
                return policy ? {version:policy.extension.version, active:policy.active} : null''', ID)

    def key(self, value):
        self.call('WebDriver:PerformActions', actions=[{'type': 'key', 'id': 'keyboard', 'actions': [
            {'type': 'keyDown', 'value': value}, {'type': 'keyUp', 'value': value}]}])

    def screenshot(self, file):
        file.write_bytes(base64.b64decode(self.call('WebDriver:TakeScreenshot', full=False)))

    def active(self):
        return self.js(GAME + 'return roots.length === 1 && !!robot && !robot.hidden')


@contextmanager
def launch(exe, profile, port):
    prefs = {
        'marionette.port': 0, 'browser.shell.checkDefaultBrowser': False,
        'browser.startup.page': 0, 'browser.startup.homepage': 'about:blank',
        'browser.startup.homepage_override.mstone': 'ignore',
        'browser.aboutwelcome.enabled': False,
        'network.proxy.type': 1, 'network.proxy.http': '127.0.0.1',
        'network.proxy.http_port': port, 'network.proxy.ssl': '127.0.0.1',
        'network.proxy.ssl_port': port, 'network.proxy.no_proxies_on': '127.0.0.1,localhost',
        'network.connectivity-service.enabled': False, 'network.captive-portal-service.enabled': False,
    }
    (profile / 'user.js').write_text(''.join(
        f'user_pref("{k}", {json.dumps(v)});\n' for k, v in prefs.items()))
    addr = profile / 'MarionetteActivePort'
    addr.unlink(missing_ok=True)
    args = [str(exe), '-headless', '-no-remote', '-profile', str(profile),
            '-marionette', '-remote-allow-system-access', 'about:blank']
    # Required for WebDriver clicks in Firefox's own Extensions panel. Only the
    # isolated Firefox process receives this flag, not the user's environment.
    env = {k: os.environ[k] for k in ('HOME', 'PATH', 'TMPDIR', 'LANG', 'SystemRoot', 'TEMP', 'TMP')
           if k in os.environ}
    env['MOZ_REMOTE_ALLOW_SYSTEM_ACCESS'] = '1'
    with subprocess.Popen(args, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) as proc:
        try:
            wait(lambda: proc.poll() is not None or (addr.exists() and addr.stat().st_size),
                 'Firefox did not initialize Marionette', 30)
            if proc.poll() is not None:
                raise Blocked(f'Firefox exited before startup ({proc.returncode})')
            with socket.create_connection(('127.0.0.1', int(addr.read_text())), timeout=20) as sock:
                browser = Firefox(sock)
                try:
                    yield browser
                finally:
                    with suppress(Exception):
                        browser.call('Marionette:Quit', flags=['eForceQuit'])
                    browser.file.close()
            proc.wait(timeout=15)
        finally:
            if proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    proc.kill()


def exercise(ff, dest, name):
    wait(ff.active, f'{name}: expected a single game')
    ff.screenshot(dest / f'{name}-playing.png')
    top = ff.js(GAME + 'return robot.getBoundingClientRect().top')
    ff.key('\ue013')  # ArrowUp
    wait(lambda: ff.js(GAME + 'return robot.getBoundingClientRect().top') < top - 5,
         f'{name}: no jump')
    wait(lambda: ff.js(GAME + 'return robot.getBoundingClientRect().top') >= top - 1,
         f'{name}: no landing')
    ff.click(GAME + 'return robot')
    card = GAME + 'return root.querySelector("#hop")'
    check(not ff.js(card + '.hidden'), f'{name}: no pause card')
    lang = ff.js(card + '.lang')
    target = 'zh' if lang == 'en' else 'en'
    ff.click(GAME + 'return root.querySelector("#globe")')
    ff.click(GAME + 'return root.querySelector(arguments[0])', f'#languages button[lang={target}]')
    wait(lambda: ff.js(card + '.lang').startswith(target), f'{name}: no language switch')
    ff.screenshot(dest / f'{name}-pause.png')
    ff.key('\ue00c')  # Escape
    check(ff.active() and ff.js(card + '.hidden'), f'{name}: first Esc should only resume')
    ff.key('\ue00c')
    wait(lambda: ff.js(GAME + 'return !roots.length'), f'{name}: second Esc did not remove game')
    ff.screenshot(dest / f'{name}-after.png')
    return target


def run(dest, report):
    path = os.environ.get('PAGEHOP_FIREFOX')
    programs = [ROOT / 'work/firefox-browser/Firefox.app/Contents/MacOS/firefox',
                Path('/Applications/Firefox.app/Contents/MacOS/firefox'), shutil.which('firefox')]
    exe = path or next((f for f in programs if f and Path(f).is_file()), None)
    if not exe or not Path(exe).is_file():
        raise Blocked('Set PAGEHOP_FIREFOX to the Firefox 140+ executable')
    archive = ROOT / 'outputs/Install-PageHop-Firefox.zip'
    offline = ROOT / 'outputs/Install-PageHop.zip'
    report['sha256'] = sha256(archive.read_bytes()).hexdigest()
    report['offline_sha256'] = sha256(offline.read_bytes()).hexdigest()
    with tempfile.TemporaryDirectory() as tmp, ThreadingHTTPServer(('127.0.0.1', 0), Host) as host:
        host.attempts = []
        Thread(target=host.serve_forever, daemon=True).start()
        try:
            port = host.server_port
            profile = Path(tmp) / 'profile'
            profile.mkdir()
            with ZipFile(archive) as z:
                z.extractall(tmp)
            package = Path(tmp) / 'PageHop'
            version = json.loads((package / 'manifest.json').read_text())['version']
            current = json.loads((ROOT / 'outputs/PageHop/manifest.json').read_text())['version']
            check(version == current, 'Firefox ZIP is stale. Run make preview-files.')
            with launch(exe, profile, port) as ff:
                report['browser'] = ff.caps['browserVersion']
                if int(report['browser'].split('.')[0]) < 140:
                    raise Blocked('Firefox 140+ required')
                ff.call('WebDriver:Navigate', url=f'http://127.0.0.1:{port}/')
                check(ff.addon() is None, 'Firefox profile already contains PageHop')
                addon = ff.call('Addon:Install', path=str(package), temporary=True)
                check(addon == ID and ff.addon() == {'version': version, 'active': True},
                      'Wrong add-on ID, version or activation state')
                report['temporary'] = {'id': addon, 'version': version}
                idle = int(os.environ.get('PAGEHOP_FIREFOX_IDLE', '61'))
                time.sleep(idle)
                check(ff.js(GAME + 'return !roots.length && document.activeElement.tagName === "INPUT"')
                      and not host.attempts, 'Unexpected launch, focus change or network on installation')
                report['idle_seconds'] = idle
                ff.screenshot(dest / 'firefox-before.png')
                ff.action()
                wait(ff.active, 'No game after Firefox extension button click')
                report['action'] = True
                language = exercise(ff, dest, 'firefox')
                report['jump_pause_language_exit'] = True
                ff.action()
                wait(ff.active, 'Toolbar restart failed')
                check(ff.js(GAME + 'return root.querySelector("#hop").lang').startswith(language),
                      'Extension language not retained')
                ff.click('return document.querySelector("input")')
                for key in 'test':
                    ff.key(key)
                check(ff.js('return document.activeElement.value') == 'test' and ff.active(),
                      'Input keystrokes intercepted')
                ff.action()
                wait(lambda: ff.js(GAME + 'return roots.length === 1 && root.activeElement?.tagName === "CANVAS"'),
                     'Toolbar restart did not refocus the game')
                ff.key('\ue00c')
                wait(lambda: ff.js(GAME + 'return !roots.length'), 'Restart left duplicate games')
                check(ff.js('return document.querySelector("input").value') == 'test',
                      'Exiting changed the form')
                report['restart_input'] = True
                wait(lambda: 'ritajie.github.io' in host.attempts, 'No version request observed')
                check('eu.i.posthog.com' not in host.attempts, 'Unexpected Firefox statistics attempt')
                report['proxy'] = list(host.attempts)
            with launch(exe, profile, port) as ff:
                check(ff.addon() is None, 'Firefox retained temporary extension after restart')
                report['removed_on_restart'] = True
                with ZipFile(offline) as playground:
                    check(json.loads(playground.read('PageHop/manifest.json'))['version'] == current,
                          'Offline ZIP is stale. Run make preview-files.')
                    playground.extractall(Path(tmp) / 'offline')
                file_url = (Path(tmp) / 'offline/试玩.html').as_uri()
                attempts = len(host.attempts)
                with ff.browser_ui():
                    ff.js('Services.io.offline = true')
                ff.call('WebDriver:Navigate', url=file_url)
                check(ff.js('return location.protocol === "file:" && !navigator.onLine'),
                      'Firefox did not open the playground offline')
                exercise(ff, dest, 'firefox-offline')
                ff.click('return document.querySelector("#restart")')
                wait(ff.active, 'Offline restart failed')
                ff.key('\ue00c')
                wait(lambda: ff.js(GAME + 'return !roots.length'), 'Offline exit failed')
                check(len(host.attempts) == attempts, 'Unexpected connection from playground')
                report['offline_file'] = True
        finally:
            host.shutdown()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('run', type=Path, help='directory for Firefox screenshots and firefox.json')
    dest = parser.parse_args().run
    dest.mkdir(parents=True, exist_ok=True)
    report = {}
    try:
        run(dest, report)
        result = 0
    except Exception as error:
        result = 2 if isinstance(error, (Blocked, PermissionError, FileNotFoundError)) else 1
        report['reason'] = str(error)
    report['status'] = ['passed', 'failed', 'blocked'][result]
    (dest / 'firefox.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps(report))
    return result


if __name__ == '__main__':
    raise SystemExit(main())
