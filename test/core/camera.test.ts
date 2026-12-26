import assert from 'node:assert/strict';
import { test } from 'node:test';
import { instant } from '../../src/core/instant.ts';
import { aboutWindow } from '../../src/core/windows.ts';
import { People, cameraWords, mostSeen, once, shapeOf, winner } from '../../src/core/camera.ts';

const on = { open: true, playing: false }, off = { open: false, playing: false };
const names = (t: string, s = on) => cameraWords(t, s)?.map((c) => (c.do === 'names' ? c.names.join('|') : c.do)).join(' ');
test('hears names in many ways', () => {
  for (const t of ['keep my name as Maya and other name as Ravi', 'my name is Maya and his name is Ravi', "I'm Maya and he's Ravi", 'call us Maya and Ravi', 'left is Maya and right is Ravi', 'right is Ravi, left is Maya', 'put our names Maya and Ravi above our heads']) assert.equal(names(t), 'Maya|Ravi', t);
  assert.equal(names('open the camera and keep my name as maya and the other as ravi', off), 'open Maya|Ravi');
});
test('camera and game commands', () => {
  assert.deepEqual(cameraWords("Let's play rock paper scissors", off), [{ do: 'play', goal: 3 }]); assert.deepEqual(cameraWords('play rock, paper, scissors first to five', on), [{ do: 'play', goal: 5 }]); assert.deepEqual(cameraWords('stone paper scissors best of 5', on), [{ do: 'play', goal: 3 }]);
  assert.deepEqual(cameraWords('rock paper scissors', { open: true, playing: true }), []); assert.equal(names('swap names'), 'swap'); assert.equal(names('close the camera'), 'close'); assert.equal(names('turn on my camera', off), 'open');
  assert.deepEqual(cameraWords('give Maya two points', on), [{ do: 'point', name: 'Maya', by: 2 }]); assert.deepEqual(cameraWords('write King of the Office above Ravi', on), [{ do: 'caption', name: 'Ravi', text: 'King of the Office' }]);
  for (const t of ['Open the document on the left', 'search for rock paper scissors on Google']) assert.equal(cameraWords(t, on), null, t);
  for (const t of ['open Brave', 'my name is Maya', 'how do you play rock paper scissors', 'swap names', 'open the camera settings']) assert.equal(cameraWords(t, off), null, t);
});
const box = (x: number, w = 0.15) => ({ x, y: 0.3, w, h: 0.25 });
test('a name stays with its face', () => {
  const p = new People(); p.update([box(0.6), box(0.1)], 0); p.call(['Maya', 'Ravi'], 0);
  const at = (t: number) => p.here(t).map((x) => x.name).join();
  assert.equal(at(0), 'Maya,Ravi'); p.update([box(0.16), box(0.55)], 40); assert.equal(at(40), 'Maya,Ravi');
  p.update([box(0.18)], 1000); assert.equal(at(1000), 'Maya'); p.update([box(0.2), box(0.5)], 3000); assert.equal(at(3000), 'Maya,Ravi'); p.swap(3000); assert.equal(at(3000), 'Ravi,Maya');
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
  assert.deepEqual(cameraWords('keep my name Maya on my nose', on), [{ do: 'names', names: ['Maya'] }, { do: 'place', at: 'nose' }]);
  assert.deepEqual(cameraWords('put it above my head', on), [{ do: 'place', at: 'head' }]); assert.deepEqual(cameraWords('move the names to the chin', on), [{ do: 'place', at: 'chin' }]);
  assert.deepEqual(cameraWords('Keep my name as Maya', on), [{ do: 'names', names: ['Maya'] }]); assert.equal(cameraWords('keep my name on top of my nose', { open: false, playing: false }), null);
});

test('"no, can you open the camera" after a misunderstanding opens the camera', () => {
  for (const t of ['No can you open the camera', 'No, open the camera', 'no please open the camera']) assert.equal(cameraWords(t, off)?.[0]?.do, 'open', t);
  assert.equal(cameraWords('no camera', off), null);
});

test('the camera window can be put away, brought back and closed by saying so', () => {
  const apps = ['Photo Booth', 'Safari', 'Claude'], does = (t: string, mac = true, list = apps) => instant(t, { apps: list, mac, site: null } as Parameters<typeof instant>[1]);
  for (const t of ['minimize the camera app', 'Can you minimise the camera?', 'minimise camera', 'put away the camera', 'minimize my webcam', 'minimize the camera window']) {
    assert.equal(cameraWords(t, on), null, t); const [w] = does(t) ?? []; assert.ok(w?.do === 'window' && w.how === 'minimize' && w.app === 'Photo Booth', t);
    assert.ok(aboutWindow(t, does(t)), t);
  }
  const left = does('put the camera on the left'); assert.equal(cameraWords('put the camera on the left', on), null); assert.ok(left?.[0]?.do === 'window' && left[0].how === 'left' && left[0].app === 'Photo Booth');
  // Windows has an app with that very name. Without Photo Booth nothing is guessed.
  const win = does('minimize the camera', false, ['Camera']); assert.ok(win?.[0]?.do === 'window' && win[0].app === 'Camera'); assert.equal(does('minimize the camera', true, ['Safari']), null);
  for (const t of ['close the camera app', 'quit the camera', 'close the camera']) assert.deepEqual(cameraWords(t, on), [{ do: 'close' }], t);
  for (const t of ['bring back the camera', 'bring the camera back', 'open the camera app', 'restore the camera']) assert.deepEqual(cameraWords(t, on), [{ do: 'open' }], t);
  assert.equal(cameraWords('open the camera settings', on), null);
});
test('in front of the camera, talk among people still moves no window', () => {
  const heard = (t: string) => aboutWindow(t, instant(t, { apps: ['Photo Booth'], mac: true, site: null } as Parameters<typeof instant>[1]));
  for (const t of ['minimize it', 'minimise this', 'make the camera full screen', 'exit full screen']) assert.ok(heard(t), t);
  for (const t of ['make it bigger', 'put it on the left', 'put it in the middle', 'come a little closer', 'look at the camera', 'full']) assert.ok(!heard(t), t);
});
