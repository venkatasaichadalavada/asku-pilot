import type { Mark, Rect } from '../core/types.ts';
import { $, I, applyLook, esc, pilot, type Look } from './shared.ts';

/** Asku's lime pointer, and everything he writes or draws over the screen. */
const cursor = $('#cursor'), W = () => innerWidth, H = () => innerHeight;
let shown = false, leave = 0;

pilot.on('look', (l: Look) => applyLook(l));
pilot.on('overlay:cursor', (c: { x?: number; y?: number; ms?: number; from?: [number, number]; home?: [number, number]; tap?: boolean }) => {
  clearTimeout(leave);
  if (c.tap) { cursor.classList.remove('tap'); void cursor.offsetWidth; cursor.classList.add('tap'); return; }
  const go = (x: number, y: number, ms: number) => { cursor.style.transitionDuration = `${ms}ms, 150ms`; cursor.style.transform = `translate(${x - 4}px,${y - 4}px)`; };
  if (c.home) { if (!shown) return; go(...c.home, 380); leave = window.setTimeout(() => { cursor.classList.remove('on'); shown = false; }, 330); return; }
  // The first flight of a task starts at Asku's head.
  if (!shown && c.from) { go(...c.from, 0); void cursor.offsetWidth; shown = true; cursor.classList.add('on'); }
  go(c.x!, c.y!, c.ms ?? 200);
});

const wide = 380;
/** A free spot for a note beside what it is about: below, above, right, then left. */
function spot(m: Mark, h: number): [number, number] {
  const fit = (x: number, y: number): [number, number] => [Math.max(12, Math.min(W() - wide - 12, x)), Math.max(12, Math.min(H() - h - 12, y))];
  if (m.from && !m.rect) return fit(...m.from);
  if (!m.rect) return fit(W() / 2 - wide / 2, H() * 0.22);
  const [x, y, w, t] = m.rect;
  if (y + t + h + 60 < H()) return fit(x + 34, y + t + 40);
  if (y - h - 60 > 0) return fit(x + 34, y - h - 40);
  return x + w + wide + 60 < W() ? fit(x + w + 50, y) : fit(x - wide - 50, y);
}
/** A slightly bowed line with an open tip, like one drawn by hand. */
function arrow(from: [number, number], to: [number, number]): string {
  const dx = to[0] - from[0], dy = to[1] - from[1], d = Math.hypot(dx, dy) || 1, bow = Math.min(60, d * 0.22), cx = (from[0] + to[0]) / 2 - (dy / d) * bow, cy = (from[1] + to[1]) / 2 + (dx / d) * bow;
  const a = Math.atan2(to[1] - cy, to[0] - cx), tip = (t: number) => `${to[0] - 20 * Math.cos(a + t)} ${to[1] - 20 * Math.sin(a + t)}`;
  return `<path pathLength="1" d="M${from[0]} ${from[1]}Q${cx} ${cy} ${to[0]} ${to[1]}"/><path pathLength="1" class="tip" d="M${tip(0.5)}L${to[0]} ${to[1]}L${tip(-0.5)}"/>`;
}
/** Where a line from a note should touch a box: the nearest point on its edge. */
const edge = (r: Rect, p: [number, number]): [number, number] => [Math.max(r[0], Math.min(r[0] + r[2], p[0])), Math.max(r[1], Math.min(r[1] + r[3], p[1]))];

let timers: number[] = [];
pilot.on('overlay:marks', (marks: Mark[], color?: string) => {
  timers.forEach(clearTimeout); timers = [];
  const box = $('#marks'), ink = $('#ink');
  box.innerHTML = ''; ink.innerHTML = '';
  if (color && CSS.supports('color', color)) document.body.style.setProperty('--say', color); else document.body.style.removeProperty('--say');
  let last: [number, number, number, number] | null = null, wait = 0;
  for (const m of marks) {
    if (m.kind === 'box' || m.kind === 'circle') { const [x, y, w, h] = m.rect!; box.insertAdjacentHTML('beforeend', `<div class="ring ${m.kind}" style="left:${x - 5}px;top:${y - 5}px;width:${w + 10}px;height:${h + 10}px"></div>`); }
    if (m.kind !== 'note') continue;
    const note = document.createElement('div');
    note.className = 'note'; note.innerHTML = `<button aria-label="Close">${I.x}</button><span>${esc(m.text)}</span>`;
    box.append(note);
    const h = note.offsetHeight, [x, y] = spot(m, h), text = m.text!, span = $('span', note);
    note.style.left = `${x}px`; note.style.top = `${y}px`; note.style.minHeight = `${h}px`; note.style.width = `${note.offsetWidth + 1}px`;
    last = [x, y, note.offsetWidth, h];
    span.textContent = ''; note.classList.add('writing');
    [...text].forEach((_, i) => timers.push(window.setTimeout(() => { span.textContent = text.slice(0, i + 1); if (i === text.length - 1) note.classList.remove('writing'); }, wait + i * 14)));
    wait += text.length * 14;
    if (m.rect && !marks.some((o) => o.kind === 'arrow')) { const start: [number, number] = [x + 26, y < m.rect[1] ? y + h : y]; ink.innerHTML += arrow(start, edge([m.rect[0] - 6, m.rect[1] - 6, m.rect[2] + 12, m.rect[3] + 12], start)); }
  }
  for (const m of marks) if (m.kind === 'arrow' && m.to) {
    const from = m.from ?? (last ? [last[0] + Math.min(60, last[2] / 2), last[1] > m.to[1] ? last[1] : last[1] + last[3]] as [number, number] : [m.to[0] + 110, m.to[1] + 90] as [number, number]);
    ink.innerHTML += arrow(from, m.rect ? edge([m.rect[0] - 6, m.rect[1] - 6, m.rect[2] + 12, m.rect[3] + 12], from) : m.to);
  }
  timers.push(window.setTimeout(() => ink.classList.add('on'), 60)); ink.classList.remove('on');
});

document.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('.note button')) { pilot.send('overlay:clear'); pilot.send('overlay:over', false); over = false; } });
let over = false;
document.addEventListener('mousemove', (e) => { const now = !!(e.target as HTMLElement).closest?.('.note'); if (now !== over) { over = now; pilot.send('overlay:over', now); } });
pilot.send('overlay:ready');
