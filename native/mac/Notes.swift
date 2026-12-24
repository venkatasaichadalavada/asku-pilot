// Notes of a call or of anything playing: the sound this Mac plays (the others) and the microphone (the person) are turned
// into text on this Mac, as it is said. Only text leaves this file, as `notes` events; no sound is kept anywhere.

import AVFoundation
import ScreenCaptureKit
import Speech

/// Turns one stream of sound into text for hours on end. A recognition request does not live that long, so the sound is
/// cut into pieces at pauses, and before the system's own time limit, and each piece is reported under its own start time.
final class Scribe: @unchecked Sendable {
    private final class Piece { var words = "", at = 0.0, closed = false, born = Date(), lastWords = Date.distantPast, ending: Date?; var request: SFSpeechAudioBufferRecognitionRequest?; var task: SFSpeechRecognitionTask? }
    let who: String
    private let recognizer: SFSpeechRecognizer, hints: [String], lock = NSLock()
    private var piece: Piece?, leaving: [Piece] = [], running = false, format: AVAudioFormat?, lastAt = 0.0, retry = 0
    /// The last moment of sound, given to a new request so a word spoken while it starts is not lost.
    private var recent: [AVAudioPCMBuffer] = []

    init(who: String, recognizer: SFSpeechRecognizer, hints: [String]) { self.who = who; self.recognizer = recognizer; self.hints = hints }

    // Everything below runs on the main thread, except `feed`.

    func start() { running = true; open(replay: false) }
    func stop() {
        running = false; retry += 1
        for p in leaving + [piece].compactMap({ $0 }) { close(p, cancel: true) }
        leaving = []; piece = nil
        lock.lock(); recent.removeAll(); format = nil; lock.unlock()
    }
    /// From any thread. Sound in another shape (another microphone) starts a new piece.
    func feed(_ b: AVAudioPCMBuffer) {
        lock.lock()
        if let f = format, f != b.format { format = nil; lock.unlock(); DispatchQueue.main.async { [weak self] in self?.cut(replay: false) }; return }
        format = b.format
        piece?.request?.append(b)
        recent.append(b)
        var kept = recent.reduce(0) { $0 + Double($1.frameLength) / $1.format.sampleRate }
        while kept > 0.7, let first = recent.first { kept -= Double(first.frameLength) / first.format.sampleRate; recent.removeFirst() }
        lock.unlock()
    }
    /// Four times a second: a sentence that has ended is closed, and a request never grows older than the system allows.
    func tick() {
        guard running, let p = piece else { return }
        let now = Date(), quiet = now.timeIntervalSince(p.lastWords), age = now.timeIntervalSince(p.born)
        if !p.words.isEmpty, quiet > 1.6 { cut(replay: false) }
        else if age > 50, p.words.isEmpty || quiet > 0.5 || age > 58 { cut(replay: p.words.isEmpty) }
        // A piece that was asked to end and never said so is closed with what it has.
        for old in leaving where now.timeIntervalSince(old.ending ?? now) > 3 { close(old, cancel: true) }
        leaving.removeAll { $0.closed }
    }
    /// The piece in use gets no more sound and may still finish its words. The next one starts at once.
    private func cut(replay: Bool) {
        guard running else { return }
        // The new piece is in place before the old one is told that no more sound comes, so nothing lands in between.
        let old = piece
        open(replay: replay)
        if let p = old { p.ending = Date(); p.request?.endAudio(); if p.words.isEmpty { close(p, cancel: true) } else { leaving.append(p) } }
    }
    private func stamp() -> Double { let now = (Date().timeIntervalSince1970 * 1000).rounded(); lastAt = max(now, lastAt + 1); return lastAt }
    private func open(replay: Bool) {
        let p = Piece(), q = SFSpeechAudioBufferRecognitionRequest()
        q.shouldReportPartialResults = true; q.taskHint = .dictation; q.contextualStrings = hints
        // Never anywhere but on this Mac: a call is not sent to a speech service.
        q.requiresOnDeviceRecognition = true
        if #available(macOS 13, *) { q.addsPunctuation = true }
        p.request = q; p.at = stamp()
        lock.lock(); if replay { for b in recent where b.format == format { q.append(b) } }; piece = p; lock.unlock()
        p.task = recognizer.recognitionTask(with: q) { [weak self] result, error in
            let text = result?.bestTranscription.formattedString ?? "", done = result?.isFinal == true || error != nil
            DispatchQueue.main.async { self?.heard(p, text, done: done, failed: error != nil) }
        }
    }
    private func heard(_ p: Piece, _ text: String, done: Bool, failed: Bool) {
        guard !p.closed else { return }
        if !text.isEmpty, text != p.words {
            // After a pause the recognizer may begin its text anew. What stood there before is then a sentence of its own.
            let before = p.words.lowercased().split(separator: " ").map(String.init), now = text.lowercased().split(separator: " ").map(String.init)
            if Ears.anew(before, now, paused: Date().timeIntervalSince(p.lastWords) > 0.9) { tell(p, final: true); p.at = stamp() }
            p.words = text; p.lastWords = Date()
            if !done { tell(p, final: false) }
        }
        guard done else { return }
        let current = p === piece, empty = p.words.isEmpty
        close(p, cancel: false)
        leaving.removeAll { $0 === p }
        guard current, running else { return }
        // Silence ends a request with an error too. A short rest keeps that from turning into a loop.
        piece = nil; retry += 1; let mine = retry
        DispatchQueue.main.asyncAfter(deadline: .now() + (failed && empty ? 0.4 : 0)) { [weak self] in if let self, self.running, self.retry == mine, self.piece == nil { self.open(replay: false) } }
    }
    private func tell(_ p: Piece, final: Bool) {
        guard !p.words.isEmpty else { return }
        Out.event("notes", ["who": who, "text": p.words, "final": final, "at": p.at])
        if final { p.words = "" }
    }
    private func close(_ p: Piece, cancel: Bool) {
        guard !p.closed else { return }
        tell(p, final: true); p.closed = true
        if cancel { p.request?.endAudio(); p.task?.cancel() }
        p.request = nil; p.task = nil
    }
}

