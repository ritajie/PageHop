"""Press PageHop's native browser controls on a private Linux Xvfb display.

Usage: /usr/bin/python3 scripts/regression_toolbar.py BROWSER_PID menu|toolbar
Requires python3-gi, gir1.2-atspi-2.0 and at-spi2-core inside dbus-run-session.
"""
import os
from pathlib import Path
import re
import sys
import time


class Unavailable(Exception):
    pass


def isolated_browser(pid):
    """Check the actual X server and browser, not just the caller's marker."""
    display = re.fullmatch(r':([1-9][0-9]*)(?:\.0)?', os.getenv('DISPLAY', ''))
    if (sys.platform != 'linux' or os.getenv('PAGEHOP_XVFB') != '1' or not display
            or not os.getenv('DBUS_SESSION_BUS_ADDRESS') or os.getenv('WAYLAND_DISPLAY')):
        raise Unavailable('Requires a dedicated Linux Xvfb display and private DBus session')
    number = display.group(1)
    server = Path('/proc') / str(int(Path(f'/tmp/.X{number}-lock').read_text().strip()))
    if (server.stat().st_uid != os.getuid() or (server / 'exe').resolve(strict=True).name != 'Xvfb'
            or f':{number}'.encode() not in (server / 'cmdline').read_bytes().split(b'\0')):
        raise Unavailable('Display does not belong to this Xvfb job')
    proc = Path('/proc') / str(pid)
    if proc.stat().st_uid != os.getuid() or (proc / 'exe').resolve(strict=True).name not in {
            'chrome', 'chromium', 'chromium-browser', 'msedge'}:
        raise Unavailable('Target is not a test browser')
    environ = (proc / 'environ').read_bytes().split(b'\0')
    for key in ('PAGEHOP_XVFB', 'DISPLAY', 'DBUS_SESSION_BUS_ADDRESS'):
        if f'{key}={os.environ[key]}'.encode() not in environ:
            raise Unavailable('Browser is outside the Xvfb job')
    args = (proc / 'cmdline').read_bytes().split(b'\0')
    profiles = [a for a in args if a.startswith(b'--user-data-dir=')]
    if (b'--remote-debugging-pipe' not in args or len(profiles) != 1 or not re.fullmatch(
            rb'--user-data-dir=/.*/pagehop-install-[a-zA-Z0-9]+/profile', profiles[0])):
        raise Unavailable('Expected a temporary PageHop installation profile')


def children(node):
    for index in range(node.get_child_count()):
        child = node.get_child_at_index(index)
        if child:
            yield child


def controls(node, atspi, toolbar=False, popup=False, depth=0):
    # Do not descend into the host page, even when it contains lookalike controls.
    role = node.get_role_name().lower().replace('-', ' ')
    if depth > 30 or role.startswith('document') or role in {'html container', 'web area', 'embedded'}:
        return
    popup = popup or role in {'menu', 'popup menu', 'dialog'}
    toolbar = not popup and (toolbar or role in {'tool bar', 'toolbar'})
    if role in {'push button', 'button', 'toggle button', 'push button menu', 'menu item', 'check box'}:
        state = node.get_state_set()
        if state.contains(atspi.StateType.SHOWING) and state.contains(atspi.StateType.ENABLED):
            name = (node.get_name() or node.get_description() or '').strip()
            if name:
                yield node, name, toolbar
    for child in children(node):
        yield from controls(child, atspi, toolbar, popup, depth + 1)


def press_browser(atspi, error, pid, mode):
    def find(label, match, optional=False):
        deadline = time.monotonic() + (0.8 if optional else 3)
        found_browser = False
        while time.monotonic() < deadline:
            try:
                matches = []
                for app in children(atspi.get_desktop(0)):
                    if app.get_process_id() != pid:
                        continue
                    found_browser = True
                    for node, name, toolbar in controls(app, atspi):
                        if match(name, toolbar) and node.get_process_id() == pid:
                            matches.append(node)
                if len(matches) == 1:
                    return matches[0]
                if matches:
                    raise Unavailable('Ambiguous control: ' + label)
            except error:
                # The accessible subtree is replaced when the popup opens or a button is pinned.
                pass
            time.sleep(0.1)
        if not optional:
            if not found_browser:
                raise Unavailable('Test browser not registered with AT-SPI')
            raise Unavailable('Cannot find ' + label)

    def click(label, match, optional=False):
        node = find(label, match, optional)
        if node is None:
            return
        isolated_browser(pid)
        action = node.get_action_iface()
        if action and node.get_process_id() == pid:
            for index in range(action.get_n_actions()):
                name = (action.get_action_name(index) or '').lower()
                if name in {'click', 'press', 'activate', 'toggle', 'open', 'show menu'} and action.do_action(index):
                    print('AT-SPI ' + label, flush=True)
                    return
        raise Unavailable('Cannot press ' + label)

    def pagehop(name):
        return re.match(r'^(PageHop\b|路小跳)', name)

    if mode == 'toolbar':
        click('PageHop toolbar action', lambda name, bar: bar and pagehop(name))
        return
    click('Extensions menu', lambda name, bar: bar and name.splitlines()[0] in {
        'Extensions', 'Extensions menu', '扩展程序', '扩展'})

    def item(name, bar):
        return not bar and pagehop(name)

    find('PageHop in Extensions menu', item)
    click('Pin PageHop', lambda name, bar: not bar and 'PageHop' in name and
          (name.startswith(('Pin ', '固定')) or name.startswith('将') and '固定' in name), optional=True)
    click('PageHop menu action', item)


def main():
    if len(sys.argv) != 3 or not sys.argv[1].isdigit() or sys.argv[2] not in ('menu', 'toolbar'):
        raise Unavailable('Expected BROWSER_PID and menu or toolbar')
    pid = int(sys.argv[1])
    isolated_browser(pid)
    import gi
    gi.require_version('Atspi', '2.0')
    from gi.repository import Atspi, GLib
    try:
        Atspi.init()
        press_browser(Atspi, GLib.Error, pid, sys.argv[2])
    except GLib.Error:
        raise Unavailable('AT-SPI is unavailable in this DBus session')


if __name__ == '__main__':
    try:
        main()
    except Unavailable as exc:
        print(str(exc), file=sys.stderr)
        sys.exit(2)
    except (OSError, ImportError, AttributeError, ValueError):
        print('Cannot verify Xvfb, browser PID or AT-SPI dependencies', file=sys.stderr)
        sys.exit(2)
