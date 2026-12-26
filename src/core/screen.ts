import type { Rect, ScreenElement, Snapshot } from './types.ts';

/**
 * Turns points between the model's space and the screen's. The model sees one picture of one display, and names points
 * either in that picture's pixels or on a 0 to 1000 grid, depending on how it was trained.
 */
export class Space {
  readonly w: number;
  readonly h: number;
  private readonly d: Rect;
  constructor(shot: Pick<Snapshot, 'display' | 'image'>, scale: 'pixels' | 'thousand') {
    this.d = shot.display;
    const w = shot.image?.w ?? Math.min(1280, shot.display[2]);
    this.w = scale === 'thousand' ? 1000 : w;
    this.h = scale === 'thousand' ? 1000 : shot.image?.h ?? Math.round((w * shot.display[3]) / shot.display[2]);
  }
  toScreen(x: number, y: number): [number, number] {
    const [dx, dy, dw, dh] = this.d, inside = (v: number, max: number) => Math.min(max - 1, Math.max(0, v));
    return [Math.round(dx + inside((x / this.w) * dw, dw)), Math.round(dy + inside((y / this.h) * dh, dh))];
  }
  toModel(x: number, y: number): [number, number] {
    const [dx, dy, dw, dh] = this.d;
    return [Math.round(((x - dx) / dw) * this.w), Math.round(((y - dy) / dh) * this.h)];
  }
}

export const middle = (r: Rect): [number, number] => [r[0] + r[2] / 2, r[1] + r[3] / 2];

const clean = (s: string, max: number) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > max ? `${t.slice(0, max - 1)}…` : t; };

/** The screen as text: one line for each thing the model can use or read. */
export function describe(shot: Snapshot, space: Space, max = 170, where = true): string {
  const head = `App in front: ${shot.app || 'none'}${shot.window ? `, window "${clean(shot.window, 80)}"` : ''}.${where || !shot.elements.length ? ` Points go from 0,0 at the top left to ${space.w},${space.h}.` : ''}`;
  if (!shot.app && !shot.elements.length) return `${head}\nNo window is open, so there is nothing to click yet. Open an app with open_app or a website with open_url.`;
  if (!shot.elements.length) return `${head}\nThis app does not list its controls. Work from the picture and use points.`;
  // Text already named by the control around it only costs time.
  const names = new Set(shot.elements.filter((e) => e.role !== 'text' && e.name).map((e) => e.name));
  const useful = shot.elements.filter((e) => e.role !== 'text' || !names.has(e.name));
  const list = useful.slice(0, max).map((e) => {
    const [x, y] = space.toModel(...middle(e.rect));
    const value = e.value && e.value !== e.name ? ` = "${clean(e.value, 120)}"` : '';
    return `${e.id} ${e.role}${e.name ? ` "${clean(e.name, e.role === 'text' ? 400 : 90)}"` : ''}${value}${where ? ` @${x},${y}` : ''}${e.focused ? ' focused' : ''}${e.enabled ? '' : ' disabled'}`;
  });
  return [head, ...list, ...(useful.length > max ? [`(${useful.length - max} more not listed. Scroll or use a menu.)`] : [])].join('\n');
}

const plain = (s: string) => s.toLowerCase().replace(/[\u2026.:*]+$/g, '').replace(/\s+/g, ' ').trim();
const pressable = new Set(['button', 'link', 'menuitem', 'menu', 'tab', 'checkbox', 'radio', 'popup', 'textfield', 'textarea', 'row', 'cell']);

/** Finds a control by the words on it: exact first, then a start, then anywhere. */
export function findByName(elements: ScreenElement[], name: string): ScreenElement | undefined {
  const want = plain(name);
  if (!want) return undefined;
  const score = (e: ScreenElement) => {
    const n = plain(e.name);
    const s = n === want ? 6 : n.startsWith(want) ? 4 : n.includes(want) ? 2 : 0;
    return s ? s + (pressable.has(e.role) ? 1 : 0) + (e.enabled ? 0.5 : 0) : 0;
  };
  let best: ScreenElement | undefined, top = 0;
  for (const e of elements) { const s = score(e); if (s > top) { best = e; top = s; } }
  return best;
}
