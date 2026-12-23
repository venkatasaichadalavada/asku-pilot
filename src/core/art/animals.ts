import type { Look, Piece } from './look.ts';
import { held, grip } from './things.ts';

type P = [number, number];
/** The right half of a shape: a start on the middle line, then curves of six numbers down to the middle line again. */
type Half = number[];
type Mood = NonNullable<Look['mood']> | 'reading';
type Pose = NonNullable<Look['pose']>;

const INK = '#2a2233', ROSE = '#f58a92';
const n = (x: number) => String(Math.round(x * 10) / 10);
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => { const y = rgb(b); return '#' + rgb(a).map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, '0')).join(''); };
const lum = (c: string) => { const [r, g, b] = rgb(c); return (r! * 0.3 + g! * 0.59 + b! * 0.11) / 255; };
const dark = (c: string, t = 0.2) => mix(c, lum(c) > 0.82 ? '#6c5a8c' : '#46173f', t);
const light = (c: string, t = 0.3) => mix(c, '#fff3d2', t);

const fill = (d: string, c: string, more = '') => `<path d="${d}" fill="${c}"${more}/>`;
const line = (d: string, c: string, w: number, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${n(w)}" stroke-linecap="round" stroke-linejoin="round"${more}/>`;
const oval = (x: number, y: number, rx: number, ry: number, c: string, more = '') => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${c}"${more}/>`;
const at = (x: number, y: number, s: string, turn = 0, size = 1) => `<g transform="translate(${n(x)} ${n(y)})${turn ? ` rotate(${n(turn)})` : ''}${size === 1 ? '' : ` scale(${size})`}">${s}</g>`;
const flip = (s: string) => `<g transform="scale(-1 1)">${s}</g>`;
const both = (s: string) => s + flip(s);
const spin = (x: number, y: number, a: number) => ` transform="rotate(${n(a)} ${n(x)} ${n(y)})"`;

// Half shapes
const go = (h: Half) => { let d = ''; for (let i = 2; i < h.length; i += 6) d += `C${h.slice(i, i + 6).map(n).join(' ')}`; return d; };
const back = (h: Half, k = 1) => { let d = ''; for (let i = h.length - 2; i >= 6; i -= 6) d += `C${[h[i - 2]! * k, h[i - 1]!, h[i - 4]! * k, h[i - 3]!, h[i - 6]! * k, h[i - 5]!].map(n).join(' ')}`; return d; };
const whole = (h: Half) => `M${n(h[0]!)} ${n(h[1]!)}${go(h)}${back(h, -1)}Z`;
/** The side away from the light: its outer edge is the edge of the shape itself. */
const crescent = (h: Half, k = 0.74) => `M${n(h[0]!)} ${n(h[1]!)}${go(h)}${back(h, k)}Z`;
/** The piece of the edge between two places; 1.5 is the middle of the second curve. */
function cut(h: Half, a: number, b: number): { from: P; to: P; d: string } {
  let from: P = [0, 0], to: P = [0, 0], d = '';
  for (let s = Math.floor(a); s < Math.min(b, (h.length - 2) / 6); s++) {
    let q = [0, 2, 4, 6].map((o): P => [h[s * 6 + o]!, h[s * 6 + o + 1]!]);
    const split = (t: number, tail: boolean) => { const l = (u: P, v: P): P => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t];
      const x = l(q[0]!, q[1]!), y = l(q[1]!, q[2]!), z = l(q[2]!, q[3]!), v = l(x, y), w = l(y, z), m = l(v, w); q = tail ? [m, w, z, q[3]!] : [q[0]!, x, v, m]; };
    const t0 = Math.max(0, a - s), t1 = Math.min(1, b - s);
    if (t1 < 1) split(t1, false);
    if (t0 > 0) split(t0 / t1, true);
    if (!d) from = q[0]!;
    to = q[3]!; d += `C${q.slice(1).flat().map(n).join(' ')}`;
  }
  return { from, to, d };
}
/** A stripe that grows out of the edge and ends in a point. */
const stripe = (h: Half, a: number, b: number, x: number, y: number, c: string, bend = -5) => { const e = cut(h, a, b);
  return fill(`M${n(e.from[0])} ${n(e.from[1])}${e.d}Q${n((e.to[0] + x) / 2)} ${n((e.to[1] + y) / 2 + bend + 3)} ${n(x)} ${n(y)}Q${n((e.from[0] + x) / 2)} ${n((e.from[1] + y) / 2 + bend)} ${n(e.from[0])} ${n(e.from[1])}Z`, c); };

/** A soft tube through the points, as wide as `w` says on the way: limbs, tails, trunks, wings. */
function tube(pts: P[], w: number[], c: string, o: { a?: number; b?: number; dx?: number; dy?: number; thin?: number } = {}): string {
  const { a = 0, b = 1, dx = 0, dy = 0, thin = 0 } = o, last = pts.length - 1, steps = Math.max(3, Math.round(last * 5 * (b - a)));
  const curve = (get: (i: number) => number, u: number) => { const i = Math.min(last - 1, Math.floor(u)), t = u - i, p1 = get(i), p2 = get(i + 1), p0 = i ? get(i - 1) : 2 * p1 - p2, p3 = i + 2 <= last ? get(i + 2) : 2 * p2 - p1;
    return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0))); };
  const spot = (u: number): P => [curve((i) => pts[i]![0], u), curve((i) => pts[i]![1], u)];
  const L: P[] = [], R: P[] = []; let r0 = 0, r1 = 0;
  for (let i = 0; i <= steps; i++) {
    const u = (a + (b - a) * i / steps) * last, [x, y] = spot(u), [x0, y0] = spot(Math.max(0, u - 0.02)), [x1, y1] = spot(Math.min(last, u + 0.02)), s = Math.hypot(x1 - x0, y1 - y0) || 1;
    const r = Math.max(0.5, curve((j) => w[j]!, u) - thin), nx = -(y1 - y0) / s * r, ny = (x1 - x0) / s * r;
    L.push([x + nx + dx, y + ny + dy]); R.push([x - nx + dx, y - ny + dy]); if (!i) r0 = r; r1 = r;
  }
  const smooth = (q: P[]) => q.slice(1).map((e, i) => { const s = q[i]!, p = q[i - 1] ?? s, f = q[i + 2] ?? e; return `C${[s[0] + (e[0] - p[0]) / 6, s[1] + (e[1] - p[1]) / 6, e[0] - (f[0] - s[0]) / 6, e[1] - (f[1] - s[1]) / 6, e[0], e[1]].map(n).join(' ')}`; }).join('');
  R.reverse(); const cap = (r: number, to: P) => a > 0 && b < 1 ? `L${n(to[0])} ${n(to[1])}` : `A${n(r)} ${n(r)} 0 0 0 ${n(to[0])} ${n(to[1])}`;
  return fill(`M${n(L[0]![0])} ${n(L[0]![1])}${smooth(L)}${cap(r1, R[0]!)}${smooth(R)}${cap(r0, L[0]!)}Z`, c);
}
/** The same tube with its shaded side. */
const round = (pts: P[], w: number[], c: string, a = 0) => tube(pts, w, dark(c), { a: a && a + 0.1 }) + tube(pts, w, c, { a, dx: -2.8, dy: -1.6, thin: 2.5 });

interface Ink { c: string; s: string; x: string; d: string; dd: string; l: string; sd: string; body: Half; mood: Mood; pose: Pose; holds: boolean; id: string }
interface Kind {
  main: string; second: string; extra?: string;
  head: Half; hy: number; body: [number, number]; sit: 'cat' | 'plush' | 'frog' | 'bird';
  eye: [number, number, number]; iris?: string; slit?: boolean; mouth?: [number, number, number]; cheek?: [number, number];
  arm?: [number, number]; leg?: number; hand?: (k: Ink) => string; foot?: (k: Ink) => string; wing?: boolean; webbed?: boolean; hoof?: boolean;
  behind?: (k: Ink) => string; tail?: (k: Ink) => string; coat?: (k: Ink) => string; chest?: (k: Ink) => string; limbs?: (k: Ink) => string;
  back?: (k: Ink) => string; marks?: (k: Ink) => string; muzzle: (k: Ink) => string; over?: (k: Ink) => string;
  /** The face around the eyes has the second color; something held sits this much lower. */
  pale?: boolean; low?: number;
  /** Where a hat sits, how wide, and where a bow goes. */
  hat?: [number, number]; bow?: [number, number];
}

/** Dark lines, or light ones on dark fur. */
const inkOn = (c: string) => lum(c) < 0.32 ? mix(c, '#fff3e6', 0.62) : INK;

