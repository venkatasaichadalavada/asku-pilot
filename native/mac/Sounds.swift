// Claps, finger snaps, knocks and whistles, found in the sound of the microphone that is already open for listening.
// Only short events leave this file ("a clap, this strong, at this moment"). What two claps mean is decided by the app
// (src/core/triggers.ts), so it can be tuned without touching this. Nothing of the sound itself is kept or sent.

import Accelerate
import AVFoundation
import CoreAudio

struct SoundHit { let kind: String; /** Seconds since the detector got its first sample. */ let at: Double; /** 0 to 1, how loud. */ let strength: Double; /** dB above what was heard just before. */ let rise: Double }

/// The maths, with no microphone in it: samples in, events out. `sound_selftest` runs it on sounds made in code.
struct SoundDetector {
    let rate: Double, size: Int
    private let half: Int, setup: vDSP_DFT_Setup, window: [Float], frameTime: Double
    private var carry: [Float] = [], frame = 0
    /// Loudness of the last frames in dB, newest last.
    private var past: [Float] = []
    private struct Candidate { let frame: Int; var peak: Float; let before: Float; var high: Float; var low: Float; var centroid: Float; var top: Float }
    private var candidate: Candidate?, quietUntil = 0
    private var toneFrames = 0, toneGap = 0, toneStart = 0, toneHz: Float = 0, toneLevel: Float = -120
    private var re: [Float], im: [Float], outRe: [Float], outIm: [Float], power: [Float]

    init(rate: Double) {
        self.rate = rate
        // About ten milliseconds a frame, whatever the microphone's rate.
        size = rate >= 32_000 ? 512 : rate >= 16_000 ? 256 : 128
        half = size / 2; frameTime = Double(size) / rate
        setup = vDSP_DFT_zop_CreateSetup(nil, vDSP_Length(size), .FORWARD)!
        window = vDSP.window(ofType: Float.self, usingSequence: .hanningDenormalized, count: size, isHalfWindow: false)
        re = [Float](repeating: 0, count: size); im = re; outRe = re; outIm = re; power = [Float](repeating: 0, count: size / 2)
    }

    private func bin(_ hz: Double) -> Int { max(1, min(half - 1, Int((hz * Double(size) / rate).rounded()))) }
    private func frames(_ seconds: Double) -> Int { max(1, Int((seconds / frameTime).rounded())) }

    mutating func feed(_ samples: UnsafePointer<Float>, _ count: Int) -> [SoundHit] {
        var hits: [SoundHit] = []
        carry.append(contentsOf: UnsafeBufferPointer(start: samples, count: count))
        var at = 0
        while carry.count - at >= size {
            carry.withUnsafeBufferPointer { p in if let h = step(p.baseAddress! + at) { hits.append(h) } }
            at += size
        }
        if at > 0 { carry.removeFirst(at) }
        return hits
    }

    private mutating func step(_ x: UnsafePointer<Float>) -> SoundHit? {
        defer { frame += 1 }
        var mean: Float = 0
        vDSP_measqv(x, 1, &mean, vDSP_Length(size))
        let db = 10 * log10(max(mean, 1e-12))
        vDSP_vmul(x, 1, window, 1, &re, 1, vDSP_Length(size))
        vDSP_DFT_Execute(setup, re, im, &outRe, &outIm)
        outRe.withUnsafeBufferPointer { r in outIm.withUnsafeBufferPointer { i in
            var split = DSPSplitComplex(realp: UnsafeMutablePointer(mutating: r.baseAddress!), imagp: UnsafeMutablePointer(mutating: i.baseAddress!))
            vDSP_zvmags(&split, 1, &power, 1, vDSP_Length(half))
        } }
        let from = bin(100), to = bin(min(12_000, rate / 2 - 200))
        var total: Float = 1e-12, low: Float = 0, high: Float = 0, weighted: Float = 0, top: Float = 0, topBin = from
        let lowEnd = bin(800), highStart = bin(2000)
        for k in from...to {
            let e = power[k]; total += e; weighted += e * Float(k)
            if k <= lowEnd { low += e }; if k >= highStart { high += e }
            if e > top { top = e; topBin = k }
        }
        let centroid = weighted / total * Float(rate) / Float(size)
        // The loudest note with its neighbours, as a share of everything: near 1 for a whistle, small for a clap.
        var note: Float = 0
        for k in max(from, topBin - 2)...min(to, topBin + 2) { note += power[k] }
        let tonal = note / total, hz = Float(topBin) * Float(rate) / Float(size)

        var hit = whistle(db: db, tonal: tonal, hz: hz)
        if hit == nil { hit = burst(db: db, low: low / total, high: high / total, centroid: centroid, tonal: tonal) }
        past.append(db); if past.count > frames(0.6) { past.removeFirst() }
        return hit
    }

