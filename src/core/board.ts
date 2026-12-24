import { drawingAt, nodeNames, type Branch, type Lesson, type Pen, type Shape } from './lesson.ts';
import type { Rect } from './types.ts';

/**
 * Where everything of a lesson goes on the board. A model only names shapes; here they get their places, for a board of
 * any size, as a few kinds of strokes a pen can make. Also the order and the timing in which the pen makes them, so the
 * window and the pictures that are saved show the very same thing. Nothing here draws: that is src/ui/board.ts.
 */
export type Prim =
  | { kind: 'rect'; key: string; x: number; y: number; w: number; h: number; r: number; pen: Pen }
  | { kind: 'line'; key: string; x1: number; y1: number; x2: number; y2: number; pen: Pen; thin?: boolean }
  | { kind: 'arrow'; key: string; x1: number; y1: number; x2: number; y2: number; pen: Pen }
  | { kind: 'circle'; key: string; x: number; y: number; r: number; pen: Pen }
  /** x is the left edge, the middle or the right edge of the words, as `align` says. y is their middle. w is the room they have. */
  | { kind: 'text'; key: string; x: number; y: number; w: number; size: number; text: string; pen: Pen; align: 'left' | 'center' | 'right'; bold?: boolean; dim?: boolean };
export interface Laid { prims: Prim[]; /** Where the marker lies, behind the ink. */ marks: Rect[]; /** How round each of those is at its corners. */ radii: number[]; /** What can be pointed at. */ targets: Record<string, Rect>; /** Each shape's own room. No two of them touch. */ blocks: { id: string; rect: Rect }[]; say: string }
export interface Sheet { /** One unit: a board of 1280 by 720 has 1. */ u: number; title: Rect; area: Rect; say: Rect }

