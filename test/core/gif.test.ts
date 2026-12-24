// The GIF a lesson is saved as: written here, read back by a reader that knows nothing of the writer.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changed, encodeGif, inkPalette, nearest, type Color } from '../../src/core/gif.ts';

/** Reads a GIF the plain way, frame over frame, and gives every finished picture as palette numbers. */
function read(b: Uint8Array): { w: number; h: number; loop: number | null; palette: Color[]; pictures: Uint8Array[]; delays: number[] } {
  const short = (i: number) => b[i]! | (b[i + 1]! << 8); assert.equal(String.fromCharCode(...b.slice(0, 6)), 'GIF89a');
  const w = short(6), h = short(8), n = 1 << ((b[10]! & 7) + 1), palette: Color[] = []; assert.ok(b[10]! & 0x80); let i = 13; for (let k = 0; k < n; k++, i += 3) palette.push([b[i]!, b[i + 1]!, b[i + 2]!]);
  const canvas = new Uint8Array(w * h), pictures: Uint8Array[] = [], delays: number[] = []; let loop: number | null = null, clear = -1, delay = 0;
  for (;;) {
    const kind = b[i++]!; if (kind === 0x3b) break;
    if (kind === 0x21) { const label = b[i++]!; if (label === 0xf9) { clear = b[i + 1]! & 1 ? b[i + 4]! : -1; delay = short(i + 2); assert.equal((b[i + 1]! >> 2) & 7, 1, 'kept in place'); } else if (label === 0xff) loop = short(i + 14); while (b[i]) i += b[i]! + 1; i++; continue; }
    assert.equal(kind, 0x2c); const x = short(i), y = short(i + 2), fw = short(i + 4), fh = short(i + 6); assert.equal(b[i + 8], 0); i += 9;
    const bits = b[i++]!, data: number[] = []; while (b[i]) { data.push(...b.slice(i + 1, i + 1 + b[i]!)); i += b[i]! + 1; } i++;
    const C = 1 << bits, E = C + 1, out: number[] = []; let size = bits + 1, table: number[][] = [], held = 0, have = 0, at = 0, prev: number[] | null = null; const reset = () => { table = Array.from({ length: E + 1 }, (_, k) => [k]); size = bits + 1; prev = null; }; reset();
    for (;;) { while (have < size) { held |= data[at++]! << have; have += 8; } const code = held & ((1 << size) - 1); held >>>= size; have -= size; if (code === C) { reset(); continue; } if (code === E) break;
      const entry: number[] = code < table.length ? table[code]! : [...prev!, prev![0]!]; out.push(...entry); if (prev && table.length < 4096) table.push([...prev, entry[0]!]); prev = entry; if (table.length === 1 << size && size < 12) size++; }
    assert.equal(out.length, fw * fh, 'as many dots as the box has');
    for (let r = 0; r < fh; r++) for (let c = 0; c < fw; c++) { const v = out[r * fw + c]!; if (v !== clear) canvas[(y + r) * w + x + c] = v; }
    pictures.push(canvas.slice()); delays.push(delay);
  }
  return { w, h, loop, palette, pictures, delays };
}
/** A picture that is not regular, so packing it has real work to do. */
const noisy = (w: number, h: number, colors: number, seed: number) => { let s = seed; return Uint8Array.from({ length: w * h }, (_, i) => { s = (s * 1103515245 + 12345) >>> 0; return i % 7 < 4 ? (i >> 3) % colors : (s >>> 16) % colors; }); };

