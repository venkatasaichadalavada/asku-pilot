// Listens a second time. While the system's own recognizer writes words down as they come, the sound of the sentence being said is
// kept in memory, and Whisper (native/mac/Whisper.cpp) reads it once more when the person pauses. Nothing goes to a file or a network.
import AVFoundation

final class Second {
    static let rate = 16_000.0
    /// The model hears half a minute at a time. A longer sentence stays as the system heard it.
    private let most = Int(rate * 28), before = Int(rate * 2)
    private let lock = NSLock(), line = DispatchQueue(label: "asku.second", qos: .userInitiated)
    private var sound: [Float] = [], speaking = false, long = false, asked = 0
    private var converter: AVAudioConverter?, format: AVAudioFormat?
    private var process: Process?, input: FileHandle?, output: UnsafeMutablePointer<FILE>?, folder = ""
    private let out = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: rate, channels: 1, interleaved: false)!

    /// Loads the model, which takes a moment, beside everything else. `folder` holds the program and the model.
    func open(_ folder: String) {
        #if arch(arm64)
        line.async { [self] in
            if process?.isRunning == true, self.folder == folder { return }
            shut(); signal(SIGPIPE, SIG_IGN)
            guard let model = (try? FileManager.default.contentsOfDirectory(atPath: folder))?.first(where: { $0.hasSuffix(".bin") }) else { return }
            let p = Process(), i = Pipe(), o = Pipe()
            p.executableURL = URL(fileURLWithPath: folder + "/asku-whisper"); p.arguments = [folder + "/" + model]
            p.standardInput = i; p.standardOutput = o; p.standardError = FileHandle.nullDevice
            guard (try? p.run()) != nil else { return }
            process = p; input = i.fileHandleForWriting; output = fdopen(dup(o.fileHandleForReading.fileDescriptor), "r"); self.folder = folder
            if read()?["ready"] as? Bool != true { shut() }
        }
        #endif
    }
    func close() { clear(); line.async { self.shut() } }
    private func shut() { try? input?.close(); if let o = output { fclose(o) }; process?.terminate(); process = nil; input = nil; output = nil }
    private func read() -> [String: Any]? {
        guard let o = output else { return nil }
        var buffer: UnsafeMutablePointer<CChar>?, size = 0; defer { free(buffer) }
        guard getline(&buffer, &size, o) > 0, let b = buffer else { return nil }
        return try? JSONSerialization.jsonObject(with: Data(String(cString: b).utf8)) as? [String: Any]
    }

    /// Sound from the microphone. Until somebody speaks only the last two seconds are kept, so the first word is whole.
    func add(_ b: AVAudioPCMBuffer) {
        lock.lock(); defer { lock.unlock() }
        if format != b.format { format = b.format; converter = AVAudioConverter(from: b.format, to: out) }
        guard let c = converter, let to = AVAudioPCMBuffer(pcmFormat: out, frameCapacity: AVAudioFrameCount(Double(b.frameLength) * Second.rate / b.format.sampleRate) + 32) else { return }
        var given = false
        c.convert(to: to, error: nil) { _, status in if given { status.pointee = .noDataNow; return nil }; given = true; status.pointee = .haveData; return b }
        guard let d = to.floatChannelData?[0], to.frameLength > 0, !long else { return }
        sound.append(contentsOf: UnsafeBufferPointer(start: d, count: Int(to.frameLength)))
        if !speaking, sound.count > before * 2 { sound.removeFirst(sound.count - before) }
        if sound.count > most { long = true; sound = [] }
    }
    /// Words have come: from here on the sentence is kept whole.
    func began() { lock.lock(); if !speaking { speaking = true; if sound.count > before { sound.removeFirst(sound.count - before) } }; lock.unlock() }
    func clear() { lock.lock(); sound = []; speaking = false; long = false; lock.unlock() }

    /// The sentence so far, read by the model. Nil when it can't be: then what the system heard counts. Only the newest question is answered.
    func check(language: String, hints: [String], _ done: @escaping ([String: Any]?) -> Void) {
        lock.lock(); let heard = long ? [] : sound; asked += 1; let mine = asked; lock.unlock()
        guard heard.count > Int(Second.rate * 0.3) else { return done(nil) }
        var hint = ""; for h in hints where hint.utf8.count + h.utf8.count < 500 { hint += (hint.isEmpty ? "" : ", ") + h }
        line.async { [self] in
            lock.lock(); let old = mine != asked; lock.unlock()
            guard !old, let p = process, p.isRunning, let i = input else { return done(nil) }
            // One that hangs is stopped, and listening goes on without it.
            let late = DispatchWorkItem { p.terminate() }; DispatchQueue.global().asyncAfter(deadline: .now() + 15, execute: late); defer { late.cancel() }
            var data = Data("\(mine) \(heard.count) \(language) \(hint.utf8.count)\n\(hint)".utf8); heard.withUnsafeBytes { data.append(contentsOf: $0) }
            guard (try? i.write(contentsOf: data)) != nil, let r = read(), r["id"] as? Int == mine, r["error"] == nil else { shut(); return done(nil) }
            done(r)
        }
    }
}