function eye(k: Ink, kind: Kind, side: 1 | -1): string {
  const [ex, y, r0] = kind.eye, x = ex * side, r = k.mood === 'surprised' ? r0 * 1.14 : k.mood === 'reading' ? r0 * 1.1 : r0, rx = r * (kind.iris ? 0.96 : 0.86), ground = kind.pale || kind === kinds.panda || (kind === kinds.cow && side > 0) ? k.s : k.c, night = lum(ground) < 0.32, line0 = inkOn(ground), brow = lum(k.c) < 0.32 && !kind.pale ? k.l : k.dd;
  if (k.mood === 'asleep') return line(`M${n(x - rx)} ${n(y)}Q${n(x)} ${n(y + r)} ${n(x + rx)} ${n(y)}`, line0, r * 0.24) + line(`M${n(x + side * rx * 0.86)} ${n(y + r * 0.3)}l${n(side * r * 0.34)} ${n(r * 0.22)}`, line0, r * 0.18);
  const [lid, tilt] = k.mood === 'reading' ? [0.23, 0.1 * side] : k.mood === 'sad' ? [0.2, 0.36 * side] : k.mood === 'angry' ? [0.27, -0.5 * side] : [0, 0];
  let shape = '', lash = '';
  if (lid) {
    const S = Math.hypot(r, tilt * rx), f = Math.atan2(tilt * rx, r), q = Math.asin((-r + 2 * r * lid) / S), t0 = f + q, t1 = f + Math.PI - q;
    const p: P = [x + rx * Math.cos(t0), y + r * Math.sin(t0)], e: P = [x + rx * Math.cos(t1), y + r * Math.sin(t1)], top = `Q${n((p[0] + e[0]) / 2)} ${n((p[1] + e[1]) / 2 - r * (k.mood === 'reading' ? 0.3 : 0.26))} ${n(p[0])} ${n(p[1])}`;
    shape = `M${n(p[0])} ${n(p[1])}A${n(rx)} ${n(r)} 0 ${t1 - t0 > Math.PI ? 1 : 0} 1 ${n(e[0])} ${n(e[1])}${top}Z`; lash = line(`M${n(e[0])} ${n(e[1])}${top}`, INK, r * (k.mood === 'reading' ? 0.16 : 0.2));
  }
  const ball = (c: string) => shape ? fill(shape, c) : oval(x, y, rx, r, c), down = k.mood === 'reading' ? r * 0.42 : lid ? r * 0.2 : 0, look = kind.iris ? 1.5 : 0;
  let s = '';
  if (lid && k.mood !== 'angry') { const skin = night ? mix(ground, '#ffffff', 0.2) : dark(ground, k.mood === 'reading' ? 0.13 : 0.16); s = oval(x, y, rx, r, skin); }
  if (night && !kind.iris) s = oval(x, y, rx + 2.6, r + 2.6, mix(ground, '#ffffff', 0.17)) + s;
  if (kind.iris) s += (lid ? '' : oval(x, y, rx + r * 0.13, r * 1.12, INK)) + ball(kind.iris) + oval(x + look, y + down, r * (kind.slit && k.mood !== 'surprised' ? 0.4 : 0.6), r * (lid ? 0.52 : 0.72), INK);
  else s += ball(INK) + oval(x + r * 0.08, y + r * 0.56, r * 0.46, r * 0.28, '#6a5468');
  s += lash + `<circle cx="${n(x - r * 0.26)}" cy="${n(y + (k.mood === 'reading' ? r * 0.2 : lid ? r * 0.02 : -r * 0.36))}" r="${n(r * (k.mood === 'reading' ? 0.25 : lid ? 0.24 : 0.31))}" fill="#fff"/><circle cx="${n(x + r * 0.32)}" cy="${n(y + r * (k.mood === 'reading' ? 0.5 : 0.4))}" r="${n(r * 0.13)}" fill="#fff"/>`;
  const by = y - r * (y < -40 ? 1.12 : 1.42), w = r * 0.85;
  if (k.mood === 'sad') s += line(`M${n(x - side * w * 0.8)} ${n(by - 4)}Q${n(x + side * w * 0.2)} ${n(by - 1)} ${n(x + side * w)} ${n(by + 8)}`, brow, r * 0.28);
  if (k.mood === 'angry') s += line(`M${n(x - side * w)} ${n(by + 9)}L${n(x + side * w)} ${n(by - 3)}`, brow, r * 0.34);
  if (k.mood === 'reading' && y > -40) s += line(`M${n(x - w * 0.6)} ${n(by + 1)}Q${n(x)} ${n(by - 6)} ${n(x + w * 0.6)} ${n(by + 1)}`, brow, r * 0.2);
  if (k.mood === 'surprised' && y > -40) s += line(`M${n(x - w * 0.8)} ${n(by - 3)}Q${n(x)} ${n(by - 11)} ${n(x + w * 0.8)} ${n(by - 3)}`, brow, r * 0.25);
  return s;
}

function mouth(k: Ink, [x, y, s]: [number, number, number], c = INK): string {
  const m = k.mood, w = 3.4;
  const open = fill('M-15 0Q-7 5 0 1Q7 5 15 0Q14 23 0 23Q-14 23 -15 0Z', '#7a2438') + fill('M-9.5 16Q0 8 9.5 16Q6 22 0 22Q-6 22 -9.5 16Z', ROSE) + line('M-17 -1Q-8 7 0 0Q8 7 17 -1', c, w);
  const shape = m === 'happy' || m === 'reading' ? open : m === 'sad' ? line('M-12 10Q0 -1 12 10', c, w) : m === 'angry' ? line('M-14 9Q-7 1 0 4Q7 1 14 9', c, w) : m === 'surprised' ? oval(0, 11, 8, 10, '#7a2438') + oval(0, 16, 5, 4, ROSE)
    : m === 'asleep' ? line('M-7 3Q0 9 7 3', c, w) : line('M-14 1Q-7 10 0 1Q7 10 14 1', c, w);
  return at(x, y, shape, 0, m === 'reading' ? s * 0.88 : s);
}
const nose = (y: number, w: number, c = INK) => fill(`M0 ${n(y + w * 0.62)}C${n(-w * 0.4)} ${n(y + w * 0.6)} ${n(-w)} ${n(y + w * 0.1)} ${n(-w)} ${n(y - w * 0.25)}C${n(-w)} ${n(y - w * 0.62)} ${n(w)} ${n(y - w * 0.62)} ${n(w)} ${n(y - w * 0.25)}C${n(w)} ${n(y + w * 0.1)} ${n(w * 0.4)} ${n(y + w * 0.6)} 0 ${n(y + w * 0.62)}Z`, c) + oval(-w * 0.32, y - w * 0.27, w * 0.3, w * 0.13, '#fff', ' opacity=".55"');
const whiskers = (x: number, y: number, c: string) => both(line(`M${x} ${y}Q${x + 16} ${y - 5} ${x + 32} ${y - 4}M${x} ${y + 10}Q${x + 15} ${y + 10} ${x + 30} ${y + 15}`, c, 2.2, ' opacity=".6"'));
/** A pointed ear, its foot well inside the head. */
const ear = (x: number, y: number, w: number, h: number, a: number, c: string, inner: string, shade: string, tip = '') => at(x, y,
  fill(`M${n(-w)} 30C${n(-w)} ${n(-h * 0.3)} ${n(-w * 0.5)} ${n(-h * 0.86)} ${n(-w * 0.14)} ${n(-h)}Q0 ${n(-h * 1.05)} ${n(w * 0.14)} ${n(-h)}C${n(w * 0.55)} ${n(-h * 0.86)} ${n(w)} ${n(-h * 0.3)} ${n(w)} 30Z`, c)
  + fill(`M${n(w * 0.3)} 30C${n(w * 0.5)} ${n(-h * 0.3)} ${n(w * 0.3)} ${n(-h * 0.8)} ${n(w * 0.06)} ${n(-h * 1.02)}Q${n(w * 0.1)} ${n(-h * 1.01)} ${n(w * 0.14)} ${n(-h)}C${n(w * 0.55)} ${n(-h * 0.86)} ${n(w)} ${n(-h * 0.3)} ${n(w)} 30Z`, shade)
  + (tip ? fill(`M${n(-w * 0.66)} ${n(-h * 0.5)}C${n(-w * 0.46)} ${n(-h * 0.83)} ${n(-w * 0.3)} ${n(-h * 0.94)} ${n(-w * 0.14)} ${n(-h)}Q0 ${n(-h * 1.05)} ${n(w * 0.14)} ${n(-h)}C${n(w * 0.33)} ${n(-h * 0.94)} ${n(w * 0.52)} ${n(-h * 0.8)} ${n(w * 0.7)} ${n(-h * 0.5)}Q0 ${n(-h * 0.62)} ${n(-w * 0.66)} ${n(-h * 0.5)}Z`, tip) : '')
  + fill(`M${n(-w * 0.6)} 30C${n(-w * 0.6)} ${n(-h * 0.2)} ${n(-w * 0.3)} ${n(-h * 0.6)} 0 ${n(-h * 0.76)}C${n(w * 0.3)} ${n(-h * 0.6)} ${n(w * 0.6)} ${n(-h * 0.2)} ${n(w * 0.6)} 30Z`, inner), a);
const ears = (x: number, y: number, w: number, h: number, a: number, k: Ink, inner: string, tip = '') => ear(-x, y, w, h, -a, k.c, inner, k.d, tip) + ear(x, y, w, h, a, k.c, inner, k.d, tip);
const roundEars = (x: number, y: number, r: number, c: string, inner: string) => both(oval(x, y, r, r, dark(c, 0.16))) + both(oval(x - 2, y - 1, r - 2.5, r - 2.5, c)) + both(oval(x - r * 0.1, y + r * 0.12, r * 0.6, r * 0.6, inner));
const belly = (y0: number, y1: number, w: number, c: string) => { const h = y1 - y0; return fill(`M0 ${y0}C${n(w * 0.7)} ${y0} ${n(w * 0.8)} ${n(y0 + h * 0.2)} ${n(w * 0.9)} ${n(y0 + h * 0.45)}C${n(w * 1.15)} ${n(y0 + h * 0.8)} ${n(w * 0.7)} ${y1} 0 ${y1}C${n(-w * 0.7)} ${y1} ${n(-w * 1.15)} ${n(y0 + h * 0.8)} ${n(-w * 0.9)} ${n(y0 + h * 0.45)}C${n(-w * 0.8)} ${n(y0 + h * 0.2)} ${n(-w * 0.7)} ${y0} 0 ${y0}Z`, c); };
/** A tufted chest. */
const bib = (w: number, y: number, c: string) => fill(`M${-w} 206C${n(-w * 1.05)} ${y - 40} ${n(-w * 0.9)} ${y - 24} ${n(-w * 0.72)} ${y - 14}L${n(-w * 0.5)} ${y - 18}Q${n(-w * 0.4)} ${y - 6} ${n(-w * 0.26)} ${y}L${n(-w * 0.12)} ${y - 6}Q0 ${y + 8} 0 ${y + 12}Q0 ${y + 8} ${n(w * 0.12)} ${y - 6}L${n(w * 0.26)} ${y}Q${n(w * 0.4)} ${y - 6} ${n(w * 0.5)} ${y - 18}L${n(w * 0.72)} ${y - 14}C${n(w * 0.9)} ${y - 24} ${n(w * 1.05)} ${y - 40} ${w} 206Z`, c);
const sits = (k: Ink) => k.pose === 'sitting';

