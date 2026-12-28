"""Offer a PageHop file to one Linux test browser using the X11 drag protocol."""
import argparse
from contextlib import closing
import json
import os
from pathlib import Path
import re
from select import select
import sys
import time


def find_window(d, pid):
    from Xlib import X, Xatom, error

    # xvfb-run has no window manager, so the browser is a direct child.
    matches = []
    for window in d.screen().root.query_tree().children:
        try:
            if window.get_attributes().map_state != X.IsViewable:
                continue
            owner = window.get_full_property(d.intern_atom('_NET_WM_PID'), Xatom.CARDINAL)
            if not owner or not len(owner.value) or owner.value[0] != pid:
                continue
            aware = window.get_full_property(d.intern_atom('XdndAware'), Xatom.ATOM)
            if not aware or not len(aware.value) or aware.value[0] < 3:
                continue
            bounds = window.get_geometry()
            if bounds.width >= 640 and bounds.height >= 380:
                matches.append((window, bounds.width, min(5, aware.value[0])))
        except error.BadWindow:
            continue
    if len(matches) != 1:
        raise SystemExit(f'Expected one visible Xdnd window for the browser PID, found {len(matches)}')
    return matches[0]


def drag(d, path, pid):
    from Xlib import X, Xatom
    from Xlib.protocol import event

    target, width, version = find_window(d, pid)
    screen = d.screen()
    # Aim at the extensions pane below the toolbar. Edge ignores lower blank space.
    point = screen.root.translate_coords(target, width * 2 // 3, 245)
    if not (0 <= point.x < screen.width_in_pixels - 16 and 0 <= point.y < screen.height_in_pixels):
        raise SystemExit('The extensions pane is outside the virtual screen')
    source = screen.root.create_window(0, 0, 1, 1, 0, X.CopyFromParent, X.InputOutput, X.CopyFromParent)
    atom = d.intern_atom
    selection = atom('XdndSelection')
    uri = atom('text/uri-list')
    action = atom('XdndActionCopy')
    source.change_property(atom('XdndActionList'), Xatom.ATOM, 32, [action])
    source.set_selection_owner(selection, X.CurrentTime)
    if d.get_selection_owner(selection) != source:
        raise SystemExit('Could not acquire XdndSelection')
    payload = (path.as_uri() + '\r\n').encode('ascii')
    served = False

    def send(name, *fields):
        data = [source.id, *fields] + [0] * (4 - len(fields))
        target.send_event(event.ClientMessage(window=target, client_type=atom(name), data=(32, data)))
        d.flush()

    def receive(name):
        nonlocal served
        expected = atom(name)
        deadline = time.monotonic() + 4
        while time.monotonic() < deadline:
            if not d.pending_events():
                select([d.fileno()], [], [], .1)
                continue
            e = d.next_event()
            if e.type == X.SelectionRequest and e.selection == selection:
                # Chromium converts the selection on the first XdndPosition.
                prop = e.property or e.target
                if e.requestor == target and e.target == uri:
                    e.requestor.change_property(prop, uri, 8, payload)
                    served = True
                elif e.target == atom('TARGETS'):
                    e.requestor.change_property(prop, Xatom.ATOM, 32, [uri])
                else:
                    prop = X.NONE
                e.requestor.send_event(event.SelectionNotify(
                    time=e.time, requestor=e.requestor, selection=selection, target=e.target, property=prop))
                d.flush()
            elif e.type == X.ClientMessage and e.client_type == expected and e.data[1][0] == target.id:
                return e.data[1]
        raise SystemExit(f'Timed out waiting for {name}, text/uri-list served={served}')

    send('XdndEnter', version << 24, uri)
    # Chromium updates drag acceptance asynchronously after showing its overlay.
    for i in range(16):
        xy = ((point.x + i) << 16) | point.y
        send('XdndPosition', 0, xy, X.CurrentTime, action)
        status = receive('XdndStatus')
        if i >= 3 and served and status[1] & 1:
            break
        time.sleep(.12)
    else:
        send('XdndLeave')
        raise SystemExit(f'Browser declined the drag, text/uri-list served={served}')
    send('XdndDrop', 0, X.CurrentTime)
    finished = receive('XdndFinished')
    # The caller independently checks the browser's drop event and installation.
    return dict(protocol=version, positions=i + 1, uriServed=served, accepted=bool(finished[1] & 1))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('file', type=Path)
    parser.add_argument('--pid', type=int, required=True, help='PID of the isolated browser')
    args = parser.parse_args()
    if (sys.platform != 'linux' or os.environ.get('PAGEHOP_XVFB') != '1'
            or not re.fullmatch(r':[0-9]+(?:\.[0-9]+)?', os.environ.get('DISPLAY', ''))):
        parser.error('Run on Linux inside a private xvfb-run display with PAGEHOP_XVFB=1')
    if args.pid <= 1:
        parser.error('Invalid browser PID')
    path = args.file
    if path.is_symlink() or not ((path.name == 'PageHop.zip' and path.is_file())
                                or (path.name == 'PageHop' and (path / 'manifest.json').is_file())):
        parser.error('Expected PageHop.zip or the unpacked PageHop extension directory')
    from regression_toolbar import isolated_browser, Unavailable
    try:
        isolated_browser(args.pid)
    except (Unavailable, OSError, ValueError):
        parser.error('Cannot verify the private Xvfb session and browser profile')
    from Xlib import display
    with closing(display.Display()) as d:
        print(json.dumps(drag(d, path.resolve(strict=True), args.pid)))


if __name__ == '__main__':
    main()
