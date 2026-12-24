import { frame, lay, plan, rest, sheet, type Frame, type Laid, type Prim } from '../core/board.ts';
import { changed, encodeGif, inkPalette, nearest, type Color, type GifFrame } from '../core/gif.ts';
import type { Lesson, Pen } from '../core/lesson.ts';
import { $, pilot } from './shared.ts';

/**
 * The whiteboard. A lesson is written on a sheet of paper step by step, the way a tidy hand writes notes: even strokes
 * with round ends, each one drawn from its start to its end, words appearing from left to right, a marker behind what
 * matters. The same pen draws the window and the pictures that are saved, so they never differ.
 */
interface Paper { paper: string; dot: string; rule: string; dim: string; mark: string; pens: Record<Pen, string> }
const papers: { light: Paper; dark: Paper } = {
  light: { paper: '#fbf8f1', dot: '#ddd6c6', rule: '#e6e0d2', dim: '#9a9488', mark: '#ffe784', pens: { ink: '#262a33', blue: '#2b66d9', red: '#d8463a', green: '#1b9960' } },
  dark: { paper: '#1f2125', dot: '#373a42', rule: '#30333a', dim: '#868a93', mark: '#5d5320', pens: { ink: '#ecebe6', blue: '#82b1ff', red: '#ff8d7e', green: '#74d8a4' } },
};
/** A neat hand, from what the computer has: nothing is downloaded. The last ones are plain, for a computer with none of them. */
const hand = '"Bradley Hand", "Segoe Print", "Ink Free", "Chalkboard SE", "Comic Sans MS", "Comic Neue", system-ui, sans-serif';
const font = (size: number, bold = false) => `${bold ? '700' : '400'} ${size}px ${hand}`;