const kinds: Record<string, Kind> = {
  fox: {
    main: '#f07f34', second: '#fff4e6', extra: '#4a2b33', hy: 146, body: [50, 60], sit: 'cat', arm: [16, 13], leg: 19, eye: [37, 0, 17], mouth: [0, 48, 0.8], cheek: [60, 28], hat: [-62, 0.86], bow: [48, -62],
    head: [0, -64, 40, -66, 68, -46, 77, -10, 81, 8, 92, 24, 104, 36, 88, 52, 52, 68, 22, 76, 14, 78, 6, 79, 0, 79],
    hand: (k) => k.x, foot: (k) => k.x,
    back: (k) => ears(50, -34, 31, 74, 16, k, k.x, k.x),
    marks: (k) => { const e = cut(kinds.fox!.head, 1.55, 4); return both(fill(`M${n(e.from[0])} ${n(e.from[1])}${e.d}L0 24C10 8 22 24 40 24C62 24 72 14 ${n(e.from[0])} ${n(e.from[1])}Z`, k.s)) + fill('M0 -64C7 -44 8 -26 0 -14C-8 -26 -7 -44 0 -64Z', k.l); },
    muzzle: () => nose(34, 12),
    tail: (k) => { const p: P[] = sits(k) ? [[-24, 356], [-84, 366], [-134, 326], [-132, 262], [-152, 222]] : [[-24, 326], [-76, 344], [-122, 312], [-134, 256], [-160, 222]], w = [12, 24, 34, 28, 2]; return round(p, w, k.c) + tube(p, w, k.sd, { a: 0.7 }) + tube(p, w, k.s, { a: 0.7, dx: -2.8, dy: -1.6, thin: 2.5 }); },
    chest: (k) => bib(36, 286, k.s),
  },
  cat: {
    main: '#8d93a8', second: '#fbf6f1', hy: 144, body: [46, 58], sit: 'cat', arm: [15, 13], leg: 18, eye: [40, 0, 18], iris: '#9fd36a', slit: true, mouth: [0, 37, 0.8], cheek: [62, 30], hat: [-58, 0.86], bow: [52, -56],
    head: [0, -58, 48, -60, 88, -38, 94, 6, 98, 48, 54, 70, 0, 70],
    hand: (k) => k.s, foot: (k) => k.s,
    back: (k) => ears(56, -36, 32, 56, 20, k, '#f3a6ac'),
    marks: (k) => fill('M-9 -58Q-7 -36 -4 -30Q0 -26 4 -30Q7 -36 9 -58Q0 -59 -9 -58Z', k.dd) + both(fill('M18 -58Q18 -40 22 -34Q28 -32 30 -40Q32 -48 34 -55Q26 -58 18 -58Z', k.dd) + stripe(kinds.cat!.head, 0.86, 0.97, 70, -6, k.dd) + stripe(kinds.cat!.head, 1.1, 1.22, 72, 18, k.dd)),
    muzzle: (k) => fill('M0 12C10 14 14 24 26 28C46 34 42 60 20 62C12 63 6 62 0 62C-6 62 -12 63 -20 62C-42 60 -46 34 -26 28C-14 24 -10 14 0 12Z', k.s) + nose(28, 8.5, '#e8788a') + whiskers(58, 34, k.dd),
    tail: (k) => { const p: P[] = sits(k) ? [[-20, 362], [-78, 376], [-122, 344], [-116, 290], [-138, 250]] : [[-20, 330], [-78, 346], [-114, 306], [-104, 250], [-128, 216]], w = [11, 13, 13, 12, 10]; return round(p, w, k.c) + [0.36, 0.52, 0.68].map((a) => tube(p, w, k.dd, { a, b: a + 0.05, thin: 1 })).join('') + tube(p, w, k.s, { a: 0.88, dx: -1.4, dy: -0.8, thin: -1.5 }); },
    chest: (k) => bib(30, 276, k.s), coat: (k) => both(stripe(k.body, 0.8, 0.95, 30, 268, k.dd) + stripe(k.body, 1.1, 1.22, 34, 296, k.dd)),
  },
  dog: {
    main: '#d99a5b', second: '#fff6ea', extra: '#8a4f35', hy: 142, body: [54, 60], sit: 'cat', arm: [18, 15], leg: 21, eye: [32, -9, 16.5], mouth: [0, 43, 1.05], cheek: [54, 24], hat: [-68, 0.86], bow: [56, -52],
    head: [0, -72, 46, -72, 74, -46, 77, -6, 81, 42, 50, 76, 0, 76],
    hand: (k) => k.s, foot: (k) => k.s,
    marks: (k) => fill('M0 -72C9 -60 9 -30 16 -4L-16 -4C-9 -30 -9 -60 0 -72Z', k.s) + fill('M-20 -24C-40 -34 -58 -20 -56 0C-54 16 -40 18 -26 12C-14 6 -10 -16 -20 -24Z', k.x),
    muzzle: (k) => oval(0, 36, 45, 33, k.sd) + oval(-2, 34, 43, 31, k.s) + nose(20, 15) + line('M0 28V43', INK, 3.4) + [[-24, 36], [-30, 44], [24, 36], [30, 44]].map(([x, y]) => oval(x!, y!, 1.8, 1.8, k.x)).join(''),
    over: (k) => both(fill('M36 -64C62 -72 90 -52 100 -14C108 18 106 48 90 52C70 56 66 26 62 0C60 -24 48 -40 36 -64Z', dark(k.x, 0.25)) + fill('M36 -64C62 -72 86 -52 95 -14C102 16 100 44 88 47C72 48 68 24 65 -2C62 -26 48 -42 36 -64Z', k.x)),
    tail: (k) => { const p: P[] = sits(k) ? [[-30, 350], [-82, 350], [-112, 312], [-106, 268]] : [[-30, 318], [-78, 312], [-104, 276], [-98, 234]], w = [14, 15, 13, 7]; return round(p, w, k.c) + tube(p, w, k.sd, { a: 0.7 }) + tube(p, w, k.s, { a: 0.7, dx: -2.8, dy: -1.6, thin: 2.5 }); },
    chest: (k) => belly(204, 304, 32, k.s),
  },
  rabbit: {
    main: '#f1e3d6', second: '#ffffff', extra: '#f6b3ba', hy: 172, body: [44, 58], sit: 'plush', arm: [14, 13], leg: 20, eye: [34, 0, 17.5], mouth: [0, 34, 0.72], cheek: [50, 26], hat: [-54, 0.62], bow: [34, -52],
    head: [0, -58, 40, -58, 68, -36, 74, 6, 80, 44, 46, 64, 0, 64],
    back: (k) => { const one = (x: number, a: number) => at(x, -30, fill('M-20 14C-26 -40 -24 -108 -2 -122C22 -112 26 -40 20 14Z', k.c) + fill('M6 14C14 -40 12 -104 -2 -122C22 -112 26 -40 20 14Z', k.d) + fill('M-11 14C-15 -36 -14 -88 -2 -102C12 -88 15 -36 11 14Z', k.x), a); return one(-30, -11) + one(32, 15); },
    muzzle: (k) => fill('M0 14C10 14 14 22 24 24C42 28 40 54 20 56Q8 58 0 56Q-8 58 -20 56C-40 54 -42 28 -24 24C-14 22 -10 14 0 14Z', k.s) + nose(24, 7.5, '#e77f8e') + whiskers(46, 32, k.dd),
    tail: (k) => { const [x, y] = sits(k) ? [-68, 340] : [-60, 316]; return [[-14, -8, 15], [-18, 8, 14], [0, 14, 15], [2, -10, 18]].map(([a, b, r]) => oval(x + a! + 2, y + b! + 2, r!, r!, k.sd)).join('') + [[-14, -8, 14], [-18, 8, 13], [0, 14, 13], [2, -8, 18]].map(([a, b, r]) => oval(x + a!, y + b!, r!, r!, k.s)).join(''); },
    coat: (k) => belly(214, 350, 34, k.s),
  },
  bear: {
    main: '#a8683f', second: '#f3d3a6', hy: 144, body: [66, 78], sit: 'plush', arm: [21, 18], leg: 25, eye: [35, -9, 14.5], mouth: [0, 40, 0.86], cheek: [62, 22], hat: [-66, 0.94], bow: [54, -58],
    head: [0, -70, 52, -70, 88, -42, 92, 4, 96, 50, 54, 74, 0, 74],
    back: (k) => roundEars(70, -50, 27, k.c, k.s),
    muzzle: (k) => oval(1, 33, 39, 30, k.sd) + oval(-1, 31, 37, 28, k.s) + nose(18, 14) + line('M0 26V39', INK, 3.4),
    tail: (k) => oval(-70, sits(k) ? 350 : 322, 17, 17, k.d),
    coat: (k) => belly(216, 346, 46, k.s),
  },
  panda: {
    main: '#fbf8f3', second: '#38343f', hy: 146, body: [66, 80], sit: 'plush', arm: [22, 19], leg: 26, eye: [38, 2, 15], mouth: [0, 38, 0.76], cheek: [64, 34], hat: [-68, 1], bow: [58, -58],
    head: [0, -72, 56, -72, 98, -44, 102, 6, 105, 50, 58, 74, 0, 74],
    hand: (k) => k.s, foot: (k) => k.s,
    back: (k) => roundEars(74, -54, 27, k.s, mix(k.s, '#ffffff', 0.16)),
    limbs: (k) => k.s,
    marks: (k) => both(oval(41, 4, 25, 30, k.s, spin(41, 4, 28))),
    muzzle: (k) => oval(0, 34, 27, 19, k.d, ' opacity=".45"') + nose(23, 11) + line('M0 29V38', INK, 3.2),
    tail: (k) => oval(-70, sits(k) ? 350 : 322, 17, 17, k.d),
    coat: (k) => { const e = cut(k.body, 0, 0.92); return both(fill(`M0 ${n(e.from[1])}${e.d}Q34 262 0 256Z`, k.s)); },
  },
  lion: {
    main: '#f5b946', second: '#fff0cf', extra: '#b8562b', low: 22, hy: 136, body: [54, 62], sit: 'cat', arm: [19, 16], leg: 21, eye: [31, -8, 15.5], mouth: [0, 39, 0.9], cheek: [50, 22], hat: [-78, 0.98], bow: [66, -66],
    head: [0, -60, 42, -60, 66, -42, 70, -4, 74, 42, 44, 68, 0, 68],
    back: (k) => { const ring = (r: number, c: string, m: number, turn: number, o: number) => { let d = ''; for (let i = 0; i < m; i++) { const f = (t: number, q: number): string => { const a = (t / m) * Math.PI * 2 + turn; return `${n(Math.sin(a) * q * 1.04)} ${n(4 - Math.cos(a) * q)}`; }; d += `${i ? '' : 'M' + f(0, r * 0.9)}C${f(i + 0.1, r * 1.12)} ${f(i + 0.7, r * 1.16)} ${f(i + 1, r * 0.9)}`; } return fill(d + 'Z', c, o ? ` transform="translate(${o} ${o})"` : ''); };
      return ring(107, dark(k.x, 0.22), 13, 0.1, 1) + ring(101, k.x, 13, 0.1, -2) + ring(84, mix(k.x, k.c, 0.32), 11, 0.3, 0) + roundEars(56, -48, 20, k.c, k.s); },
    muzzle: (k) => fill('M-13 -16C-10 6 -14 12 -26 22C-46 32 -42 60 -18 60Q-8 62 0 60Q8 62 18 60C42 60 46 32 26 22C14 12 10 6 13 -16Z', k.s) + nose(22, 15, '#7b3b2e') + line('M0 30V39', INK, 3.4) + both([[24, 38], [29, 46], [20, 47]].map(([x, y]) => oval(x!, y!, 1.7, 1.7, k.x)).join('')),
    tail: (k) => { const p: P[] = sits(k) ? [[-24, 362], [-86, 372], [-126, 334], [-118, 288]] : [[-24, 322], [-84, 336], [-122, 300], [-116, 254]]; const [x, y] = p[3]!; return round(p, [10, 9, 8, 7], k.c) + fill(`M${x - 14} ${y + 12}C${x - 32} ${y - 8} ${x - 22} ${y - 26} ${x - 6} ${y - 46}C${x + 2} ${y - 30} ${x + 28} ${y - 14} ${x + 12} ${y + 12}Q${x} ${y + 22} ${x - 14} ${y + 12}Z`, k.x); },
    chest: (k) => bib(44, 282, k.x),
  },
  tiger: {
    main: '#f59a37', second: '#fff7ec', extra: '#3a2a35', hy: 144, body: [58, 66], sit: 'cat', arm: [20, 17], leg: 22, eye: [37, -5, 16], iris: '#f6d35c', mouth: [0, 40, 0.94], cheek: [66, 30], hat: [-64, 0.92], bow: [54, -58],
    head: [0, -66, 50, -68, 84, -44, 88, -2, 90, 16, 98, 28, 102, 42, 84, 66, 44, 74, 0, 74],
    hand: (k) => k.s, foot: (k) => k.s,
    back: (k) => roundEars(66, -48, 25, k.c, k.s) + both(fill('M54 -69C60 -74 72 -74 80 -68C74 -62 60 -62 54 -69Z', k.x)),
    marks: (k) => { const e = cut(kinds.tiger!.head, 1.62, 3); return both(fill(`M${n(e.from[0])} ${n(e.from[1])}${e.d}L0 60C24 62 60 50 ${n(e.from[0])} ${n(e.from[1])}Z`, k.s)) + both(fill('M12 -30C26 -46 52 -44 58 -26C46 -28 26 -24 12 -30Z', k.s)) + fill('M-26 -64Q0 -52 26 -64Q12 -48 0 -47Q-12 -48 -26 -64Z', k.x) + fill('M-17 -44Q0 -34 17 -44Q8 -31 0 -30Q-8 -31 -17 -44Z', k.x)
      + both(stripe(kinds.tiger!.head, 0.72, 0.84, 62, -18, k.x) + stripe(kinds.tiger!.head, 1.05, 1.5, 66, 6, k.x) + stripe(kinds.tiger!.head, 2.1, 2.26, 62, 38, k.x)); },
    muzzle: (k) => both(oval(20, 42, 26, 21, k.s)) + oval(0, 56, 20, 13, k.s) + fill('M-11 -10L11 -10L15 20L-15 20Z', k.l) + nose(23, 13, '#e0697a') + line('M0 30V40', INK, 3.4) + both([[26, 40], [31, 47], [22, 48]].map(([x, y]) => oval(x!, y!, 1.7, 1.7, k.x)).join('')),
    tail: (k) => { const p: P[] = sits(k) ? [[-24, 360], [-86, 376], [-132, 340], [-122, 284], [-146, 246]] : [[-24, 324], [-86, 342], [-126, 304], [-114, 250], [-140, 218]], w = [13, 14, 14, 13, 11]; return round(p, w, k.c) + [0.3, 0.44, 0.58, 0.72].map((a) => tube(p, w, k.x, { a, b: a + 0.05, thin: 1 })).join('') + tube(p, w, k.x, { a: 0.89, dx: -1.4, dy: -0.8, thin: -1.5 }); },
    chest: (k) => bib(38, 284, k.s), coat: (k) => both(stripe(k.body, 0.72, 0.86, 38, 252, k.x) + stripe(k.body, 1, 1.12, 44, 276, k.x) + stripe(k.body, 1.24, 1.36, 48, 304, k.x)),
  },
  elephant: {
    main: '#8fa9c9', second: '#f7b9c0', hy: 138, body: [68, 80], sit: 'plush', arm: [22, 20], leg: 28, eye: [41, -10, 15], cheek: [55, 18], hat: [-68, 0.86], bow: [46, -60],
    head: [0, -72, 44, -72, 74, -48, 76, -6, 78, 40, 48, 64, 0, 64],
    back: (k) => { const one = fill('M42 -44C74 -84 142 -76 150 -22C156 24 128 66 92 60C68 56 52 34 44 14Z', k.d) + fill('M42 -44C74 -82 136 -74 144 -23C150 20 124 60 92 55C68 52 52 34 44 14Z', k.c) + fill('M56 -34C82 -60 122 -56 128 -18C132 14 114 42 92 40C74 38 62 24 56 6Z', k.s); return both(one); },
    muzzle: () => '',
    over: (k) => { const p: P[] = k.mood === 'sad' || k.mood === 'asleep' ? [[0, 0], [0, 34], [2, 62], [8, 84]] : [[0, 0], [0, 34], [14, 64], [46, 66], [58, 42]], w = p.length === 5 ? [23, 21, 17, 14, 12] : [23, 21, 17, 13];
      const end = p[p.length - 1]!; return both(fill('M22 30C28 44 38 48 46 42C46 54 28 60 18 46Z', '#fffaf0')) + mouth(k, [-24, 48, 0.62]) + tube(p, w.map((v) => v + 3), k.d) + tube(p, w, k.c) + tube(p, w.map((v) => v * 0.42), k.l, { dx: -7, b: 0.5 }) + [0.2, 0.34, 0.48].map((a) => { const y = 6 + a * 90; return line(`M${n(-12 + a * 6)} ${n(y)}Q${n(2 + a * 4)} ${n(y + 6)} ${n(15 + a * 5)} ${n(y - 1)}`, k.d, 2.6); }).join('') + oval(end[0], end[1] - (p.length === 5 ? 6 : -6), 7, 4, k.dd); },
    foot: (k) => k.c,
    tail: (k) => { const y = sits(k) ? 340 : 306; return line(`M-60 ${y}Q-104 ${y - 4} -110 ${y + 26}`, k.d, 8) + oval(-111, y + 32, 7, 12, k.dd); },
    coat: (k) => belly(216, 344, 44, k.l),
  },
  monkey: {
    main: '#8a5a3c', second: '#f7cfa4', pale: true, hy: 144, body: [48, 56], sit: 'plush', arm: [14, 13], leg: 18, eye: [27, -8, 15.5], mouth: [0, 36, 1.16], cheek: [46, 24], hat: [-66, 0.86], bow: [48, -58],
    head: [0, -70, 46, -70, 78, -46, 80, -4, 82, 44, 50, 70, 0, 70],
    hand: (k) => k.s, foot: (k) => k.s,
    back: (k) => roundEars(84, -4, 27, k.c, k.s),
    marks: (k) => fill('M0 -70C-4 -84 -16 -88 -22 -82C-14 -80 -10 -72 -12 -62ZM-4 -66C0 -88 12 -94 22 -88C12 -84 8 -76 10 -62Z', k.c) + fill('M0 -28C14 -46 52 -44 54 -12C55 4 50 8 56 22C62 50 34 63 0 63C-34 63 -62 50 -56 22C-50 8 -55 4 -54 -12C-52 -44 -14 -46 0 -28Z', k.s),
    muzzle: (k) => both(oval(5.5, 17, 2.6, 3.4, k.dd)) + line('M-15 10Q0 3 15 10', k.sd, 3),
    tail: (k) => { const y = sits(k) ? 0 : -26, p: P[] = [[-20, 350 + y], [-76, 372 + y], [-126, 336 + y], [-122, 280 + y], [-126, 254 + y], [-148, 240 + y], [-170, 252 + y], [-172, 276 + y], [-154, 284 + y]]; return round(p, [9, 9, 8.5, 8, 7.8, 7.5, 7, 6.5, 6], k.c); },
    coat: (k) => belly(214, 344, 34, k.s),
  },
  pig: {
    main: '#f7a9b4', second: '#f48796', hy: 148, body: [66, 80], sit: 'plush', arm: [19, 15], leg: 22, hoof: true, eye: [44, -12, 14.5], mouth: [0, 50, 0.9], cheek: [66, 24], hat: [-58, 0.9], bow: [40, -52],
    head: [0, -62, 54, -64, 90, -40, 96, 8, 100, 52, 54, 74, 0, 74],
    hand: (k) => k.dd, foot: (k) => k.dd,
    muzzle: (k) => oval(1, 24, 34, 24, k.dd) + oval(-1, 22, 33, 22.5, k.s) + oval(-8, 13, 17, 7, light(k.s, 0.4), ' opacity=".6"') + both(oval(11, 24, 5.5, 8, dark(k.s, 0.55))),
    over: (k) => both(fill('M28 -56C44 -86 84 -92 92 -76C98 -60 92 -34 80 -22C74 -36 52 -50 28 -56Z', k.dd) + fill('M28 -56C44 -84 80 -90 88 -75C93 -60 88 -40 78 -28C70 -40 50 -52 28 -56Z', k.s)),
    tail: (k) => { const y = sits(k) ? 336 : 304; return line(`M-62 ${y}C-92 ${y + 12} -112 ${y - 6} -98 ${y - 20}C-84 ${y - 30} -78 ${y - 4} -98 ${y}C-112 ${y + 2} -124 ${y - 10} -124 ${y - 22}`, k.dd, 8); },
    coat: (k) => belly(218, 346, 44, k.l),
  },
  cow: {
    main: '#fbf5ee', second: '#4a3a40', extra: '#f6b2ae', hy: 144, body: [60, 72], sit: 'cat', arm: [18, 16], leg: 21, hoof: true, eye: [35, -15, 15.5], mouth: [0, 55, 0.86], hat: [-68, 0.7], bow: [46, -60],
    head: [0, -72, 40, -74, 66, -54, 69, -18, 70, 4, 68, 20, 68, 40, 66, 70, 38, 82, 0, 82],
    hand: (k) => k.s, foot: (k) => k.s,
    back: (k) => both(fill('M34 -54C48 -62 58 -74 56 -98C78 -84 80 -52 56 -36Z', '#e9cfa0') + fill('M56 -98C78 -84 80 -52 56 -36L52 -44C68 -58 68 -80 56 -98Z', '#cda874')
      + fill('M50 -40C76 -64 116 -56 124 -34C116 -10 80 -6 52 -16Z', dark(k.s, 0.3)) + fill('M50 -40C76 -62 112 -55 119 -35C112 -14 80 -10 52 -18Z', k.s) + fill('M64 -34C82 -48 102 -44 108 -35C100 -22 82 -20 64 -24Z', k.x)),
    marks: (k) => { const e = cut(kinds.cow!.head, 0.12, 1.55); return fill(`M${n(e.from[0])} ${n(e.from[1])}${e.d}C46 16 20 14 14 -10C8 -34 4 -50 ${n(e.from[0])} ${n(e.from[1])}Z`, k.s) + fill('M-30 -62C-34 -80 -18 -88 -8 -82C-2 -92 18 -90 24 -76C32 -72 32 -62 26 -58C20 -62 16 -60 13 -48C6 -56 2 -56 -4 -44C-9 -54 -14 -56 -20 -50C-22 -58 -26 -60 -30 -62Z', mix(k.s, '#a5623a', 0.45)); },
    muzzle: (k) => oval(1, 48, 64, 37, dark(k.x, 0.18)) + oval(-1, 46, 62, 35, k.x) + oval(-20, 28, 22, 8, '#ffffff', ' opacity=".28"') + both(oval(25, 38, 6, 8, dark(k.x, 0.55), spin(25, 38, 18))),
    tail: (k) => { const y = sits(k) ? 342 : 300; return line(`M-54 ${y}C-96 ${y - 14} -124 ${y - 4} -120 ${y + 22}`, k.d, 9) + fill(`M-126 ${y + 16}C-140 ${y + 34} -132 ${y + 46} -120 ${y + 50}C-106 ${y + 44} -104 ${y + 32} -114 ${y + 16}Z`, k.s); },
    chest: (k) => sits(k) ? fill('M-98 338C-100 312 -72 300 -58 312C-48 324 -62 330 -60 346C-62 364 -92 362 -98 338Z', k.s) : '',
    coat: (k) => { const a = cut(k.body, 0.62, 1.4), b = cut(k.body, 1.5, 1.86); return fill(`M${n(a.from[0])} ${n(a.from[1])}${a.d}C40 312 34 290 40 272C28 262 34 240 ${n(a.from[0])} ${n(a.from[1])}Z`, k.s) + flip(fill(`M${n(b.from[0])} ${n(b.from[1])}${b.d}C24 342 20 318 36 312C46 302 58 306 ${n(b.from[0])} ${n(b.from[1])}Z`, k.s)); },
  },
  mouse: {
    main: '#a9a5b8', second: '#f9c3c9', hy: 162, body: [40, 54], sit: 'plush', arm: [12, 11], leg: 16, eye: [31, -6, 16], mouth: [0, 46, 0.72], cheek: [48, 24], hat: [-50, 0.7], bow: [30, -48],
    head: [0, -54, 40, -56, 66, -36, 70, 0, 73, 34, 34, 60, 14, 68, 8, 71, 4, 72, 0, 72],
    hand: (k) => k.s, foot: (k) => k.s,
    back: (k) => roundEars(74, -54, 48, k.c, k.s),
    muzzle: (k) => fill('M0 12C16 12 40 28 36 42C30 54 20 60 12 65Q0 72 -12 65C-20 60 -30 54 -36 42C-40 28 -16 12 0 12Z', k.l) + nose(32, 9.5, '#e56b80') + whiskers(38, 38, k.dd),
    tail: (k) => { const y = sits(k) ? 0 : -24; return tube([[-20, 356 + y], [-82, 380 + y], [-132, 352 + y], [-120, 300 + y], [-150, 266 + y], [-172, 286 + y]], [7, 6.5, 6, 5, 4, 2], k.sd); },
    coat: (k) => belly(222, 350, 32, k.l),
  },
  dragon: {
    main: '#4fb58a', second: '#ffe3a1', extra: '#f2795a', hy: 142, body: [58, 70], sit: 'plush', arm: [16, 14], leg: 23, eye: [38, -14, 16], iris: '#ffc84a', slit: true, mouth: [0, 50, 1.04], cheek: [60, 22], hat: [-60, 0.88], bow: [38, -56],
    head: [0, -66, 48, -66, 78, -42, 78, -10, 78, 6, 74, 12, 78, 28, 82, 60, 46, 76, 0, 76],
    behind: (k) => { const up = k.pose === 'jumping' || k.pose === 'waving' ? -16 : 0; return at(0, 236, both(fill('M22 36C40 -20 86 -66 150 -70C146 -50 152 -34 170 -22C150 -16 142 0 146 20C126 14 108 22 104 42C80 28 52 40 22 60Z', dark(k.x, 0.24)) + fill('M22 36C40 -18 84 -60 142 -64C120 -40 108 -10 104 34C80 22 52 36 22 56Z', k.x) + line('M30 36C52 -6 90 -46 142 -65M46 34C70 10 100 -4 158 -22M58 36C80 26 104 22 140 16', dark(k.x, 0.34), 4.5)), up / 4); },
    back: (k) => both(fill('M30 -48C36 -72 34 -92 22 -112C52 -106 74 -78 62 -40Z', '#fff0cf') + fill('M22 -112C52 -106 74 -78 62 -40L52 -44C60 -74 44 -98 22 -112Z', '#e3bd84') + line('M37 -66Q48 -62 62 -66M37 -82Q46 -78 56 -81', '#d9ae74', 3) + fill('M66 -22C88 -46 108 -44 118 -48C112 -34 116 -26 122 -18C110 -18 106 -8 108 4C94 -6 84 6 68 14Z', k.x)),
    marks: (k) => fill('M-13 -62Q-6 -92 2 -98Q12 -86 13 -62Q0 -52 -13 -62Z', k.x) + fill('M-10 -38Q-2 -54 0 -58Q4 -54 10 -38Q0 -30 -10 -38Z', k.d) + both(oval(62, 2, 4, 3.5, k.d) + oval(55, -46, 4.5, 3.5, k.d) + oval(66, -30, 3.5, 3, k.d)),
    muzzle: (k) => fill('M0 8C30 4 62 16 66 38C68 60 36 71 0 71C-36 71 -68 60 -66 38C-62 16 -30 4 0 8Z', k.l) + both(oval(16, 25, 4.5, 6, k.dd, spin(16, 25, 24))),
    over: (k) => k.mood === 'happy' ? both(fill('M17 53L26 50L22 61Z', '#fff')) : '',
    tail: (k) => { const y = sits(k) ? 0 : -30, p: P[] = [[-20, 352 + y], [-78, 368 + y], [-132, 350 + y], [-150, 304 + y]]; return fill(`M-160 ${312 + y}C-180 ${300 + y} -178 ${282 + y} -152 ${262 + y}C-124 ${280 + y} -122 ${298 + y} -140 ${312 + y}Q-150 ${304 + y} -160 ${312 + y}Z`, k.x) + round(p, [26, 20, 13, 7], k.c); },
    coat: (k) => belly(210, 348, 40, k.s) + [240, 262, 284, 306, 328].map((y, i) => line(`M${-26 - i * 2.5} ${y}Q0 ${y + 9} ${26 + i * 2.5} ${y}`, k.sd, 3.4)).join(''),
  },
  frog: {
    main: '#6cc04a', second: '#f3f7c0', hy: 170, body: [54, 66], sit: 'frog', arm: [13, 11], leg: 18, webbed: true, eye: [54, -50, 18], iris: '#ffd75e', cheek: [78, 14], hat: [-44, 0.62], bow: [0, -44],
    head: [0, -46, 60, -50, 102, -24, 108, 14, 112, 50, 62, 68, 0, 68],
    back: (k) => both(oval(55, -44, 34, 34, k.d)) + both(oval(53, -45, 32, 32, k.c)),
    marks: (k) => fill(`M-104 26C-96 56 -56 68 0 68C56 68 96 56 104 26C70 44 40 48 0 48C-40 48 -70 44 -104 26Z`, k.s) + both(oval(55, -48, 26, 26, k.l)) + [[-16, -24, 6, 4], [4, -32, 4, 3], [18, -22, 5, 3.5]].map(([x, y, a, b]) => oval(x!, y!, a!, b!, k.d)).join(''),
    muzzle: (k) => { const m = k.mood, y = 24, ink = inkOn(k.c); return both(oval(8, -2, 2.6, 3.6, k.dd)) + (m === 'happy' ? fill('M-64 18Q0 44 64 18Q52 60 0 60Q-52 60 -64 18Z', '#7a2438') + fill('M-34 50Q0 32 34 50Q18 58 0 58Q-18 58 -34 50Z', ROSE) + line('M-70 14Q-66 18 -62 19Q0 44 62 19Q66 18 70 14', ink, 3.6) : m === 'surprised' ? oval(0, 34, 15, 17, '#7a2438') + oval(0, 43, 10, 6, ROSE) : m === 'sad' || m === 'angry' ? line(`M-46 ${y + 18}Q0 ${y - 4} 46 ${y + 18}`, ink, 3.6) : line(`M-64 ${y - 6}Q0 ${y + 26} 64 ${y - 6}`, ink, 3.6)); },
    coat: (k) => belly(214, 350, 42, k.s),
  },
  turtle: {
    main: '#8ccf72', second: '#f8e3a4', extra: '#a86a3d', hy: 140, body: [58, 70], sit: 'plush', arm: [18, 16], leg: 23, eye: [34, -8, 17], mouth: [0, 34, 1.02], cheek: [56, 24], hat: [-60, 0.84], bow: [38, -54],
    head: [0, -64, 44, -66, 74, -42, 77, -4, 81, 40, 46, 64, 0, 64],
    behind: (k) => { const y = sits(k) ? 288 : 270, r = (a: number, c: string, dx = 0) => oval(dx, y, 124 + a, 100 + a, c); return r(0, dark(k.x, 0.34)) + r(-4, light(k.x, 0.34), -2) + r(-13, k.x, -1) + both([[-84, -34], [-100, 6], [-90, 46]].map(([a, b]) => oval(-a!, y + b! - 4, 14, 18, dark(k.x, 0.2), spin(-a!, y + b! - 4, b! * 0.6))).join('')); },
    muzzle: (k) => both(oval(6, 17, 2.4, 3, k.dd)) + [[-20, -44, 7, 5], [0, -50, 5, 4], [16, -42, 8, 5]].map(([x, y, a, b]) => oval(x!, y!, a!, b!, k.d)).join(''),
    tail: (k) => fill(sits(k) ? 'M-88 340L-132 382L-70 384Z' : 'M-70 330L-116 366L-50 352Z', k.d),
    coat: (k) => { const y0 = 206, y1 = sits(k) ? 372 : 346; return belly(y0, y1, 50, k.sd) + belly(y0, y1 - 4, 46, k.s) + line(`M0 214V${y1 - 8}M-39 254Q0 262 39 254M-46 298Q0 308 46 298`, k.sd, 3.6); },
  },
  owl: {
    main: '#9a6a4c', second: '#fbe6c4', extra: '#f2a33a', pale: true, hy: 138, body: [74, 84], sit: 'bird', wing: true, eye: [36, 0, 23], iris: '#ffc53d', cheek: [70, 38], hat: [-60, 0.84], bow: [44, -58],
    head: [0, -62, 50, -62, 92, -48, 96, 4, 98, 52, 60, 76, 0, 76],
    back: (k) => both(fill('M26 -54C48 -62 70 -72 86 -90C98 -66 100 -36 90 -10Z', k.d) + fill('M26 -54C48 -61 68 -70 83 -84C92 -62 94 -38 86 -14Z', k.c)),
    marks: (k) => both(oval(37, 3, 45, 47, k.d) + oval(37, 2, 42, 44, k.s) + oval(37, 1, 33, 35, k.sd, ' opacity=".7"')) + fill('M0 -62C-18 -54 -12 -30 0 -14C12 -30 18 -54 0 -62Z', k.dd),
    muzzle: (k) => fill('M0 14C12 16 16 26 12 34Q6 48 0 52Q-6 48 -12 34C-16 26 -12 16 0 14Z', k.x) + fill('M0 14C12 16 16 26 12 34Q6 48 0 52Q6 34 0 14Z', dark(k.x, 0.2)) + (k.mood === 'happy' || k.mood === 'reading' || k.mood === 'surprised' ? fill(`M-9 44Q0 ${k.mood === 'surprised' ? 68 : 62} 9 44Q4 50 0 52Q-4 50 -9 44Z`, '#7a2438') : ''),
    tail: (k) => { const y = sits(k) ? 330 : 312; return fill(`M-30 ${y}L-40 ${y + 48}Q-26 ${y + 56} -14 ${y + 50}Q0 ${y + 58} 14 ${y + 50}Q26 ${y + 56} 40 ${y + 48}L30 ${y}Z`, k.dd); },
    coat: (k) => { const y = sits(k) ? 12 : 0; let s = belly(206, 352 + y, 58, k.s); [[232, 3], [256, 4], [280, 4], [304, 4], [328, 3]].forEach(([b, m], i) => { for (let j = 0; j < m!; j++) { const x = (j - (m! - 1) / 2) * 23 + (i % 2 && m === 4 ? 0 : 0); s += line(`M${n(x - 8)} ${b! + y}Q${n(x)} ${b! + y + 12} ${n(x + 8)} ${b! + y}`, mix(k.c, k.s, 0.3), 4); } }); return s; },
  },
  penguin: {
    main: '#3c4664', second: '#ffffff', extra: '#f9a12e', pale: true, hy: 138, body: [72, 88], sit: 'bird', wing: true, eye: [30, -4, 15], cheek: [46, 24], hat: [-66, 0.84], bow: [46, -56],
    head: [0, -70, 46, -70, 78, -44, 81, 0, 84, 44, 58, 76, 0, 76],
    marks: (k) => fill('M0 -20C10 -46 60 -42 62 -4C64 34 44 66 0 70C-44 66 -64 34 -62 -4C-60 -42 -10 -46 0 -20Z', k.s),
    muzzle: (k) => { const open = k.mood === 'happy' || k.mood === 'reading' || k.mood === 'surprised'; return (open ? fill(`M-15 20Q0 ${k.mood === 'surprised' ? 64 : 48} 15 20Z`, dark(k.x, 0.34)) + fill('M-8 29Q0 26 8 29Q4 34 0 34Q-4 34 -8 29Z', ROSE) : fill('M-14 21Q0 34 14 21Z', dark(k.x, 0.28))) + fill('M0 6C10 7 22 16 22 21Q10 27 0 27Q-10 27 -22 21C-22 16 -10 7 0 6Z', k.x) + oval(-6, 13, 6, 2.6, '#fff', ' opacity=".5"'); },
    tail: (k) => { const y = sits(k) ? 366 : 340; return fill(`M-40 ${y - 20}L-92 ${y + 16}L-30 ${y + 14}Z`, k.d); },
    coat: (k) => belly(196, sits(k) ? 376 : 358, 62, k.s),
  },
  bird: {
    main: '#4aa8e8', second: '#ffe9c9', extra: '#ffab2e', pale: true, hy: 160, body: [74, 78], sit: 'bird', wing: true, eye: [32, -8, 16.5], cheek: [54, 18], hat: [-58, 0.8], bow: [40, -50],
    head: [0, -62, 44, -62, 78, -40, 82, 6, 84, 50, 52, 70, 0, 70],
    back: (k) => fill('M-14 -46C-34 -66 -36 -88 -26 -98C-18 -90 -12 -82 -8 -76C-8 -96 4 -110 16 -110C14 -96 14 -88 14 -80C22 -90 32 -94 40 -90C34 -74 26 -56 14 -46Z', k.d),
    marks: (k) => both(fill('M4 26C10 -2 22 -34 40 -32C62 -30 68 4 60 30C52 50 30 58 4 58Z', k.s)) + fill('M-6 20H6V58H-6Z', k.s),
    muzzle: (k) => { const open = k.mood === 'happy' || k.mood === 'reading' || k.mood === 'surprised'; return at(4, 0, (open ? fill('M-12 20Q6 46 16 20Z', dark(k.x, 0.34)) + oval(3, 27, 6, 3.5, ROSE) : fill('M-11 19Q6 35 16 19Z', dark(k.x, 0.3))) + fill('M-15 18C-14 6 0 1 8 5C16 9 24 17 30 23Q8 27 -15 18Z', k.x) + oval(1, 11, 6, 2.6, '#fff', ' opacity=".5"')); },
    tail: (k) => { const y = sits(k) ? 330 : 306; return [[-28, k.dd], [-4, k.d], [18, k.c]].map(([a, c]) => tube([[-40, y], [-86, y - 2 + (a as number) * 0.5], [-140, y - 14 + (a as number)]], [12, 13, 11], c as string)).join(''); },
    coat: (k) => belly(200, sits(k) ? 362 : 344, 50, k.s) + line('M-20 284Q-12 292 -4 284M4 284Q12 292 20 284M-8 304Q0 312 8 304', k.sd, 3.6),
  },
};

