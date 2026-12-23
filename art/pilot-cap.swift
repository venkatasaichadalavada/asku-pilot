// Draws Asku Pilot's cap in 3D with SceneKit. Usage: cap <out.png> <scale> <centreZ> <tilt degrees> <pixels> [<yaw degrees>]
import SceneKit
import AppKit
let A = CommandLine.arguments
let outPath = A[1], ortho = Double(A[2])!, cz = Double(A[3])!, tiltDeg = Double(A[4])!, px = Int(A[5])!
let HY = 0.08, DEP = 0.92, ZB = 3.15
typealias V = SIMD3<Double>
func S3(_ v: V) -> SCNVector3 { SCNVector3(v.x, v.z, -v.y) }      // model space is z up, front = -y
let scene = SCNScene(), cap = SCNNode()
func noise(_ amt: Double) -> NSImage {                             // a fine cloth weave as a bump map
    let n = 256, r = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: n, pixelsHigh: n, bitsPerSample: 8, samplesPerPixel: 1, hasAlpha: false, isPlanar: false, colorSpaceName: .deviceWhite, bytesPerRow: n, bitsPerPixel: 8)!
    for y in 0..<n { for x in 0..<n { let w = 0.5 + 0.25*sin(Double(x)*0.785) + 0.25*sin(Double(y)*0.785); r.bitmapData![y*n+x] = UInt8(max(0, min(255, (1-amt+amt*(0.6*w+0.4*Double.random(in: 0...1)))*255))) } }
    let i = NSImage(size: .init(width: n, height: n)); i.addRepresentation(r); return i
}
let weave = noise(0.35)
func mat(_ r: Int, _ g: Int, _ b: Int, rough: Double, metal: Double = 0, coat: Double = 0, cloth: Bool = false) -> SCNMaterial {
    let m = SCNMaterial(); m.lightingModel = .physicallyBased
    m.diffuse.contents = NSColor(srgbRed: Double(r)/255, green: Double(g)/255, blue: Double(b)/255, alpha: 1)
    m.roughness.contents = rough; m.metalness.contents = metal
    if coat > 0 { m.clearCoat.contents = coat; m.clearCoatRoughness.contents = 0.05 }
    if cloth { m.normal.contents = nil; m.ambientOcclusion.contents = weave; m.multiply.contents = weave
        for p in [m.ambientOcclusion, m.multiply] { p.wrapS = .repeat; p.wrapT = .repeat; p.contentsTransform = SCNMatrix4MakeScale(14, 3, 1) } }
    return m
}
let navy = mat(50, 68, 128, rough: 0.82, cloth: true), band = mat(28, 34, 60, rough: 0.8, cloth: true)
let visorM = mat(10, 11, 18, rough: 0.42, coat: 0.55), gold = mat(255, 196, 84, rough: 0.28, metal: 0.85), lime = mat(190, 242, 40, rough: 0.25, coat: 0.9)
visorM.isDoubleSided = true
func mesh(_ p: [V], _ q: [(Int, Int, Int)], _ uv: [CGPoint]?, _ m: SCNMaterial) {
    var nrm = [V](repeating: .zero, count: p.count)
    for (a, b, c) in q { let u = p[b]-p[a], w = p[c]-p[a]; let n = V(u.y*w.z-u.z*w.y, u.z*w.x-u.x*w.z, u.x*w.y-u.y*w.x); nrm[a] += n; nrm[b] += n; nrm[c] += n }
    var src = [SCNGeometrySource(vertices: p.map(S3)), SCNGeometrySource(normals: nrm.map { let l = max(1e-9, ($0*$0).sum().squareRoot()); return S3($0/l) })]
    if let uv { src.append(SCNGeometrySource(textureCoordinates: uv)) }
    let g = SCNGeometry(sources: src, elements: [SCNGeometryElement(indices: q.flatMap { [Int32($0.0), Int32($0.1), Int32($0.2)] }, primitiveType: .triangles)])
    g.materials = [m]; cap.addChildNode(SCNNode(geometry: g))
}
func ring(_ z: Double, _ a: Double, _ lift: Double, _ n: Int = 192) -> [V] {
    (0...n).map { let t = 2 * .pi * Double($0)/Double(n), f = max(0, -sin(t)); return V(a*cos(t), HY + a*DEP*sin(t), z + lift*f) }
}
func loft(_ rings: [[V]], _ m: SCNMaterial, close: Bool) {
    let n = rings[0].count; var p = rings.flatMap { $0 }, q: [(Int, Int, Int)] = [], uv: [CGPoint] = []
    for j in rings.indices { for i in 0..<n { uv.append(CGPoint(x: Double(i)/Double(n-1), y: Double(j)/Double(rings.count))) } }
    for j in 0..<rings.count-1 { for i in 0..<n-1 { let a = j*n+i, b = a+1, c = a+n, d = c+1; q += [(a, b, d), (a, d, c)] } }
    if close { let l = rings.last!; p.append(l.reduce(.zero, +)/Double(n)); uv.append(.zero); let b = (rings.count-1)*n; for i in 0..<n-1 { q.append((b+i, b+i+1, p.count-1)) } }
    mesh(p, q, uv, m)
}
func smooth(_ k: [(Double, Double, Double)], _ s: Int = 8) -> [(Double, Double, Double)] {   // Catmull-Rom through the profile
    var o: [(Double, Double, Double)] = []
    for i in 0..<k.count-1 { let a = k[max(0, i-1)], b = k[i], c = k[i+1], d = k[min(k.count-1, i+2)]
        func f(_ p0: Double, _ p1: Double, _ p2: Double, _ p3: Double, _ t: Double) -> Double { 0.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t) }
        for j in 0..<s { let t = Double(j)/Double(s); o.append((f(a.0, b.0, c.0, d.0, t), f(a.1, b.1, c.1, d.1, t), f(a.2, b.2, c.2, d.2, t))) } }
    o.append(k.last!); return o
}
func tube(_ c: [V], _ r: Double, _ m: SCNMaterial) {
    var p: [V] = [], q: [(Int, Int, Int)] = []; let k = 12
    for i in c.indices { let d = c[min(i+1, c.count-1)] - c[max(i-1, 0)]; let t = d/max(1e-9, (d*d).sum().squareRoot()); var n = V(-t.y*0+0, 0, 1) - t*t.z; n /= (n*n).sum().squareRoot(); let b = V(t.y*n.z-t.z*n.y, t.z*n.x-t.x*n.z, t.x*n.y-t.y*n.x)
        for j in 0..<k { let a = 2 * .pi*Double(j)/Double(k); p.append(c[i] + r*(cos(a)*n + sin(a)*b)) } }
    for i in 0..<c.count-1 { for j in 0..<k { let a = i*k+j, b = i*k+(j+1)%k; q += [(a, b, b+k), (a, b+k, a+k)] } }
    mesh(p, q, nil, m)
}
func blob(_ at: V, _ r: V, _ m: SCNMaterial, roll: Double = 0, yaw: Double = 0, pitch: Double = 0) {
    let s = SCNSphere(radius: 1); s.segmentCount = 64; s.materials = [m]; let n = SCNNode(geometry: s)
    n.position = S3(at); n.scale = SCNVector3(r.x, r.z, r.y); n.eulerAngles = SCNVector3(pitch, yaw, roll); cap.addChildNode(n)
}
let TL = 0.05, A0 = 66.0 * .pi/180
loft([(0, 1.30), (0.0, 1.325), (0.03, 1.335), (0.15, 1.335), (0.27, 1.325), (0.30, 1.29)].map { ring(ZB+$0.0, $0.1, TL) }, band, close: false)
loft(smooth([(0.27, 1.30, 0.05), (0.31, 1.345, 0.06), (0.40, 1.42, 0.09), (0.50, 1.50, 0.12), (0.58, 1.55, 0.145), (0.635, 1.555, 0.155), (0.685, 1.50, 0.16), (0.73, 1.36, 0.15), (0.77, 1.10, 0.12), (0.80, 0.75, 0.07), (0.815, 0.35, 0.02), (0.82, 0.02, 0)]).map { ring(ZB+$0.0, $0.1, $0.2) }, navy, close: true)
tube(ring(ZB+0.635, 1.562, 0.155), 0.02, band)
var vp: [V] = [], vq: [(Int, Int, Int)] = []; let na = 96, nr = 16
for i in 0...na { let t = -A0 + 2*A0*Double(i)/Double(na), w = 0.60*pow(max(0, cos(t/A0 * .pi/2)), 0.7)
    for j in 0...nr { let s = Double(j)/Double(nr), r = 1.33 + w*s; vp.append(V(r*sin(t), HY - r*DEP*cos(t), ZB + 0.05 + TL*cos(t) - (0.40*s + 0.16*s*s)*w)) } }
