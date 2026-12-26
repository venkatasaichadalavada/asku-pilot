// Asku Pilot's hands and eyes on macOS. See docs/helper-protocol.md for the contract.
//
// Threads: stdin is read on its own thread, requests run one at a time on `work`, and the main thread runs the
// event loop that the event tap, workspace notices and speech need. Output lines are written under one lock.

import AppKit
import ApplicationServices
import AVFoundation
import Carbon.HIToolbox
import ScreenCaptureKit
import Speech

let helperVersion = "1.0.2"
/// Stamped on every event this helper sends, so its own clicks and keys are never taken for the person's.
let ownMark: Int64 = 0x41534B55

struct Failure: Error { let code: String, message: String }
typealias JSON = [String: Any]

// MARK: - Output

enum Out {
    private static let lock = NSLock()
    static func line(_ object: JSON) {
        guard let data = try? JSONSerialization.data(withJSONObject: object, options: [.withoutEscapingSlashes]) else { return }
        lock.lock(); defer { lock.unlock() }
        FileHandle.standardOutput.write(data + Data([10]))
    }
    static func event(_ name: String, _ fields: JSON = [:]) { line(fields.merging(["event": name]) { a, _ in a }) }
}

// MARK: - Accessibility tree

/// "Clear my notifications": Notification Center is opened with the clock, the way a person does it, and every group is cleared.
enum Notices {
    private static func app(_ id: String) -> AXUIElement? {
        guard let a = NSRunningApplication.runningApplications(withBundleIdentifier: id).first else { return nil }
        let ax = AXUIElementCreateApplication(a.processIdentifier); AXUIElementSetMessagingTimeout(ax, 0.8); return ax
    }
    /// Notification Center, opened or closed. It says so itself where it can; else the clock in the corner is pressed, as a person does.
    private static func show(_ nc: AXUIElement, _ yes: Bool) {
        let now = (nc.value("AXExpanded") as? Bool) ?? !nc.elements(kAXWindowsAttribute).isEmpty
        if now == yes { return }
        if AXUIElementSetAttributeValue(nc, "AXExpanded" as CFString, yes as CFBoolean) == .success { usleep(350_000); if ((nc.value("AXExpanded") as? Bool) ?? yes) == yes { return } }
        let b = CGDisplayBounds(CGMainDisplayID()), at = CGPoint(x: b.maxX - 46, y: b.minY + 12)
        for type in [CGEventType.leftMouseDown, .leftMouseUp] { CGEvent(mouseEventSource: nil, mouseType: type, mouseCursorPosition: at, mouseButton: .left)?.post(tap: .cghidEventTap); usleep(40_000) }
    }
    /// The first thing that can be cleared: a whole group before a single notice.
    private static func next(_ nc: AXUIElement) -> (AXUIElement, String)? {
        var all: (AXUIElement, String)?, one: (AXUIElement, String)?, seen = 0
        func walk(_ e: AXUIElement, _ d: Int) {
            if all != nil || d > 14 || seen > 600 { return }; seen += 1
            var names: CFArray?; AXUIElementCopyActionNames(e, &names)
            for n in (names as? [String] ?? []) {
                let low = n.lowercased()
                if low.contains("name:clear all") || low.hasPrefix("clear all") { all = (e, n); return }
                if one == nil, low.contains("name:close") || low.contains("name:clear") || low == "close" { one = (e, n) }
            }
            for c in e.elements(kAXChildrenAttribute) { walk(c, d + 1) }
        }
        for w in nc.elements(kAXWindowsAttribute) { walk(w, 0) }
        return all ?? one
    }
    static func clear(look: Bool = false) -> JSON {
        guard let nc = app("com.apple.notificationcenterui") else { return ["cleared": 0, "found": false] }
        var opened = false
        if next(nc) == nil { show(nc, true); opened = true; for _ in 0..<12 { usleep(150_000); if next(nc) != nil { break } } }
        if look { let n = next(nc), w = nc.elements(kAXWindowsAttribute).count; if opened { usleep(300_000); show(nc, false) }; return ["cleared": 0, "found": true, "opened": opened, "windows": w, "would": n?.1.split(separator: "\n").first.map(String.init) ?? ""] }
        var cleared = 0
        while cleared < 40, let (e, action) = next(nc) { if AXUIElementPerformAction(e, action as CFString) != .success { break }; cleared += 1; usleep(450_000) }
        if opened { usleep(200_000); show(nc, false) }
        return ["cleared": cleared, "found": true, "opened": opened]
    }
}

extension AXUIElement {
    func value(_ name: String) -> CFTypeRef? {
        var out: CFTypeRef?
        return AXUIElementCopyAttributeValue(self, name as CFString, &out) == .success ? out : nil
    }
    func string(_ name: String) -> String { (value(name) as? String) ?? "" }
    func bool(_ name: String) -> Bool { (value(name) as? Bool) ?? false }
    func element(_ name: String) -> AXUIElement? {
        guard let v = value(name), CFGetTypeID(v) == AXUIElementGetTypeID() else { return nil }
        return (v as! AXUIElement)
    }
    func elements(_ name: String) -> [AXUIElement] { (value(name) as? [AXUIElement]) ?? [] }
    var actions: [String] {
        var out: CFArray?
        return AXUIElementCopyActionNames(self, &out) == .success ? (out as? [String] ?? []) : []
    }
    /// Several attributes in one round trip: each separate read is a message to the other app.
    func values(_ names: [String]) -> [Any?] {
        var out: CFArray?
        guard AXUIElementCopyMultipleAttributeValues(self, names as CFArray, [], &out) == .success, let list = out as? [Any] else {
            return names.map { _ in nil }
        }
        return list.map { v in
            let ref = v as CFTypeRef
            if CFGetTypeID(ref) == AXValueGetTypeID(), AXValueGetType(ref as! AXValue) == .axError { return nil }
            return v is NSNull ? nil : v
        }
    }
}

func point(_ v: Any?) -> CGPoint? {
    guard let v, CFGetTypeID(v as CFTypeRef) == AXValueGetTypeID() else { return nil }
    var p = CGPoint.zero
    return AXValueGetValue(v as! AXValue, .cgPoint, &p) ? p : nil
}
func size(_ v: Any?) -> CGSize? {
    guard let v, CFGetTypeID(v as CFTypeRef) == AXValueGetTypeID() else { return nil }
    var s = CGSize.zero
    return AXValueGetValue(v as! AXValue, .cgSize, &s) ? s : nil
}

struct Item {
    let ax: AXUIElement, role: String, name: String, value: String, rect: CGRect, focused: Bool, enabled: Bool
}

enum Tree {
    static let attributes = [
        kAXRoleAttribute, kAXSubroleAttribute, kAXTitleAttribute, kAXDescriptionAttribute, kAXValueAttribute,
        kAXPositionAttribute, kAXSizeAttribute, kAXEnabledAttribute, kAXFocusedAttribute, kAXHelpAttribute,
        kAXPlaceholderValueAttribute, kAXChildrenAttribute, kAXVisibleChildrenAttribute, kAXTitleUIElementAttribute,
    ]
    static let roles: [String: String] = [
        "AXButton": "button", "AXLink": "link", "AXTextField": "textfield", "AXTextArea": "textarea", "AXComboBox": "textfield",
        "AXCheckBox": "checkbox", "AXSwitch": "checkbox", "AXRadioButton": "radio", "AXPopUpButton": "popup", "AXMenuButton": "popup",
        "AXSlider": "slider", "AXIncrementor": "slider", "AXMenuItem": "menuitem", "AXMenuBarItem": "menu", "AXTab": "tab",
        "AXRow": "row", "AXCell": "cell", "AXStaticText": "text", "AXHeading": "text", "AXImage": "image",
        "AXDisclosureTriangle": "button", "AXColorWell": "button", "AXDockItem": "button",
    ]

    /// Walks what is visible in `roots`, breadth first so a slow page still yields its main controls in time.
    static func collect(_ roots: [AXUIElement], within screen: CGRect, limit: Int, deadline: Date) -> [Item] {
        var queue = roots.map { ($0, screen, screen, 0) }, head = 0, found: [Item] = []
        while head < queue.count, found.count < limit, Date() < deadline {
            let (ax, narrow, wide, depth) = queue[head]; head += 1
            let v = ax.values(attributes)
            let axRole = v[0] as? String ?? "", subrole = v[1] as? String ?? ""
            var rect = CGRect.null
            if let p = point(v[5]), let s = size(v[6]) { rect = CGRect(origin: p, size: s) }
            // Some pages, eBay's results among them, hang everything in a box of a few points that nothing is cut off by.
            let clip = !rect.isNull && narrow.height < 80 && rect.height > 600 ? wide : narrow
            let visible = rect.isNull ? clip : rect.intersection(clip)
            // Groups can report an empty frame while their children are fine, so only sized things are cut.
            if !rect.isNull, rect.width > 1, rect.height > 1, visible.isNull || visible.width < 2 || visible.height < 2 { continue }

            let children = (v[12] as? [AXUIElement]) ?? (v[11] as? [AXUIElement]) ?? []
            let secure = subrole == "AXSecureTextField"
            var role = secure ? "password" : roles[axRole]
            if axRole == "AXRadioButton", subrole == "AXTabButton" { role = "tab" }

            var name = [v[2], v[3], v[10], v[9]].compactMap { ($0 as? String)?.trimmingCharacters(in: .whitespacesAndNewlines) }.first { !$0.isEmpty } ?? ""
            if name.isEmpty, let label = v[13], CFGetTypeID(label as CFTypeRef) == AXUIElementGetTypeID() {
                let l = label as! AXUIElement
                name = l.string(kAXValueAttribute).isEmpty ? l.string(kAXTitleAttribute) : l.string(kAXValueAttribute)
            }
            var held = secure ? "" : text(v[4])
            if role == "text" { if !held.isEmpty { name = held }; held = "" }
            if role == "checkbox" || role == "radio" || role == "tab" { held = (v[4] as? NSNumber)?.intValue == 1 ? "on" : "off" }

            var descend = depth < 60
            if let role, rect.width > 1, rect.height > 1, !visible.isNull {
                // Excel wraps a filled cell: the words are on a group inside, and only its row and column say which cell it is.
                if role == "cell", name.isEmpty, held.isEmpty, children.count == 1, children[0].string(kAXRoleAttribute) == "AXGroup" {
                    let inside = children[0].string(kAXValueAttribute)
                    if !inside.isEmpty, let place = Tree.place(ax) { name = place; held = inside; descend = false }
                }
                if name.isEmpty, ["button", "link", "menuitem", "row", "cell", "popup"].contains(role) {
                    name = words(under: children, deadline: deadline)
                    // The words now stand for the whole control. Rows and cells may still hold controls of their own.
                    if role != "row", role != "cell", !name.isEmpty { descend = false }
                }
                let useful = !(name.isEmpty && held.isEmpty) || ["textfield", "textarea", "password", "button", "checkbox", "radio", "slider", "popup"].contains(role)
                if useful, !(role == "row" && name.isEmpty) {
                    found.append(Item(ax: ax, role: role, name: String(name.prefix(role == "text" ? 500 : 120)), value: String(held.prefix(200)),
                                      rect: visible, focused: v[8] as? Bool ?? false, enabled: v[7] as? Bool ?? true))
                }
            }
            if descend {
                let sized = !rect.isNull && rect.width > 1 && rect.height > 1
                for c in children.prefix(400) { queue.append((c, sized ? visible : clip, sized && axRole == "AXGroup" && rect.height < 80 ? wide : sized ? visible : wide, depth + 1)) }
            }
        }
        // Reading order: rows about 12 points tall, then left to right.
        return found.sorted { a, b in
            let ra = Int(a.rect.midY / 12), rb = Int(b.rect.midY / 12)
            return ra == rb ? a.rect.minX < b.rect.minX : ra < rb
        }
    }

    /// "B3" for the second column of the third row.
    static func place(_ cell: AXUIElement) -> String? {
        func at(_ name: String) -> Int? {
            var v: CFTypeRef?, r = CFRange()
            guard AXUIElementCopyAttributeValue(cell, name as CFString, &v) == .success, let v, CFGetTypeID(v) == AXValueGetTypeID(), AXValueGetValue(v as! AXValue, .cfRange, &r), r.location > 0 else { return nil }
            return r.location
        }
        guard let row = at("AXRowIndexRange"), var column = at("AXColumnIndexRange") else { return nil }
        var letters = ""
        while column > 0 { column -= 1; letters = String(UnicodeScalar(UInt8(65 + column % 26))) + letters; column /= 26 }
        return letters + String(row)
    }
    static func text(_ v: Any?) -> String {
        if let s = v as? String { return s }
        if let n = v as? NSNumber { return n.stringValue }
        return ""
    }
    /// The first words inside a control that has no name of its own, such as a web button wrapping a label.
    static func words(under children: [AXUIElement], deadline: Date) -> String {
        var queue = children, out: [String] = [], steps = 0
        while !queue.isEmpty, steps < 14, out.count < 4, Date() < deadline {
            let e = queue.removeFirst(); steps += 1
            let v = e.values([kAXRoleAttribute, kAXValueAttribute, kAXTitleAttribute, kAXDescriptionAttribute, kAXChildrenAttribute, kAXSubroleAttribute])
            if v[5] as? String == "AXSecureTextField" { continue }
            let t = [v[0] as? String == "AXStaticText" ? text(v[1]) : "", v[2] as? String ?? "", v[3] as? String ?? ""].first { !$0.isEmpty } ?? ""
            if !t.isEmpty { out.append(t.trimmingCharacters(in: .whitespacesAndNewlines)) } else { queue += (v[4] as? [AXUIElement]) ?? [] }
        }
        return out.joined(separator: " ")
    }
}