/** Things to wear, in the space of the head (scarf: of the body). */
const red = '#e5484d', teal = '#1f9d97';
const accent = (c: string) => { const [r, g, b] = rgb(c); return r! > g! * 1.25 && r! > b! * 1.15 && lum(c) < 0.8 ? teal : red; };
function wear(name: string, kind: Kind, k: Ink): string {
  const [hy, hs] = kind.hat ?? [-60, 0.9], a = accent(k.c), [ex, ey, er] = kind.eye;
  if (name === 'glasses') { const r = Math.min(er * 1.55, ex - 5) + (kind.iris ? 1 : 0), c = lum(k.c) < 0.42 && !kind.marks ? '#ffd166' : '#3a3350'; return both(`<circle cx="${ex}" cy="${ey + 1}" r="${n(r)}" fill="#dff3ff" fill-opacity=".12" stroke="${c}" stroke-width="5"/>` + line(`M${n(ex + r)} ${ey - 3}L${n(ex + r + 12)} ${ey - 8}`, c, 5)) + line(`M${n(-ex + r)} ${ey - 1}Q0 ${ey - 9} ${n(ex - r)} ${ey - 1}`, c, 5); }
  if (name === 'hat') return at(-3, hy + 8, fill('M-40 0C-40 -34 -34 -56 -22 -58Q-8 -50 0 -52Q10 -52 22 -58C34 -56 40 -34 40 0Z', '#6c4fa3') + fill('M14 -55Q18 -57 22 -58C34 -56 40 -34 40 0H22C26 -20 22 -42 14 -55Z', '#533a86') + fill('M-40 -4C-40 -10 -40 -14 -39 -19Q0 -8 39 -19C40 -14 40 -10 40 -4Q0 8 -40 -4Z', '#ffc94d') + fill('M-68 -4C-62 -12 -48 -8 -40 -5Q0 7 40 -5C48 -8 62 -12 68 -4C62 14 28 20 0 20C-28 20 -62 14 -68 -4Z', '#7d5fb8'), -5, hs);
  if (name === 'crown') return at(0, hy + 10, fill('M-42 6L-50 -36L-27 -17L0 -48L27 -17L50 -36L42 6Q0 20 -42 6Z', '#ffc93c') + fill('M42 6L50 -36L27 -17L18 -27L24 12Q34 9 42 6Z', '#eda31f') + fill('M-42 6L-44 -4Q0 10 44 -4L42 6Q0 20 -42 6Z', '#f0a626') + [[-50, -38, 6], [0, -50, 7], [50, -38, 6]].map(([x, y, r]) => oval(x!, y!, r!, r!, '#ffe08a')).join('') + oval(0, -10, 7, 8, red) + both(oval(24, -7, 5, 5.5, '#3aa6dd')), 0, hs * 0.94);
  if (name === 'bow') { const [x, y] = kind.bow ?? [50, -56]; return at(x, y, both(fill('M4 0C14 -20 36 -26 42 -18C46 -6 46 10 41 18C34 24 14 16 4 0Z', a) + fill('M4 0C16 -2 30 2 40 10Q42 14 41 18C34 24 14 16 4 0Z', dark(a, 0.24))) + oval(0, 0, 10, 11, dark(a, 0.12)) + oval(-2, -2, 6, 7, light(a, 0.2)), x > 10 ? 14 : 0, 0.92); }
  return '';
}
function headphones(kind: Kind, k: Ink): [string, string] {
  const w = Math.max(...kind.head.filter((_, i) => i % 2 === 0)) + (kind.back && kind.sit === 'frog' ? 2 : 0), top = kind.head[1]! - 8, a = accent(k.c), y = 4;
  const band = `M${n(-w - 2)} ${y}C${n(-w - 6)} ${n(top * 0.9)} ${n(-w * 0.55)} ${top} 0 ${top}C${n(w * 0.55)} ${top} ${n(w + 6)} ${n(top * 0.9)} ${n(w + 2)} ${y}`;
  return [line(band, '#3b3a4d', 11) + line(band, '#5d5b75', 4), both(`<rect x="${n(w - 15)}" y="-22" width="28" height="54" rx="14" fill="${dark(a, 0.28)}"/><rect x="${n(w - 5)}" y="-17" width="20" height="44" rx="10" fill="${a}"/>`)];
}