for i in 0..<na { for j in 0..<nr { let a = i*(nr+1)+j; vq += [(a, a+1, a+nr+2), (a, a+nr+2, a+nr+1)] } }
mesh(vp, vq, nil, visorM)
tube((0...na).map { vp[$0*(nr+1)+nr] }, 0.017, visorM)
for ph in [0.0, Double.pi] { tube((0...360).map { let t = -A0 + 2*A0*Double($0)/360, q = 30*t + ph, r = 1.375 + 0.026*cos(q); return V(r*sin(t), HY - r*DEP*cos(t), ZB + 0.12 + TL*cos(t) + 0.026*sin(q)) }, 0.031, gold) }
for sd in [-1.0, 1.0] { let t = sd*A0; blob(V(1.37*sin(t), HY - 1.37*DEP*cos(t), ZB + 0.14), V(0.075, 0.05, 0.075), gold, yaw: t) }
let by = HY - 1.47*DEP - 0.06, bz = ZB + 0.555
for sd in [-1.0, 1.0] { for (l, dz, rot) in [(0.52, 0.06, 10.0), (0.42, 0.0, 1.0), (0.30, -0.055, -9.0)] {
    blob(V(sd*(0.09 + l/2), by + 0.02 + 0.13*l*l, bz + dz + 0.02), V(l/2, 0.035, 0.04), gold, roll: sd*rot * .pi/180, yaw: sd*8 * .pi/180) } }
