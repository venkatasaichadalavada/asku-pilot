/**
 * Writes an animated GIF, in plain code with nothing to install. Made for drawings on paper: few colors, and from one
 * picture to the next only a small part changes, so each frame holds just the box that changed and the file stays small.
 */
export type Color = [r: number, g: number, b: number];
export interface GifFrame { x: number; y: number; w: number; h: number; /** One palette number for each dot of the box, row by row. */ pixels: Uint8Array; /** How long it shows, in hundredths of a second. */ delay: number; /** The palette number that means "as it was". */ clear?: number }

class Bytes {
  private buf = new Uint8Array(1 << 16); length = 0;
  private room(n: number) { if (this.length + n > this.buf.length) { const next = new Uint8Array(Math.max(this.buf.length * 2, this.length + n)); next.set(this.buf); this.buf = next; } }
  byte(v: number) { this.room(1); this.buf[this.length++] = v & 255; }
  short(v: number) { this.byte(v); this.byte(v >> 8); }
  text(s: string) { for (const ch of s) this.byte(ch.charCodeAt(0)); }
  all(b: Uint8Array | number[]) { this.room(b.length); this.buf.set(b, this.length); this.length += b.length; }
  done(): Uint8Array { return this.buf.slice(0, this.length); }
}
/** The picture data of one frame, packed the way GIF wants it: codes of growing width, in blocks of at most 255 bytes. */
function pack(pixels: Uint8Array, bits: number, out: Bytes): void {
  const clear = 1 << bits, end = clear + 1, block = new Uint8Array(255); let size = bits + 1, next = end + 1, held = 0, n = 0, at = 0, table = new Map<number, number>();
  const emit = (code: number) => { held |= code << n; n += size; while (n >= 8) { block[at++] = held & 255; held >>>= 8; n -= 8; if (at === 255) { out.byte(255); out.all(block); at = 0; } } };
  out.byte(bits); emit(clear);
  let prefix = pixels[0] ?? 0;
  for (let i = 1; i < pixels.length; i++) {
    const k = pixels[i]!, key = (prefix << 8) | k, found = table.get(key);
    if (found !== undefined) { prefix = found; continue; }
    emit(prefix); prefix = k;
    if (next < 4096) { table.set(key, next++); if (next > (1 << size) && size < 12) size++; }
    else { emit(clear); table = new Map(); next = end + 1; size = bits + 1; }
  }
  if (pixels.length) emit(prefix); emit(end);
  if (n > 0) { block[at++] = held & 255; } if (at) { out.byte(at); out.all(block.subarray(0, at)); } out.byte(0);
}
/** A whole animation. `loop` 0 plays it for ever. */
export function encodeGif(w: number, h: number, palette: Color[], frames: GifFrame[], loop = 0): Uint8Array {
  if (palette.length < 1 || palette.length > 256) throw new Error('A GIF holds 1 to 256 colors.');
  const bits = Math.max(1, Math.ceil(Math.log2(Math.max(2, palette.length)))), out = new Bytes();
  out.text('GIF89a'); out.short(w); out.short(h); out.byte(0x80 | 0x70 | (bits - 1)); out.byte(0); out.byte(0);
  for (let i = 0; i < 1 << bits; i++) { const c = palette[i] ?? [0, 0, 0]; out.byte(c[0]); out.byte(c[1]); out.byte(c[2]); }
  out.all([0x21, 0xff, 11]); out.text('NETSCAPE2.0'); out.all([3, 1]); out.short(loop); out.byte(0);
  for (const f of frames) {
    if (f.w < 1 || f.h < 1 || f.x < 0 || f.y < 0 || f.x + f.w > w || f.y + f.h > h || f.pixels.length !== f.w * f.h) throw new Error('A frame does not fit the picture.');
    // Kept as it is when the next one comes, so the next one only brings what changed.
    out.all([0x21, 0xf9, 4, (1 << 2) | (f.clear === undefined ? 0 : 1)]); out.short(Math.max(2, Math.round(f.delay))); out.byte(f.clear ?? 0); out.byte(0);
    out.byte(0x2c); out.short(f.x); out.short(f.y); out.short(f.w); out.short(f.h); out.byte(0);
    pack(f.pixels, Math.max(2, bits), out);
  }
  out.byte(0x3b); return out.done();
}
/** What changed since the picture before: the smallest box around it, with "as it was" for every dot inside that stayed. Null when nothing changed. */
export function changed(before: Uint8Array | null, now: Uint8Array, w: number, h: number, clear: number): Omit<GifFrame, 'delay'> | null {
  if (!before) return { x: 0, y: 0, w, h, pixels: now.slice() };
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (before[i] !== now[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, pixels = new Uint8Array(bw * bh);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const i = (y0 + y) * w + x0 + x; pixels[y * bw + x] = before[i] === now[i] ? clear : now[i]!; }
  return { x: x0, y: y0, w: bw, h: bh, pixels, clear };
}
/** A palette for ink on paper: the paper, and each ink in a few strengths on it, which is what the soft edge of a stroke is made of. One place is left for "as it was". */
export function inkPalette(paper: Color, inks: Color[], strengths = 6): Color[] {
  const out: Color[] = [paper], has = new Set([paper.join()]);
  for (const ink of inks) for (let i = 1; i <= strengths; i++) { const t = i / strengths, c: Color = [Math.round(paper[0] + (ink[0] - paper[0]) * t), Math.round(paper[1] + (ink[1] - paper[1]) * t), Math.round(paper[2] + (ink[2] - paper[2]) * t)]; if (!has.has(c.join()) && out.length < 255) { has.add(c.join()); out.push(c); } }
  return out;
}
/** Finds the palette color nearest to any color, and remembers what it found. */
export function nearest(palette: Color[]): (r: number, g: number, b: number) => number {
  const known = new Map<number, number>();
  return (r, g, b) => {
    const key = (r << 16) | (g << 8) | b, was = known.get(key); if (was !== undefined) return was;
    let best = 0, least = Infinity; for (let i = 0; i < palette.length; i++) { const c = palette[i]!, d = (c[0] - r) ** 2 * 2 + (c[1] - g) ** 2 * 4 + (c[2] - b) ** 2 * 3; if (d < least) { least = d; best = i; } }
    known.set(key, best); return best;
  };
}