const toe = (c: string) => lum(c) < 0.35 ? mix(c, '#ffffff', 0.24) : dark(c, 0.36);
const paw = (x: number, y: number, r: number, c: string, kind: Kind, a = 0) => at(x, y, kind.webbed ? [-0.8, 0, 0.8].map((t) => oval(t * r, r * 0.75, r * 0.5, r * 0.55, c)).join('') + oval(0, 0, r, r, c)
  : oval(1.5, 1.5, r, r * 0.98, dark(c, 0.2)) + oval(-0.5, -0.5, r - 1.5, r - 2, c) + (kind.hoof ? line(`M0 ${n(r * 0.2)}V${n(r * 0.8)}`, toe(c), 2.6) : line(`M${n(-r * 0.32)} ${n(r * 0.3)}V${n(r * 0.76)}M${n(r * 0.32)} ${n(r * 0.3)}V${n(r * 0.76)}`, toe(c), 2.4)), a);
function foot(x: number, y: number, r: number, c: string, kind: Kind, a = 0): string {
  if (kind.wing) return at(x, y - 3, [-1, 0, 1].map((t) => tube([[0, -6], [t * r * 0.62, 7]], [5.5, 6.5], t > 0 ? dark(c, 0.14) : c)).join(''), a);
  if (kind.webbed) return at(x, y, fill(`M${n(-r * 0.5)} -8C${n(-r)} 0 ${n(-r * 1.5)} 6 ${n(-r * 1.5)} 11Q${n(-r)} 14 ${n(-r * 0.6)} 10Q0 15 ${n(r * 0.6)} 10Q${n(r)} 14 ${n(r * 1.5)} 11C${n(r * 1.5)} 6 ${n(r)} 0 ${n(r * 0.5)} -8Z`, c), a);
  return at(x, y, oval(1, 0.5, r * 1.24, 12.5, dark(c, 0.22)) + oval(-1, -1, r * 1.18, 11, c) + (kind.hoof ? line('M0 0V9', toe(c), 2.6) : line(`M${n(-r * 0.4)} 2V9M${n(r * 0.4)} 2V9`, toe(c), 2.6)), a);
}