/// The sound this Mac plays, through ScreenCaptureKit. It needs the Screen Recording permission the app already has, and
/// macOS shows its sign in the menu bar for as long as it runs. The picture is as small as the system allows and is thrown away.
final class Played: NSObject, SCStreamOutput, SCStreamDelegate, @unchecked Sendable {
    private let queue = DispatchQueue(label: "asku.notes.sound"), hear: (AVAudioPCMBuffer) -> Void, ended: (Bool) -> Void
    private var stream: SCStream?
    private let lock = NSLock()
    init(hear: @escaping (AVAudioPCMBuffer) -> Void, ended: @escaping (Bool) -> Void) { self.hear = hear; self.ended = ended }

    func start(own: pid_t) async throws {
        let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: false)
        guard let display = content.displays.first else { throw Failure(code: "failed", message: "No display was found.") }
        // Asku's own sounds are not part of the call: his app and its helper programs are left out.
        let bundle = NSRunningApplication(processIdentifier: own)?.bundleIdentifier ?? ""
        let mine = content.applications.filter { $0.processID == own || (!bundle.isEmpty && $0.bundleIdentifier.hasPrefix(bundle)) }
        let c = SCStreamConfiguration()
        c.capturesAudio = true; c.excludesCurrentProcessAudio = true; c.sampleRate = 48_000; c.channelCount = 1
        c.width = 2; c.height = 2; c.minimumFrameInterval = CMTime(value: 10, timescale: 1); c.showsCursor = false
        let s = SCStream(filter: SCContentFilter(display: display, excludingApplications: mine, exceptingWindows: []), configuration: c, delegate: self)
        try s.addStreamOutput(self, type: .audio, sampleHandlerQueue: queue)
        try s.addStreamOutput(self, type: .screen, sampleHandlerQueue: queue)   // without it the system complains about every frame
        try await s.startCapture()
        lock.withLock { stream = s }
    }
    func stop() { lock.lock(); let s = stream; stream = nil; lock.unlock(); if let s { Task.detached { try? await s.stopCapture() } } }

    func stream(_ s: SCStream, didOutputSampleBuffer b: CMSampleBuffer, of type: SCStreamOutputType) {
        guard type == .audio, b.isValid, let pcm = Played.pcm(b) else { return }
        hear(pcm)
    }
    func stream(_ s: SCStream, didStopWithError error: Error) {
        lock.lock(); let mine = stream === s; if mine { stream = nil }; lock.unlock()
        if mine { ended((error as NSError).code == SCStreamError.Code.userStopped.rawValue) }
    }
    /// A copy that outlives the sample buffer, in the plain shape speech recognition takes.
    static func pcm(_ b: CMSampleBuffer) -> AVAudioPCMBuffer? {
        guard let d = b.formatDescription?.audioStreamBasicDescription, d.mFormatID == kAudioFormatLinearPCM, d.mFormatFlags & kAudioFormatFlagIsFloat != 0, d.mBitsPerChannel == 32,
              let format = AVAudioFormat(standardFormatWithSampleRate: d.mSampleRate, channels: 1) else { return nil }
        let frames = CMSampleBufferGetNumSamples(b)
        guard frames > 0, let out = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(frames)), let to = out.floatChannelData?[0] else { return nil }
        let interleaved = d.mFormatFlags & kAudioFormatFlagIsNonInterleaved == 0, channels = Int(d.mChannelsPerFrame)
        let ok: Bool? = try? b.withAudioBufferList { list, _ in
            guard let first = list.first, let from = first.mData?.assumingMemoryBound(to: Float.self) else { return false }
            let have = Int(first.mDataByteSize) / MemoryLayout<Float>.size
            if interleaved, channels > 1 { guard have >= frames * channels else { return false }; for i in 0..<frames { to[i] = from[i * channels] } }
            else { guard have >= frames else { return false }; memcpy(to, from, frames * MemoryLayout<Float>.size) }
            return true
        }
        guard ok == true else { return nil }
        out.frameLength = AVAudioFrameCount(frames)
        return out
    }
}