/** Words that fit their room: made a little smaller when they do not. */
function fit(c: CanvasRenderingContext2D, text: string, size: number, room: number, bold = false): { size: number; width: number } {
  c.font = font(size, bold); let width = c.measureText(text).width;
  if (width > room && room > 0) { size = Math.max(6, (size * room) / width); c.font = font(size, bold); width = c.measureText(text).width; }
  return { size, width };
}
function wrap(c: CanvasRenderingContext2D, text: string, room: number): string[] {
  const out: string[] = []; let row = '';
  for (const w of text.split(' ')) { const next = row ? `${row} ${w}` : w; if (row && c.measureText(next).width > room) { out.push(row); row = w; } else row = next; }
  if (row) out.push(row); return out;
}
function ink(c: CanvasRenderingContext2D, p: Prim, done: number, alpha: number, look: Paper, u: number): void {
  const color = p.kind === 'text' && p.dim ? look.dim : look.pens[p.pen]; c.globalAlpha = alpha; c.strokeStyle = c.fillStyle = color; c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 2.7 * u;
  const dash = (len: number, part = done) => c.setLineDash([Math.max(0.01, len * part), len + 10]);
  if (p.kind === 'rect') { dash(2 * (p.w + p.h)); c.beginPath(); c.roundRect(p.x, p.y, p.w, p.h, Math.min(p.r, p.w / 2, p.h / 2)); c.stroke(); }
  else if (p.kind === 'circle') { dash(6.3 * p.r); c.beginPath(); c.arc(p.x, p.y, p.r, -Math.PI / 2, Math.PI * 1.5); c.stroke(); if (done >= 1) { c.globalAlpha = alpha * 0.25; c.fill(); } }
  else if (p.kind === 'line') { if (p.thin) { c.lineWidth = 1.5 * u; c.globalAlpha = alpha * 0.5; } const len = Math.hypot(p.x2 - p.x1, p.y2 - p.y1); dash(len); c.beginPath(); c.moveTo(p.x1, p.y1); c.lineTo(p.x2, p.y2); c.stroke(); }
  else if (p.kind === 'arrow') {
    // The line first, then the two short strokes of its head.
    const len = Math.hypot(p.x2 - p.x1, p.y2 - p.y1), shaft = Math.min(1, done / 0.7), head = Math.max(0, (done - 0.7) / 0.3), a = Math.atan2(p.y2 - p.y1, p.x2 - p.x1), tip = Math.min(12 * u, len * 0.45);
    dash(len, shaft); c.beginPath(); c.moveTo(p.x1, p.y1); c.lineTo(p.x2, p.y2); c.stroke();
    if (head > 0) { c.setLineDash([]); for (const t of [0.5, -0.5]) { c.beginPath(); c.moveTo(p.x2, p.y2); c.lineTo(p.x2 - tip * head * Math.cos(a + t), p.y2 - tip * head * Math.sin(a + t)); c.stroke(); } }
  } else {
    const f = fit(c, p.text, p.size, p.w, p.bold), left = p.align === 'left' ? p.x : p.align === 'right' ? p.x - f.width : p.x - f.width / 2;
    c.save(); c.setLineDash([]); c.beginPath(); c.rect(left - 2, p.y - f.size, (f.width + 4) * done, f.size * 2); c.clip(); c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(p.text, left, p.y + f.size * 0.04); c.restore();
  }
  c.setLineDash([]); c.globalAlpha = 1;
}
/** One whole picture of the board. `opening` is how far the title is written, when the board first appears. */
function paint(c: CanvasRenderingContext2D, W: number, H: number, l: Lesson, i: number, f: Frame, say: string, look: Paper, opening = 1, counter = true): void {
  const s = sheet(W, H), u = s.u;
  c.globalAlpha = 1; c.setLineDash([]); c.fillStyle = look.paper; c.fillRect(0, 0, W, H);
  // Dotted paper.
  c.fillStyle = look.dot; const gap = 26 * u, d = Math.max(1.2, 1.7 * u); for (let y = gap; y < H - 4; y += gap) for (let x = gap; x < W - 4; x += gap) c.fillRect(x - d / 2, y - d / 2, d, d);
  // The title, with a stroke of the blue pen under it.
  const t = fit(c, l.title, 34 * u, s.title[2] * 0.62, true), ty = s.title[1] + s.title[3] / 2;
  c.save(); c.beginPath(); c.rect(s.title[0] - 2, ty - t.size, (t.width + 4) * Math.min(1, opening / 0.7), t.size * 2); c.clip(); c.fillStyle = look.pens.ink; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(l.title, s.title[0], ty); c.restore();
  const under = Math.max(0, (opening - 0.6) / 0.4); if (under > 0) { c.strokeStyle = look.pens.blue; c.lineCap = 'round'; c.lineWidth = 3.4 * u; c.beginPath(); c.moveTo(s.title[0], ty + t.size * 0.68); c.lineTo(s.title[0] + t.width * under, ty + t.size * 0.68); c.stroke(); }
  if (counter) { c.font = font(17 * u); c.fillStyle = look.dim; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(`${i + 1} of ${l.steps.length}`, s.title[0] + s.title[2], ty); }
  // The marker lies under the ink.
  for (const m of f.marks) { c.globalAlpha = m.alpha; c.fillStyle = look.mark; c.beginPath(); c.roundRect(m.rect[0], m.rect[1], Math.max(0, m.rect[2]), m.rect[3], Math.min(m.r, m.rect[3] / 2, Math.max(0, m.rect[2]) / 2)); c.fill(); }
  c.globalAlpha = 1; for (const k of f.ink) ink(c, k.prim, k.p, k.alpha, look, u);
  // The sentence of the step, on its own ruled part of the sheet.
  c.strokeStyle = look.rule; c.lineWidth = 1.5 * u; c.beginPath(); c.moveTo(s.say[0], s.say[1] - 4 * u); c.lineTo(s.say[0] + s.say[2], s.say[1] - 4 * u); c.stroke();
  let size = 25 * u, rows: string[] = []; const room = s.say[2] - (counter ? 0 : 0);
  for (let n = 0; n < 6; n++) { c.font = font(size); rows = wrap(c, say, room); if (rows.length * size * 1.32 <= s.say[3]) break; size *= 0.9; }
  let left = Math.ceil([...say].length * f.say); c.fillStyle = look.pens.ink; c.textAlign = 'left'; c.textBaseline = 'middle';
  rows.forEach((row, r) => { const shown = [...row].slice(0, Math.max(0, left)).join(''); left -= [...row].length + 1; if (shown) c.fillText(shown, s.say[0], s.say[1] + 8 * u + size * 0.66 + r * size * 1.32); });
}

// The window

