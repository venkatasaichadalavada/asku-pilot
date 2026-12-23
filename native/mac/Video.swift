import AppKit
import AVFoundation

/// Edits a video with what every Mac already has. The original files are only read; the result is always a new file.
enum VideoMaker {
    private static func number(_ v: Any?) -> Double? { (v as? NSNumber)?.doubleValue }
    private static func even(_ v: CGFloat) -> CGFloat { max(2, (v / 2).rounded() * 2) }
    private static func time(_ s: Double) -> CMTime { CMTime(seconds: s, preferredTimescale: 600) }

    static func make(_ p: JSON) throws -> JSON {
        guard let clips = p["clips"] as? [JSON], !clips.isEmpty, let out = p["out"] as? String else { throw Failure(code: "bad_request", message: "A video needs clips and a place to go.") }
        let film = AVMutableComposition()
        guard let picture = film.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid) else { throw Failure(code: "failed", message: "The video could not be started.") }
        var sound: AVMutableCompositionTrack?, size = CGSize.zero, at = CMTime.zero
        var shots: [(range: CMTimeRange, turn: CGAffineTransform, size: CGSize)] = []
        for c in clips {
            let file = URL(fileURLWithPath: c["file"] as? String ?? ""), asset = AVURLAsset(url: file, options: [AVURLAssetPreferPreciseDurationAndTimingKey: true])
            guard let from = asset.tracks(withMediaType: .video).first else { throw Failure(code: "bad_request", message: "\(file.lastPathComponent) has no picture in it, or can't be read.") }
            let length = asset.duration.seconds, start = min(max(0, number(c["from"]) ?? 0), length), end = min(max(start, number(c["to"]) ?? length), length)
            guard end - start > 0.05 else { throw Failure(code: "bad_request", message: "\(file.lastPathComponent) is \(Int(length)) seconds long, so nothing is left of that part.") }
            let part = CMTimeRange(start: time(start), end: time(end)), speed = min(8, max(0.25, number(c["speed"]) ?? 1)), lasts = time((end - start) / speed)
            try picture.insertTimeRange(part, of: from, at: at)
            picture.scaleTimeRange(CMTimeRange(start: at, duration: part.duration), toDuration: lasts)
            if (c["mute"] as? Bool) != true, let voice = asset.tracks(withMediaType: .audio).first {
                if sound == nil { sound = film.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid) }
                let has = CMTimeRangeGetIntersection(part, otherRange: voice.timeRange)
                if has.duration.seconds > 0.01, let sound {
                    let late = time((has.start - part.start).seconds / speed); try sound.insertTimeRange(has, of: voice, at: at + late)
                    sound.scaleTimeRange(CMTimeRange(start: at + late, duration: has.duration), toDuration: time(has.duration.seconds / speed))
                }
            }
            // A phone keeps its pictures lying down and says which way to turn them.
            let turned = CGRect(origin: .zero, size: from.naturalSize).applying(from.preferredTransform)
            let upright = from.preferredTransform.concatenating(CGAffineTransform(translationX: -turned.minX, y: -turned.minY))
            shots.append((CMTimeRange(start: at, duration: lasts), upright, turned.size))
            if size == .zero { size = turned.size }
            at = at + lasts
        }
        switch p["shape"] as? String {
        case "wide": size = CGSize(width: 1920, height: 1080)
        case "story": size = CGSize(width: 1080, height: 1920)
        case "square": size = CGSize(width: 1080, height: 1080)
        default: let big = max(size.width, size.height); if big > 3840 { size = CGSize(width: size.width * 3840 / big, height: size.height * 3840 / big) }
        }
        size = CGSize(width: even(size.width), height: even(size.height))
        let fill = p["fill"] as? Bool ?? false, fade = p["fade"] as? Bool ?? false

        let look = AVMutableVideoComposition()
        look.renderSize = size; look.frameDuration = CMTime(value: 1, timescale: 30)
        look.instructions = shots.enumerated().map { i, s in
            let one = AVMutableVideoCompositionInstruction(); one.timeRange = s.range
            let layer = AVMutableVideoCompositionLayerInstruction(assetTrack: picture), a = size.width / s.size.width, b = size.height / s.size.height, scale = fill ? max(a, b) : min(a, b)
            layer.setTransform(s.turn.concatenating(CGAffineTransform(scaleX: scale, y: scale)).concatenating(CGAffineTransform(translationX: (size.width - s.size.width * scale) / 2, y: (size.height - s.size.height * scale) / 2)), at: s.range.start)
            let soft = time(min(0.6, s.range.duration.seconds / 3))
            if fade, i == 0 { layer.setOpacityRamp(fromStartOpacity: 0, toEndOpacity: 1, timeRange: CMTimeRange(start: s.range.start, duration: soft)) }
            if fade, i == shots.count - 1 { layer.setOpacityRamp(fromStartOpacity: 1, toEndOpacity: 0, timeRange: CMTimeRange(start: s.range.end - soft, duration: soft)) }
            one.layerInstructions = [layer]; return one
        }
        if let titles = p["titles"] as? [JSON], !titles.isEmpty {
            let all = CALayer(), film = CALayer(); all.frame = CGRect(origin: .zero, size: size); film.frame = all.frame; all.addSublayer(film)
            for t in titles.prefix(20) { if let l = title(t, size, at.seconds) { all.addSublayer(l) } }
            look.animationTool = AVVideoCompositionCoreAnimationTool(postProcessingAsVideoLayer: film, in: all)
        }

        // Music lies under the voices, starts again when it is shorter than the film, and fades out at the end.
        var mix: AVMutableAudioMix?
        if let m = p["music"] as? String, !m.isEmpty {
            let asset = AVURLAsset(url: URL(fileURLWithPath: m))
            guard let song = asset.tracks(withMediaType: .audio).first, let under = film.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid) else { throw Failure(code: "bad_request", message: "\(URL(fileURLWithPath: m).lastPathComponent) has no sound in it.") }
            var on = CMTime.zero; while on < at { let left = min(song.timeRange.duration, at - on); if left.seconds < 0.05 { break }; try under.insertTimeRange(CMTimeRange(start: song.timeRange.start, duration: left), of: song, at: on); on = on + left }
            let v = AVMutableAudioMixInputParameters(track: under), loud: Float = sound == nil ? 0.9 : 0.25, last = time(min(2, at.seconds / 3))
            v.setVolume(loud, at: .zero); v.setVolumeRamp(fromStartVolume: loud, toEndVolume: 0, timeRange: CMTimeRange(start: at - last, duration: last))
            mix = AVMutableAudioMix(); mix!.inputParameters = [v]
        }

        guard let work = AVAssetExportSession(asset: film, presetName: AVAssetExportPresetHighestQuality) else { throw Failure(code: "failed", message: "This Mac can't write that video.") }
        let to = URL(fileURLWithPath: out); try FileManager.default.createDirectory(at: to.deletingLastPathComponent(), withIntermediateDirectories: true)
        work.outputURL = to; work.outputFileType = .mp4; work.videoComposition = look; work.audioMix = mix; work.shouldOptimizeForNetworkUse = true
        let done = DispatchSemaphore(value: 0); work.exportAsynchronously { done.signal() }; done.wait()
        guard work.status == .completed else { throw Failure(code: "failed", message: work.error?.localizedDescription ?? "The video could not be written.") }
        return ["file": out, "seconds": (at.seconds * 10).rounded() / 10, "width": Int(size.width), "height": Int(size.height)]
    }

    /// White words with a soft shadow, in the lower third unless asked otherwise.
    private static func title(_ t: JSON, _ size: CGSize, _ length: Double) -> CALayer? {
        guard let words = (t["text"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines), !words.isEmpty else { return nil }
        let from = min(max(0, number(t["from"]) ?? 0), length), to = min(max(from + 0.4, number(t["to"]) ?? length), length), room = size.width * 0.86
        var points = min(size.width, size.height) * ((t["place"] as? String) == "center" ? 0.1 : 0.065)
        let style = NSMutableParagraphStyle(); style.alignment = .center
        func text(_ s: CGFloat) -> NSAttributedString { NSAttributedString(string: words, attributes: [.font: NSFont.systemFont(ofSize: s, weight: .bold), .foregroundColor: NSColor.white, .paragraphStyle: style]) }
        func box(_ s: CGFloat) -> CGSize { text(s).boundingRect(with: CGSize(width: room, height: 10_000), options: [.usesLineFragmentOrigin, .usesFontLeading]).size }
        while box(points).height > size.height * 0.4, points > 12 { points *= 0.9 }
        let high = ceil(box(points).height) + points * 0.3, y: CGFloat
        switch t["place"] as? String { case "top": y = size.height * 0.92 - high; case "center": y = (size.height - high) / 2; default: y = size.height * 0.08 }
        // Drawn as a picture: a text layer needs a screen to draw itself, and there is none here.
        let shade = points * 0.2, sheet = CGSize(width: ceil(room), height: high + shade * 2)
        guard let c = CGContext(data: nil, width: Int(sheet.width), height: Int(sheet.height), bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
        NSGraphicsContext.saveGraphicsState(); NSGraphicsContext.current = NSGraphicsContext(cgContext: c, flipped: false)
        c.setShadow(offset: CGSize(width: 0, height: -points * 0.04), blur: points * 0.3, color: NSColor.black.withAlphaComponent(0.85).cgColor)
        text(points).draw(with: CGRect(x: 0, y: shade, width: sheet.width, height: high), options: [.usesLineFragmentOrigin, .usesFontLeading])
        NSGraphicsContext.restoreGraphicsState()
        let l = CALayer(); l.contents = c.makeImage(); l.opacity = 0
        l.frame = CGRect(x: ((size.width - sheet.width) / 2).rounded(), y: (y - shade).rounded(), width: sheet.width, height: sheet.height)
        let show = CAKeyframeAnimation(keyPath: "opacity"), whole = to - from, soft = min(0.35, whole / 4)
        show.values = [0, 1, 1, 0]; show.keyTimes = [0, NSNumber(value: soft / whole), NSNumber(value: 1 - soft / whole), 1]
        show.beginTime = AVCoreAnimationBeginTimeAtZero + from; show.duration = whole; show.isRemovedOnCompletion = false; show.fillMode = .both
        l.add(show, forKey: "show"); return l
    }
    /// Length and size, so a model knows what it works with.
    static func about(_ path: String) throws -> JSON {
        let a = AVURLAsset(url: URL(fileURLWithPath: path)); guard let v = a.tracks(withMediaType: .video).first else { throw Failure(code: "bad_request", message: "That is not a video this Mac can read.") }
        let r = CGRect(origin: .zero, size: v.naturalSize).applying(v.preferredTransform)
        return ["seconds": (a.duration.seconds * 10).rounded() / 10, "width": Int(abs(r.width)), "height": Int(abs(r.height)), "sound": !a.tracks(withMediaType: .audio).isEmpty]
    }
}
