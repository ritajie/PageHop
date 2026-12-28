// Supply an actual file URL through AppKit, never the clipboard or an existing browser.
// Usage: regression_drag <temporary browser pid> <absolute path to ZIP or folder | menu | toolbar>
import AppKit
import ApplicationServices

func stop(_ message: String) -> Never {
  FileHandle.standardError.write(Data((message + "\n").utf8))
  exit(2)
}

guard CommandLine.arguments.count == 3, let pid = Int32(CommandLine.arguments[1]),
      let target = NSRunningApplication(processIdentifier: pid),
      ["com.google.Chrome", "com.microsoft.edgemac"].contains(target.bundleIdentifier),
      CGPreflightPostEventAccess() else {
  stop("Need a test browser and macOS permission to post pointer events")
}
// Inspect controls in this test process only, outside the host web page.
func attribute(_ element: AXUIElement, _ key: String) -> CFTypeRef? {
  var value: CFTypeRef?
  AXUIElementCopyAttributeValue(element, key as CFString, &value)
  return value
}

func button(_ element: AXUIElement, depth: Int = 0,
            matching match: (String, String) -> Bool) -> AXUIElement? {
  guard depth < 20,
        let role = attribute(element, "AXRole") as? String,
        !["AXWebArea", "AXMenuBar"].contains(role) else { return nil }
  if role == "AXButton" || role == "AXPopUpButton" {
    for key in ["AXTitle", "AXDescription"] {
      if let text = attribute(element, key) as? String, match(role, text) { return element }
    }
  }
  let children = attribute(element, "AXChildren") as? [AXUIElement] ?? []
  for child in children {
    if let found = button(child, depth: depth + 1, matching: match) { return found }
  }
  return nil
}

func press(_ pid: pid_t, _ action: String) -> Never {
  guard AXIsProcessTrusted() else { stop("macOS Accessibility required for toolbar verification") }
  let browser = AXUIElementCreateApplication(pid)
  func find(_ match: (String, String) -> Bool) -> AXUIElement? {
    for _ in 0..<12 {
      if let found = button(browser, matching: match) { return found }
      Thread.sleep(forTimeInterval: 0.1)
    }
    return nil
  }
  func click(_ control: AXUIElement?, _ label: String) {
    guard let control, AXUIElementPerformAction(control, "AXPress" as CFString) == .success
    else { stop("Cannot press " + label) }
    print("AXPress " + label)
  }
  if action == "menu" {
    click(find { role, text in
      role == "AXPopUpButton" && ["Extensions", "扩展程序", "扩展"].contains(text)
    }, "Extensions menu")
    let item: (String, String) -> Bool = { role, text in role == "AXButton" && text.hasPrefix("PageHop") }
    guard find(item) != nil else { stop("PageHop absent from Extensions menu") }
    if let pin = button(browser, matching: { role, text in
      role == "AXButton" && text.contains("PageHop") &&
        (text.hasPrefix("Pin ") || text.hasPrefix("固定") || text.hasPrefix("将") && text.contains("固定"))
    }) {
      click(pin, "Pin PageHop")
      Thread.sleep(forTimeInterval: 0.25)
    }
    click(find(item), "PageHop menu action")
  } else {
    click(find { role, text in
      role == "AXPopUpButton" && (text.hasPrefix("PageHop") || text.hasPrefix("路小跳"))
    }, "PageHop toolbar action")
  }
  exit(0)
}

let command = CommandLine.arguments[2]
if command == "menu" || command == "toolbar" { press(pid, command) }

let file = URL(fileURLWithPath: CommandLine.arguments[2])
guard ["PageHop.zip", "PageHop"].contains(file.lastPathComponent),
      FileManager.default.fileExists(atPath: file.path) else { stop("Missing PageHop archive or folder") }

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let screenHeight = CGDisplayBounds(CGMainDisplayID()).height
@MainActor func cocoa(_ p: CGPoint) -> NSPoint {
  NSPoint(x: p.x, y: screenHeight - p.y)
}

// Window server IDs identify the topmost window even if a different app overlaps Chrome.
@MainActor func top(_ p: CGPoint) -> Int {
  NSWindow.windowNumber(at: cocoa(p), belowWindowWithWindowNumber: 0)
}
func browserWindow() -> (Int, CGRect)? {
  let windows = CGWindowListCopyWindowInfo(.optionOnScreenOnly, kCGNullWindowID) as? [[String: Any]]
  for w in windows ?? [] where w[kCGWindowOwnerPID as String] as? Int32 == pid {
    guard w[kCGWindowLayer as String] as? Int == 0,
          let id = w[kCGWindowNumber as String] as? Int,
          let bounds = w[kCGWindowBounds as String] as? NSDictionary,
          let rect = CGRect(dictionaryRepresentation: bounds), rect.width >= 650, rect.height >= 420
    else { continue }
    return (id, rect)
  }
  return nil
}