/// `notes_start` and `notes_stop`. One at a time; ends by itself after a little over three hours, and when the helper goes.
final class Notes: @unchecked Sendable {
    static let shared = Notes()
    private let lock = NSLock()
    private var them: Scribe?, me: Scribe?, played: Played?, engine: AVAudioEngine?, timer: Timer?, starting = false, since = Date(), level: Float = -120, levelAt = Date.distantPast
    var on: Bool { lock.lock(); defer { lock.unlock() }; return them != nil }
    /// The computer is playing something clearly audible right now. Only known while notes are taken.
    var loud: Bool { lock.lock(); defer { lock.unlock() }; return Date().timeIntervalSince(levelAt) < 0.4 && level > -40 }

    /// Runs off the main thread and waits for the capture to start, so the answer says whether he is really listening.
    func start(language: String, hints: [String], own: Int, pid: Int) throws -> JSON {
        lock.lock()
        if them != nil || starting { lock.unlock(); throw Failure(code: "busy", message: "Notes are already being taken.") }
        starting = true; lock.unlock()
        defer { lock.lock(); starting = false; lock.unlock() }
        guard CGPreflightScreenCaptureAccess() else { throw Failure(code: "permission", message: "Screen recording is off for Asku Pilot. It is what lets him hear the sound of a call.") }
        guard SFSpeechRecognizer.authorizationStatus() == .authorized else { throw Failure(code: "permission_speech", message: "Speech recognition is off for Asku Pilot.") }
        guard let r = SFSpeechRecognizer(locale: Locale(identifier: language)), let r2 = SFSpeechRecognizer(locale: Locale(identifier: language)) else { throw Failure(code: "language", message: "This Mac has no speech recognition for that language.") }
        guard r.supportsOnDeviceRecognition else { throw Failure(code: "language", message: "This Mac can't turn that language into text by itself yet. Turn on Dictation for it in System Settings, under Keyboard, and try again once it has downloaded.") }
        guard r.isAvailable else { throw Failure(code: "failed", message: "Speech recognition is not available right now.") }
        let mic = AVCaptureDevice.authorizationStatus(for: .audio) == .authorized
        let a = Scribe(who: "them", recognizer: r, hints: hints), b = mic ? Scribe(who: "me", recognizer: r2, hints: hints) : nil
        let p = Played(hear: { [weak self] buffer in self?.theirs(buffer) }, ended: { [weak self] person in self?.end(why: person ? "person" : "failed") })
        let done = DispatchSemaphore(value: 0); var problem: Error?
        Task.detached { do { try await p.start(own: pid_t(own)) } catch { problem = error }; done.signal() }
        if done.wait(timeout: .now() + 12) == .timedOut { p.stop(); throw Failure(code: "failed", message: "The sound of this Mac could not be opened in time.") }
        if let problem { throw (problem as? Failure) ?? Failure(code: (problem as NSError).code == SCStreamError.Code.userDeclined.rawValue ? "permission" : "failed", message: (problem as NSError).code == SCStreamError.Code.userDeclined.rawValue ? "Screen recording is off for Asku Pilot. It is what lets him hear the sound of a call." : "The sound of this Mac could not be opened: \(problem.localizedDescription)") }
        lock.lock(); them = a; me = b; played = p; since = Date(); lock.unlock()
        DispatchQueue.main.sync {
            a.start(); b?.start()
            timer = Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { [weak self] _ in self?.tick() }
        }
        // The call's own window, so the app can tell when it closes.
        let window = pid == 0 ? nil : Windows.list().first { $0[kCGWindowLayer as String] as? Int == 0 && $0[kCGWindowOwnerPID as String] as? Int == pid }?[kCGWindowNumber as String] as? Int
        return ["on": true, "mic": mic].merging(window.map { ["window": $0] } ?? [:]) { a, _ in a }
    }
    func stop() -> JSON { let was = on; end(why: nil); return ["on": false, "was": was] }
    /// For checking a machine: opens the sound this Mac plays for two seconds and counts what arrives. Nothing is turned into text.
    func probe(own: Int) throws -> JSON {
        guard CGPreflightScreenCaptureAccess() else { throw Failure(code: "permission", message: "Screen recording is off for Asku Pilot.") }
        guard !on else { throw Failure(code: "busy", message: "Notes are already being taken.") }
        let count = NSLock(); var buffers = 0, rate = 0.0, peak: Float = 0
        let p = Played(hear: { b in count.lock(); buffers += 1; rate = b.format.sampleRate; if let d = b.floatChannelData?[0] { for i in 0..<Int(b.frameLength) { peak = max(peak, abs(d[i])) } }; count.unlock() }, ended: { _ in })
        let done = DispatchSemaphore(value: 0); var problem: Error?
        Task.detached { do { try await p.start(own: pid_t(own)) } catch { problem = error }; done.signal() }
        if done.wait(timeout: .now() + 12) == .timedOut { p.stop(); throw Failure(code: "failed", message: "The sound of this Mac could not be opened in time.") }
        if let problem { throw (problem as? Failure) ?? Failure(code: "failed", message: problem.localizedDescription) }
        Thread.sleep(forTimeInterval: 2); p.stop()
        count.lock(); defer { count.unlock() }
        return ["buffers": buffers, "rate": rate, "silent": peak < 0.0005]
    }