    /// A steady, narrow tone between 600 and 4000 Hz that lasts 0.3 to 2.5 seconds. Reported when it ends.
    private mutating func whistle(db: Float, tonal: Float, hz: Float) -> SoundHit? {
        let fits = db > -48 && tonal > 0.72 && hz >= 600 && hz <= 4000 && (toneFrames == 0 || abs(hz - toneHz) / toneHz < 0.09)
        if fits {
            if toneFrames == 0 { toneStart = frame; toneLevel = db }
            toneFrames += 1 + toneGap; toneGap = 0; toneHz = hz; toneLevel = max(toneLevel, db)
            return nil
        }
        guard toneFrames > 0 else { return nil }
        if toneGap < 2 { toneGap += 1; return nil }
        let seconds = Double(toneFrames) * frameTime, start = toneStart, level = toneLevel
        toneFrames = 0; toneGap = 0
        guard seconds >= 0.3, seconds <= 2.5 else { return nil }
        candidate = nil; quietUntil = frame + frames(0.15)
        return SoundHit(kind: "whistle", at: Double(start) * frameTime, strength: Double(max(0, min(1, (level + 50) / 40))), rise: 0)
    }

    /// A sharp, short, broad sound: up within two frames, well above what came before, and gone again in about a tenth of a second.
    private mutating func burst(db: Float, low: Float, high: Float, centroid: Float, tonal: Float) -> SoundHit? {
        if var c = candidate {
            let age = frame - c.frame
            if age <= 2, db > c.peak { c.peak = db; c.high = high; c.low = low; c.centroid = centroid; c.top = tonal }
            candidate = c
            let check = frames(0.13)
            guard age >= check else { return nil }
            candidate = nil
            // Still loud after a tenth of a second: a word, a note or a noise that stays, not a clap.
            let tail = past.suffix(max(1, frames(0.04))).reduce(db, +) / Float(max(1, frames(0.04)) + 1)
            guard tail <= c.peak - 12 || tail <= c.before + 6 else { quietUntil = frame + frames(0.2); return nil }
            let kind: String
            if c.low > 0.6, c.high < 0.2 { kind = "knock" } else if c.high >= 0.3, c.top < 0.45 { kind = c.centroid > 4500 ? "snap" : "clap" } else { return nil }   // a beep is neither
            quietUntil = frame + frames(0.03)
            return SoundHit(kind: kind, at: Double(c.frame) * frameTime, strength: Double(max(0, min(1, (c.peak + 42) / 36))), rise: Double(c.peak - c.before))
        }
        guard frame >= quietUntil, toneFrames < 3, db > -38, past.count >= frames(0.12) else { return nil }
        // What was heard from 30 to 350 ms ago. Music or talk keeps this high, and then nothing counts as a clap.
        let skip = frames(0.03), earlier = past.dropLast(min(past.count - 1, skip)).suffix(frames(0.32))
        guard !earlier.isEmpty else { return nil }
        // The middle value, so one clap a moment ago does not hide the next one.
        let before = earlier.sorted()[earlier.count / 2], near = past.suffix(frames(0.12)).dropLast(min(skip, 1)).max() ?? before
        let justBefore = past.count >= 2 ? past[past.count - 2] : before
        guard db - before >= 16, db - near >= 10, db - justBefore >= 10 else { return nil }
        candidate = Candidate(frame: frame, peak: db, before: before, high: high, low: low, centroid: centroid, top: tonal)
        return nil
    }
}

// MARK: - Listening for them

/// Runs the detector on the microphone's sound while the app asked for it. The microphone itself belongs to `Ears`.
final class SoundWatch: @unchecked Sendable {
    static let shared = SoundWatch()
    private let lock = NSLock()
    private var on = false, detector: SoundDetector?, began = Date(), last = Date.distantPast, mono: [Float] = []
    private var playingAt = Date.distantPast, playing = false

    /// True when the microphone is giving sound right now, so the app can say why nothing is heard.
    func set(_ now: Bool) -> JSON { lock.lock(); on = now; detector = nil; lock.unlock(); return ["on": now, "mic": Mic.live] }

