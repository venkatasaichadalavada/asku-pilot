import type { Picture, Rect } from '../core/types.ts';

/** Small pictures cut from the screen, compared and laid side by side. It is drawn in a page the app has open already, so nothing is written to disk. */
export type Page = (script: string) => Promise<unknown>;
export interface Cell { /** Seconds into the video. */ t: number; jpeg: string; w: number; h: number; /** A few gray points, enough to tell two pictures apart. */ sign: number[] }

const load = `const load = (b) => new Promise((d, f) => { const i = new Image(); i.onload = () => d(i); i.onerror = () => f(new Error('not a picture')); i.src = 'data:image/jpeg;base64,' + b; }); const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };`;
const jpegOf = (c: string, q = 0.8) => `${c}.toDataURL('image/jpeg', ${q}).split(',')[1]`;
/** A place on the display, in the pixels of its picture. */
const within = (r: Rect, display: Rect, p: Picture): Rect => { const k = p.w / display[2], x = Math.max(0, (r[0] - display[0]) * k), y = Math.max(0, (r[1] - display[1]) * k); return [x, y, Math.max(1, Math.min(p.w - x, r[2] * k)), Math.max(1, Math.min(p.h - y, r[3] * k))]; };

export async function cut(page: Page, p: Picture, r: Rect, display: Rect, t: number, width = 420): Promise<Cell> {
  const [x, y, w, h] = within(r, display, p), W = Math.round(Math.min(width, Math.max(w, 200))), H = Math.round((W * h) / w);
  const it = await page(`(async () => { ${load} const i = await load(${JSON.stringify(p.jpeg)}), c = canvas(${W}, ${H}); c.getContext('2d', { willReadFrequently: true }).drawImage(i, ${x}, ${y}, ${w}, ${h}, 0, 0, c.width, c.height); const s = canvas(16, 9), g = s.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0, 16, 9); const d = g.getImageData(0, 0, 16, 9).data, sign = []; for (let k = 0; k < d.length; k += 4) sign.push(Math.round(d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11)); return { jpeg: ${jpegOf('c')}, sign }; })()`) as { jpeg: string; sign: number[] };
  return { t, jpeg: it.jpeg, w: W, h: H, sign: it.sign };
}
/** The box that differs between two pictures of the screen, looking only inside `r`. This is how the preview above the seek bar is found. */
export async function differs(page: Page, a: Picture, b: Picture, r: Rect, display: Rect): Promise<Rect | null> {
  const [x, y, w, h] = within(r, display, a), k = a.w / display[2], W = Math.round(w), H = Math.round(h);
  const it = await page(`(async () => { ${load} const px = async (s) => { const c = canvas(${W}, ${H}), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(await load(s), ${-x}, ${-y}); return g.getImageData(0, 0, ${W}, ${H}).data; }, a = await px(${JSON.stringify(a.jpeg)}), b = await px(${JSON.stringify(b.jpeg)});
    const col = new Array(${W}).fill(0), row = new Array(${H}).fill(0); for (let y = 0, i = 0; y < ${H}; y++) for (let x = 0; x < ${W}; x++, i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) { col[x]++; row[y]++; }
    const ends = (l, least) => [l.findIndex((n) => n >= least), l.findLastIndex((n) => n >= least)], [l, r] = ends(col, 12), [t, u] = ends(row, 20); return l < 0 || t < 0 ? null : [l, t, r - l + 1, u - t + 1]; })()`) as Rect | null;
  return it && [r[0] + it[0] / k, r[1] + it[1] / k, it[2] / k, it[3] / k];
}
/** Numbered pictures on one sheet, which a model sees at once. */
export async function sheet(page: Page, cells: Cell[]): Promise<Picture> {
  const n = cells.length, across = n <= 2 ? n : n <= 6 ? 3 : 4, w = across === 4 ? 320 : 420, h = Math.round((w * cells[0]!.h) / cells[0]!.w), gap = 6, W = across * (w + gap) + gap, H = Math.ceil(n / across) * (h + gap) + gap;
  const jpeg = String(await page(`(async () => { ${load} const l = await Promise.all(${JSON.stringify(cells.map((c) => c.jpeg))}.map(load)), c = canvas(${W}, ${H}), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = 'bold 30px Arial, sans-serif';
    l.forEach((i, k) => { const x = ${gap} + (k % ${across}) * ${w + gap}, y = ${gap} + Math.floor(k / ${across}) * ${h + gap}; g.imageSmoothingQuality = 'high'; g.drawImage(i, x, y, ${w}, ${h}); g.fillStyle = '#ffe600'; g.fillRect(x, y, 48, 38); g.fillStyle = '#000'; g.fillText(String(k + 1), x + 24, y + 21); }); return ${jpegOf('c')}; })()`));
  return { jpeg, w: W, h: H };
}
/** How far two pictures are apart, from 0 to 255. */
export const apartness = (a: number[], b: number[]): number => (a.length && a.length === b.length ? a.reduce((n, v, i) => n + Math.abs(v - b[i]!), 0) / a.length : 255);
/** Black, white or one gray: a cut between scenes, a picture that is still loading, or a film that can't be captured. */
export const empty = (c: Cell): boolean => { const mean = c.sign.reduce((n, v) => n + v, 0) / c.sign.length; return c.sign.every((v) => Math.abs(v - mean) < 5); };
