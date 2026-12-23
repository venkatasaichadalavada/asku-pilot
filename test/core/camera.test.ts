import assert from 'node:assert/strict';
import { test } from 'node:test';
import { People, cameraWords, mostSeen, once, shapeOf, winner } from '../../src/core/camera.ts';

const on = { open: true, playing: false }, off = { open: false, playing: false };
const names = (t: string, s = on) => cameraWords(t, s)?.map((c) => (c.do === 'names' ? c.names.join('|') : c.do)).join(' ');
test('hears names in many ways', () => {
  for (const t of ['keep my name as Venkat and other name as Mahesh', 'my name is Venkat and his name is Mahesh', "I'm Venkat and he's Mahesh", 'call us Venkat and Mahesh', 'left is Venkat and right is Mahesh', 'right is Mahesh, left is Venkat', 'put our names Venkat and Mahesh above our heads']) assert.equal(names(t), 'Venkat|Mahesh', t);
  assert.equal(names('open the camera and keep my name as venkat and the other as mahesh', off), 'open Venkat|Mahesh');
});
test('camera and game commands', () => {
  assert.deepEqual(cameraWords("Let's play rock paper scissors", off), [{ do: 'play', goal: 3 }]); assert.deepEqual(cameraWords('play rock, paper, scissors first to five', on), [{ do: 'play', goal: 5 }]); assert.deepEqual(cameraWords('stone paper scissors best of 5', on), [{ do: 'play', goal: 3 }]);
  assert.deepEqual(cameraWords('rock paper scissors', { open: true, playing: true }), []); assert.equal(names('swap names'), 'swap'); assert.equal(names('close the camera'), 'close'); assert.equal(names('turn on my camera', off), 'open');
  assert.deepEqual(cameraWords('give Venkat two points', on), [{ do: 'point', name: 'Venkat', by: 2 }]); assert.deepEqual(cameraWords('write King of the Office above Mahesh', on), [{ do: 'caption', name: 'Mahesh', text: 'King of the Office' }]);
  for (const t of ['Open the document on the left', 'search for rock paper scissors on Google']) assert.equal(cameraWords(t, on), null, t);
  for (const t of ['open Brave', 'my name is Venkat', 'how do you play rock paper scissors', 'swap names', 'open the camera settings']) assert.equal(cameraWords(t, off), null, t);
});
const box = (x: number, w = 0.15) => ({ x, y: 0.3, w, h: 0.25 });
test('a name stays with its face', () => {
  const p = new People(); p.update([box(0.6), box(0.1)], 0); p.call(['Venkat', 'Mahesh'], 0);
  const at = (t: number) => p.here(t).map((x) => x.name).join();
  assert.equal(at(0), 'Venkat,Mahesh'); p.update([box(0.16), box(0.55)], 40); assert.equal(at(40), 'Venkat,Mahesh');
  p.update([box(0.18)], 1000); assert.equal(at(1000), 'Venkat'); p.update([box(0.2), box(0.5)], 3000); assert.equal(at(3000), 'Venkat,Mahesh'); p.swap(3000); assert.equal(at(3000), 'Mahesh,Venkat');
  const q = new People(); q.update([box(0.4)], 0); q.call(['A', 'B'], 0); q.update([box(0.4), box(0.8)], 40); assert.equal(q.here(40).map((x) => x.name).join(), 'A,B');
});
const hand = (out: boolean[]) => { const h = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.9 })); [6, 10, 14, 18].forEach((j, i) => { h[j] = { x: 0.4 + i * 0.05, y: 0.6 }; h[j + 2] = { x: 0.4 + i * 0.05, y: out[i] ? 0.4 : 0.72 }; }); return h; };
test('reads hands and keeps the rules', () => {
  assert.equal(shapeOf(hand([false, false, false, false])), 'rock'); assert.equal(shapeOf(hand([true, true, true, true])), 'paper'); assert.equal(shapeOf(hand([true, true, false, false])), 'scissors'); assert.equal(shapeOf(hand([true, false, false, false])), null);
  assert.equal(winner('rock', 'scissors'), 1); assert.equal(winner('rock', 'paper'), 2); assert.equal(winner('paper', 'paper'), 0); assert.equal(mostSeen(['rock', 'paper', 'paper']), 'paper'); assert.equal(mostSeen(['rock']), null);
});
test('counts a face found twice only once', () => {
  assert.equal(once([{ ...box(0.1), sure: 0.7 }, { ...box(0.12), sure: 0.9 }, { ...box(0.6), sure: 0.6 }]).length, 2);
});

test('where on the face a name sits', () => {
  const on = { open: true, playing: false };
  assert.deepEqual(cameraWords('Keep my name on top of my nose', on), [{ do: 'place', at: 'nose' }]);
  assert.deepEqual(cameraWords('keep my name Venkat on my nose', on), [{ do: 'names', names: ['Venkat'] }, { do: 'place', at: 'nose' }]);
  assert.deepEqual(cameraWords('put it above my head', on), [{ do: 'place', at: 'head' }]); assert.deepEqual(cameraWords('move the names to the chin', on), [{ do: 'place', at: 'chin' }]);
  assert.deepEqual(cameraWords('Keep my name as Venkat', on), [{ do: 'names', names: ['Venkat'] }]); assert.equal(cameraWords('keep my name on top of my nose', { open: false, playing: false }), null);
});