// MARK: - The app being used

final class Front {
    static let shared = Front()
    private let lock = NSLock()
    private var last: NSRunningApplication?
    private var excluded: Set<pid_t> = []
    /// Chromium and Electron apps build their accessibility tree only once asked.
    private var woken: [pid_t: Date] = [:]

    func start() {
        NSWorkspace.shared.notificationCenter.addObserver(forName: NSWorkspace.didActivateApplicationNotification, object: nil, queue: .main) { note in
            guard let app = note.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication else { return }
            Front.shared.note(app)
            Out.event("front", ["app": app.localizedName ?? "", "pid": Int(app.processIdentifier)])
            Teach.shared.front(app)
        }
        if let app = NSWorkspace.shared.frontmostApplication { note(app) }
    }
    private func note(_ app: NSRunningApplication) {
        lock.lock(); defer { lock.unlock() }
        if !excluded.contains(app.processIdentifier) { last = app }
    }
    func exclude(_ pids: [pid_t]) { lock.lock(); excluded = Set(pids); lock.unlock() }

    func current() throws -> NSRunningApplication {
        lock.lock(); defer { lock.unlock() }
        if let app = NSWorkspace.shared.frontmostApplication, !excluded.contains(app.processIdentifier) { last = app }
        if let app = last, !app.isTerminated, !excluded.contains(app.processIdentifier) { return app }
        // Our own window is in front and nothing was noted yet: take the app that owns the topmost normal window.
        let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [JSON] ?? []
        for w in list where w[kCGWindowLayer as String] as? Int == 0 {
            if let pid = w[kCGWindowOwnerPID as String] as? pid_t, !excluded.contains(pid), let app = NSRunningApplication(processIdentifier: pid) { last = app; return app }
        }
        throw Failure(code: "not_found", message: "No app is open.")
    }
    /// Asku himself is the active app.
    func behindOurs() -> Bool { lock.lock(); defer { lock.unlock() }; guard let app = NSWorkspace.shared.frontmostApplication else { return false }; return excluded.contains(app.processIdentifier) }
    func wake(_ app: NSRunningApplication, _ ax: AXUIElement) {
        let pid = app.processIdentifier
        guard woken[pid] == nil else { return }
        woken[pid] = Date()
        AXUIElementSetAttributeValue(ax, "AXManualAccessibility" as CFString, kCFBooleanTrue)
        if Front.browser(app) { AXUIElementSetAttributeValue(ax, "AXEnhancedUserInterface" as CFString, kCFBooleanTrue) }
        usleep(150_000)
    }
    private static func browser(_ app: NSRunningApplication) -> Bool {
        let id = app.bundleIdentifier?.lowercased() ?? ""
        return ["chrome", "chromium", "brave", "edgemac", "vivaldi", "thebrowser", "opera"].contains(where: id.contains)
    }
    /// A Chromium page needs two seconds or so after waking before it lists what is on it.
    func stillWaking(_ app: NSRunningApplication) -> Bool {
        guard let at = woken[app.processIdentifier], Date().timeIntervalSince(at) < 4 else { return false }
        return Front.browser(app) || FileManager.default.fileExists(atPath: (app.bundleURL?.path ?? "") + "/Contents/Frameworks/Electron Framework.framework")
    }
}

// MARK: - Permissions

enum Allowed {
    static func state(_ ok: Bool) -> String { ok ? "granted" : "denied" }
    static var speech: String {
        let mic = AVCaptureDevice.authorizationStatus(for: .audio), rec = SFSpeechRecognizer.authorizationStatus()
        if mic == .authorized, rec == .authorized { return "granted" }
        if mic == .denied || mic == .restricted || rec == .denied || rec == .restricted { return "denied" }
        return "unknown"
    }
    static func all() -> JSON { ["screen": state(CGPreflightScreenCaptureAccess()), "control": state(AXIsProcessTrusted()), "speech": speech] }
    static func ask(_ what: String) throws {
        switch what {
        case "screen": CGRequestScreenCaptureAccess()
        case "control": _ = AXIsProcessTrustedWithOptions([kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true] as CFDictionary)
        case "speech":
            // Asking without a usage text in the host's Info.plist ends the process, so a bare command line run is refused.
            guard hostExplainsSpeech else { throw Failure(code: "permission", message: "This copy of the app cannot ask for the microphone.") }
            let done = DispatchSemaphore(value: 0)
            AVCaptureDevice.requestAccess(for: .audio) { _ in SFSpeechRecognizer.requestAuthorization { _ in done.signal() } }
            _ = done.wait(timeout: .now() + 60)
        default: throw Failure(code: "bad_request", message: "Unknown permission.")
        }
    }
    /// The app passes this flag when its own bundle carries the microphone and speech texts.
    static let hostExplainsSpeech = CommandLine.arguments.contains("--speech")
    static func needControl() throws {
        if !AXIsProcessTrusted() { throw Failure(code: "permission", message: "Accessibility is off for Asku Pilot.") }
    }
}

// MARK: - Seeing

final class Eyes {
    private var items: [Int: Item] = [:]
    private var nextID = 1

    func item(_ id: Int) throws -> Item {
        guard let i = items[id] else { throw Failure(code: "stale", message: "Element \(id) is from an older look at the screen.") }
        return i
    }
    /// Where the element is now; it may have moved since the snapshot.
    func place(_ id: Int) throws -> CGRect {
        let i = try item(id), v = i.ax.values([kAXPositionAttribute, kAXSizeAttribute])
        guard let p = point(v[0]), let s = size(v[1]) else { throw Failure(code: "stale", message: "Element \(id) is gone.") }
        let now = CGRect(origin: p, size: s)
        let shown = now.intersection(display(holding: now))
        return shown.isNull ? now : shown
    }

    func snapshot(_ p: JSON) throws -> JSON {
        let pids = (p["excludePids"] as? [Int] ?? []).map { pid_t($0) }
        Front.shared.exclude(pids)
        let app = try Front.shared.current(), pid = app.processIdentifier
        let axApp = AXUIElementCreateApplication(pid)
        AXUIElementSetMessagingTimeout(axApp, 0.6)
        var window: AXUIElement?, bounds = CGDisplayBounds(CGMainDisplayID())
        if AXIsProcessTrusted() {
            Front.shared.wake(app, axApp)
            window = axApp.element(kAXFocusedWindowAttribute) ?? axApp.element(kAXMainWindowAttribute) ?? axApp.elements(kAXWindowsAttribute).first
        }
        if let w = window, let o = point(w.value(kAXPositionAttribute)), let s = size(w.value(kAXSizeAttribute)) { bounds = display(holding: CGRect(origin: o, size: s)) }

        var out: JSON = ["app": app.localizedName ?? "", "pid": Int(pid), "window": window?.string(kAXTitleAttribute) ?? "", "display": rect(bounds)]
        var ms: JSON = [:]

        // The picture and the elements come from different places, so they are read side by side.
        let shot = DispatchGroup()
        nonisolated(unsafe) var picture: Result<JSON, Failure>?
        if p["image"] as? Bool ?? true {
            shot.enter()
            let hidden = p["hideApps"] as? [String] ?? []
            let t = Date(), edge = p["maxEdge"] as? Int ?? 1280, quality = p["quality"] as? Double ?? 0.7
            Task.detached {
                do { picture = .success(try await Eyes.capture(bounds, excluding: pids, hiding: hidden, maxEdge: edge, quality: quality)) }
                catch let f as Failure { picture = .failure(f) }
                catch { picture = .failure(Failure(code: "failed", message: error.localizedDescription)) }
                ms["image"] = Int(-t.timeIntervalSinceNow * 1000)
                shot.leave()
            }
        }
        if p["elements"] as? Bool ?? true, AXIsProcessTrusted() {
            let t = Date(), limit = p["limit"] as? Int ?? 180
            var roots = [AXUIElement]()
            if let w = window { roots.append(w) }
            // An open menu is a child of the app or of its menu bar, not of the window.
            roots += axApp.elements(kAXChildrenAttribute).filter { $0.string(kAXRoleAttribute) == "AXMenu" }
            if let bar = axApp.element(kAXMenuBarAttribute) { roots.append(bar) }
            var found = Tree.collect(roots, within: bounds, limit: limit, deadline: t.addingTimeInterval(0.7))
            // Only the window's own buttons and menus so far: the page is still waking up.
            while !found.contains(where: { $0.role != "menu" && $0.role != "menuitem" && !($0.role == "button" && $0.rect.height < 20) }), Front.shared.stillWaking(app) {
                usleep(150_000)
                found = Tree.collect(roots, within: bounds, limit: limit, deadline: Date().addingTimeInterval(0.7))
            }
            // Several steps may be planned from one look, so recent ids live on; only old ones are let go.
            let oldest = nextID - 800
            if items.count > 1200 { items = items.filter { $0.key >= oldest } }
            out["elements"] = found.map { i -> JSON in
                let id = nextID; nextID += 1; items[id] = i
                return ["id": id, "role": i.role, "name": i.name, "value": i.value, "rect": rect(i.rect), "focused": i.focused, "enabled": i.enabled]
            }
            let took = Int(-t.timeIntervalSinceNow * 1000)
            shot.wait(); ms["elements"] = took
        } else { out["elements"] = [JSON]() }
        shot.wait()
        switch picture {
        case .success(let i): out["image"] = i
        // Without a picture Asku can still work from the list of controls, so only having neither is an error.
        case .failure(let f): if f.code != "permission" || (out["elements"] as? [JSON] ?? []).isEmpty { throw f }
        case nil: break
        }
        out["ms"] = ms
        return out
    }

    /// A small window or a sheet of this one app that waits for an answer, with its words and buttons. The system's own
    /// pop-ups, such as the ones that ask for a permission, belong to other programs and are never looked at here.
    func prompt(_ p: JSON) throws -> JSON {
        try Allowed.needControl()
        let name = (p["name"] as? String ?? "").lowercased(), all = NSWorkspace.shared.runningApplications.filter { $0.activationPolicy == .regular }
        guard !name.isEmpty, let app = all.first(where: { ($0.localizedName ?? "").lowercased() == name }) ?? all.first(where: { ($0.localizedName ?? "").lowercased().contains(name) }) else { return [:] }
        let ax = AXUIElementCreateApplication(app.processIdentifier); AXUIElementSetMessagingTimeout(ax, 0.6)
        for w in [ax.element(kAXFocusedWindowAttribute)].compactMap({ $0 }) + ax.elements(kAXWindowsAttribute) {
            let sheet = w.elements(kAXChildrenAttribute).first { $0.string(kAXRoleAttribute) == "AXSheet" }
            let modal = ["AXDialog", "AXSystemDialog"].contains(w.string(kAXSubroleAttribute)) || (w.value(kAXModalAttribute) as? NSNumber)?.boolValue == true
            guard let root = sheet ?? (modal ? w : nil), let o = point(root.value(kAXPositionAttribute)), let s = size(root.value(kAXSizeAttribute)) else { continue }
            let found = Tree.collect([root], within: display(holding: CGRect(origin: o, size: s)), limit: 60, deadline: Date().addingTimeInterval(0.7))
            return ["app": app.localizedName ?? "", "pid": Int(app.processIdentifier), "window": root.string(kAXTitleAttribute).isEmpty ? w.string(kAXTitleAttribute) : root.string(kAXTitleAttribute), "elements": found.map { i -> JSON in
                let id = nextID; nextID += 1; items[id] = i
                return ["id": id, "role": i.role, "name": i.name, "value": i.value, "rect": rect(i.rect), "focused": i.focused, "enabled": i.enabled]
            }]
        }
        return [:]
    }

    /// Asku's own windows, password managers and the apps the person blocked never get into a picture.
    static func isHidden(_ pid: pid_t, _ name: String, _ bundle: String, _ pids: [pid_t], _ names: [String]) -> Bool {
        pids.contains(pid) || names.contains { name.lowercased().contains($0) } || bundle == "com.apple.Passwords"
    }
    static func aim(_ bounds: CGRect, excluding pids: [pid_t], hiding names: [String], maxEdge: Int) async throws -> (SCContentFilter, SCStreamConfiguration, Set<pid_t>) {
        guard CGPreflightScreenCaptureAccess() else { throw Failure(code: "permission", message: "Screen recording is off for Asku Pilot.") }
        let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: true)
        guard let display = content.displays.first(where: { $0.frame == bounds }) ?? content.displays.first else { throw Failure(code: "failed", message: "No display.") }
        let own = content.applications.filter { isHidden($0.processID, $0.applicationName, $0.bundleIdentifier, pids, names) }
        let filter = SCContentFilter(display: display, excludingApplications: own, exceptingWindows: [])
        let config = SCStreamConfiguration(), scale = min(1, Double(maxEdge) / max(bounds.width, bounds.height) / Double(filter.pointPixelScale))
        config.width = Int(bounds.width * Double(filter.pointPixelScale) * scale)
        config.height = Int(bounds.height * Double(filter.pointPixelScale) * scale)
        config.showsCursor = false
        return (filter, config, Set(own.map { $0.processID }))
    }
    static func capture(_ bounds: CGRect, excluding pids: [pid_t], hiding names: [String], maxEdge: Int, quality: Double) async throws -> JSON {
        if let live = Live.shared.picture(bounds, pids, names, maxEdge, quality) { return live }
        let (filter, config, _) = try await aim(bounds, excluding: pids, hiding: names, maxEdge: maxEdge)
        let image = try await SCScreenshotManager.captureImage(contentFilter: filter, configuration: config)
        Live.shared.look(at: bounds, pids, names, maxEdge)
        let rep = NSBitmapImageRep(cgImage: image)
        guard let jpeg = rep.representation(using: .jpeg, properties: [.compressionFactor: quality]) else { throw Failure(code: "failed", message: "Could not encode the picture.") }
        return ["jpeg": jpeg.base64EncodedString(), "w": image.width, "h": image.height]
    }

    func at(_ x: Double, _ y: Double) -> JSON {
        var out: AXUIElement?
        guard AXUIElementCopyElementAtPosition(AXUIElementCreateSystemWide(), Float(x), Float(y), &out) == .success, let hit = out else { return ["role": "", "name": "", "secure": false] }
        // The deepest element is often an unnamed picture or label inside the control, so look a few steps up.
        var e: AXUIElement? = hit
        for _ in 0..<4 {
            guard let c = e else { break }
            let role = Tree.roles[c.string(kAXRoleAttribute)] ?? "other", secure = c.string(kAXSubroleAttribute) == "AXSecureTextField"
            let name = [c.string(kAXTitleAttribute), c.string(kAXDescriptionAttribute)].first { !$0.isEmpty } ?? (role == "text" ? c.string(kAXValueAttribute) : Tree.words(under: c.elements(kAXChildrenAttribute), deadline: Date().addingTimeInterval(0.15)))
            if secure || (role != "other" && role != "image" && !name.isEmpty) { return ["role": secure ? "password" : role, "name": String(name.prefix(120)), "secure": secure] }
            e = c.element(kAXParentAttribute)
        }
        return ["role": Tree.roles[hit.string(kAXRoleAttribute)] ?? "other", "name": "", "secure": false]
    }
}

