import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readShapes, shapeScript } from '../../src/core/shapes.ts';
import { instant } from '../../src/core/instant.ts';
const say = (t: string) => { const r = readShapes(t); return r ? `${r.named ? 'photoshop: ' : ''}${r.shapes.map((s) => `${s.kind}#${s.color}@${s.x!.toFixed(2)},${s.y!.toFixed(2)}`).join(' ')}` : null; };
test('plain shapes, and nothing that is more than that', () => {
  assert.equal(say('open Photoshop and draw a red circle'), 'photoshop: circle#E53935@0.50,0.50'); assert.equal(say('Draw a big blue star in the top left corner.'), 'star#1E63E9@0.25,0.25');
  assert.equal(say('draw a green square and a yellow triangle in Photoshop'), 'photoshop: square#2E9E4F@0.33,0.50 triangle#FFD21F@0.67,0.50'); assert.equal(readShapes('draw three small pink hearts')?.shapes.length, 3);
  for (const t of ['draw a sunset with mountains', 'draw a cat', 'draw a red circle around the price', 'make a box for my name', 'add a line about the weather', 'open Photoshop', 'draw me a red car in Photoshop', 'draw 40 circles']) assert.equal(say(t), null, t);
  assert.match(shapeScript(readShapes('draw a red circle')!.shapes), /"color":"E53935"/); assert.doesNotThrow(() => new Function(shapeScript(readShapes('draw a red circle')!.shapes)));
});
test('a new Google file goes to its own address', () => {
  const url = (t: string) => { const q = instant(t, { mac: true } as never)?.at(-1); return q?.do === 'url' ? q.url : null; };
  assert.equal(url('open Google Sheets and start a new sheet'), 'https://sheets.new'); assert.equal(url('go to Google Docs and create a new document'), 'https://docs.new');
});