const pick = (look: Look, kind: Kind, id: string): Ink => {
  const c = look.color ?? kind.main, s = look.second ?? kind.second, pose = look.pose ?? 'sitting', sit = pose === 'sitting', holds = !!look.holds && !!held(look.holds, `${id}h`);
  const [sw, hw] = kind.body, y0 = 188, y1 = kind.sit === 'bird' ? (sit ? 381 : 360) : sit ? 384 : 352, H = y1 - y0;
  const body: Half = [0, y0, sw * 0.8, y0, sw, y0 + H * 0.14, sw + (hw - sw) * 0.45, y0 + H * 0.45, hw * 1.13, y0 + H * 0.78, hw * 0.86, y1, 0, y1];
  return { c, s, x: kind.extra ?? s, d: dark(c, lum(c) > 0.82 ? 0.15 : 0.2), dd: dark(c, 0.44), l: mix(c, '#fffaf4', 0.5), sd: dark(s, 0.13), body, mood: look.mood ?? (holds ? 'reading' : 'happy'), pose, holds, id };
};

const animal = (kind: Kind): Piece => (look, id) => {
  const k = pick(look, kind, id), { c, d, body, pose, mood } = k, sit = pose === 'sitting', walk = pose === 'walking', jump = pose === 'jumping', worn = look.wears ?? [], name = look.holds ?? '';
  const [sw, hw] = kind.body, [a0, a1] = kind.arm ?? [17, 14], leg = kind.leg ?? 20, hand = kind.hand?.(k) ?? c, sole = kind.wing ? k.x : kind.foot?.(k) ?? c;
  const skin = kind.limbs?.(k) ?? c, far = mix(skin, dark(skin), 0.75);

  // Arms and wings: shoulder, elbow, paw
  const arm = (side: 1 | -1, e: P, p: P, a = 0, tone = skin, from = 0) => { const pts: P[] = [[side * (sw - 10), 226], [side * e[0], e[1]], [side * p[0], p[1]]];
    if (!kind.wing) return round(pts, [a0, (a0 + a1) / 2, a1], tone, from) + paw(side * p[0], p[1], a1 + 2.5, hand, kind, a);
    if (p[1] < 230) { pts[1] = [side * (e[0] + 4), 232]; pts[2] = [side * (p[0] + 6), p[1] - 14]; }
    const w = [a0 * 0.9, a0 * 1.45, a0 * (p[1] < 230 ? 0.8 : 0.62)], tip = kind === kinds.penguin ? c : mix(c, d, 0.55), [hx, hy] = pts[2]!;
    return tube(pts, w, k.dd, { a: from && from + 0.1 }) + tube(pts, w, tip, { a: from, dx: -2.5, dy: -2, thin: 1.5 }) + (from || kind === kinds.penguin ? '' : tube(pts, w.map((v) => v * 0.62), c, { dx: -3, dy: -3, b: 0.62 }))
      + (p[1] < 230 && kind !== kinds.penguin ? line(`M${n(hx - 4)} ${n(hy + 2)}l${n(-side * 3)} 16M${n(hx + 5)} ${n(hy + 4)}l${n(-side * 3)} 16`, k.dd, 2.6, ' opacity=".6"') : ''); };
  /** A raised arm starts behind the head, and its hand is in front. */
  const lift = (side: 1 | -1, e: P, p: P, a = 0) => { arms += arm(side, e, p, a); high += arm(side, e, p, a, skin, 0.62); };
  let low = '', front = '', arms = '', high = '', thing = '';

  // Legs
  const stand = (x: number, y: number, kx: number, ky: number, side: number, a = 0, tone = skin) => { const pts: P[] = [[side * hw * 0.5, 318], [kx, ky], [x, y - Math.max(8, leg - 11)]];
    return kind.wing ? line(`M${n(pts[0]![0])} 340L${n(x)} ${n(y - 6)}`, dark(k.x, 0.14), 9) + foot(x, y, leg, k.x, kind, a)
      : round(pts, [leg + 3, leg, leg - 2], tone) + (kind.hoof ? foot(x, y, leg, sole, kind, a) : foot(x + (walk ? 5 : side * 3), y, leg + 1, sole, kind, a)); };
  if (sit) {
    if (kind.sit === 'cat' && !k.holds) {
      front += both(oval(hw - 3, 344, 35, 41, d) + oval(hw - 6, 343, 33, 39, c)) + foot(-hw - 3, 378, 20, sole, kind) + foot(hw + 3, 378, 20, sole, kind);
      front += [-1, 1].map((q) => round([[q * (sw * 0.5), 204], [q * (leg + 5), 300], [q * (leg + 3), 368]], [leg * 0.9, leg * 0.86, leg * 0.84], c)).join('') + foot(-leg - 3, 378, leg * 0.98, hand, kind) + foot(leg + 3, 378, leg * 0.98, hand, kind);
    } else if (kind.sit === 'plush' || kind.sit === 'cat') {
      const x = hw + 2, one = (q: number) => round([[q * hw * 0.5, 346], [q * x * 0.9, 352]], [leg + 4, leg + 4], skin) + at(q * x, 360, oval(1.5, 1, 25, 29, dark(sole, 0.24)) + oval(-1, -0.5, 23, 27, sole)
        + (kind.hoof ? line('M0 -24V-8', toe(sole), 3) : (() => { const pad = sole === c ? k.s : lum(sole) < 0.35 ? mix(sole, '#ffb3ba', 0.55) : dark(sole, 0.2); return oval(-1, 7, 12, 11, pad) + [[-13, -8], [-1, -14], [11, -8]].map(([u, v]) => oval(u!, v!, 4.6, 5.2, pad)).join(''); })()), q * 12);
      front += one(-1) + one(1);
    } else if (kind.sit === 'frog') {
      low += [-1, 1].map((q) => round([[q * 30, 346], [q * 84, 298], [q * 104, 318], [q * 80, 366]], [30, 27, 20, 14], q > 0 ? far : c) + foot(q * 94, 378, 22, c, kind)).join('');
    } else front += foot(-26, 379, leg, k.x, kind) + foot(26, 379, leg, k.x, kind);
  } else if (walk) low += stand(-46, 368, -44, 340, -1, 24, far) + stand(46, 379, 40, 342, 1);
  else if (jump) low += stand(-66, 366, -58, 330, -1, 22) + stand(66, 366, 58, 330, 1, -22);
  else low += stand(-hw * 0.52, 379, -hw * 0.52, 346, -1) + stand(hw * 0.52, 379, hw * 0.52, 346, 1);

  // Arms, and what they hold
  const chin = kind.hy + kind.head.at(-1)!;
  if (k.holds) {
    const size = 0.92, [gx, gy] = grip(name), side = name === 'balloon' || name === 'umbrella';
    if (side) {
      const hx = name === 'balloon' ? 128 : 114, hyy = name === 'balloon' ? 262 : 276;
      thing = at(hx + 2, hyy - gy * size, held(name, `${id}h`), 0, size); arms = arm(-1, sit ? [hw + 6, 278] : [sw + 26, 268], sit ? [sw * 0.72, 306] : [sw + 18, 306]); if (name === 'balloon') { high = thing; thing = ''; }
      lift(1, [sw + 32, 278], [hx, hyy]);
    } else {
      const px = Math.max(gx, a1 + 3) * size, cy = (kind.low ?? 0) + Math.max(chin + 4 + (name === 'sign' ? 44 : 52) * size, 266), py = cy + gy * size, ex = Math.max(sw + 24, px + 16);
      thing = at(0, cy, held(name, `${id}h`), name === 'book' || name === 'laptop' ? 0 : -3, size);
      arms = arm(-1, [ex, (240 + py) / 2 + 8], [px, py]) + arm(1, [ex, (240 + py) / 2 + 8], [px, py]);
      high = [-1, 1].map((q) => kind.wing ? tube([[q * (px + 20), py - 4], [q * (px + 8), py + 2], [q * (px - 12), py - 4]], [a0 * 0.8, a0 * 0.8, 5], mix(c, d, 0.55)) : paw(q * px, py, a1 + 3.5, hand, kind, -q * 16)).join('');
    }
  } else if (pose === 'waving') { arms = arm(-1, [sw + 26, 268], [sw + 18, 306]); lift(1, [sw + 54, 252], [sw + 74, 190], 14); }
  else if (walk) { arms = arm(1, [sw + 24, 272], [sw + 40, 296], 0, far) + arm(-1, [sw + 18, 272], [sw - 12, 306]); }
  else if (jump) { lift(-1, [sw + 46, 246], [sw + 72, 192], -14); lift(1, [sw + 46, 246], [sw + 72, 192], 14); }
  else if (!sit) arms = arm(-1, [sw + 24, 268], [sw + 16, 306]) + arm(1, [sw + 24, 268], [sw + 16, 306]);
  else if (kind.sit === 'plush') arms = arm(-1, [hw + 8, 278], [sw * 0.74, 312], 8) + arm(1, [hw + 8, 278], [sw * 0.74, 312], -8);
  else if (kind.sit === 'frog') arms = arm(-1, [58, 306], [36, 366]) + arm(1, [58, 306], [36, 366]);
  else if (kind.wing) arms = arm(-1, [hw + 4, 282], [hw - 4, 334]) + arm(1, [hw + 4, 282], [hw - 4, 334]);

  // Body
  const neck = cut(body, 0, 0.72), under = (e: ReturnType<typeof cut>) => both(fill(`M0 ${n(body[1]!)}${e.d}Q${n(e.to[0] * 0.6)} ${n(chin + 22)} 0 ${n(chin + 22)}Z`, '#3a1a4a', ' opacity=".15"'));
  const trunk = fill(whole(body), c) + fill(crescent(body, 0.72), d) + (kind.coat?.(k) ?? '');
  let collar = '';
  if (worn.includes('scarf')) { const a = accent(c), w = sw + 7, y = chin - 8; collar = fill(`M${n(-sw * 0.5)} ${n(y + 6)}L${n(-sw * 0.62)} ${n(y + 66)}Q${n(-sw * 0.36)} ${n(y + 72)} ${n(-sw * 0.62 + 27)} ${n(y + 66)}L${n(-sw * 0.5 + 27)} ${n(y + 6)}Z`, dark(a, 0.2)) + line(`M${n(-sw * 0.6)} ${n(y + 54)}l27 1`, light(a, 0.55), 4)
    + fill(`M${n(-w)} ${n(y - 14)}Q0 ${n(y + 14)} ${n(w)} ${n(y - 14)}C${n(w + 8)} ${n(y - 4)} ${n(w + 6)} ${n(y + 10)} ${n(w - 4)} ${n(y + 16)}Q0 ${n(y + 42)} ${n(-w + 4)} ${n(y + 16)}C${n(-w - 6)} ${n(y + 10)} ${n(-w - 8)} ${n(y - 4)} ${n(-w)} ${n(y - 14)}Z`, a) + fill(`M${n(w)} ${n(y - 14)}C${n(w + 8)} ${n(y - 4)} ${n(w + 6)} ${n(y + 10)} ${n(w - 4)} ${n(y + 16)}Q${n(w * 0.5)} ${n(y + 29)} 0 ${n(y + 29)}Q${n(w * 0.7)} ${n(y + 16)} ${n(w)} ${n(y - 14)}Z`, dark(a, 0.18)); }

  const chest = kind.chest?.(k) ?? '', shade = under(neck);
  // Head
  const h = kind.head, turn = walk ? 7 : 2, phones = worn.includes('headphones') ? headphones(kind, k) : ['', ''];
  const face = (kind.muzzle(k) + (kind.cheek && mood !== 'angry' ? both(oval(kind.cheek[0], kind.cheek[1], 11, 7.5, mix(kind === kinds.fox || kind.pale ? k.s : c, '#ff808c', 0.66))) : '') + eye(k, kind, -1) + eye(k, kind, 1) + (kind.mouth ? mouth(k, kind.mouth, kind === kinds.pig || kind === kinds.turtle ? inkOn(c) : INK) : '')
    + (mood === 'sad' ? fill(`M${n(-kind.eye[0] - 5)} ${n(kind.eye[1] + kind.eye[2] + 4)}q-7 10 0 13q8 -3 0 -13Z`, '#6cc4f2') : ''));
  const head = (kind.sit === 'frog' ? phones[0] : '') + (kind.back?.(k) ?? '') + fill(whole(h), c) + fill(crescent(h, 0.86), d) + flip(fill(crescent(h, 0.93), k.l, ' opacity=".45"')) + (kind.marks?.(k) ?? '') + at(turn, 0, face) + at(turn, 0, kind.over?.(k) ?? '')
    + (kind.sit === 'frog' ? '' : phones[0]) + phones[1] + ['glasses', 'crown', 'hat', 'bow'].filter((w) => worn.includes(w)).map((w) => w === 'glasses' ? at(turn, 0, wear(w, kind, k)) : wear(w, kind, k)).join('');

  const lean = pose === 'waving' ? 4 : jump ? -4 : k.holds ? 0 : sit ? -2 : 0;
  const all = (kind.behind?.(k) ?? '') + (kind.tail?.(k) ?? '') + low + trunk + front + chest + shade + collar + arms + thing + at(0, kind.hy, head, lean) + high;
  return jump ? `<g transform="translate(200 -4) scale(.9)">${all}</g>` : at(200, 0, all);
};