/// A live view of the screen while Asku works on a task, so the newest picture is at hand the moment he looks. Only the
/// newest frame is kept, in memory. macOS shows its purple sign for as long as this runs, and the person can end it there.
final class Live: NSObject, SCStreamOutput, SCStreamDelegate, @unchecked Sendable {
    static let shared = Live()
    private let lock = NSLock(), queue = DispatchQueue(label: "asku.live"), pen = CIContext(options: [.cacheIntermediates: false])
    private var on = false, round = 0, stream: SCStream?, frame: CVPixelBuffer?, bounds = CGRect.null, edge = 0, hidden = Set<pid_t>(), used = Date(), starting = false

    private func locked<T>(_ work: () -> T) -> T { lock.lock(); defer { lock.unlock() }; return work() }
    func watch(_ yes: Bool) {
        lock.lock(); on = yes; used = Date(); let old = yes ? nil : take(); lock.unlock()
        end(old)
    }
    /// Lets go of the stream. Call it with the lock held, and end what it returns without the lock.
    private func take() -> SCStream? { let s = stream; stream = nil; frame = nil; round += 1; starting = false; return s }
    private func end(_ s: SCStream?) { if let s { Task.detached { try? await s.stopCapture() } } }

    /// The hidden apps that have a window on the screen right now. A stream keeps the list it started with, so when another
    /// one of them has appeared since, its frames must not be used.
    private func present(_ pids: [pid_t], _ names: [String]) -> Set<pid_t> {
        let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly], kCGNullWindowID) as? [[String: Any]] ?? []
        let shown = Set(windows.compactMap { ($0[kCGWindowOwnerPID as String] as? Int).map { pid_t($0) } })
        return shown.filter { p in pids.contains(p) || NSRunningApplication(processIdentifier: p).map { Eyes.isHidden(p, $0.localizedName ?? "", $0.bundleIdentifier ?? "", pids, names) } ?? false }
    }
    func picture(_ b: CGRect, _ pids: [pid_t], _ names: [String], _ e: Int, _ quality: Double) -> JSON? {
        lock.lock(); let ready = on && frame != nil && bounds == b && edge == e, known = hidden; used = Date(); lock.unlock()
        guard ready, present(pids, names).isSubset(of: known) else { return nil }
        lock.lock(); let f = frame; lock.unlock()
        guard let f else { return nil }
        let image = CIImage(cvPixelBuffer: f)
        guard let space = CGColorSpace(name: CGColorSpace.sRGB), let jpeg = pen.jpegRepresentation(of: image, colorSpace: space, options: [kCGImageDestinationLossyCompressionQuality as CIImageRepresentationOption: quality]) else { return nil }
        return ["jpeg": jpeg.base64EncodedString(), "w": CVPixelBufferGetWidth(f), "h": CVPixelBufferGetHeight(f)]
    }
    /// The newest frame, once there is one of this display that may be used.
    func newest(_ b: CGRect, _ pids: [pid_t], _ names: [String]) -> CVPixelBuffer? {
        lock.lock(); let ready = on && bounds == b, f = frame, known = hidden; used = Date(); lock.unlock()
        return ready && f != nil && present(pids, names).isSubset(of: known) ? f : nil
    }
    /// A part of a frame: 16 by 9 gray points to compare, and the picture itself when it is wanted.
    func part(_ f: CVPixelBuffer, _ r: CGRect, of b: CGRect) -> CIImage {
        let k = Double(CVPixelBufferGetWidth(f)) / b.width, h = Double(CVPixelBufferGetHeight(f))
        return CIImage(cvPixelBuffer: f).cropped(to: CGRect(x: (r.minX - b.minX) * k, y: h - (r.maxY - b.minY) * k, width: r.width * k, height: r.height * k))
    }
    func signature(_ i: CIImage) -> [Int] {
        guard i.extent.width > 1, i.extent.height > 1 else { return [] }
        let scale: Double = 9 / Double(i.extent.height), ratio: Double = 16 / Double(i.extent.width) / scale
        let small = i.transformed(by: CGAffineTransform(translationX: -i.extent.minX, y: -i.extent.minY)).applyingFilter("CILanczosScaleTransform", parameters: ["inputScale": scale, "inputAspectRatio": ratio])
        var px = [UInt8](repeating: 0, count: 16 * 9 * 4)
        pen.render(small, toBitmap: &px, rowBytes: 64, bounds: CGRect(x: 0, y: 0, width: 16, height: 9), format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB))
        return stride(from: 0, to: px.count, by: 4).map { (n: Int) -> Int in (Int(px[n]) * 30 + Int(px[n + 1]) * 59 + Int(px[n + 2]) * 11) / 100 }
    }
    func jpeg(_ i: CIImage, width: Double) -> (String, Int, Int)? {
        guard i.extent.width >= 1, i.extent.height >= 1, !i.extent.isInfinite else { return nil }   // nothing of it is on this display
        let k = min(1, width / i.extent.width), out = i.transformed(by: CGAffineTransform(translationX: -i.extent.minX, y: -i.extent.minY)).transformed(by: CGAffineTransform(scaleX: k, y: k))
        guard let space = CGColorSpace(name: CGColorSpace.sRGB), let d = pen.jpegRepresentation(of: out, colorSpace: space, options: [kCGImageDestinationLossyCompressionQuality as CIImageRepresentationOption: 0.8]) else { return nil }
        return (d.base64EncodedString(), Int(out.extent.width), Int(out.extent.height))
    }
    /// Starts looking at this display, in place of what was looked at before.
    func look(at b: CGRect, _ pids: [pid_t], _ names: [String], _ e: Int) {
        lock.lock()
        guard on, !starting, stream == nil || frame != nil else { lock.unlock(); return }
        let old = take(); starting = true; let mine = round; lock.unlock()
        end(old)
        Task.detached { [self] in
            do {
                let (filter, config, own) = try await Eyes.aim(b, excluding: pids, hiding: names, maxEdge: e)
                config.minimumFrameInterval = CMTime(value: 1, timescale: 30); config.queueDepth = 8; config.pixelFormat = kCVPixelFormatType_32BGRA
                let s = SCStream(filter: filter, configuration: config, delegate: self)
                try s.addStreamOutput(self, type: .screen, sampleHandlerQueue: queue)
                guard locked({ () -> Bool in guard on, round == mine else { return false }; stream = s; bounds = b; edge = e; hidden = own; return true }) else { return }
                try await s.startCapture()
                let still = locked { () -> Bool in if stream === s { starting = false }; return stream === s }
                if still { rest() } else { end(s) }
            } catch { locked { if round == mine { _ = take() } } }
        }
    }
    /// While a question waits for its answer nobody looks, so the view closes after half a minute and opens again with the next look.
    private func rest() {
        queue.asyncAfter(deadline: .now() + 10) { [self] in
            lock.lock(); let open = stream != nil && !starting, old = open && -used.timeIntervalSinceNow > 30 ? take() : nil; lock.unlock()
            if let old { end(old) } else if open { rest() }
        }
    }
    func stream(_ s: SCStream, didOutputSampleBuffer b: CMSampleBuffer, of type: SCStreamOutputType) {
        guard type == .screen, let info = (CMSampleBufferGetSampleAttachmentsArray(b, createIfNecessary: false) as? [[SCStreamFrameInfo: Any]])?.first,
              let raw = info[.status] as? Int, SCFrameStatus(rawValue: raw) == .complete, let p = CMSampleBufferGetImageBuffer(b) else { return }
        lock.lock(); if stream === s { frame = p }; lock.unlock()
    }
    func stream(_ s: SCStream, didStopWithError error: Error) {
        lock.lock(); let mine = stream === s; if mine { _ = take() }; lock.unlock()
        // Ended from the purple sign: that is a clear "stop looking", so the task ends too.
        if mine, (error as NSError).code == SCStreamError.Code.userStopped.rawValue { locked { on = false }; Out.event("watch_ended") }
    }
}

/// The keys that open Asku. An ordinary global shortcut goes to whichever app asked for it first; the person chose these keys
/// for Asku, so they are taken before other apps see them. It runs on a thread of its own, so typing never waits for other work.
final class Shortcut: @unchecked Sendable {
    static let shared = Shortcut()
    private var tap: CFMachPort?, held: [(name: String, code: CGKeyCode, flags: CGEventFlags)] = []
    private let lock = NSLock()
    private var wanted: [(name: String, code: CGKeyCode, flags: CGEventFlags)] { get { lock.withLock { held } } set { lock.withLock { held = newValue } } }
    private static let all: CGEventFlags = [.maskCommand, .maskControl, .maskAlternate, .maskShift]

    /// False when the keys are not known here or the permission is missing; the app then uses an ordinary shortcut.
    func set(_ keys: String, quit: String) -> Bool {
        wanted = []
        guard let open = Shortcut.read(keys), AXIsProcessTrusted() else { return false }
        let close = Shortcut.read(quit).map { [(name: "quit", code: $0.0, flags: $0.1)] } ?? []
        if tap == nil {
            let mask = CGEventMask(1 << CGEventType.keyDown.rawValue) | CGEventMask(1 << CGEventType.keyUp.rawValue)
            tap = CGEvent.tapCreate(tap: .cghidEventTap, place: .headInsertEventTap, options: .defaultTap, eventsOfInterest: mask, callback: { _, type, event, me in
                Unmanaged<Shortcut>.fromOpaque(me!).takeUnretainedValue().saw(type, event) ? nil : Unmanaged.passUnretained(event)
            }, userInfo: Unmanaged.passUnretained(self).toOpaque())
            guard let tap else { return false }
            let thread = Thread { CFRunLoopAddSource(CFRunLoopGetCurrent(), CFMachPortCreateRunLoopSource(nil, tap, 0), .commonModes); CGEvent.tapEnable(tap: tap, enable: true); CFRunLoopRun() }
            thread.qualityOfService = .userInteractive; thread.start()
        }
        wanted = [(name: "open", code: open.0, flags: open.1)] + close
        return true
    }
    private static func read(_ keys: String) -> (CGKeyCode, CGEventFlags)? {
        var parts = keys.lowercased().split(separator: "+").map(String.init), want: CGEventFlags = []
        guard let last = parts.popLast(), let key = Hands.codes[last] else { return nil }
        for p in parts { guard let f = p == "commandorcontrol" ? .maskCommand : Hands.modifiers[p] else { return nil }; want.insert(f) }
        return want.isEmpty ? nil : (key, want)
    }
    private func saw(_ type: CGEventType, _ event: CGEvent) -> Bool {
        if type == .tapDisabledByTimeout || type == .tapDisabledByUserInput { if let tap { CGEvent.tapEnable(tap: tap, enable: true) }; return false }
        let code = event.getIntegerValueField(.keyboardEventKeycode), flags = event.flags.intersection(Shortcut.all)
        guard let hit = wanted.first(where: { Int64($0.code) == code && $0.flags == flags }) else { return false }
        if type == .keyDown, event.getIntegerValueField(.keyboardEventAutorepeat) == 0 { Out.event("shortcut", ["what": hit.name]) }
        return true
    }
}

func rect(_ r: CGRect) -> [Int] { [r.minX, r.minY, r.width, r.height].map { Int($0.rounded()) } }
func display(holding r: CGRect) -> CGRect {
    var ids = [CGDirectDisplayID](repeating: 0, count: 16), n: UInt32 = 0
    CGGetActiveDisplayList(16, &ids, &n)
    let all = ids.prefix(Int(n)).map { CGDisplayBounds($0) }
    func area(_ d: CGRect) -> CGFloat { let i = d.intersection(r); return i.isNull ? 0 : i.width * i.height }
    let best = all.max { area($0) < area($1) } ?? CGDisplayBounds(CGMainDisplayID())
    return area(best) > 0 ? best : CGDisplayBounds(CGMainDisplayID())
}

// MARK: - One window to follow

