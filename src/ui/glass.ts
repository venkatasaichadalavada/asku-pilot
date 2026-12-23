import { pilot } from './shared.ts';

/** One piece of glass on the page: an element, and the color that is mixed into it as #rrggbbaa. */
export type Piece = [id: string, el: Element, tint: string];

/** Tells the main process where the glass is, and keeps telling while something moves. `pieces` lists what is there right now. */
export function glass(channel: string, pieces: () => Piece[]): (ms?: number) => void {
  let last = '', until = 0, running = false;
  const step = () => {
    const now = pieces().flatMap(([id, el, tint]) => {
      const b = el.getBoundingClientRect(), c = getComputedStyle(el);
      if (b.width < 6 || b.height < 6 || Number(c.opacity) < 0.35) return [];
      const n = (v: number) => Math.round(v * 2) / 2;
      return [{ id, x: n(b.left), y: n(b.top), w: n(b.width), h: n(b.height), r: Math.min(n(parseFloat(c.borderTopLeftRadius) || 0), b.height / 2), tint }];
    }), text = JSON.stringify(now);
    if (text !== last) { last = text; pilot.send(channel, text); until = Math.max(until, performance.now() + 120); }
    if (performance.now() < until) requestAnimationFrame(step); else running = false;
  };
  return (ms = 700) => { until = Math.max(until, performance.now() + ms); if (!running) { running = true; requestAnimationFrame(step); } };
}