    func take(_ b: AVAudioPCMBuffer) {
        guard let d = b.floatChannelData, b.frameLength > 0 else { return }
        lock.lock(); defer { lock.unlock() }
        guard on else { return }
        let now = Date(), n = Int(b.frameLength), rate = b.format.sampleRate
        // Another microphone, or a gap: the clock starts again.
        if detector == nil || detector!.rate != rate || now.timeIntervalSince(last) > 0.5 { detector = SoundDetector(rate: rate); began = now.addingTimeInterval(-Double(n) / rate) }
        last = now
        let hits = detector!.feed(d[0], n)
        guard !hits.isEmpty else { return }
        let loud = soundIsPlaying(now)
        for h in hits { Out.event("sound", ["kind": h.kind, "at": Int((began.timeIntervalSince1970 + h.at) * 1000), "strength": (h.strength * 100).rounded() / 100, "rise": h.rise.rounded(), "playing": loud]) }
    }
    /// Whether this computer is playing something. While notes are taken that is known from the sound itself; otherwise
    /// only that some app has the speakers open, asked at most once a second.
    private func soundIsPlaying(_ now: Date) -> Bool {
        if Notes.shared.on { return Notes.shared.loud }
        if now.timeIntervalSince(playingAt) < 1 { return playing }
        playingAt = now
        var device = AudioDeviceID(0), size = UInt32(MemoryLayout<AudioDeviceID>.size)
        var address = AudioObjectPropertyAddress(mSelector: kAudioHardwarePropertyDefaultOutputDevice, mScope: kAudioObjectPropertyScopeGlobal, mElement: kAudioObjectPropertyElementMain)
        guard AudioObjectGetPropertyData(AudioObjectID(kAudioObjectSystemObject), &address, 0, nil, &size, &device) == noErr else { playing = false; return false }
        var running: UInt32 = 0; size = UInt32(MemoryLayout<UInt32>.size)
        address.mSelector = kAudioDevicePropertyDeviceIsRunningSomewhere
        playing = AudioObjectGetPropertyData(device, &address, 0, nil, &size, &running) == noErr && running != 0
        return playing
    }
}

/// The microphone that `Ears` has open, shared with whoever else needs its sound. Nobody opens a second one for this.
enum Mic {
    private static let lock = NSLock()
    nonisolated(unsafe) private static var lastSound = Date.distantPast
    static var live: Bool { lock.lock(); defer { lock.unlock() }; return Date().timeIntervalSince(lastSound) < 0.5 }
    static func pass(_ b: AVAudioPCMBuffer) {
        lock.lock(); lastSound = Date(); lock.unlock()
        SoundWatch.shared.take(b)
        Notes.shared.mine(b, own: false)
    }
}

// MARK: - Self-test

/// Sounds made in code, so the detector can be checked on any machine with no microphone and nobody clapping.
enum SoundTest {
    struct Noise { var seed: UInt64; mutating func next() -> Float { seed = seed &* 6364136223846793005 &+ 1442695040888963407; return Float(Int32(truncatingIfNeeded: seed >> 32)) / Float(Int32.max) } }

    static func silence(_ seconds: Double, _ rate: Double, level: Float = 0.0003, seed: UInt64 = 7) -> [Float] { var n = Noise(seed: seed); return (0..<Int(seconds * rate)).map { _ in n.next() * level } }
    static func add(_ a: inout [Float], _ b: [Float], at seconds: Double, _ rate: Double) { let s = Int(seconds * rate); for i in 0..<b.count where s + i < a.count { a[s + i] += b[i] } }