/** The parts of the board: the title on top, the drawing in the middle, the sentence of the step below. */
export function sheet(W: number, H: number): Sheet {
  const u = Math.min(W / 1280, H / 720), pad = 48 * u, top = 86 * u, low = 124 * u;
  return { u, title: [pad, 22 * u, W - 2 * pad, top - 30 * u], area: [pad, top + 8 * u, W - 2 * pad, H - top - low - 20 * u], say: [pad, H - low, W - 2 * pad, low - 22 * u] };
}
/** How wide words come out, near enough to give them room. The pen in the window makes them narrower if they are not. */
export const textWidth = (text: string, size: number): number => Math.max(1, [...text].reduce((n, ch) => n + (/[il.,:;'!|1 ]/.test(ch) ? 0.34 : /[mwMW@]/.test(ch) ? 0.86 : /[A-Z0-9]/.test(ch) ? 0.64 : 0.54), 0)) * size;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), longest = (list: string[], size: number) => Math.max(0, ...list.map((t) => textWidth(t, size)));

interface Block { id: string; w: number; h: number; prims: Prim[]; targets: Record<string, Rect>; /** Round things, which a marker with corners would stick out of. */ round?: boolean }
const text = (key: string, x: number, y: number, w: number, size: number, t: string, pen: Pen, more: { align?: 'left' | 'center' | 'right'; bold?: boolean; dim?: boolean } = {}): Prim => ({ kind: 'text', key, x, y, w, size, text: t, pen, align: more.align ?? 'center', ...(more.bold ? { bold: true } : {}), ...(more.dim ? { dim: true } : {}) });
const name = (id: string, label: string | undefined, w: number): { prims: Prim[]; h: number } => (label ? { prims: [text(`${id}.name`, 0, 13, Math.max(w, textWidth(label, 20) + 4), 20, label, 'blue', { align: 'left', bold: true })], h: 34 } : { prims: [], h: 0 });

function array(s: Extract<Shape, { shape: 'array' }>): Block {
  const pen = s.color ?? 'ink', cw = clamp(longest(s.values, 24) + 30, 56, 170), ch = 56, ps = s.pointers ?? [], slot = ps.map((p, i) => ps.slice(0, i).filter((q) => q.at === p.at).length);
  const above = ps.length ? 60 : 0, below = slot.some((n) => n === 1) ? 62 : 0, label = s.label ? textWidth(s.label, 21) + 18 : 0, n = s.values.length, w = label + n * cw, h = above + ch + 26 + below, prims: Prim[] = [], targets: Record<string, Rect> = { [s.id]: [label, above, n * cw, ch] };
  if (s.label) prims.push(text(`${s.id}.name`, label - 14, above + ch / 2, label - 14, 21, s.label, 'blue', { align: 'right', bold: true }));
  prims.push({ kind: 'rect', key: `${s.id}.box`, x: label, y: above, w: n * cw, h: ch, r: 8, pen });
  for (let i = 1; i < n; i++) prims.push({ kind: 'line', key: `${s.id}.d${i}`, x1: label + i * cw, y1: above, x2: label + i * cw, y2: above + ch, pen });
  s.values.forEach((v, i) => { const x = label + i * cw; targets[`${s.id}.${i}`] = [x, above, cw, ch]; if (v) prims.push(text(`${s.id}.v${i}`, x + cw / 2, above + ch / 2, cw - 10, 24, v, pen)); prims.push(text(`${s.id}.i${i}`, x + cw / 2, above + ch + 14, cw - 6, 15, String(i), 'ink', { dim: true })); });
  ps.forEach((p, i) => {
    const x = label + p.at * cw + cw / 2, key = `${s.id}.p.${(p.label || String(i)).toLowerCase()}`, said = [p, ...ps.filter((q, j) => j > i && q.at === p.at && slot[j]! > 1)].map((q) => q.label).filter(Boolean).join(', ');
    if (slot[i] === 0) { prims.push({ kind: 'arrow', key, x1: x, y1: 28, x2: x, y2: above - 7, pen: 'red' }); if (said) prims.push(text(`${key}.t`, x, 12, cw * 1.6, 19, said, 'red', { bold: true })); }
    else if (slot[i] === 1) { const y = above + ch + 26; prims.push({ kind: 'arrow', key, x1: x, y1: y + 36, x2: x, y2: y + 4, pen: 'green' }); if (p.label) prims.push(text(`${key}.t`, x, y + 50, cw * 1.6, 19, p.label, 'green', { bold: true })); }
  });
  return { id: s.id, w, h, prims, targets };
}
function tree(s: Extract<Shape, { shape: 'tree' }>): Block {
  const pen = s.color ?? 'ink', names = nodeNames(s.root), sizes: number[] = []; let k = 0;
  const measure = (b: Branch) => { sizes.push(clamp(textWidth(b[0], 22) + 26, 50, 150)); for (const c of b.slice(1) as Branch[]) measure(c); }; measure(s.root);
  const nw = Math.max(...sizes), nh = 46, slotW = nw + 22, level = 88, prims: Prim[] = [], targets: Record<string, Rect> = {}; let leaf = 0, deepest = 0;
  const place = (b: Branch, depth: number): number => {
    const me = k++, kids = (b.slice(1) as Branch[]).map((c) => ({ at: k, x: place(c, depth + 1) })), x = kids.length ? (kids[0]!.x + kids.at(-1)!.x) / 2 : leaf++ * slotW + slotW / 2, y = depth * level, w = sizes[me]!; deepest = Math.max(deepest, depth);
    for (const c of kids) prims.push({ kind: 'line', key: `${s.id}.e.${names[c.at]}`, x1: x, y1: y + nh, x2: c.x, y2: y + level, pen });
    prims.push({ kind: 'rect', key: `${s.id}.n.${names[me]}`, x: x - w / 2, y, w, h: nh, r: nh / 2, pen }, text(`${s.id}.t.${names[me]}`, x, y + nh / 2, w - 12, 22, b[0], pen));
    targets[`${s.id}.${names[me]}`] = [x - w / 2, y, w, nh]; return x;
  };
  place(s.root, 0); const w = Math.max(leaf, 1) * slotW, h = deepest * level + nh; targets[s.id] = [0, 0, w, h];
  // Boxes first, so a line never seems to run through the one it starts from.
  return { id: s.id, w, h, prims: [...prims.filter((p) => p.kind === 'rect'), ...prims.filter((p) => p.kind === 'line'), ...prims.filter((p) => p.kind === 'text')], targets, round: true };
}
function table(s: Extract<Shape, { shape: 'table' }>): Block {
  const pen = s.color ?? 'ink', all = [...(s.head ? [s.head] : []), ...s.rows], cols = Math.max(...all.map((r) => r.length)), widths = Array.from({ length: cols }, (_, c) => clamp(longest(all.map((r) => r[c] ?? ''), 20) + 30, 70, 260)), rh = 42;
  const w = widths.reduce((a, b) => a + b, 0), top = name(s.id, s.label, w), h = top.h + all.length * rh, x = (c: number) => widths.slice(0, c).reduce((a, b) => a + b, 0), prims: Prim[] = [...top.prims, { kind: 'rect', key: `${s.id}.box`, x: 0, y: top.h, w, h: all.length * rh, r: 8, pen }], targets: Record<string, Rect> = { [s.id]: [0, top.h, w, all.length * rh] };
  for (let r = 1; r < all.length; r++) prims.push({ kind: 'line', key: `${s.id}.r${r}`, x1: 0, y1: top.h + r * rh, x2: w, y2: top.h + r * rh, pen, ...(s.head && r === 1 ? {} : { thin: true }) });
  for (let c = 1; c < cols; c++) prims.push({ kind: 'line', key: `${s.id}.c${c}`, x1: x(c), y1: top.h, x2: x(c), y2: top.h + all.length * rh, pen, thin: true });
  all.forEach((row, r) => {
    const head = !!s.head && r === 0, at = s.head ? r - 1 : r, y = top.h + r * rh; targets[head ? `${s.id}.head` : `${s.id}.${at}`] = [0, y, w, rh];
    row.forEach((v, c) => { if (!head) targets[`${s.id}.${at}.${c}`] = [x(c), y, widths[c]!, rh]; if (v) prims.push(text(head ? `${s.id}.h${c}` : `${s.id}.v${at}.${c}`, x(c) + widths[c]! / 2, y + rh / 2, widths[c]! - 12, 20, v, head ? 'blue' : pen, head ? { bold: true } : {})); });
  });
  return { id: s.id, w, h, prims, targets };
}
function chain(s: Extract<Shape, { shape: 'chain' }>): Block {
  const pen = s.color ?? 'ink', bw = clamp(longest(s.items, 21) + 34, 76, 250), bh = 52, gap = s.down ? 34 : 48, n = s.items.length, w = s.down ? bw : n * bw + (n - 1) * gap, top = name(s.id, s.label, w), prims: Prim[] = [...top.prims], targets: Record<string, Rect> = {};
  s.items.forEach((t, i) => {
    const x = s.down ? 0 : i * (bw + gap), y = top.h + (s.down ? i * (bh + gap) : 0); targets[`${s.id}.${i}`] = [x, y, bw, bh];
    prims.push({ kind: 'rect', key: `${s.id}.b${i}`, x, y, w: bw, h: bh, r: 12, pen }, text(`${s.id}.t${i}`, x + bw / 2, y + bh / 2, bw - 14, 21, t, pen));
    if (i < n - 1) prims.push(s.down ? { kind: 'arrow', key: `${s.id}.a${i}`, x1: bw / 2, y1: y + bh + 5, x2: bw / 2, y2: y + bh + gap - 6, pen: 'blue' } : { kind: 'arrow', key: `${s.id}.a${i}`, x1: x + bw + 6, y1: y + bh / 2, x2: x + bw + gap - 7, y2: y + bh / 2, pen: 'blue' });
  });
  const h = top.h + (s.down ? n * bh + (n - 1) * gap : bh); targets[s.id] = [0, top.h, w, h - top.h];
  return { id: s.id, w, h, prims, targets };
}
function box(s: Extract<Shape, { shape: 'box' }>): Block {
  const pen = s.color ?? 'ink', w = clamp(textWidth(s.text, 22) + 44, 110, 420), h = 60;
  return { id: s.id, w, h, prims: [{ kind: 'rect', key: `${s.id}.box`, x: 0, y: 0, w, h, r: 14, pen }, text(`${s.id}.t`, w / 2, h / 2, w - 18, 22, s.text, pen)], targets: { [s.id]: [0, 0, w, h] } };
}
function words(s: Extract<Shape, { shape: 'text' }>): Block {
  const size = s.size === 'big' ? 30 : s.size === 'small' ? 18 : 23, w = textWidth(s.text, size) + 10, h = size * 1.5;
  return { id: s.id, w, h, prims: [text(`${s.id}.t`, w / 2, h / 2, w, size, s.text, s.color ?? 'ink', s.size === 'big' ? { bold: true } : {})], targets: { [s.id]: [0, 0, w, h] } };
}
const nice = (range: number): number => { for (const d of [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10_000, 50_000, 100_000, 500_000, 1_000_000]) if (range / d <= 12) return d; return range; };
function line(s: Extract<Shape, { shape: 'line' }>): Block {
  const pen = s.color ?? 'ink', w = 760, in0 = 30, wide = w - 2 * in0, top = name(s.id, s.label, w), y = top.h + 44, at = (v: number) => in0 + ((v - s.from) / (s.to - s.from)) * wide, d = nice(s.to - s.from), prims: Prim[] = [...top.prims, { kind: 'line', key: `${s.id}.axis`, x1: in0 - 14, y1: y, x2: w - in0 + 14, y2: y, pen }], targets: Record<string, Rect> = { [s.id]: [0, top.h, w, 86] };
  for (let v = Math.ceil(s.from / d) * d; v <= s.to + 1e-9; v += d) prims.push({ kind: 'line', key: `${s.id}.k${v}`, x1: at(v), y1: y - 7, x2: at(v), y2: y + 7, pen, thin: true }, text(`${s.id}.n${v}`, at(v), y + 24, wide / 12, 15, String(v), 'ink', { dim: true }));
  for (const m of s.marks ?? []) { prims.push({ kind: 'circle', key: `${s.id}.m${m}`, x: at(m), y, r: 9, pen: 'red' }, text(`${s.id}.mt${m}`, at(m), y - 26, 60, 19, String(m), 'red', { bold: true })); targets[`${s.id}.${m}`] = [at(m) - 16, y - 40, 32, 56]; }
  return { id: s.id, w, h: top.h + 86, prims, targets };
}
const build = (s: Exclude<Shape, { shape: 'arrow' }>): Block => (s.shape === 'array' ? array(s) : s.shape === 'tree' ? tree(s) : s.shape === 'table' ? table(s) : s.shape === 'chain' ? chain(s) : s.shape === 'box' ? box(s) : s.shape === 'text' ? words(s) : line(s));

const moved = (p: Prim, ox: number, oy: number, k: number): Prim => (p.kind === 'rect' ? { ...p, x: ox + p.x * k, y: oy + p.y * k, w: p.w * k, h: p.h * k, r: p.r * k } : p.kind === 'circle' ? { ...p, x: ox + p.x * k, y: oy + p.y * k, r: p.r * k } : p.kind === 'text' ? { ...p, x: ox + p.x * k, y: oy + p.y * k, w: p.w * k, size: p.size * k } : { ...p, x1: ox + p.x1 * k, y1: oy + p.y1 * k, x2: ox + p.x2 * k, y2: oy + p.y2 * k });
const grown = (r: Rect, by: number): Rect => [r[0] - by, r[1] - by, r[2] + 2 * by, r[3] + 2 * by];
/** Where a line from the middle of `r` towards `to` leaves it. */
function leave(r: Rect, to: [number, number]): [number, number] {
  const cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2, dx = to[0] - cx, dy = to[1] - cy; if (!dx && !dy) return [cx, cy];
  const t = Math.min(dx ? r[2] / 2 / Math.abs(dx) : Infinity, dy ? r[3] / 2 / Math.abs(dy) : Infinity); return [cx + dx * t, cy + dy * t];
}

/** One drawing, placed in `area`. Boxes stand side by side, everything else gets a row of its own, and the whole is made to fit. */
export function place(draw: Shape[], area: Rect, u: number, highlight: string[] = [], say = ''): Laid {
  const arrows = draw.filter((s): s is Extract<Shape, { shape: 'arrow' }> => s.shape === 'arrow'), blocks = draw.filter((s): s is Exclude<Shape, { shape: 'arrow' }> => s.shape !== 'arrow').map(build), gapX = 96, gapY = arrows.length ? 92 : 40, most = area[2] / u;
  const rows: Block[][] = []; draw.filter((s) => s.shape !== 'arrow').forEach((s, i) => { const b = blocks[i]!, last = rows.at(-1) as (Block[] & { kind?: string }) | undefined, kind = s.shape === 'box' || s.shape === 'table' ? s.shape : ''; if (kind && last && last.kind === kind && !(s.shape === 'box' && s.below) && last.reduce((n, x) => n + x.w + gapX, 0) + b.w <= most) last.push(b); else rows.push(Object.assign([b], { kind })); });
  const wide = (r: Block[]) => r.reduce((n, b) => n + b.w, 0) + (r.length - 1) * gapX, tall = (r: Block[]) => Math.max(...r.map((b) => b.h)), TW = Math.max(1, ...rows.map(wide)), TH = Math.max(1, rows.reduce((n, r) => n + tall(r), 0) + (rows.length - 1) * gapY);
  const k = u * Math.min(1.35, area[2] / u / TW, area[3] / u / TH), prims: Prim[] = [], targets: Record<string, Rect> = {}, rects: Laid['blocks'] = [], round = new Set<string>(); let y = area[1] + (area[3] - TH * k) / 2;
  for (const row of rows) {
    let x = area[0] + (area[2] - wide(row) * k) / 2; const h = tall(row);
    for (const b of row) { const oy = y + (row.some((o) => o.h !== b.h) ? 0 : ((h - b.h) * k) / 2); if (b.round) for (const id of Object.keys(b.targets)) if (id !== b.id) round.add(id); for (const p of b.prims) prims.push(moved(p, x, oy, k)); for (const [id, r] of Object.entries(b.targets)) targets[id] = [x + r[0] * k, oy + r[1] * k, r[2] * k, r[3] * k]; rects.push({ id: b.id, rect: [x, oy, b.w * k, b.h * k] }); x += (b.w + gapX) * k; }
    y += (h + gapY) * k;
  }
  for (const a of arrows) {
    const A = targets[a.from], B = targets[a.to]; if (!A || !B) continue;
    // Two arrows between the same pair, there and back, run beside each other.
    const both = arrows.some((o) => o.from === a.to && o.to === a.from), ca: [number, number] = [A[0] + A[2] / 2, A[1] + A[3] / 2], cb: [number, number] = [B[0] + B[2] / 2, B[1] + B[3] / 2], d = Math.hypot(cb[0] - ca[0], cb[1] - ca[1]) || 1, nx = -(cb[1] - ca[1]) / d, ny = (cb[0] - ca[0]) / d, off = both ? 11 * k : 0;
    const from = leave(grown(A, 7 * k), cb), to = leave(grown(B, 9 * k), ca), x1 = from[0] + nx * off, y1 = from[1] + ny * off, x2 = to[0] + nx * off, y2 = to[1] + ny * off, pen = a.color ?? 'green', key = `ar.${a.from}.${a.to}`;
    prims.push({ kind: 'arrow', key, x1, y1, x2, y2, pen });
    // The words sit beside the line: above one that lies flat, away from its twin, and wherever they run into nothing else.
    if (a.text) {
      const first = both ? 1 : ny > 0 || !ny && nx < 0 ? -1 : 1, room = Math.max(40 * k, Math.hypot(x2 - x1, y2 - y1) - 8 * k), size = 17 * k, lift = 14 * k + Math.abs(nx) * Math.min(textWidth(a.text, size), room) / 2 + Math.abs(ny) * size * 0.3;
      const at = (side: number, t: number) => text(`${key}.t`, x1 + (x2 - x1) * t + nx * side * lift, y1 + (y2 - y1) * t + ny * side * lift, room, size, a.text!, pen), meets = (r: Rect, o: Rect) => r[0] < o[0] + o[2] && o[0] < r[0] + r[2] && r[1] < o[1] + o[3] && o[1] < r[1] + r[3];
      const free = (p: Prim) => { const r = grown(bounds(p), 2 * k); return !rects.some((b) => meets(r, b.rect)) && !prims.some((o) => o.kind === 'text' && o.key.startsWith('ar.') && meets(r, bounds(o))) && r[0] >= area[0] && r[0] + r[2] <= area[0] + area[2]; };
      const tries = (both ? [[1, 0.5]] : [[first, 0.5], [-first, 0.5], [first, 0.3], [-first, 0.3], [first, 0.7], [-first, 0.7]]).map(([side, t]) => at(side!, t!)); prims.push(tries.find(free) ?? tries[0]!);
    }
  }
  const marked = highlight.filter((h) => targets[h]);
  return { prims, targets, blocks: rects, marks: marked.map((h) => grown(targets[h]!, -3 * k)), radii: marked.map((h) => (round.has(h) ? 999 : 7 * k)), say };
}
/** Every step of a lesson, placed on a board of that size. */
export function lay(l: Lesson, W: number, H: number): Laid[] { const s = sheet(W, H); return l.steps.map((step, i) => place(drawingAt(l, i), s.area, s.u, step.highlight ?? [], step.say)); }
/** The room a piece of ink takes, for checking that nothing runs off the board or into something else. */
export function bounds(p: Prim): Rect {
  if (p.kind === 'rect') return [p.x, p.y, p.w, p.h]; if (p.kind === 'circle') return [p.x - p.r, p.y - p.r, 2 * p.r, 2 * p.r];
  if (p.kind === 'text') { const w = Math.min(p.w, textWidth(p.text, p.size)), h = p.size * 1.15; return [p.align === 'left' ? p.x : p.align === 'right' ? p.x - w : p.x - w / 2, p.y - h / 2, w, h]; }
  return [Math.min(p.x1, p.x2), Math.min(p.y1, p.y2), Math.abs(p.x2 - p.x1), Math.abs(p.y2 - p.y1)];
}

// The pen

const ease = (t: number) => { const x = clamp(t, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** How long the pen is on the paper for one piece, at the speed of a calm hand. */
function penTime(p: Prim, u: number): number {
  const len = p.kind === 'rect' ? 2 * (p.w + p.h) : p.kind === 'circle' ? 6.3 * p.r : p.kind === 'text' ? 0 : Math.hypot(p.x2 - p.x1, p.y2 - p.y1);
  return p.kind === 'text' ? clamp([...p.text].length * 0.045, 0.18, 0.9) : clamp(len / (1100 * u), 0.14, 0.6);
}
const same = (a: Prim, b: Prim) => JSON.stringify(a) === JSON.stringify(b), alike = (a: Prim, b: Prim) => a.kind === b.kind && (a.kind !== 'text' || a.text === (b as typeof a).text && a.pen === b.pen);
export interface Plan { items: { prim: Prim; from: Prim | null; start: number; dur: number; how: 'keep' | 'slide' | 'draw' }[]; gone: Prim[]; markAt: number; markFor: number; sayFor: number; total: number }
/** What the pen does to get from one step's drawing to the next: what stays, what slides, what is new and in which order, and when the marker moves. */
export function plan(prev: Laid | null, next: Laid, u = 1): Plan {
  const before = new Map((prev?.prims ?? []).map((p) => [p.key, p])), used = new Set<string>(), items: Plan['items'] = [];
  for (const p of next.prims) { const was = before.get(p.key); if (was && alike(was, p) && !used.has(p.key)) { used.add(p.key); items.push({ prim: p, from: was, start: 0, dur: same(was, p) ? 0 : 0.55, how: same(was, p) ? 'keep' : 'slide' }); } else items.push({ prim: p, from: null, start: 0, dur: penTime(p, u), how: 'draw' }); }
  const gone = (prev?.prims ?? []).filter((p) => !used.has(p.key)), slides = items.some((i) => i.how === 'slide'), fresh = items.filter((i) => i.how === 'draw');
  let t = slides ? 0.4 : gone.length ? 0.2 : 0; const from = t; for (const i of fresh) { i.start = t; t += i.dur * 0.8; }
  // A large table would take a long while. The pen hurries, so no step takes more than a few seconds to appear.
  const most = 3.2, took = t - from; if (took > most) { const k = most / took; for (const i of fresh) { i.start = from + (i.start - from) * k; i.dur *= k; } t = from + most; }
  const end = Math.max(t, slides ? 0.55 : 0, ...fresh.map((i) => i.start + i.dur)), marked = JSON.stringify(prev?.marks ?? []) !== JSON.stringify(next.marks), markAt = end + (fresh.length ? 0.1 : 0), markFor = marked ? 0.55 : 0, sayFor = prev && prev.say === next.say ? 0 : clamp(0.3 + [...next.say].length * 0.018, 0.4, 1.6);
  return { items, gone, markAt, markFor, sayFor, total: Math.max(markAt + markFor, sayFor) + 0.2 };
}
export interface Frame { /** Ink: how much of each piece is on the paper (0 to 1) and how strong it is. */ ink: { prim: Prim; p: number; alpha: number }[]; marks: { rect: Rect; alpha: number; r: number }[]; /** How much of the sentence is written. */ say: number }
const between = (a: Prim, b: Prim, t: number): Prim => { const out = { ...b } as Record<string, unknown>; for (const [k, v] of Object.entries(b)) { const w = (a as Record<string, unknown>)[k]; if (typeof v === 'number' && typeof w === 'number') out[k] = mix(w, v, t); } return out as Prim; };
/** The board at a moment of the way from one step to the next. At 0 it is the step before, at `plan.total` the new one, complete. */
export function frame(prev: Laid | null, next: Laid, pl: Plan, t: number): Frame {
  const ink: Frame['ink'] = [];
  for (const g of pl.gone) { const a = 1 - clamp(t / 0.25, 0, 1); if (a > 0) ink.push({ prim: g, p: 1, alpha: a }); }
  for (const i of pl.items) {
    if (i.how === 'keep') ink.push({ prim: i.prim, p: 1, alpha: 1 });
    else if (i.how === 'slide') ink.push({ prim: between(i.from!, i.prim, ease(t / i.dur)), p: 1, alpha: 1 });
    else { const p = clamp((t - i.start) / Math.max(0.001, i.dur), 0, 1); if (p > 0) ink.push({ prim: i.prim, p, alpha: 1 }); }
  }
  const was = prev?.marks ?? [], now = next.marks, m = pl.markFor ? ease((t - pl.markAt) / pl.markFor) : 1, marks: Frame['marks'] = [];
  for (let i = 0; i < Math.max(was.length, now.length); i++) {
    const a = was[i], b = now[i], r = next.radii[i] ?? prev?.radii[i] ?? 0;
    if (a && b) marks.push({ rect: [mix(a[0], b[0], m), mix(a[1], b[1], m), mix(a[2], b[2], m), mix(a[3], b[3], m)], alpha: 1, r });
    // A new one is pulled across like a marker, an old one fades.
    else if (b) { if (m > 0) marks.push({ rect: [b[0], b[1], b[2] * m, b[3]], alpha: 1, r }); } else if (a && m < 1) marks.push({ rect: a, alpha: 1 - m, r });
  }
  return { ink, marks, say: pl.sayFor ? clamp(t / pl.sayFor, 0, 1) : 1 };
}
/** How long a finished step stays in a saved animation: long enough to read its sentence. */
export const rest = (say: string): number => clamp(1.4 + [...say].length * 0.05, 2, 6);