enum Windows {
    static func list() -> [JSON] { CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [JSON] ?? [] }
    /// One window, also when it is minimized: the lists of windows leave it out then, even when asked for it by its number.
    private static func one(_ id: Int) -> JSON? {
        var v = UnsafeRawPointer(bitPattern: UInt(id)); guard let ids = CFArrayCreate(nil, &v, 1, nil) else { return nil }
        return (CGWindowListCreateDescriptionFromArray(ids) as? [JSON])?.first
    }
    static func owner(_ id: Int) -> pid_t? { one(id)?[kCGWindowOwnerPID as String] as? pid_t }
    private static func frame(_ w: JSON) -> CGRect? { (w[kCGWindowBounds as String] as? NSDictionary).flatMap { CGRect(dictionaryRepresentation: $0) } }

    /// The camera app's window, or one that was found before. Windows come front to back, so what is above it is known too.
    static func find(_ p: JSON) -> JSON {
        let own = Set((p["excludePids"] as? [Int] ?? []).map { pid_t($0) }), title = ProcessInfo.processInfo.environment["ASKU_CAMERA_TITLE"]
        let camera = Set(NSRunningApplication.runningApplications(withBundleIdentifier: "com.apple.PhotoBooth").map(\.processIdentifier))
        var above: [CGRect] = []
        for w in list() where w[kCGWindowLayer as String] as? Int == 0 || p["id"] as? Int == w[kCGWindowNumber as String] as? Int {
            guard let id = w[kCGWindowNumber as String] as? Int, let pid = w[kCGWindowOwnerPID as String] as? pid_t, let r = frame(w), r.width > 60, r.height > 60 else { continue }
            let it = p["id"] as? Int != nil ? p["id"] as? Int == id : title != nil ? w[kCGWindowName as String] as? String == title : camera.contains(pid) && r.width > 250 && r.height > 200
            if it { return ["id": id, "rect": rect(r), "covered": above.contains { let i = $0.intersection(r); return !i.isNull && i.width * i.height > r.width * r.height * 0.3 }] }
            if !own.contains(pid) { above.append(r) }
        }
        // Minimized or on another desktop: it is still there, only not to be seen.
        if let id = p["id"] as? Int, id > 0, let w = one(id), let r = frame(w) { return ["id": id, "rect": rect(r), "covered": true] }
        return [:]
    }

    /// The windows a person sees on the display they work on, front to back, and the room there is for them. Titles are not read.
    static func seen(_ p: JSON) -> JSON {
        let own = Set((p["excludePids"] as? [Int] ?? []).map { pid_t($0) })
        guard let main = NSScreen.screens.first else { return ["windows": [], "area": []] }
        let all: [(pid_t, String, CGRect)] = list().compactMap { w in
            guard w[kCGWindowLayer as String] as? Int == 0, w[kCGWindowAlpha as String] as? Double ?? 1 > 0.1, let pid = w[kCGWindowOwnerPID as String] as? pid_t, !own.contains(pid), let r = frame(w), r.width > 60, r.height > 60 else { return nil }
            return (pid, w[kCGWindowOwnerName as String] as? String ?? "", r)
        }
        let areas = NSScreen.screens.map { s -> CGRect in let v = s.visibleFrame; return CGRect(x: v.minX, y: main.frame.maxY - v.maxY, width: v.width, height: v.height) }
        let front = (try? Front.shared.current())?.processIdentifier, base = all.first { $0.0 == front }?.2 ?? all.first?.2
        let shared = { (a: CGRect, b: CGRect) -> CGFloat in let i = a.intersection(b); return i.isNull ? 0 : i.width * i.height }
        let area = base.flatMap { b in areas.max { shared($0, b) < shared($1, b) } } ?? areas[0]
        return ["windows": all.filter { shared($0.2, area) > 0 }.map { ["pid": Int($0.0), "app": $0.1, "rect": rect($0.2)] as JSON }, "area": rect(area)]
    }
}

/// The longest text a person has open in a window: a note, a document. Never a password box, and nothing comes to the front.
enum Reading {
    static func text(_ p: JSON) throws -> JSON {
        let app: NSRunningApplication
        if let pid = p["pid"] as? Int { guard let named = NSRunningApplication(processIdentifier: pid_t(pid)) else { throw Failure(code: "not_found", message: "That app is not open.") }; app = named } else { app = try Front.shared.current() }
        let ax = AXUIElementCreateApplication(app.processIdentifier); AXUIElementSetMessagingTimeout(ax, 1.5)
        guard let w = ax.element(kAXFocusedWindowAttribute) ?? ax.element(kAXMainWindowAttribute) ?? ax.elements(kAXWindowsAttribute).first else { return ["app": app.localizedName ?? "", "window": "", "text": ""] }
        let most = min(max(p["max"] as? Int ?? 20_000, 200), 60_000), deadline = Date().addingTimeInterval(1.5)
        var queue = [w], best = "", steps = 0
        while !queue.isEmpty, steps < 1500, Date() < deadline {
            let e = queue.removeFirst(); steps += 1
            if e.string(kAXSubroleAttribute) == "AXSecureTextField" { continue }
            if e.string(kAXRoleAttribute) == "AXTextArea" { let t = Tree.text(e.value(kAXValueAttribute)); if t.count > best.count { best = t }; continue }
            queue += e.elements(kAXChildrenAttribute)
        }
        return ["app": app.localizedName ?? "", "window": w.string(kAXTitleAttribute), "text": String(best.prefix(most))]
    }
}

/// Moves the window in front: away, bigger, onto one half, or full screen.
enum Arrange {
    private static var before: [CGWindowID: CGRect] = [:]
    private static func set(_ w: AXUIElement, _ name: String, _ value: CFTypeRef) -> Bool { AXUIElementSetAttributeValue(w, name as CFString, value) == .success }
    private static func frame(_ w: AXUIElement) -> CGRect? { guard let p = point(w.value(kAXPositionAttribute)), let s = size(w.value(kAXSizeAttribute)) else { return nil }; return CGRect(origin: p, size: s) }
    private static func place(_ w: AXUIElement, _ r: CGRect) -> Bool {
        var p = r.origin, s = r.size; guard let pv = AXValueCreate(.cgPoint, &p), let sv = AXValueCreate(.cgSize, &s) else { return false }
        // The size goes first and last: near the edge of a display the first one may be cut short.
        _ = set(w, kAXSizeAttribute, sv); let ok = set(w, kAXPositionAttribute, pv); _ = set(w, kAXSizeAttribute, sv); return ok
    }
    static func window(_ how: String, pid: Int? = nil) throws -> JSON {
        let app = try Front.shared.current(); if let pid, Int(app.processIdentifier) != pid { throw Failure(code: "moved", message: "Another window came to the front, so nothing was moved.") }
        let ax = AXUIElementCreateApplication(app.processIdentifier); AXUIElementSetMessagingTimeout(ax, 1.5)
        let all = ax.value(kAXWindowsAttribute) as? [AXUIElement] ?? []
        if how == "restore", let w = all.first(where: { $0.value(kAXMinimizedAttribute) as? Bool == true }), !all.contains(where: { $0.value(kAXMinimizedAttribute) as? Bool == false }) { _ = set(w, kAXMinimizedAttribute, kCFBooleanFalse); app.activate(); return ["app": app.localizedName ?? ""] }
        guard let raw = ax.value(kAXFocusedWindowAttribute) ?? ax.value(kAXMainWindowAttribute) ?? all.first else { throw Failure(code: "not_found", message: "There is no window in front.") }
        let w = raw as! AXUIElement, done: JSON = ["app": app.localizedName ?? ""], isFull = w.value("AXFullScreen") as? Bool ?? false
        if how == "full" { if isFull || set(w, "AXFullScreen", kCFBooleanTrue) { return done } }
        else if isFull {
            guard set(w, "AXFullScreen", kCFBooleanFalse) else { throw Failure(code: "failed", message: "The window stayed full screen.") }
            if how == "leave" { return done }
            for _ in 0..<30 { usleep(80_000); if w.value("AXFullScreen") as? Bool == false { break } }; usleep(650_000)   // the way out is animated
        } else if how == "leave" { return done }
        if how == "minimize" { guard set(w, kAXMinimizedAttribute, kCFBooleanTrue) else { throw Failure(code: "failed", message: "This window cannot be minimized.") }; return done }
        guard let now = frame(w), let main = NSScreen.screens.first else { throw Failure(code: "failed", message: "The window could not be read.") }
        let area = { (s: NSScreen) -> CGRect in let v = s.visibleFrame; return CGRect(x: v.minX, y: main.frame.maxY - v.maxY, width: v.width, height: v.height) }
        let own = NSScreen.screens.map(area).max { let a = $0.intersection(now), b = $1.intersection(now); return (a.isNull ? 0 : a.width * a.height) < (b.isNull ? 0 : b.width * b.height) } ?? area(main)
        var id: CGWindowID = 0
        for x in Windows.list() where x[kCGWindowOwnerPID as String] as? pid_t == app.processIdentifier && x[kCGWindowLayer as String] as? Int == 0 { id = x[kCGWindowNumber as String] as? CGWindowID ?? 0; break }
        let to: CGRect
        switch how {
        case "maximize", "full": to = own
        case "left": to = CGRect(x: own.minX, y: own.minY, width: own.width / 2, height: own.height)
        case "right": to = CGRect(x: own.midX, y: own.minY, width: own.width / 2, height: own.height)
        case "top": to = CGRect(x: own.minX, y: own.minY, width: own.width, height: own.height / 2)
        case "bottom": to = CGRect(x: own.minX, y: own.midY, width: own.width, height: own.height / 2)
        case "center": to = CGRect(x: own.midX - now.width / 2, y: own.midY - now.height / 2, width: now.width, height: now.height)
        case "smaller": let wide = max(420, now.width * 0.75), high = max(300, now.height * 0.75); to = CGRect(x: now.midX - wide / 2, y: now.midY - high / 2, width: wide, height: high)
        case "restore": to = before[id] ?? own.insetBy(dx: own.width * 0.14, dy: own.height * 0.1)
        default: throw Failure(code: "bad_request", message: "Unknown place for a window.")
        }
        if how != "restore", id != 0, before[id] == nil { before[id] = now } else if how == "restore" { before[id] = nil }
        guard place(w, to.integral) else { throw Failure(code: "failed", message: "This window cannot be moved.") }
        return done
    }
}

// MARK: - Acting

/// `stopped` ends a run, `taken` says it was their own hand: then the pointer is theirs and stays where they have it.
enum Film { nonisolated(unsafe) static var stopped = false, taken = false }
final class Hands {
    let eyes: Eyes
    private let source = CGEventSource(stateID: .privateState)
    init(_ eyes: Eyes) { self.eyes = eyes }

    private func post(_ e: CGEvent?) { e?.setIntegerValueField(.eventSourceUserData, value: ownMark); e?.post(tap: .cghidEventTap) }

    func click(_ p: JSON) throws -> JSON {
        try Allowed.needControl()
        let right = p["button"] as? String == "right", count = p["count"] as? Int ?? 1
        var at = CGPoint(x: p["x"] as? Double ?? 0, y: p["y"] as? Double ?? 0)
        if let id = p["element"] as? Int {
            let item = try eyes.item(id), r = try eyes.place(id)
            at = CGPoint(x: r.midX, y: r.midY)
            if count == 1, act(on: item.ax, role: item.role, right: right) { return ["method": "action", "x": at.x, "y": at.y] }
        } else if p["x"] == nil || p["y"] == nil { throw Failure(code: "bad_request", message: "click needs an element or a point.") }
        if p["element"] == nil { try stay(p["pid"]) }   // a bare point belongs to the app it was seen in
        pointer(at, right: right, count: count, restore: p["restorePointer"] as? Bool ?? true)
        return ["method": "pointer", "x": at.x, "y": at.y]
    }

    private func act(on ax: AXUIElement, role: String, right: Bool) -> Bool {
        let can = ax.actions
        if right { return can.contains(kAXShowMenuAction) && AXUIElementPerformAction(ax, kAXShowMenuAction as CFString) == .success }
        // A text field wants the caret, not a press. Setting focus is enough and keeps the pointer still.
        if ["textfield", "textarea", "password"].contains(role) {
            AXUIElementSetAttributeValue(ax, kAXFocusedAttribute as CFString, kCFBooleanTrue)
            return ax.bool(kAXFocusedAttribute)
        }
        guard ["button", "link", "checkbox", "radio", "popup", "menuitem", "menu", "tab"].contains(role), can.contains(kAXPressAction) else { return false }
        // An app that opens a menu or a dialog while handling the press answers late; the press still went through.
        let r = AXUIElementPerformAction(ax, kAXPressAction as CFString)
        return r == .success || r == .cannotComplete
    }

    func pointer(_ at: CGPoint, right: Bool = false, count: Int = 1, restore: Bool) {
        let before = CGEvent(source: nil)?.location ?? at
        post(CGEvent(mouseEventSource: source, mouseType: .mouseMoved, mouseCursorPosition: at, mouseButton: .left)); usleep(12_000)
        for n in 1...max(1, count) {
            for type in right ? [CGEventType.rightMouseDown, .rightMouseUp] : [.leftMouseDown, .leftMouseUp] {
                let e = CGEvent(mouseEventSource: source, mouseType: type, mouseCursorPosition: at, mouseButton: right ? .right : .left)
                e?.setIntegerValueField(.mouseEventClickState, value: Int64(n)); post(e); usleep(14_000)
            }
        }
        if restore, !right { usleep(25_000); post(CGEvent(mouseEventSource: source, mouseType: .mouseMoved, mouseCursorPosition: before, mouseButton: .left)) }
    }