test('what is written can be read back, dot for dot', () => {
  for (const [w, h, colors] of [[1, 1, 2], [7, 5, 3], [64, 48, 16], [200, 120, 37], [320, 200, 255], [90, 90, 256]] as const) {
    const palette = Array.from({ length: colors }, (_, i): Color => [i, 255 - i, (i * 7) % 256]), a = noisy(w, h, colors, 1), b = noisy(w, h, colors, 2), back = read(encodeGif(w, h, palette, [{ x: 0, y: 0, w, h, pixels: a, delay: 8 }, { x: 0, y: 0, w, h, pixels: b, delay: 250 }]));
    assert.equal(back.w, w); assert.equal(back.h, h); assert.equal(back.loop, 0); assert.deepEqual(back.palette.slice(0, colors), palette); assert.deepEqual(back.delays, [8, 250]);
    assert.deepEqual(back.pictures[0], a, `${w}x${h} with ${colors} colors`); assert.deepEqual(back.pictures[1], b);
  }
});
test('a large flat picture, where the packing table fills up and starts again', () => {
  const w = 600, h = 400, flat = new Uint8Array(w * h), busy = noisy(w, h, 60, 9), palette = inkPalette([250, 248, 240], [[30, 34, 40], [40, 90, 200]], 30);
  const bytes = encodeGif(w, h, palette, [{ x: 0, y: 0, w, h, pixels: flat, delay: 10 }, { x: 0, y: 0, w, h, pixels: busy, delay: 10 }]), back = read(bytes);
  assert.deepEqual(back.pictures[0], flat); assert.deepEqual(back.pictures[1], busy); assert.ok(bytes.length < w * h * 2);
  assert.ok(encodeGif(w, h, palette, [{ x: 0, y: 0, w, h, pixels: flat, delay: 10 }]).length < 3000, 'plain paper costs next to nothing');
});
test('from one picture to the next, only the box that changed is kept', () => {
  const w = 40, h = 30, palette: Color[] = [[255, 255, 255], [0, 0, 0], [200, 0, 0]], clear = 3, a = new Uint8Array(w * h), b = a.slice(), c = a.slice();
  for (let x = 10; x < 20; x++) b[12 * w + x] = 1; c.set(b); c[12 * w + 10] = 0; c[20 * w + 30] = 2;
  assert.deepEqual(changed(null, a, w, h, clear), { x: 0, y: 0, w, h, pixels: a }); assert.equal(changed(a, a.slice(), w, h, clear), null);
  const ab = changed(a, b, w, h, clear)!; assert.deepEqual([ab.x, ab.y, ab.w, ab.h, ab.clear], [10, 12, 10, 1, 3]); assert.deepEqual([...ab.pixels], Array(10).fill(1));
  const bc = changed(b, c, w, h, clear)!; assert.deepEqual([bc.x, bc.y, bc.w, bc.h], [10, 12, 21, 9]); assert.equal(bc.pixels[0], 0, 'ink that was taken away is paper again'); assert.equal(bc.pixels[1], clear, 'ink that stayed is left alone'); assert.equal(bc.pixels.at(-1), 2);
  const back = read(encodeGif(w, h, [...palette, [1, 1, 1]], [{ ...changed(null, a, w, h, clear)!, delay: 5 }, { ...ab, delay: 5 }, { ...bc, delay: 300 }]));
  assert.deepEqual(back.pictures, [a, b, c]); assert.deepEqual(back.delays, [5, 5, 300]);
});
test('ink on paper has few colors, and every color finds its nearest one', () => {
  const paper: Color = [251, 248, 241], inks: Color[] = [[35, 39, 47], [38, 99, 235], [220, 53, 53], [22, 150, 90]], p = inkPalette(paper, inks, 6);
  assert.equal(p.length, 25); assert.deepEqual(p[0], paper); assert.deepEqual(p[6], inks[0]); assert.ok(inkPalette(paper, Array<Color>(80).fill([0, 0, 0]).map((_, i): Color => [i, i * 2, i * 3]), 6).length <= 255);
  const find = nearest(p); assert.equal(find(251, 248, 241), 0); assert.equal(find(35, 39, 47), 6); assert.equal(find(36, 40, 46), 6); assert.equal(find(38, 99, 235), 12); assert.equal(find(255, 255, 255), 0); assert.equal(find(140, 142, 143), find(140, 142, 143));
  assert.throws(() => encodeGif(2, 2, [], [])); assert.throws(() => encodeGif(2, 2, p, [{ x: 1, y: 1, w: 2, h: 2, pixels: new Uint8Array(4), delay: 5 }]));
});
