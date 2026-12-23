// A small window with known controls, so the helper can be tested without touching anyone's real apps.
import AppKit

final class Bench: NSObject, NSApplicationDelegate {
    let status = NSTextField(labelWithString: "Nothing pressed yet"), field = NSTextField(), notes = NSTextView()
    var window: NSWindow!
    func applicationDidFinishLaunching(_ n: Notification) {
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 460, height: 380), styleMask: [.titled, .closable], backing: .buffered, defer: false)
        window.title = "Asku Test Bench"
        field.placeholderString = "Your name"
        let secret = NSSecureTextField(); secret.placeholderString = "Password"
        let save = NSButton(title: "Save", target: self, action: #selector(saved)), send = NSButton(title: "Send", target: self, action: #selector(sent))
        let check = NSButton(checkboxWithTitle: "Remind me", target: self, action: #selector(toggled))
        let area = TapArea(); area.toolTip = nil; area.tapped = { [weak self] in self?.status.stringValue = "Tapped \($0) times" }
        let scroll = NSScrollView(); notes.isEditable = true; notes.isRichText = false; notes.font = .systemFont(ofSize: 14)
        notes.autoresizingMask = [.width]; scroll.documentView = notes; scroll.hasVerticalScroller = true; scroll.borderType = .bezelBorder
        let row = NSStackView(views: [save, send, check]), stack = NSStackView(views: [status, field, secret, row, area, scroll])
        stack.orientation = .vertical; stack.alignment = .leading; stack.spacing = 12
        stack.edgeInsets = NSEdgeInsets(top: 16, left: 16, bottom: 16, right: 16)
        window.contentView = stack
        for v in [field, secret, area, scroll] as [NSView] { v.translatesAutoresizingMaskIntoConstraints = false; v.widthAnchor.constraint(equalToConstant: 428).isActive = true }
        area.heightAnchor.constraint(equalToConstant: 40).isActive = true; scroll.heightAnchor.constraint(equalToConstant: 120).isActive = true
        // A menu bar with Edit, so the usual shortcuts work here as they do in a real app.
        let bar = NSMenu(), appItem = NSMenuItem(), editItem = NSMenuItem(), appMenu = NSMenu(), edit = NSMenu(title: "Edit")
        appMenu.addItem(withTitle: "Quit", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        edit.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        appItem.submenu = appMenu; editItem.submenu = edit; bar.addItem(appItem); bar.addItem(editItem); NSApp.mainMenu = bar
        window.center(); window.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps: true)
        // Never left behind on someone's screen.
        DispatchQueue.main.asyncAfter(deadline: .now() + (Double(ProcessInfo.processInfo.environment["BENCH_SECONDS"] ?? "") ?? 60)) { NSApp.terminate(nil) }
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }
    @objc func saved() { status.stringValue = "Saved \(field.stringValue)" }
    @objc func sent() { status.stringValue = "Sent \(field.stringValue)" }
    @objc func toggled(_ b: NSButton) { status.stringValue = b.state == .on ? "Reminder on" : "Reminder off" }
}
/// Reacts only to a real pointer, which is what drawing apps and games need.
final class TapArea: NSView {
    var count = 0, tapped: (Int) -> Void = { _ in }
    override func draw(_ r: NSRect) { NSColor.systemOrange.setFill(); bounds.fill() }
    override func mouseUp(with e: NSEvent) { count += 1; tapped(count) }
    override func acceptsFirstMouse(for e: NSEvent?) -> Bool { true }
}
// Stands in for the person: moves the mouse a little and puts it back, or presses Escape twice.
if CommandLine.arguments.contains("--nudge") {
    let at = CGEvent(source: nil)!.location
    for d in [20.0, 45, 70, 0] { CGEvent(mouseEventSource: nil, mouseType: .mouseMoved, mouseCursorPosition: CGPoint(x: at.x + d, y: at.y), mouseButton: .left)!.post(tap: .cghidEventTap); usleep(25_000) }
    exit(0)
}
if CommandLine.arguments.contains("--escape") {
    for _ in 0..<2 { for down in [true, false] { CGEvent(keyboardEventSource: nil, virtualKey: 53, keyDown: down)!.post(tap: .cghidEventTap); usleep(40_000) } }
    exit(0)
}
let app = NSApplication.shared, bench = Bench()
app.setActivationPolicy(.regular); app.delegate = bench; app.run()