    func drag(_ p: JSON) throws {
        try Allowed.needControl()
        guard let a = p["fromX"] as? Double, let b = p["fromY"] as? Double, let c = p["toX"] as? Double, let d = p["toY"] as? Double else { throw Failure(code: "bad_request", message: "drag needs two points.") }
        let from = CGPoint(x: a, y: b), to = CGPoint(x: c, y: d)
        func send(_ t: CGEventType, _ at: CGPoint) { post(CGEvent(mouseEventSource: source, mouseType: t, mouseCursorPosition: at, mouseButton: .left)) }
        send(.mouseMoved, from); usleep(20_000); send(.leftMouseDown, from); usleep(60_000)
        for i in 1...16 { let k = Double(i) / 16; send(.leftMouseDragged, CGPoint(x: a + (c - a) * k, y: b + (d - b) * k)); usleep(9_000) }
        usleep(60_000); send(.leftMouseUp, to)
    }

    /// Moves the pointer and leaves it there, for pages that show something under it. Says where it was, so it can go back.
    /// Many places of a video, one after the other: a press on its seek bar, then the picture as soon as it has come and
    /// stays. All of it happens here, so nothing is packed, sent and opened again between two looks.
    func film(_ p: JSON) throws -> JSON {
        try Allowed.needControl()
        if (p["stops"] as? [Any])?.isEmpty == true { return ["count": 0] }   // only asked whether this is known here
        guard let stops = p["stops"] as? [JSON], let y = p["y"] as? Double, let r = p["rect"] as? [Double], r.count == 4, let d = p["display"] as? [Double], d.count == 4, let rest = p["rest"] as? [Double], rest.count == 2 else { throw Failure(code: "bad_request", message: "film needs stops, y, rect, display and rest.") }
        let rect = CGRect(x: r[0], y: r[1], width: r[2], height: r[3]), display = CGRect(x: d[0], y: d[1], width: d[2], height: d[3]), pids = (p["excludePids"] as? [Int] ?? []).map { pid_t($0) }, names = (p["hideApps"] as? [String] ?? []).map { $0.lowercased() }
        let live = Live.shared, before = CGEvent(source: nil)?.location ?? .zero, parked = CGPoint(x: rest[0], y: rest[1])
        func far(_ a: [Int], _ b: [Int]) -> Double { a.count == b.count && !a.isEmpty ? Double(zip(a, b).reduce(0) { $0 + abs($1.0 - $1.1) }) / Double(a.count) : 255 }
        func move(_ to: CGPoint) { post(CGEvent(mouseEventSource: source, mouseType: .mouseMoved, mouseCursorPosition: to, mouseButton: .left)) }
        for _ in 0..<60 where !Film.stopped && live.newest(display, pids, names) == nil { usleep(25_000) }
        if Film.stopped { throw Failure(code: "stopped", message: "Stopped.") }
        guard var last = autoreleasepool(invoking: { live.newest(display, pids, names).map { live.signature(live.part($0, rect, of: display)) } }) else { throw Failure(code: "not_ready", message: "There is no live picture.") }
        defer { if !Film.taken { move(before) } }
        var awake = false
        for (i, stop) in stops.enumerated() {
            if Film.stopped { throw Failure(code: "stopped", message: "Stopped.") }
            try stay(p["pid"])
            if let keys = stop["keys"] as? [String] { for k in keys { try key(["keys": k]); usleep(8_000) } }
            else if let x = stop["x"] as? Double {
                // The bar shows itself only once the pointer is there, and a press before that would play the video.
                let at = CGPoint(x: x, y: y); if !awake { move(CGPoint(x: x - 3, y: y)); usleep(320_000); awake = true }
                move(at); usleep(14_000)
                for t in [CGEventType.leftMouseDown, .leftMouseUp] { let e = CGEvent(mouseEventSource: source, mouseType: t, mouseCursorPosition: at, mouseButton: .left); e?.setIntegerValueField(.mouseEventClickState, value: 1); post(e); usleep(14_000) }
                move(parked)
            }
            // The new picture has to be another one than before, and the same twice. A still scene gets a little less time.
            var now = last, calm = 0, shown: (String, Int, Int)?; let from = Date()
            // Every look has to let go of its frame at once: the stream has only a few, and stands still when they are all held.
            while try autoreleasepool(invoking: { () throws -> Bool in
                usleep(16_000); guard let f = live.newest(display, pids, names) else { throw Failure(code: "blind", message: "The screen can't be seen.") }
                let part = live.part(f, rect, of: display), sign = live.signature(part), moved = far(sign, last) > 3
                calm = far(sign, now) < 1.2 ? calm + 1 : 0; now = sign
                // Black all over is most likely a place that is still loading.
                let black = !sign.isEmpty && sign.sorted()[sign.count * 9 / 10] < 14, spent = -from.timeIntervalSinceNow, enough = (moved && calm >= 2 && !black) || spent > (black ? 1 : moved ? 0.6 : 0.42) || Film.stopped
                if enough { shown = live.jpeg(part, width: 420) }
                return !enough
            }) {}
            last = now
            if let (jpeg, w, h) = shown { Out.event("film", ["n": p["n"] as? Int ?? 0, "i": i, "jpeg": jpeg, "w": w, "h": h, "sign": now]) }
        }
        return ["count": stops.count]
    }
    func hover(_ p: JSON) throws -> JSON {
        try Allowed.needControl()
        guard let x = p["x"] as? Double, let y = p["y"] as? Double else { throw Failure(code: "bad_request", message: "hover needs a point.") }
        let before = CGEvent(source: nil)?.location ?? CGPoint(x: x, y: y)
        post(CGEvent(mouseEventSource: source, mouseType: .mouseMoved, mouseCursorPosition: CGPoint(x: x, y: y), mouseButton: .left))
        return ["x": before.x, "y": before.y]
    }

    func scroll(_ p: JSON) throws {
        try Allowed.needControl()
        let at = CGPoint(x: p["x"] as? Double ?? 0, y: p["y"] as? Double ?? 0), dy = p["dy"] as? Double ?? 0, dx = p["dx"] as? Double ?? 0
        let before = CGEvent(source: nil)?.location ?? at
        post(CGEvent(mouseEventSource: source, mouseType: .mouseMoved, mouseCursorPosition: at, mouseButton: .left)); usleep(10_000)
        let steps = 6
        for _ in 0..<steps {
            post(CGEvent(scrollWheelEvent2Source: source, units: .pixel, wheelCount: 2, wheel1: Int32(-dy * 16 / Double(steps)), wheel2: Int32(-dx * 16 / Double(steps)), wheel3: 0)); usleep(8_000)
        }
        usleep(30_000); post(CGEvent(mouseEventSource: source, mouseType: .mouseMoved, mouseCursorPosition: before, mouseButton: .left))
    }

    func type(_ p: JSON) throws {
        try Allowed.needControl()
        guard let text = p["text"] as? String else { throw Failure(code: "bad_request", message: "type needs text.") }
        try stay(p["pid"])
        let place = try Front.shared.current().processIdentifier
        let app = AXUIElementCreateApplication(place)
        if let id = p["element"] as? Int {
            let item = try eyes.item(id)
            if item.role == "password" { throw Failure(code: "blocked", message: "That is a password field.") }
            if !act(on: item.ax, role: item.role, right: false) { let r = try eyes.place(id); pointer(CGPoint(x: r.midX, y: r.midY), restore: true) }
            usleep(40_000)
        }
        let focus = app.element(kAXFocusedUIElementAttribute)
        if focus?.string(kAXSubroleAttribute) == "AXSecureTextField" || IsSecureEventInputEnabled() { throw Failure(code: "blocked", message: "A password field has the keyboard.") }
        // A page in an ordinary Mac app takes a whole piece of text at once. Where it doesn't, the keys do it.
        if p["whole"] as? Bool == true, let page = focus, page.string(kAXRoleAttribute) == "AXTextArea" {
            let before = page.string(kAXValueAttribute).count
            if AXUIElementSetAttributeValue(page, kAXSelectedTextAttribute as CFString, text as CFString) == .success {
                usleep(8_000)
                if page.string(kAXValueAttribute).count > before { return }
            }
        }
        // One letter to a keystroke, with its real key where there is one: Calculator, games and terminals read only that much.
        // New lines go as Return so editors and forms react.
        // Web editors such as Gmail lose letters when a long text comes too quickly.
        let pause: UInt32 = text.count > 30 ? 4_000 : 1_300
        for (i, line) in text.components(separatedBy: "\n").enumerated() {
            if i > 0 { try stay(Int(place)); press(36, []) ; usleep(12_000) }
            for (n, letter) in line.enumerated() {
                // Whoever goes to another window takes the keyboard with them: not one more letter.
                if n % 6 == 0 { try stay(Int(place)) }
                let units = Array(String(letter).utf16), code = letter == " " ? 49 : Hands.codes[letter.lowercased()] ?? 0
                for down in [true, false] {
                    let e = CGEvent(keyboardEventSource: source, virtualKey: code, keyDown: down)
                    e?.flags = letter.isUppercase ? .maskShift : []; e?.keyboardSetUnicodeString(stringLength: units.count, unicodeString: units); post(e)
                }
                usleep(pause)
            }
        }
        // Keys travel through the window server, a press through accessibility: without this the press could overtake them.
        usleep(60_000)
    }

    static let codes: [String: CGKeyCode] = [
        "a": 0, "s": 1, "d": 2, "f": 3, "h": 4, "g": 5, "z": 6, "x": 7, "c": 8, "v": 9, "b": 11, "q": 12, "w": 13, "e": 14, "r": 15, "y": 16, "t": 17,
        "1": 18, "2": 19, "3": 20, "4": 21, "6": 22, "5": 23, "=": 24, "9": 25, "7": 26, "-": 27, "8": 28, "0": 29, "]": 30, "o": 31, "u": 32, "[": 33,
        "i": 34, "p": 35, "l": 37, "j": 38, "'": 39, "k": 40, ";": 41, "\\": 42, ",": 43, "/": 44, "n": 45, "m": 46, ".": 47, "`": 50,
        "enter": 36, "return": 36, "tab": 48, "space": 49, "backspace": 51, "esc": 53, "escape": 53, "delete": 117, "home": 115, "end": 119,
        "pageup": 116, "pagedown": 121, "left": 123, "right": 124, "down": 125, "up": 126,
        "f1": 122, "f2": 120, "f3": 99, "f4": 118, "f5": 96, "f6": 97, "f7": 98, "f8": 100, "f9": 101, "f10": 109, "f11": 103, "f12": 111,
    ]
    static let modifiers: [String: CGEventFlags] = ["cmd": .maskCommand, "command": .maskCommand, "win": .maskCommand, "ctrl": .maskControl, "control": .maskControl, "alt": .maskAlternate, "option": .maskAlternate, "shift": .maskShift]

    /// Text and keys belong to the app they were meant for. When another one is in front by now, nothing is pressed.
    private func stay(_ pid: Any?) throws {
        // While Asku's own card is the active app, keys would end there and nowhere else. The app behind it gets them.
        if Front.shared.behindOurs(), let app = try? Front.shared.current(), pid == nil || pid as? Int == Int(app.processIdentifier) {
            bring(app); if !hasKeys(app) { throw Failure(code: "failed", message: "\(app.localizedName ?? "The app") did not come to the front, so nothing was typed.") }
        }
        guard let pid = pid as? Int else { return }
        if Int(try Front.shared.current().processIdentifier) != pid { throw Failure(code: "moved", message: "Another window came to the front, so nothing more was typed.") }
    }
    func key(_ p: JSON) throws {
        try Allowed.needControl()
        try stay(p["pid"])
        guard var keys = (p["keys"] as? String)?.lowercased(), !keys.isEmpty else { throw Failure(code: "bad_request", message: "key needs keys.") }
        if keys.hasSuffix("++") { keys = String(keys.dropLast(2)) + "+shift+=" } else if keys == "+" { keys = "shift+=" }
        if let media = Hands.media[keys] { tap(media); return }
        var flags: CGEventFlags = [], code: CGKeyCode?
        for part in keys.split(separator: "+").map({ $0.trimmingCharacters(in: .whitespaces) }) {
            if let m = Hands.modifiers[part] { flags.insert(m) } else if let c = Hands.codes[part] { code = c } else { throw Failure(code: "bad_request", message: "Unknown key \(part).") }
        }
        guard let code else { throw Failure(code: "bad_request", message: "No key in \(keys).") }
        press(code, flags)
        usleep(30_000)
    }
    /// The keys with pictures on them: volume, brightness and playing. They are system events, not letters.
    static let media: [String: Int] = ["volumeup": 0, "volumedown": 1, "brightnessup": 2, "brightnessdown": 3, "mute": 7, "playpause": 16, "nexttrack": 17, "prevtrack": 18]
    private func tap(_ key: Int) {
        for (state, flags) in [(0xa, 0xa00), (0xb, 0xb00)] {
            NSEvent.otherEvent(with: .systemDefined, location: .zero, modifierFlags: NSEvent.ModifierFlags(rawValue: UInt(flags)), timestamp: 0, windowNumber: 0, context: nil, subtype: 8, data1: (key << 16) | (state << 8), data2: -1)?.cgEvent?.post(tap: .cghidEventTap)
            usleep(12_000)
        }
    }
    /// Asks an app to quit the way its own menu does, so it can still ask about unsaved work.
    /// The newest chats in Messages, one line each. It opens behind the other windows and is only read, never changed.
    func messages() throws -> [String] {
        try Allowed.needControl()
        let id = "com.apple.MobileSMS"
        func window() -> AXUIElement? { NSRunningApplication.runningApplications(withBundleIdentifier: id).first.flatMap { AXUIElementCreateApplication($0.processIdentifier).elements(kAXWindowsAttribute).first } }
        if window() == nil {
            guard let url = NSWorkspace.shared.urlForApplication(withBundleIdentifier: id) else { throw Failure(code: "not_found", message: "Messages is not on this Mac.") }
            let how = NSWorkspace.OpenConfiguration(); how.activates = false; how.addsToRecentItems = false
            NSWorkspace.shared.openApplication(at: url, configuration: how)
        }
        func list(_ e: AXUIElement, _ depth: Int) -> AXUIElement? {
            if e.string("AXIdentifier") == "ConversationList" { return e }
            if depth > 12 { return nil }
            for c in e.elements(kAXChildrenAttribute).prefix(12) { if let f = list(c, depth + 1) { return f } }
            return nil
        }
        let end = Date().addingTimeInterval(4)
        while Date() < end {
            if let w = window(), let l = list(w, 0) {
                let rows = l.elements(kAXChildrenAttribute).prefix(12).map { $0.string(kAXDescriptionAttribute) }.filter { !$0.isEmpty }
                if !rows.isEmpty { return Array(rows) }
            }
            usleep(200_000)
        }
        throw Failure(code: "not_found", message: "The list of messages could not be read.")
    }
    func quit(app name: String) throws -> JSON {
        let wanted = name.lowercased(), all = NSWorkspace.shared.runningApplications.filter { $0.activationPolicy == .regular && $0.bundleIdentifier != "com.apple.finder" }
        guard let app = all.first(where: { $0.localizedName?.lowercased() == wanted }) ?? all.first(where: { $0.localizedName.map { wanted.contains($0.lowercased()) || $0.lowercased().contains(wanted) } ?? false }) else { throw Failure(code: "not_found", message: "\(name) is not open.") }
        app.terminate(); return ["app": app.localizedName ?? name]
    }
    private func press(_ code: CGKeyCode, _ flags: CGEventFlags) {
        var f = flags
        if (123...126).contains(code) { f.insert([.maskNumericPad, .maskSecondaryFn]) }
        for down in [true, false] { let e = CGEvent(keyboardEventSource: source, virtualKey: code, keyDown: down); e?.flags = f; post(e); usleep(10_000) }
    }