    /// A clap: noise with most of its weight around 1 to 3 kHz, up in a millisecond, gone in a few tens.
    static func clap(_ rate: Double, level: Float = 0.5, seed: UInt64 = 1) -> [Float] {
        var n = Noise(seed: seed), lp: Float = 0, out: [Float] = []
        let a = Float(1 - exp(-2 * Double.pi * 2600 / rate))
        for i in 0..<Int(0.12 * rate) { let t = Double(i) / rate; lp += a * (n.next() - lp); out.append(lp * 2.2 * level * Float(min(1, t / 0.001) * exp(-t / 0.014))) }
        return out
    }
    /// A finger snap: thinner and higher, and over sooner.
    static func snap(_ rate: Double, level: Float = 0.4, seed: UInt64 = 2) -> [Float] {
        var n = Noise(seed: seed), last: Float = 0, out: [Float] = []
        for i in 0..<Int(0.06 * rate) { let t = Double(i) / rate, x = n.next(), hp = (x - last) * 0.5; last = x; out.append(hp * level * Float(min(1, t / 0.0005) * exp(-t / 0.005))) }
        return out
    }
    /// A knock on a table: low and dull.
    static func knock(_ rate: Double, level: Float = 0.6) -> [Float] {
        (0..<Int(0.2 * rate)).map { i in let t = Double(i) / rate; return level * Float((sin(2 * .pi * 140 * t) + 0.5 * sin(2 * .pi * 260 * t)) * min(1, t / 0.001) * exp(-t / 0.022)) }
    }
    static func whistle(_ rate: Double, seconds: Double = 0.6, hz: Double = 1800) -> [Float] {
        var phase = 0.0
        return (0..<Int(seconds * rate)).map { i in let t = Double(i) / rate; phase += 2 * .pi * (hz + 25 * sin(2 * .pi * 5 * t)) / rate; return Float(0.25 * sin(phase) * min(1, t / 0.02) * min(1, (seconds - t) / 0.03)) }
    }
    /// Something like talking: a voiced buzz that rises and falls four times a second, with a small burst before some syllables.
    static func speech(_ rate: Double, seconds: Double = 4) -> [Float] {
        var n = Noise(seed: 11), phase = 0.0, f1: Float = 0, out: [Float] = []
        for i in 0..<Int(seconds * rate) {
            let t = Double(i) / rate, s = t.truncatingRemainder(dividingBy: 0.25)
            phase += 2 * .pi * (115 + 20 * sin(2 * .pi * 0.7 * t)) / rate
            var buzz = 0.0; for h in 1...12 { buzz += sin(Double(h) * phase) / Double(h) }
            f1 += 0.12 * (Float(buzz) - f1)
            let voiced = min(1, max(0, (s - 0.02) / 0.03)) * min(1, max(0, (0.21 - s) / 0.04))
            let plosive: Float = s < 0.006 && Int(t / 0.25) % 2 == 0 ? n.next() * 0.05 : 0
            out.append(f1 * 0.22 * Float(voiced) + plosive + n.next() * 0.0005)
        }
        return out
    }
    /// Something like music: a held chord with a kick and a hi-hat on every beat.
    static func music(_ rate: Double, seconds: Double = 4) -> [Float] {
        var n = Noise(seed: 21), last: Float = 0, out: [Float] = []
        for i in 0..<Int(seconds * rate) {
            let t = Double(i) / rate, beat = t.truncatingRemainder(dividingBy: 0.5), off = (t + 0.25).truncatingRemainder(dividingBy: 0.5)
            var chord = 0.0; for hz in [220.0, 277.2, 329.6, 440.0, 659.3] { chord += sin(2 * .pi * hz * t) }
            let x = n.next(), hp = (x - last) * 0.5; last = x
            let kick = sin(2 * .pi * (55 + 60 * exp(-beat / 0.03)) * beat) * exp(-beat / 0.09) * 0.3, hat = Double(hp) * exp(-off / 0.02) * 0.12
            out.append(Float(chord * 0.07 * min(1, t / 0.3) + kick + hat))
        }
        return out
    }
    /// Keys of a keyboard an arm's length away: small clicks at uneven times.
    static func typing(_ rate: Double, level: Float = 0.012) -> [Float] {
        var out = silence(3, rate), n = Noise(seed: 31), t = 0.2, k: UInt64 = 40
        while t < 2.8 { add(&out, snap(rate, level: level, seed: k), at: t, rate); k += 1; t += 0.09 + Double(abs(n.next())) * 0.2 }
        return out
    }
    /// A door falling shut: a low thump that rings on.
    static func door(_ rate: Double) -> [Float] {
        var out = silence(2, rate), n = Noise(seed: 41), lp: Float = 0
        let thump: [Float] = (0..<Int(1.2 * rate)).map { i in let t = Double(i) / rate; lp += 0.02 * (n.next() - lp); return Float(0.5 * sin(2 * .pi * 70 * t) * exp(-t / 0.18)) + lp * 2 * Float(exp(-t / 0.25)) }
        add(&out, thump, at: 0.5, rate); return out
    }

    static func count(_ samples: [Float], _ rate: Double, chunk: Int = 1024) -> [String: Int] {
        var d = SoundDetector(rate: rate), got: [String: Int] = [:], i = 0
        while i < samples.count { let n = min(chunk, samples.count - i); samples.withUnsafeBufferPointer { p in for h in d.feed(p.baseAddress! + i, n) { got[h.kind, default: 0] += 1 } }; i += n }
        return got
    }

