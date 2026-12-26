// Whether another app is playing sound that the microphone can hear. Then a film may be talking, and not a person.
// Only which app plays is read, never the sound itself, so this needs no permission.

import CoreAudio
import Foundation

final class Playing {
    private var looked = Date.distantPast, last = Date.distantPast

    /// True for a moment longer than the sound: words are written down a little after they were said.
    func now() -> Bool {
        if Date().timeIntervalSince(looked) > 0.25 { looked = Date(); if Playing.aloud() { last = looked } }
        return Date().timeIntervalSince(last) < 1.5
    }

    private static func read<T>(_ of: AudioObjectID, _ what: AudioObjectPropertySelector, _ scope: AudioObjectPropertyScope = kAudioObjectPropertyScopeGlobal, _ start: T) -> T? {
        var a = AudioObjectPropertyAddress(mSelector: what, mScope: scope, mElement: kAudioObjectPropertyElementMain), v = start, n = UInt32(MemoryLayout<T>.size)
        return AudioObjectGetPropertyData(of, &a, 0, nil, &n, &v) == noErr ? v : nil
    }
    private static func text(_ of: AudioObjectID, _ what: AudioObjectPropertySelector) -> String {
        var a = AudioObjectPropertyAddress(mSelector: what, mScope: kAudioObjectPropertyScopeGlobal, mElement: kAudioObjectPropertyElementMain), v: Unmanaged<CFString>?, n = UInt32(MemoryLayout<Unmanaged<CFString>?>.size)
        return AudioObjectGetPropertyData(of, &a, 0, nil, &n, &v) == noErr ? (v?.takeRetainedValue() as String?) ?? "" : ""
    }

    static func aloud() -> Bool {
        let system = AudioObjectID(kAudioObjectSystemObject)
        guard let out: AudioObjectID = read(system, kAudioHardwarePropertyDefaultOutputDevice, kAudioObjectPropertyScopeGlobal, 0), out != 0 else { return false }
        // Only headphones that say so are left out. A loudspeaker taken for headphones would let a film give orders.
        let source: UInt32 = read(out, kAudioDevicePropertyDataSource, kAudioDevicePropertyScopeOutput, 0) ?? 0
        if source == 0x6864706e /* hdpn */ || text(out, kAudioObjectPropertyName).range(of: "airpods|headphone|headset|earphone|earbuds|\\bbuds\\b", options: [.regularExpression, .caseInsensitive]) != nil { return false }
        if let mute: UInt32 = read(out, kAudioDevicePropertyMute, kAudioDevicePropertyScopeOutput, 0), mute == 1 { return false }
        guard #available(macOS 14.4, *) else { return (read(out, kAudioDevicePropertyDeviceIsRunningSomewhere, kAudioObjectPropertyScopeGlobal, UInt32(0)) ?? 0) == 1 }
        var a = AudioObjectPropertyAddress(mSelector: kAudioHardwarePropertyProcessObjectList, mScope: kAudioObjectPropertyScopeGlobal, mElement: kAudioObjectPropertyElementMain), n: UInt32 = 0
        guard AudioObjectGetPropertyDataSize(system, &a, 0, nil, &n) == noErr, n > 0 else { return false }
        var all = [AudioObjectID](repeating: 0, count: Int(n) / MemoryLayout<AudioObjectID>.size)
        guard AudioObjectGetPropertyData(system, &a, 0, nil, &n, &all) == noErr else { return false }
        return all.contains { p in
            guard p != 0, read(p, kAudioProcessPropertyIsRunningOutput, kAudioObjectPropertyScopeGlobal, UInt32(0)) == 1 else { return false }
            let id = text(p, kAudioProcessPropertyBundleID), pid = read(p, kAudioProcessPropertyPID, kAudioObjectPropertyScopeGlobal, pid_t(0)) ?? 0
            return !id.hasPrefix("com.rentuku.askupilot") && pid != getppid() && pid != getpid()   // his own small sounds
        }
    }
}