    func open(app name: String) throws -> JSON {
        let wanted = name.lowercased().replacingOccurrences(of: ".app", with: "").trimmingCharacters(in: .whitespaces)
        guard !wanted.isEmpty else { throw Failure(code: "bad_request", message: "open_app needs a name.") }
        let running = NSWorkspace.shared.runningApplications.filter { $0.activationPolicy == .regular }
        if let app = running.first(where: { $0.localizedName?.lowercased() == wanted }), let url = app.bundleURL {
            return try launch(url)
        }
        // From the start of a word: "code" is not Xcode and "word" is not 1Password.
        let starts = { (title: String) in title.hasPrefix(wanted) || title.contains(" " + wanted) }
        var best: (Int, URL)?
        let home = FileManager.default.homeDirectoryForCurrentUser.path
        for dir in ["/Applications", "/System/Applications", "/System/Applications/Utilities", "/Applications/Utilities", home + "/Applications", "/System/Library/CoreServices"] {
            for f in (try? FileManager.default.contentsOfDirectory(atPath: dir)) ?? [] {
                let path = dir + "/" + f
                var apps = f.hasSuffix(".app") ? [path] : []
                if apps.isEmpty, dir.hasSuffix("/Applications") { apps = ((try? FileManager.default.contentsOfDirectory(atPath: path)) ?? []).filter { $0.hasSuffix(".app") }.map { path + "/" + $0 } }
                for a in apps {
                    let url = URL(fileURLWithPath: a), shown = FileManager.default.displayName(atPath: a).lowercased().replacingOccurrences(of: ".app", with: "")
                    let file = url.deletingPathExtension().lastPathComponent.lowercased()
                    let score = shown == wanted || file == wanted ? 3 : shown.hasPrefix(wanted) || file.hasPrefix(wanted) ? 2 : starts(shown) || starts(file) ? 1 : 0
                    if score > (best?.0 ?? 0) { best = (score, url) }
                }
            }
        }
        // An app by exactly that name comes before an open one that only has it in its name.
        if best?.0 != 3, let url = running.first(where: { $0.localizedName.map { starts($0.lowercased()) } ?? false })?.bundleURL { return try launch(url) }
        guard let url = best?.1 ?? elsewhere(wanted) else { throw Failure(code: "not_found", message: "No app called \(name) on this computer.") }
        return try launch(url)
    }
    /// An app kept outside the usual folders, such as in Downloads or on the Desktop, found by the Mac's own search.
    private func elsewhere(_ wanted: String) -> URL? {
        let plain = wanted.filter { $0.isLetter || $0.isNumber || " -.+&".contains($0) }; guard plain.count > 2 else { return nil }
        let p = Process(), out = Pipe(); p.executableURL = URL(fileURLWithPath: "/usr/bin/mdfind")
        p.arguments = ["kMDItemContentType == 'com.apple.application-bundle' && kMDItemDisplayName == '*\(plain)*'cd"]; p.standardOutput = out; p.standardError = FileHandle.nullDevice
        guard (try? p.run()) != nil else { return nil }
        DispatchQueue.global().asyncAfter(deadline: .now() + 2) { if p.isRunning { p.terminate() } }
        let found = String(decoding: out.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self).split(separator: "\n").map(String.init)
        // Parts of other apps, the trash and what programmers build are not what someone means.
        let mine = found.filter { path in path.hasSuffix(".app") && !["/System/", ".app/", "/.Trash/", "/Library/", "/DerivedData/", "/node_modules/", "/private/"].contains { path.contains($0) } }
        let title = { (path: String) in URL(fileURLWithPath: path).deletingPathExtension().lastPathComponent.lowercased() }
        return (mine.first { title($0) == plain } ?? mine.first { title($0).hasPrefix(plain) } ?? mine.filter { title($0).contains(" " + plain) }.min { $0.count < $1.count }).map { URL(fileURLWithPath: $0) }
    }
    private func launch(_ url: URL) throws -> JSON {
        let done = DispatchSemaphore(value: 0), config = NSWorkspace.OpenConfiguration()
        config.activates = true
        nonisolated(unsafe) var opened: NSRunningApplication?, problem: Error?
        NSWorkspace.shared.openApplication(at: url, configuration: config) { a, e in opened = a; problem = e; done.signal() }
        _ = done.wait(timeout: .now() + 12)
        if let problem { throw Failure(code: "failed", message: problem.localizedDescription) }
        // Ready once it is in front and has a window, or after three seconds.
        if let app = opened {
            let ax = AXUIElementCreateApplication(app.processIdentifier), end = Date().addingTimeInterval(3)
            while Date() < end, !(app.isActive && app.isFinishedLaunching && ax.value(kAXFocusedWindowAttribute) != nil) { usleep(40_000) }
        }
        return ["app": opened?.localizedName ?? url.deletingPathExtension().lastPathComponent]
    }
    static let browsers: Set<String> = ["com.apple.Safari", "com.google.Chrome", "com.brave.Browser", "org.mozilla.firefox", "com.microsoft.edgemac", "company.thebrowser.Browser", "com.operasoftware.Opera", "com.vivaldi.Vivaldi", "org.chromium.Chromium", "com.duckduckgo.macos.browser"]
    /// What the usual browser shows in its own front window while another app is in front. Empty when it isn't open. Nothing moves.
    func page() -> JSON {
        guard let web = URL(string: "https://example.com"), let place = NSWorkspace.shared.urlForApplication(toOpen: web)?.standardizedFileURL,
              let app = NSWorkspace.shared.runningApplications.first(where: { $0.bundleURL?.standardizedFileURL == place }), !app.isHidden else { return [:] }
        let ax = AXUIElementCreateApplication(app.processIdentifier); AXUIElementSetMessagingTimeout(ax, 0.4)
        // A browser behind other windows dozes, and its first answer is often late or empty.
        for wait in [0, 0.05, 0.1, 0.2, 0.3] {
            if wait > 0 { Thread.sleep(forTimeInterval: wait) }
            guard let window = ax.element(kAXFocusedWindowAttribute) ?? ax.element(kAXMainWindowAttribute) else {
                // Full screen or on another desktop it names no window at all. With only one that has a title, that is the one.
                let named = (CGWindowListCopyWindowInfo([.optionAll, .excludeDesktopElements], kCGNullWindowID) as? [JSON] ?? []).filter { $0[kCGWindowOwnerPID as String] as? pid_t == app.processIdentifier && $0[kCGWindowLayer as String] as? Int == 0 }.compactMap { $0[kCGWindowName as String] as? String }.filter { !$0.isEmpty }
                if named.count == 1 { return ["pid": Int(app.processIdentifier), "app": app.localizedName ?? "", "window": named[0]] }
                continue
            }
            AXUIElementSetMessagingTimeout(window, 0.4)
            let title = window.string(kAXTitleAttribute); if !title.isEmpty { return ["pid": Int(app.processIdentifier), "app": app.localizedName ?? "", "window": title] }
        }
        return [:]
    }
    func open(url text: String) throws {
        guard let url = URL(string: text), let scheme = url.scheme?.lowercased(), ["http", "https", "mailto"].contains(scheme) else { throw Failure(code: "bad_request", message: "Only web and mail links can be opened.") }
        // The app that opens it, and what its window showed before: a new title there means that the page is on its way.
        // Whoever is in Safari stays in Safari, also when another browser is the usual one.
        let front = NSWorkspace.shared.frontmostApplication, inFront = url.scheme != "mailto" && Hands.browsers.contains(front?.bundleIdentifier ?? "") ? front?.bundleURL : nil
        let place = inFront ?? NSWorkspace.shared.urlForApplication(toOpen: url)
        let its = { () -> NSRunningApplication? in NSWorkspace.shared.runningApplications.first { $0.bundleURL?.standardizedFileURL == place?.standardizedFileURL && place != nil } }
        let title = { (app: NSRunningApplication) -> String in
            let ax = AXUIElementCreateApplication(app.processIdentifier); AXUIElementSetMessagingTimeout(ax, 0.1)
            return ax.element(kAXFocusedWindowAttribute)?.string(kAXTitleAttribute) ?? ""
        }
        let before = its().map(title) ?? ""
        if let inFront { NSWorkspace.shared.open([url], withApplicationAt: inFront, configuration: NSWorkspace.OpenConfiguration()) { _, problem in if problem != nil { NSWorkspace.shared.open(url) } } }
        else { guard NSWorkspace.shared.open(url) else { throw Failure(code: "failed", message: "That link would not open.") } }
        let end = Date().addingTimeInterval(0.4)
        while Date() < end { usleep(25_000); if let app = its(), app.isActive { let now = title(app); if !now.isEmpty, now != before { break } } }
    }
    func focus(_ pid: pid_t) throws {
        guard let app = NSRunningApplication(processIdentifier: pid) else { throw Failure(code: "not_found", message: "That app is closed.") }
        bring(app)
    }
    /// The app that really has the keyboard. `Front` looks past Asku's own windows, and keys do not.
    private func hasKeys(_ app: NSRunningApplication) -> Bool { NSWorkspace.shared.frontmostApplication?.processIdentifier == app.processIdentifier }
    private func bring(_ app: NSRunningApplication) {
        app.activate(options: [])
        let end = Date().addingTimeInterval(0.5)
        while Date() < end, !hasKeys(app) { usleep(15_000) }
        // macOS may keep the active app where it is when another one only asks. Opening an app that runs brings it forward.
        if !hasKeys(app), let url = app.bundleURL {
            let how = NSWorkspace.OpenConfiguration(); how.activates = true; how.createsNewApplicationInstance = false
            let done = DispatchSemaphore(value: 0); NSWorkspace.shared.openApplication(at: url, configuration: how) { _, _ in done.signal() }
            _ = done.wait(timeout: .now() + 1.5); let until = Date().addingTimeInterval(0.6)
            while Date() < until, !hasKeys(app) { usleep(15_000) }
        }
    }
    func apps() -> [JSON] {
        let front = (try? Front.shared.current().processIdentifier) ?? 0
        return NSWorkspace.shared.runningApplications.filter { $0.activationPolicy == .regular }
            .map { ["name": $0.localizedName ?? "", "pid": Int($0.processIdentifier), "front": $0.processIdentifier == front] }
    }
}

// MARK: - The person's own mouse and keys

final class Watch {
    private var tap: CFMachPort?
    private var lastSent: [String: Date] = [:], trail: (Date, CGPoint)?