    /// Also reached when the capture ends by itself: from the system's sign in the menu bar, or with an error.
    private func end(why: String?) {
        lock.lock(); let a = them, b = me, p = played; them = nil; me = nil; played = nil; lock.unlock()
        guard a != nil || p != nil else { return }
        p?.stop()
        let close = { [self] in
            timer?.invalidate(); timer = nil
            engine?.inputNode.removeTap(onBus: 0); engine?.stop(); engine = nil
            a?.stop(); b?.stop()
            if let why { Out.event("notes_ended", ["why": why]) }
        }
        if Thread.isMainThread { close() } else { DispatchQueue.main.sync(execute: close) }
    }
    private func tick() {
        lock.lock(); let a = them, b = me, began = since; lock.unlock()
        guard let a else { return }
        a.tick(); b?.tick()
        if Date().timeIntervalSince(began) > 3 * 3600 + 300 { return end(why: "time") }
        // The microphone is `Ears`'s when it is open for listening. Otherwise notes open it themselves, and give it back.
        guard b != nil else { return }
        if Mic.live { if let e = engine { e.inputNode.removeTap(onBus: 0); e.stop(); engine = nil } }
        else if engine == nil {
            let e = AVAudioEngine(), format = e.inputNode.outputFormat(forBus: 0)
            guard format.sampleRate > 0 else { return }
            e.inputNode.installTap(onBus: 0, bufferSize: 2048, format: format) { [weak self] buffer, _ in self?.mine(buffer, own: true) }
            do { try e.start(); engine = e } catch { e.inputNode.removeTap(onBus: 0) }
        }
    }
    private func theirs(_ b: AVAudioPCMBuffer) {
        var mean: Float = 0
        if let d = b.floatChannelData?[0], b.frameLength > 0 { for i in 0..<Int(b.frameLength) { mean += d[i] * d[i] }; mean /= Float(b.frameLength) }
        lock.lock(); let a = them; level = 10 * log10(max(mean, 1e-12)); levelAt = Date(); lock.unlock()
        a?.feed(b)
    }
    /// The person's own voice. `own` is the microphone notes opened themselves, which steps back while `Ears` has one.
    func mine(_ b: AVAudioPCMBuffer, own: Bool) {
        if own, Mic.live { return }
        lock.lock(); let m = me; lock.unlock()
        m?.feed(b)
    }
}