class Source: NSView, NSDraggingSource {
  var started = false
  override func acceptsFirstMouse(for event: NSEvent?) -> Bool { return true }
  override func mouseDown(with event: NSEvent) {
    guard !started else { return }
    started = true
    let item = NSDraggingItem(pasteboardWriter: file as NSURL)
    item.setDraggingFrame(bounds, contents: NSWorkspace.shared.icon(forFile: file.path))
    beginDraggingSession(with: [item], event: event, source: self).animatesToStartingPositionsOnCancelOrFail = false
  }
  func draggingSession(_ session: NSDraggingSession,
                       sourceOperationMaskFor context: NSDraggingContext) -> NSDragOperation { .copy }
  func draggingSession(_ session: NSDraggingSession, endedAt screenPoint: NSPoint,
                       operation: NSDragOperation) {
    if let pos = CGEvent(source: nil)?.location, hypot(pos.x - dest.x, pos.y - dest.y) < 5 {
      CGWarpMouseCursorPosition(original)
    }
    print("AppKit drag ended, operation \(operation.rawValue)")
    exit(operation.isEmpty ? 2 : 0)
  }
}

guard let (windowID, frame) = browserWindow() else { stop("No visible temporary browser window") }
// Stay over the upper content of the manager. Empty space below Edge’s app ignores files.
let dest = CGPoint(x: frame.midX + 100, y: frame.minY + 268)
let start = CGPoint(x: dest.x - 180, y: dest.y)
let original = CGEvent(source: nil)!.location
let panel = NSPanel(contentRect: NSRect(x: cocoa(start).x - 21, y: cocoa(start).y - 21, width: 42, height: 42),
                    styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
let source = Source(frame: NSRect(x: 0, y: 0, width: 42, height: 42))
panel.contentView = source
panel.level = .floating
panel.isMovable = false
panel.orderFrontRegardless()

func post(_ type: CGEventType, _ at: CGPoint) {
  CGEvent(mouseEventSource: nil, mouseType: type, mouseCursorPosition: at,
          mouseButton: .left)?.post(tap: .cghidEventTap)
}

var step = 0
@MainActor func overTarget() -> Bool {
  let number = top(dest)
  if number == windowID { return true }
  // A translucent drag overlay can appear during the session. Also require
  // a trusted dragover at the destination from the manager tab itself.
  return NSWindow.windowNumber(at: cocoa(dest), belowWindowWithWindowNumber: number) == windowID
}
@MainActor func received() -> Bool {
  let signal = file.deletingLastPathComponent().appendingPathComponent("dragover")
  guard let text = try? String(contentsOf: signal, encoding: .utf8),
        let x = Double(text), abs(x - 100) < 30 else { return false }
  guard let pointer = CGEvent(source: nil)?.location else { return false }
  return hypot(pointer.x - dest.x, pointer.y - dest.y) < 5
}
let advance: @MainActor @Sendable () -> Void = {
  step += 1
  if step < 8 { return }
  if step == 8 {
    guard top(start) == panel.windowNumber, top(dest) == windowID, !target.isTerminated,
          !CGEventSource.buttonState(.combinedSessionState, button: .left) else {
      stop("Temporary drag source or destination is obscured, or mouse busy")
    }
    post(.mouseMoved, start)
  } else if step == 10 {
    guard top(start) == panel.windowNumber else { stop("Drag source no longer visible") }
    post(.leftMouseDown, start)
  } else if (14...32).contains(step) {
    if !overTarget() || !source.started || target.isTerminated {
      post(.leftMouseUp, start)
      stop("Temporary drag source or target unavailable during drag")
    }
    post(.leftMouseDragged, CGPoint(x: start.x + CGFloat(step - 13) * 180 / 19, y: start.y))
  } else if (33...65).contains(step) {
    // Browsers can coalesce rapid drag events. Keep hovering in the same
    // drop zone so the manager can acknowledge the final position.
    guard overTarget(), !target.isTerminated else {
      post(.leftMouseUp, start)
      stop("Temporary browser no longer under pointer")
    }
    if step >= 40 && received() {
      step = 66
      post(.leftMouseUp, dest)
    } else if step == 65 {
      post(.leftMouseUp, start)
      stop("No verified hover at the temporary browser")
    } else {
      post(.leftMouseDragged, CGPoint(x: dest.x - CGFloat(step % 3), y: dest.y))
    }
  } else if step > 100 {
    stop("AppKit did not finish dragging")
  }
}
let timer = Timer(timeInterval: 0.035, repeats: true) { _ in
  MainActor.assumeIsolated { advance() }
}
RunLoop.main.add(timer, forMode: .common)
DispatchQueue.global().asyncAfter(deadline: .now() + 8) { stop("Native drag timeout") }
app.run()