    /// Listening only: the tap can never change or hold back what the person does.
    func start() {
        guard tap == nil, AXIsProcessTrusted() else { return }
        let types: [CGEventType] = [.mouseMoved, .leftMouseDown, .rightMouseDown, .leftMouseDragged, .scrollWheel, .keyDown]
        let mask = types.reduce(CGEventMask(0)) { $0 | (1 << $1.rawValue) }
        tap = CGEvent.tapCreate(tap: .cgSessionEventTap, place: .headInsertEventTap, options: .listenOnly, eventsOfInterest: mask, callback: { _, type, event, me in
            Unmanaged<Watch>.fromOpaque(me!).takeUnretainedValue().saw(type, event)
            return Unmanaged.passUnretained(event)
        }, userInfo: Unmanaged.passUnretained(self).toOpaque())
        guard let tap else { return }
        CFRunLoopAddSource(CFRunLoopGetMain(), CFMachPortCreateRunLoopSource(nil, tap, 0), .commonModes)
        CGEvent.tapEnable(tap: tap, enable: true)
    }
    private func saw(_ type: CGEventType, _ event: CGEvent) {
        if type == .tapDisabledByTimeout || type == .tapDisabledByUserInput { if let tap { CGEvent.tapEnable(tap: tap, enable: true) }; return }
        guard event.getIntegerValueField(.eventSourceUserData) != ownMark else { return }
        Teach.shared.saw(type, event)
        switch type {
        case .keyDown:
            if event.getIntegerValueField(.keyboardEventKeycode) == 53 { Out.event("escape") } else { send("key", event.location) }
        case .mouseMoved, .leftMouseDragged:
            // A nudge of the desk is not a takeover: it takes a real movement in a short time.
            let now = Date(), at = event.location
            guard let (since, from) = trail, now.timeIntervalSince(since) < 0.25 else { trail = (now, at); return }
            if hypot(at.x - from.x, at.y - from.y) >= 24 { trail = nil; send("mouse", at) }
        default: send("click", event.location)
        }
    }
    private func send(_ kind: String, _ at: CGPoint) {
        let now = Date()
        if let l = lastSent[kind], now.timeIntervalSince(l) < 0.2 { return }
        lastSent[kind] = now
        Film.taken = true; Film.stopped = true   // whoever uses their mouse or keys ends it at once
        Out.event("user_input", ["kind": kind, "x": Int(at.x), "y": Int(at.y)])
    }
}

// MARK: - Watching the person do a task once

/// While this is on, what the person does themselves is told to the app as `shown` events: the control under each click,
/// what a box holds when they leave it, shortcuts, the app in front and the page a browser is on. Keys are never told one
/// by one, a password box is never read, and nothing is kept here. It turns itself off after six minutes.
final class Teach: @unchecked Sendable {
    static let shared = Teach()
    private struct Box { let ax: AXUIElement, role: String, name: String, secure: Bool, app: String, window: String; var value: String }
    private let queue = DispatchQueue(label: "asku.teach"), lock = NSLock()
    private var on = false, own: pid_t = 0, blocked: [String] = [], reading = false, lastScroll = Date.distantPast
    // From here on, only touched on `queue`.
    private var box: Box?, dirty = false, round = 0, lastURL = ""

    private var state: (on: Bool, own: pid_t, blocked: [String]) { lock.lock(); defer { lock.unlock() }; return (on, own, blocked) }

    /// Waits for its turn, so what the last box held is told before the app hears that the watching has ended.
    func set(_ yes: Bool, own pid: Int, blocked names: [String]) {
        queue.sync {
            if !yes { self.flush() }
            self.lock.lock(); self.on = yes; self.own = pid_t(pid); self.blocked = names.map { $0.lowercased() }.filter { !$0.isEmpty }; self.lock.unlock()
            self.box = nil; self.dirty = false; self.lastURL = ""; self.round += 1
            guard yes else { return }
            // Where they begin: the app that was in front, and the page if it is a browser.
            if let app = try? Front.shared.current(), app.processIdentifier != pid_t(pid) { self.tell("app", ["app": app.localizedName ?? ""]); self.address(app) }
            let mine = self.round
            self.queue.asyncAfter(deadline: .now() + 360) { if self.round == mine, self.state.on { self.flush(); self.lock.lock(); self.on = false; self.lock.unlock() } }
        }
    }

    /// Called from the event tap, which only listens. Nothing here may take long, so the looking happens on `queue`.
    func saw(_ type: CGEventType, _ event: CGEvent) {
        guard state.on else { return }
        switch type {
        case .leftMouseDown, .rightMouseDown:
            let at = event.location, right = type == .rightMouseDown, count = Int(event.getIntegerValueField(.mouseEventClickState))
            queue.async { self.flush(); self.click(at, right: right, count: count) }
        case .scrollWheel:
            let now = Date(), dy = event.getIntegerValueField(.scrollWheelEventDeltaAxis1)
            lock.lock(); let soon = now.timeIntervalSince(lastScroll) < 1; if !soon { lastScroll = now }; lock.unlock()
            if !soon, dy != 0 { queue.async { self.tell("scroll", ["dy": dy > 0 ? -1 : 1]) } }
        case .keyDown:
            guard event.getIntegerValueField(.keyboardEventAutorepeat) == 0 else { return }
            key(CGKeyCode(event.getIntegerValueField(.keyboardEventKeycode)), event.flags)
        default: break
        }
    }
    func front(_ app: NSRunningApplication) {
        guard state.on else { return }
        let name = app.localizedName ?? "", pid = app.processIdentifier
        queue.async { self.flush(); if pid != self.state.own { self.tell("app", ["app": name]); self.later { self.address() } } }
    }

    private static let names: [CGKeyCode: String] = {
        var n: [CGKeyCode: String] = [:]
        for (name, code) in Hands.codes where name != "enter" && name != "esc" { n[code] = name }
        return n
    }()
    private func key(_ code: CGKeyCode, _ flags: CGEventFlags) {
        let cmd = flags.contains(.maskCommand), ctrl = flags.contains(.maskControl)
        // Letters, digits and signs are words. They are never told: what the box holds afterwards is.
        guard let name = Teach.names[code] else { if !cmd, !ctrl { typing() }; return }
        let letter = name.count == 1 || name == "space" || name == "backspace" || name == "delete"
        if !cmd, !ctrl, letter { return typing() }
        if cmd, !ctrl, name == "v" { return typing() }   // pasted words are read from the box like typed ones
        let moves = ["left", "right", "up", "down", "home", "end"].contains(name) && !cmd && !ctrl
        var keys = cmd ? "cmd+" : ""
        if ctrl { keys += "ctrl+" }; if flags.contains(.maskAlternate) { keys += "alt+" }; if flags.contains(.maskShift), cmd || ctrl || !letter { keys += "shift+" }
        keys += name
        queue.async {
            if moves, self.dirty { return }   // moving about inside the words they are typing
            self.flush(); self.tell("key", ["keys": keys])
            if name == "return" { self.later { self.address() } }
        }
    }
    private func typing() {
        if NSWorkspace.shared.frontmostApplication?.processIdentifier == state.own { return }   // words for Asku himself
        queue.async { self.dirty = true; if self.box == nil { self.read() } }
        lock.lock(); let busy = reading; reading = true; lock.unlock()
        if !busy { queue.asyncAfter(deadline: .now() + 0.08) { self.lock.lock(); self.reading = false; self.lock.unlock(); if self.dirty { self.read() } } }
    }
    private func later(_ work: @escaping () -> Void) { let mine = round; queue.asyncAfter(deadline: .now() + 1.5) { if self.round == mine, self.state.on { work() } } }

    private static func label(_ ax: AXUIElement) -> String {
        let own = [kAXTitleAttribute, kAXDescriptionAttribute, kAXPlaceholderValueAttribute, kAXHelpAttribute].map { ax.string($0).trimmingCharacters(in: .whitespacesAndNewlines) }.first { !$0.isEmpty }
        if let own { return String(own.prefix(120)) }
        guard let l = ax.element(kAXTitleUIElementAttribute) else { return "" }
        return String((l.string(kAXValueAttribute).isEmpty ? l.string(kAXTitleAttribute) : l.string(kAXValueAttribute)).prefix(120))
    }
    private static func window(of ax: AXUIElement) -> String { ax.element(kAXWindowAttribute)?.string(kAXTitleAttribute) ?? "" }
    /// What a box holds. A terminal's whole page and the like are not words somebody typed.
    private static func held(_ ax: AXUIElement) -> String { let v = Tree.text(ax.value(kAXValueAttribute)); return v.count > 2000 ? "" : v }

    /// The box the keyboard is in, and what it holds now.
    private func read() {
        guard let app = NSWorkspace.shared.frontmostApplication, app.processIdentifier != state.own else { return }
        let axApp = AXUIElementCreateApplication(app.processIdentifier)
        AXUIElementSetMessagingTimeout(axApp, 0.3)
        guard let f = axApp.element(kAXFocusedUIElementAttribute) else { return }
        if let b = box, CFEqual(b.ax, f) { if !b.secure { let v = Teach.held(f); if !v.isEmpty { box?.value = v } }; return }
        if box != nil { flush(); dirty = true }   // the keyboard moved on without a click or a Tab
        AXUIElementSetMessagingTimeout(f, 0.3)
        let secure = f.string(kAXSubroleAttribute) == "AXSecureTextField", role = secure ? "password" : Tree.roles[f.string(kAXRoleAttribute)] ?? "other"
        // Only a box for words is read. Keys pressed anywhere else are told as "typed", without what.
        let words = role == "textfield" || role == "textarea"
        box = Box(ax: f, role: role, name: Teach.label(f), secure: secure, app: app.localizedName ?? "", window: Teach.window(of: f), value: words ? Teach.held(f) : "")
    }
    /// Tells what the box held when they left it. One more look first: a Return may have emptied it, and then the last look counts.
    private func flush() {
        guard dirty else { box = nil; return }
        dirty = false
        guard var b = box else { return tell("typed", ["role": "other", "name": "", "text": "", "secure": false]) }
        box = nil
        if !b.secure, b.role == "textfield" || b.role == "textarea" { let now = Teach.held(b.ax); if !now.isEmpty { b.value = now } }
        tell("typed", ["role": b.role, "name": b.name, "text": b.secure ? "" : b.value, "secure": b.secure, "app": b.app, "window": b.window])
    }

    private func click(_ at: CGPoint, right: Bool, count: Int) {
        let system = AXUIElementCreateSystemWide()
        AXUIElementSetMessagingTimeout(system, 0.4)
        var out: AXUIElement?, pid: pid_t = 0
        guard AXUIElementCopyElementAtPosition(system, Float(at.x), Float(at.y), &out) == .success, let hit = out else { return tell("click", ["role": "other", "name": "", "right": right, "double": count > 1]) }
        AXUIElementGetPid(hit, &pid)
        guard pid != state.own else { return }
        let app = NSRunningApplication(processIdentifier: pid), what = server.eyes.at(Double(at.x), Double(at.y))
        tell("click", ["role": what["role"] as? String ?? "other", "name": what["name"] as? String ?? "", "secure": what["secure"] as? Bool ?? false, "right": right, "double": count > 1, "app": app?.localizedName ?? "", "window": Teach.window(of: hit)])
        if let app, Teach.browser(app) { later { self.address() } }
    }

    private static func browser(_ app: NSRunningApplication) -> Bool {
        let id = app.bundleIdentifier?.lowercased() ?? ""
        return ["safari", "chrome", "chromium", "brave", "edgemac", "vivaldi", "thebrowser", "opera", "firefox", "zen"].contains(where: id.contains)
    }
    /// The page a browser is on, told when it changes. Safari says it on its window, the others on the page inside.
    private func address(_ of: NSRunningApplication? = nil) {
        guard state.on, let app = of ?? NSWorkspace.shared.frontmostApplication, Teach.browser(app) else { return }
        let ax = AXUIElementCreateApplication(app.processIdentifier)
        AXUIElementSetMessagingTimeout(ax, 0.3)
        guard let w = ax.element(kAXFocusedWindowAttribute) else { return }
        var url = w.string(kAXDocumentAttribute)
        if !url.hasPrefix("http") {
            var queue = [w], head = 0
            let deadline = Date().addingTimeInterval(0.4)
            while head < queue.count, head < 400, Date() < deadline {
                let e = queue[head]; head += 1
                if e.string(kAXRoleAttribute) == "AXWebArea" { url = (e.value(kAXURLAttribute) as? URL)?.absoluteString ?? ""; break }
                queue.append(contentsOf: e.elements(kAXChildrenAttribute).prefix(40))
            }
        }
        guard url.hasPrefix("http"), url != lastURL else { return }
        lastURL = url
        tell("url", ["url": url, "app": app.localizedName ?? ""])
    }

    /// Nothing from Asku's own window or from an app on the list of those he leaves alone is ever told.
    private func tell(_ kind: String, _ fields: JSON) {
        let s = state
        guard s.on else { return }
        var f = fields
        if f["app"] == nil, let app = NSWorkspace.shared.frontmostApplication {
            if app.processIdentifier == s.own { return }
            f["app"] = app.localizedName ?? ""
        }
        let app = (f["app"] as? String ?? "").lowercased()
        if app.isEmpty || s.blocked.contains(where: app.contains) { return }
        f["kind"] = kind
        Out.event("shown", f)
    }
}

// MARK: - Listening

final class Ears {
    private let playing = Playing()
    let second = Second()
    private var engine: AVAudioEngine?, request: SFSpeechAudioBufferRecognitionRequest?, task: SFSpeechRecognitionTask?
    private var recognizer: SFSpeechRecognizer?, turn = 0, quiet: Timer?, lastLevel = Date.distantPast, lastWords = Date.distantPast
    /// `earlier` is what was said before a pause: after one, the recognizer often starts its text again from nothing.
    private var earlier = "", words = "", language = "en-US", hints: [String] = [], file: String?, watch: NSObjectProtocol?
    /// The last moment of sound, given to each new request so a word spoken while it starts is not lost.
    private var recent: [AVAudioPCMBuffer] = []
    private let lock = NSLock()
    private var listening: Bool { engine != nil || file != nil }

