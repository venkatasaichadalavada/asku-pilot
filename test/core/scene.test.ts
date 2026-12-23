import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawScene, known, names, readScene, sceneFrom } from '../../src/core/art/scene.ts';
import { readDrawing } from '../../src/core/studio.ts';

test('every piece in the kit is a drawing that can be used', () => {
  for (const what of [...names.characters, ...names.things]) for (const pose of what in { fox: 1, man: 1 } ? ['sitting', 'standing', 'waving', 'walking', 'jumping'] : ['sitting']) {
    const svg = drawScene(readScene({ parts: [{ what, pose, x: 50, y: 88, size: 60, holds: names.characters.includes(what) ? 'book' : undefined, color: 'blue' }] })!.scene); assert.ok(readDrawing(svg), what); assert.ok(!/NaN|undefined|null/.test(svg), what);
    const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]!), used = [...svg.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]!); assert.equal(new Set(ids).size, ids.length, `${what}: an id twice`); for (const u of used) assert.ok(ids.includes(u), `${what}: ${u} is missing`);
  }
  for (const backdrop of names.backdrops) for (const shape of ['square', 'wide', 'tall']) assert.ok(readDrawing(drawScene(readScene({ shape, backdrop, parts: [{ what: 'tree', x: 50, y: 84, size: 60 }] })!.scene)), backdrop);
});
test('two of the same do not share their colors', () => {
  const svg = drawScene(readScene({ parts: [{ what: 'cat', x: 30, y: 90, size: 50, color: '#ff0000' }, { what: 'cat', x: 70, y: 90, size: 50, color: 'blue' }] })!.scene), ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]); assert.equal(new Set(ids).size, ids.length);
});
test('names people use lead to the kit', () => { assert.equal(known('Puppies'), 'dog'); assert.equal(known('a fox'), 'fox'); assert.equal(known('foxes'), 'fox'); assert.equal(known('grandma'), 'old woman'); assert.equal(known('spreadsheet'), null); });
test('what the kit does not have is said', () => { const r = readScene({ backdrop: 'volcano', parts: [{ what: 'unicorn', x: 1, y: 1, size: 9 }, { what: 'fox', x: '40%', y: 88, size: 60, holds: 'a sword', color: 'javascript' }] })!; assert.deepEqual(r.missing, ['unicorn', 'sword to hold', 'volcano backdrop']); assert.equal(r.scene.parts[0]!.x, 40); assert.equal(r.scene.parts[0]!.color, undefined); assert.equal(readScene({ art: '<svg/>' }), null); });
test('simple drawings need no model', () => {
  const s = sceneFrom('draw an illustration of a red fox reading a book under a tree in autumn')!; assert.equal(s.scene.backdrop, 'autumn'); assert.deepEqual(s.scene.parts.map((p) => p.what), ['autumn tree', 'fox']); assert.equal(s.scene.parts[1]!.holds, 'book'); assert.ok(s.scene.parts[1]!.color);
  assert.equal(sceneFrom('Can you draw a cat')!.scene.parts[0]!.what, 'cat'); assert.equal(sceneFrom('draw two dogs playing with a ball on the beach')!.scene.parts.length, 2);
  for (const t of ['draw a fox riding a bicycle with a dragon chasing it through Paris', 'draw a logo for my cafe', 'draw me a chart of sales', 'design a poster of a cat', 'make a cat video', 'create a folder for the house pictures', 'draw a unicorn']) assert.equal(sceneFrom(t), null, t);
  const half = sceneFrom('draw a fox juggling fruit', true)!; assert.deepEqual(half.left, ['juggling']); assert.equal(sceneFrom('draw a fox riding a bicycle')!.scene.parts[0]!.rides, 'bicycle'); assert.equal(sceneFrom('design a poster of a cat', true), null); assert.equal(sceneFrom('open the cat pictures', true), null);
});