    static func run() -> JSON {
        let r = 48_000.0
        func with(_ seconds: Double, _ rate: Double = r, _ put: (inout [Float]) -> Void) -> [Float] { var a = silence(seconds, rate); put(&a); return a }
        var cases: [(String, [Float], Double, Int, [String: Int])] = [
            ("one clap", with(2) { add(&$0, clap(r), at: 0.8, r) }, r, 1024, ["clap": 1]),
            ("two claps", with(2.5) { add(&$0, clap(r), at: 0.8, r); add(&$0, clap(r, seed: 3), at: 1.2, r) }, r, 1024, ["clap": 2]),
            ("three claps", with(3) { for (i, t) in [0.8, 1.15, 1.5].enumerated() { add(&$0, clap(r, seed: UInt64(5 + i)), at: t, r) } }, r, 1024, ["clap": 3]),
            ("a soft clap", with(2) { add(&$0, clap(r, level: 0.08), at: 0.8, r) }, r, 1024, ["clap": 1]),
            ("two snaps", with(2.5) { add(&$0, snap(r), at: 0.8, r); add(&$0, snap(r, seed: 4), at: 1.25, r) }, r, 1024, ["snap": 2]),
            ("two knocks", with(2.5) { add(&$0, knock(r), at: 0.8, r); add(&$0, knock(r), at: 1.3, r) }, r, 1024, ["knock": 2]),
            ("a whistle", with(2.5) { add(&$0, whistle(r), at: 0.8, r) }, r, 1024, ["whistle": 1]),
            ("a clap at 44.1 kHz", with(2, 44_100) { add(&$0, clap(44_100), at: 0.8, 44_100) }, 44_100, 441, ["clap": 1]),
            ("a clap at 16 kHz", with(2, 16_000) { add(&$0, clap(16_000), at: 0.8, 16_000) }, 16_000, 160, ["clap": 1]),
            ("two claps in odd pieces", with(2.5) { add(&$0, clap(r), at: 0.8, r); add(&$0, clap(r, seed: 3), at: 1.2, r) }, r, 367, ["clap": 2]),
            ("silence", silence(3, r), r, 1024, [:]),
            ("steady noise", with(3) { let n = silence(2.5, r, level: 0.1, seed: 9); add(&$0, n, at: 0.3, r) }, r, 1024, [:]),
            ("talking", speech(r), r, 1024, [:]),
            ("music", music(r), r, 1024, [:]),
            ("typing", typing(r), r, 1024, [:]),
            ("a door", door(r), r, 1024, [:]),
            ("a long tone", with(5) { add(&$0, whistle(r, seconds: 4, hz: 1000), at: 0.5, r) }, r, 1024, [:]),
            ("a short beep", with(2) { add(&$0, whistle(r, seconds: 0.12, hz: 2000), at: 0.8, r) }, r, 1024, [:]),
        ]
        // A clap while music plays loudly is meant to be missed: better deaf than fooled.
        var loud = music(r); add(&loud, clap(r, level: 0.25), at: 2.13, r)
        cases.append(("a clap under loud music", loud, r, 1024, [:]))
        // Known weak spots, shown and not counted: these do sound like snaps and claps, and it is the pattern rules in the app
        // (exactly two, evenly apart, nothing around them) that keep them from starting anything.
        let drums = with(4) { a in for i in 0..<8 { add(&a, snap(r, level: 0.3, seed: UInt64(60 + i)), at: 0.3 + Double(i) * 0.45, r) } }
        let known: [(String, [Float])] = [("typing right at the microphone", typing(r, level: 0.2)), ("a drum alone, eight even hits", drums)]
        var rows: [JSON] = [], hits = 0, missed = 0, wrong = 0
        for (name, samples, rate, chunk, want) in cases {
            let got = count(samples, rate, chunk: chunk)
            for (k, n) in want { let g = got[k] ?? 0; hits += min(g, n); missed += max(0, n - g) }
            for (k, g) in got { wrong += max(0, g - (want[k] ?? 0)) }
            rows.append(["name": name, "want": want, "got": got, "ok": got == want])
        }
        return ["ok": missed == 0 && wrong == 0, "hits": hits, "missed": missed, "false": wrong, "cases": rows, "known": known.map { ["name": $0.0, "got": count($0.1, r)] as JSON }]
    }
}