    func start(_ locale: String, hints: [String], file path: String? = nil) {
        stop()
        guard Allowed.speech == "granted" else { return Out.event("speech_error", ["code": "permission", "message": "The microphone or speech recognition is off for Asku Pilot."]) }
        let r = SFSpeechRecognizer(locale: Locale(identifier: locale)) ?? SFSpeechRecognizer()
        guard let r, r.isAvailable else { return Out.event("speech_error", ["code": "failed", "message": "Speech recognition is not available for this language."]) }
        recognizer = r; language = locale; self.hints = Array(hints.prefix(100))
        if let path { play(path, r); return }
        // Headphones that come or go stop the audio engine, so listening starts again with the new microphone.
        if watch == nil { watch = NotificationCenter.default.addObserver(forName: .AVAudioEngineConfigurationChange, object: nil, queue: .main) { [weak self] _ in if let self, self.engine != nil { self.start(self.language, hints: self.hints) } } }
        let e = AVAudioEngine(), format = e.inputNode.outputFormat(forBus: 0)
        guard format.sampleRate > 0 else { return Out.event("speech_error", ["code": "failed", "message": "No microphone was found."]) }
        e.inputNode.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self] buffer, _ in self?.feed(buffer) }
        listen(r)
        do { try e.start(); engine = e } catch { Out.event("speech_error", ["code": "failed", "message": error.localizedDescription]); stop() }
    }
    private func feed(_ buffer: AVAudioPCMBuffer) {
        Mic.pass(buffer)   // claps and notes hear the same microphone: Sounds.swift, Notes.swift
        lock.lock()
        request?.append(buffer)
        second.add(buffer)
        recent.append(buffer)
        var kept = recent.reduce(0) { $0 + Double($1.frameLength) / $1.format.sampleRate }
        while kept > 0.7, let first = recent.first { kept -= Double(first.frameLength) / first.format.sampleRate; recent.removeFirst() }
        lock.unlock()
        level(buffer)
    }
    private func listen(_ r: SFSpeechRecognizer) {
        turn += 1; words = ""
        let mine = turn, q = SFSpeechAudioBufferRecognitionRequest()
        q.shouldReportPartialResults = true
        q.taskHint = .dictation
        q.contextualStrings = hints
        // Speech stays on this Mac whenever the language allows it.
        q.requiresOnDeviceRecognition = r.supportsOnDeviceRecognition
        lock.lock(); for b in recent { q.append(b) }; request = q; lock.unlock()
        task = r.recognitionTask(with: q) { [weak self] result, error in
            DispatchQueue.main.async {
                guard let self, self.turn == mine else { return }
                if let t = result?.bestTranscription.formattedString, !t.isEmpty, t != self.words { self.heard(t) }
                if result?.isFinal == true || error != nil { self.again(after: error != nil && self.words.isEmpty ? 0.4 : 0) }
            }
        }
    }
    private var said: String { [earlier, words].filter { !$0.isEmpty }.joined(separator: " ") }
    /// "make two twenty" turning into "make 220" is the same words, tidied. "make a poster" turning into "a blue one" is not.
    static func anew(_ before: [String], _ now: [String], paused: Bool) -> Bool {
        guard !before.isEmpty, before.first != now.first || now.count * 2 < before.count else { return false }
        let shared = Set(now).intersection(before).count
        return paused ? shared * 2 <= now.count || now.count * 2 < before.count : before.count >= 2 && now.count * 2 <= before.count && shared * 2 <= now.count
    }
    private func heard(_ t: String) {
        // After a pause the recognizer begins its text anew. Fewer words than before are then the next part of the sentence, not a
        // correction, and what came before is kept.
        let before = words.lowercased().split(separator: " "), now = t.lowercased().split(separator: " ")
        let paused = Date().timeIntervalSince(lastWords) > 0.9
        if Ears.anew(before.map(String.init), now.map(String.init), paused: paused) { earlier = said }
        words = t; lastWords = Date(); second.began()
        Out.event("speech", ["text": said, "final": false, "playing": playing.now()])
        quiet?.invalidate()
        // The app decides sooner from the words themselves (speech_next). This is only the longest anyone waits.
        quiet = Timer.scheduledTimer(withTimeInterval: 8, repeats: false) { [weak self] _ in self?.next(tell: true) }
    }
    /// The recognizer ended by itself, at a silence or after its own time limit. What was said so far is kept.
    private func again(after rest: TimeInterval) {
        earlier = said; words = ""
        task?.cancel()
        guard listening, let r = recognizer else { return }
        // Silence ends a request with an error too. A short rest keeps that from turning into a loop.
        turn += 1; let mine = turn
        if rest == 0 { listen(r) } else { DispatchQueue.main.asyncAfter(deadline: .now() + rest) { [weak self] in if let self, self.turn == mine, self.listening { self.listen(r) } } }
    }
    /// What was said so far, read once more by Whisper.
    func check(_ done: @escaping (JSON?) -> Void) { second.check(language: String(language.prefix(2)), hints: hints, done) }
    /// Names that are on the screen now. While nobody is speaking, listening goes on with them at once.
    func expect(_ list: [String]) {
        let new = Array(list.prefix(100)); guard new != hints else { return }; hints = new
        guard listening, said.isEmpty, let r = recognizer else { return }
        request?.endAudio(); task?.cancel(); listen(r)
    }
    /// The sentence is over: the next one starts clean.
    func next(tell: Bool) {
        quiet?.invalidate(); quiet = nil
        if tell, !said.isEmpty { Out.event("speech", ["text": said, "final": true, "playing": playing.now()]) }
        earlier = ""; words = ""; second.clear()
        lock.lock(); recent.removeAll(); lock.unlock()
        request?.endAudio(); task?.cancel()
        if listening, let r = recognizer { listen(r) }
    }
    func stop() {
        quiet?.invalidate(); quiet = nil; turn += 1; file = nil; earlier = ""; words = ""; second.clear()
        engine?.inputNode.removeTap(onBus: 0); engine?.stop(); engine = nil
        lock.lock(); request?.endAudio(); request = nil; recent.removeAll(); lock.unlock()
        task?.cancel(); task = nil
    }
    /// A recording instead of the microphone, at the speed of speech, so listening can be tested without anyone talking.
    private func play(_ path: String, _ r: SFSpeechRecognizer) {
        guard let f = try? AVAudioFile(forReading: URL(fileURLWithPath: path)) else { return Out.event("speech_error", ["code": "failed", "message": "That recording can't be read."]) }
        file = path; listen(r)
        Thread.detachNewThread { [weak self] in
            let size: AVAudioFrameCount = 1024, step = Double(size) / f.processingFormat.sampleRate
            while let self, self.file == path, let b = AVAudioPCMBuffer(pcmFormat: f.processingFormat, frameCapacity: size), (try? f.read(into: b, frameCount: size)) != nil, b.frameLength > 0 { self.feed(b); Thread.sleep(forTimeInterval: step) }
        }
    }
    private func level(_ b: AVAudioPCMBuffer) {
        guard Date().timeIntervalSince(lastLevel) > 0.09, let d = b.floatChannelData?[0], b.frameLength > 0 else { return }
        lastLevel = Date()
        var sum: Float = 0
        for i in 0..<Int(b.frameLength) { sum += d[i] * d[i] }
        let db = 20 * log10(max(1e-6, (sum / Float(b.frameLength)).squareRoot()))
        Out.event("speech_level", ["level": Double(max(0, min(1, (db + 55) / 45)))])
    }
}

// MARK: - Requests

final class Server {
    let eyes = Eyes(), watch = Watch(), ears = Ears()
    lazy var hands = Hands(eyes)
    private let work = DispatchQueue(label: "asku.work", qos: .userInteractive)

    func start() {
        Front.shared.start(); watch.start()
        Thread.detachNewThread {
            while let line = readLine(strippingNewline: true) { if !line.isEmpty { self.take(line) } }
            _ = Notes.shared.stop()
            exit(0)   // the app is gone
        }
    }
    private func take(_ line: String) {
        guard let r = try? JSONSerialization.jsonObject(with: Data(line.utf8)) as? JSON, let id = r["id"] as? Int, let method = r["method"] as? String else {
            return Out.line(["id": 0, "error": ["code": "bad_request", "message": "Not a request."]])
        }
        let p = r["params"] as? JSON ?? [:]
        switch method {
        case "ping": Out.line(["id": id, "result": ["version": helperVersion, "platform": "mac"]])
        case "speech_start": if let folder = p["ears"] as? String { ears.second.open(folder) }; DispatchQueue.main.async { self.ears.start(p["locale"] as? String ?? "en-US", hints: p["hints"] as? [String] ?? [], file: p["file"] as? String) }; Out.line(["id": id, "result": [:] as JSON])
        case "speech_next": DispatchQueue.main.async { self.ears.next(tell: false) }; Out.line(["id": id, "result": [:] as JSON])
        case "speech_check": DispatchQueue.main.async { self.ears.check { r in
            if let r { Out.line(["id": id, "result": ["text": r["text"] ?? "", "silence": r["silence"] ?? 1, "ms": r["ms"] ?? 0] as JSON]) } else { Out.line(["id": id, "error": ["code": "failed", "message": "Not read a second time."]]) }
        } }
        case "speech_hints": let list = p["hints"] as? [String] ?? []; DispatchQueue.main.async { self.ears.expect(list) }; Out.line(["id": id, "result": [:] as JSON])
        // Set back here, in the order the lines come in: a stop while the run still waits its turn has to count.
        case "film": Film.stopped = false; Film.taken = false; work.async { self.answer(id, method, p) }
        case "film_stop": Film.stopped = true; Out.line(["id": id, "result": [:] as JSON])
        case "speech_stop": DispatchQueue.main.async { self.ears.stop(); self.ears.second.close() }; Out.line(["id": id, "result": [:] as JSON])
        // Notes start and stop beside whatever task is running, never behind it.
        case "notes_start": DispatchQueue.global(qos: .userInitiated).async { self.reply(id) { try Notes.shared.start(language: p["language"] as? String ?? "en-US", hints: p["hints"] as? [String] ?? [], own: p["own"] as? Int ?? 0, pid: p["pid"] as? Int ?? 0) } }
        case "notes_stop": DispatchQueue.global(qos: .userInitiated).async { self.reply(id) { Notes.shared.stop() } }
        default: work.async { self.answer(id, method, p) }
        }
    }
    private func answer(_ id: Int, _ method: String, _ p: JSON) { reply(id) { try self.run(method, p) } }
    private func reply(_ id: Int, _ work: () throws -> JSON) {
        do { Out.line(["id": id, "result": try work()]) }
        catch let f as Failure { Out.line(["id": id, "error": ["code": f.code, "message": f.message]]) }
        catch { Out.line(["id": id, "error": ["code": "failed", "message": error.localizedDescription]]) }
    }
    private func run(_ method: String, _ p: JSON) throws -> JSON {
        switch method {
        case "permissions":
            if let what = p["request"] as? String { try Allowed.ask(what) }
            DispatchQueue.main.async { self.watch.start() }   // the person may have just allowed it
            return Allowed.all()
        case "window": return Windows.find(p)
        case "windows": return Windows.seen(p)
        case "read_text": try Allowed.needControl(); return try Reading.text(p)
        case "arrange": try Allowed.needControl(); return try Arrange.window(p["how"] as? String ?? "", pid: p["pid"] as? Int)
        case "close_window":
            // Only ever used for the camera app that Asku opened, which has nothing to save. It may be minimized.
            if let id = p["id"] as? Int, let pid = Windows.owner(id) { NSRunningApplication(processIdentifier: pid)?.terminate() }
            return [:]
        case "wake": if AXIsProcessTrusted(), let app = try? Front.shared.current() { Front.shared.wake(app, AXUIElementCreateApplication(app.processIdentifier)) }; return [:]
        case "shortcut": return ["on": Shortcut.shared.set(p["keys"] as? String ?? "", quit: p["quit"] as? String ?? "")]
        case "watch": Live.shared.watch(p["on"] as? Bool ?? false); return [:]
        case "teach":
            let on = p["on"] as? Bool ?? false
            if on { try Allowed.needControl(); DispatchQueue.main.async { self.watch.start() } }
            Teach.shared.set(on, own: p["own"] as? Int ?? 0, blocked: p["blocked"] as? [String] ?? [])
            return ["on": on]
        case "snapshot": return try eyes.snapshot(p)
        case "prompt": return try eyes.prompt(p)
        case "element_at": try Allowed.needControl(); return eyes.at(p["x"] as? Double ?? 0, p["y"] as? Double ?? 0)
        case "click": return try hands.click(p)
        case "drag": try hands.drag(p); return [:]
        case "film": return try hands.film(p)
        case "hover": return try hands.hover(p)
        case "scroll": try hands.scroll(p); return [:]
        case "type": try hands.type(p); return [:]
        case "key": try hands.key(p); return [:]
        case "open_app": return try hands.open(app: p["name"] as? String ?? "")
        case "open_url": try hands.open(url: p["url"] as? String ?? ""); return [:]
        case "apps": return ["apps": hands.apps()]
        case "browser_page": return hands.page()
        case "video": return try VideoMaker.make(p)
        case "video_about": return try VideoMaker.about(p["file"] as? String ?? "")
        case "messages": return ["rows": try hands.messages()]
        case "quit_app": return try hands.quit(app: p["name"] as? String ?? "")
        case "clear_notices": try Allowed.needControl(); return Notices.clear(look: p["look"] as? Bool ?? false)
        case "sound_watch": return SoundWatch.shared.set(p["on"] as? Bool ?? false)
        case "sound_selftest": return SoundTest.run()
        case "notes_probe": return try Notes.shared.probe(own: p["own"] as? Int ?? 0)
        case "focus": try hands.focus(pid_t(p["pid"] as? Int ?? 0)); return [:]
        default: throw Failure(code: "bad_request", message: "Unknown method \(method).")
        }
    }
}

setvbuf(stdout, nil, _IONBF, 0)
let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let server = Server()
server.start()
app.run()