const canvas = $<HTMLCanvasElement>('#paper'), board = $('#board'), count = $('#count');
let lesson: Lesson | null = null, laid: Laid[] = [], at = 0, from: Laid | null = null, began = 0, look = papers.light, timer = 0, first = true;
const size = () => { const r = canvas.getBoundingClientRect(), k = devicePixelRatio || 1; return { w: Math.max(200, r.width), h: Math.max(120, r.height), k }; };
function draw(): void {
  if (!lesson || !laid[at]) return; const { w, h, k } = size(), c = canvas.getContext('2d')!; if (canvas.width !== Math.round(w * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); }
  c.setTransform(k, 0, 0, k, 0, 0);
  const pl = plan(from, laid[at]!, sheet(w, h).u), still = matchMedia('(prefers-reduced-motion: reduce)').matches, t = still ? pl.total : (performance.now() - began) / 1000;
  paint(c, w, h, lesson, at, frame(from, laid[at]!, pl, Math.min(t, pl.total)), laid[at]!.say, look, first ? Math.min(1, t / 0.9) : 1, false);
  if (t < Math.max(pl.total, first ? 0.9 : 0)) timer = requestAnimationFrame(draw);
}
function show(to: number, before: Laid | null): void {
  if (!lesson) return; cancelAnimationFrame(timer); at = Math.max(0, Math.min(lesson.steps.length - 1, to)); from = before; began = performance.now();
  count.textContent = `${at + 1} of ${lesson.steps.length}`; $<HTMLButtonElement>('[data-do=back]').disabled = at === 0; const next = $<HTMLButtonElement>('[data-do=next]'); next.textContent = at === lesson.steps.length - 1 ? 'Again' : 'Next';
  draw(); pilot.send('board:step', at, lesson.steps.length);
}
function act(what: string): void {
  if (!lesson) return;
  if (what === 'close') return pilot.send('board:close'); if (what === 'save') return pilot.send('board:save');
  first = false;
  if (what === 'next') { if (at < lesson.steps.length - 1) show(at + 1, laid[at]!); else show(at, laid[at - 1] ?? null); }
  else if (what === 'back') { if (at > 0) show(at - 1, laid[at]!); }
  else if (what === 'again') show(at, laid[at - 1] ?? null);
  else if (what === 'first') { first = true; show(0, null); }
}
pilot.on('board:show', (l: Lesson, dark: boolean) => {
  lesson = l; look = dark ? papers.dark : papers.light; document.body.dataset.mode = dark ? 'dark' : 'light'; board.hidden = false;
  const { w, h } = size(); laid = lay(l, w, h); first = true; show(0, null);
});
pilot.on('board:do', (what: string) => act(String(what)));
addEventListener('resize', () => { if (!lesson) return; const { w, h } = size(); laid = lay(lesson, w, h); from = laid[at - 1] ?? null; began = -1e9; draw(); });
document.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-do]'); if (b) act(b.dataset.do!); });
document.addEventListener('keydown', (e) => {
  const what = e.key === 'Escape' ? 'close' : /^(?:ArrowRight|ArrowDown|PageDown| |Enter)$/.test(e.key) ? 'next' : /^(?:ArrowLeft|ArrowUp|PageUp|Backspace)$/.test(e.key) ? 'back' : e.key === 'Home' ? 'first' : /^r$/i.test(e.key) ? 'again' : '';
  if (what && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); act(what); }
});

// Saving it

const hex = (s: string): Color => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) as Color;
function base64(b: Uint8Array): string { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); }
/**
 * The lesson as an animation and as one picture for each step, drawn off the screen with the pen of the window.
 * Kept small: a moderate size, a dozen pictures a second, the few colors of ink on paper, and of every picture only
 * the part that changed.
 */
async function exported(l: Lesson, o: { w?: number; h?: number; fps?: number; dark?: boolean; gif?: boolean } = {}): Promise<{ gif: string; pages: string[]; frames: number; w: number; h: number }> {
  await document.fonts.ready;
  const w = Math.round(o.w ?? 1200), h = Math.round(o.h ?? 750), fps = o.fps ?? 12, look = o.dark ? papers.dark : papers.light, sheetOf = lay(l, w, h), u = sheet(w, h).u;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d', { willReadFrequently: true })!;
  const paper = hex(look.paper), mark = hex(look.mark), inks = [look.pens.ink, look.pens.blue, look.pens.red, look.pens.green, look.dim].map(hex);
  const palette = [...inkPalette(paper, [...inks, hex(look.dot), hex(look.rule), mark], 6), ...inkPalette(mark, inks.slice(0, 4), 4).slice(1)].slice(0, 255), clear = palette.length, find = nearest(palette);
  const frames: GifFrame[] = [], pages: string[] = []; let before: Uint8Array | null = null, seen = new Uint32Array(w * h);
  const take = (delay: number) => {
    const now = new Uint32Array(c.getImageData(0, 0, w, h).data.buffer), index: Uint8Array = before ? before.slice() : new Uint8Array(w * h);
    for (let i = 0; i < now.length; i++) if (!before || now[i] !== seen[i]) { const v = now[i]!; index[i] = find(v & 255, (v >> 8) & 255, (v >> 16) & 255); }
    const part = changed(before, index, w, h, clear); if (part) frames.push({ ...part, delay }); else if (frames.length) frames.at(-1)!.delay += delay;
    before = index; seen = now;
  };
  for (let i = 0; i < sheetOf.length; i++) {
    const prev = sheetOf[i - 1] ?? null, next = sheetOf[i]!, pl = plan(prev, next, u), open = i === 0 ? 0.9 : 0, total = Math.max(pl.total, open), n = Math.max(1, Math.ceil(total * fps));
    if (o.gif !== false) for (let k = 1; k <= n; k++) { const t = (k / n) * total; paint(c, w, h, l, i, frame(prev, next, pl, Math.min(t, pl.total)), next.say, look, i === 0 ? Math.min(1, t / 0.9) : 1); take(k === n ? rest(next.say) * 100 : 100 / fps); }
    paint(c, w, h, l, i, frame(prev, next, pl, pl.total), next.say, look); pages.push(cv.toDataURL('image/png').split(',')[1]!);
    if (i % 2) await new Promise((r) => setTimeout(r));
  }
  return { gif: o.gif === false ? '' : base64(encodeGif(w, h, [...palette, paper], frames)), pages, frames: frames.length, w, h };
}
(window as unknown as { boardExport: typeof exported }).boardExport = exported;
pilot.send('board:ready');