/** The fish swims to the right, in side view. */
const fish: Piece = (look, id) => {
  const c = look.color ?? '#ff8a3d', s = look.second ?? '#fff1dc', holds = !!look.holds && !!held(look.holds, `${id}h`), pose = look.pose ?? 'standing', worn = look.wears ?? [];
  const kind: Kind = { main: c, second: s, head: [0, -100, 0, 0, 0, 0, 0, 0], hy: 0, body: [60, 60], sit: 'cat', eye: [31, -10, 19], mouth: [0, 26, 1], muzzle: () => '', hat: [-92, 0.86], bow: [-34, -92] };
  const k: Ink = { ...pick({ ...look, color: c, second: s }, kind, id), x: dark(c, 0.3) }, d = k.d, fin = mix(c, '#e2412f', 0.42), fd = dark(fin, 0.2);
  const rays = (q: string) => line(q, fd, 4);
  const tail = fill('M-92 0C-130 -20 -146 -66 -182 -76C-190 -44 -176 -20 -166 -2C-180 18 -188 44 -176 76C-144 64 -128 22 -92 8Z', fin) + fill('M-92 4C-126 14 -140 22 -166 -2C-180 18 -188 44 -176 76C-144 64 -128 22 -92 8Z', fd) + rays('M-120 -14Q-148 -34 -170 -58M-124 18Q-150 34 -166 58');
  const top = fill('M-64 -74C-58 -120 -10 -146 46 -134C36 -118 40 -104 58 -86Z', fin) + fill('M-10 -92C10 -100 34 -96 58 -86C40 -104 36 -118 46 -134C26 -124 6 -108 -10 -92Z', fd) + rays('M-34 -92Q-26 -114 -8 -126M-4 -96Q4 -114 20 -128') + fill('M-44 78C-60 104 -62 122 -52 134C-28 132 -6 114 4 88Z', fd);
  const out = 'M-112 4C-92 -58 -36 -98 32 -98C98 -98 138 -54 138 2C138 58 98 100 30 100C-36 100 -92 64 -112 4Z';
  const edge = cut([138, 2, 138, 58, 98, 100, 30, 100, -36, 100, -92, 64, -112, 4], 0.42, 1.76);
  const body = fill(out, c) + fill('M138 2C138 58 98 100 30 100C-36 100 -92 64 -112 4C-80 46 -30 72 32 70C88 68 126 42 138 2Z', d) + fill(`M${n(edge.from[0])} ${n(edge.from[1])}${edge.d}C-50 74 0 80 40 76C78 72 104 62 ${n(edge.from[0])} ${n(edge.from[1])}Z`, s)
    + fill('M-6 -93C-26 -50 -28 40 -4 96C6 99 12 100 26 100C6 50 6 -50 24 -98C12 -98 4 -96 -6 -93Z', s) + fill('M-11 78Q-8 88 -4 96C6 99 12 100 26 100C22 92 19 84 16.5 77Q4 79 -11 78Z', k.sd) + [[-46, -26], [-46, 14], [-72, -6]].map(([x, y]) => line(`M${x! + 8} ${y! - 14}Q${x! - 8} ${y} ${x! + 8} ${y! + 14}`, d, 5)).join('') + oval(66, -78, 30, 8, k.l, ` opacity=".6"${spin(66, -78, 16)}`);
  const face = at(78, 0, both(oval(46, 18, 10, 7, '#ff5a6b', ' opacity=".36"')) + eye(k, kind, -1) + eye(k, kind, 1) + mouth(k, [0, 20, 1.1], inkOn(c)));
  const flap = (x: number, y: number, a: number) => at(x, y, fill('M-6 -14C16 -26 54 -16 66 10C48 34 12 32 -6 16Z', fd) + fill('M-6 -14C16 -26 52 -18 62 6C44 26 12 26 -6 12Z', fin) + rays('M14 -4L46 2M14 8L42 14'), a);
  const wave = pose === 'waving' && !holds, reach = (a: P, b: P, up: 1 | -1) => `<g transform="translate(${n(a[0])} ${n(a[1])}) rotate(${n(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI)}) scale(${n(Math.hypot(b[0] - a[0], b[1] - a[1]) / 56)} ${up * 0.62})">${flap(0, 0, 0)}</g>`;
  let hands = flap(-2, 34, 128);
  if (holds) { const [gx, gy] = grip(look.holds!), z = 0.74, up = look.holds === 'balloon', x = up ? 96 : 74, y = up ? 66 : 96, w = Math.max(gx, 12) * z, y1 = y + gy * z; hands = (up ? '' : at(x, y, held(look.holds!, `${id}h`), -3, z)) + reach([x - 46, 48], [x - w, y1 + 4], 1) + reach([x + 46, 40], [x + w, y1 + 4], -1); }
  const wears = ['scarf', 'headphones', 'glasses', 'crown', 'hat', 'bow'].filter((w) => worn.includes(w)).map((w) => { const a = accent(c);
    return w === 'glasses' ? at(78, 0, wear(w, kind, k)) : w === 'scarf' ? fill('M2 -98C-18 -50 -18 50 0 98C8 100 18 101 32 100C12 50 12 -50 28 -98C18 -99 10 -99 2 -98Z', a) + tube([[14, 84], [-4, 104], [-14, 124]], [13, 13, 12], dark(a, 0.2)) : w === 'headphones' ? line('M6 6C-4 -70 26 -108 64 -100', '#3b3a4d', 11) + oval(6, 10, 18, 28, dark(a, 0.28)) + oval(2, 10, 13, 23, a) : at(56, 0, wear(w, kind, k), w === 'bow' ? 0 : 6); }).join('');
  const all = tail + top + (wave ? flap(104, 34, -38) : '') + body + face + wears + hands;
  return pose === 'jumping' ? at(212, 206, all, -24, 0.92) : pose === 'sitting' ? at(222, holds ? 236 : 256, all) : at(wave ? 204 : 222, holds ? 236 : pose === 'walking' ? 249 : 254, all, pose === 'walking' ? -8 : 0);
};

export const animals: Record<string, Piece> = { ...Object.fromEntries(Object.entries(kinds).map(([name, kind]) => [name, animal(kind)])), fish };