blob(V(0, by, bz + 0.01), V(0.135, 0.06, 0.135), gold); blob(V(0, by - 0.035, bz + 0.01), V(0.095, 0.05, 0.095), lime)
// the head tilts about the neck
let K = 0.89, up = 0.05; cap.scale = SCNVector3(K, K, K)
let piv = SCNNode(); piv.position = SCNVector3(0, 1.62, 0); cap.position = SCNVector3(0, -1.62 + (1-K)*ZB + up, 0); piv.addChildNode(cap); piv.eulerAngles.z = -tiltDeg * .pi/180; piv.eulerAngles.y = CGFloat((A.count > 6 ? Double(A[6])! : 0) * .pi/180); scene.rootNode.addChildNode(piv)
func light(_ p: V, _ i: Double, _ c: NSColor, shadow: Bool = false) { let l = SCNLight(); l.type = .directional; l.intensity = i; l.color = c; l.castsShadow = shadow; l.shadowMapSize = .init(width: 4096, height: 4096); l.shadowRadius = 14; l.shadowSampleCount = 48; l.shadowColor = NSColor(white: 0, alpha: 0.55)
    let n = SCNNode(); n.light = l; n.position = S3(p); n.look(at: SCNVector3(0, 3.4, 0)); scene.rootNode.addChildNode(n) }
light(V(-2.6, -7, 9), 1150, NSColor(srgbRed: 1, green: 0.97, blue: 0.92, alpha: 1), shadow: true); light(V(5, -6, 3), 300, NSColor(srgbRed: 1, green: 0.95, blue: 0.88, alpha: 1)); light(V(-5, 6, 6), 700, .white); light(V(5, 6, 5), 600, NSColor(srgbRed: 0.93, green: 0.96, blue: 1, alpha: 1))
let env = NSImage(size: .init(width: 512, height: 256), flipped: false) { r in
    NSGradient(colors: [NSColor(white: 0.30, alpha: 1), NSColor(srgbRed: 0.62, green: 0.60, blue: 0.58, alpha: 1), NSColor(white: 1, alpha: 1)])!.draw(in: r, angle: 90)
    NSColor.white.setFill(); NSBezierPath(roundedRect: .init(x: 70, y: 165, width: 100, height: 60), xRadius: 20, yRadius: 20).fill(); return true }
scene.lightingEnvironment.contents = env; scene.lightingEnvironment.intensity = 1.1
let cam = SCNCamera(); cam.usesOrthographicProjection = true; cam.orthographicScale = ortho/2; cam.zNear = 0.1; cam.zFar = 60
let cn = SCNNode(); cn.camera = cam; cn.position = SCNVector3(0, cz, 20); scene.rootNode.addChildNode(cn)
scene.background.contents = NSColor.clear
let r = SCNRenderer(device: MTLCreateSystemDefaultDevice(), options: nil); r.scene = scene; r.pointOfView = cn
let img = r.snapshot(atTime: 0, with: .init(width: px*2, height: px*2), antialiasingMode: .multisampling4X)
let rep = NSBitmapImageRep(data: img.tiffRepresentation!)!
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: outPath))
