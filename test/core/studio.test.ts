import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileName, pickFiles, readDrawing, readFilm, seconds, videoAsk } from '../../src/core/studio.ts';

test('reads what to do with a video', () => {
  const f = readFilm({ clips: [{ file: 'beach.mov', from: '0:10', to: '1:05', speed: 2 }, 'end.mp4'], titles: [{ text: ' Hello ', place: 'up' }, { text: '' }], shape: 'story', fill: 'true', name: '../My: trip.mp4' })!;
  assert.deepEqual(f.clips, [{ file: 'beach.mov', from: 10, to: 65, speed: 2, mute: false }, { file: 'end.mp4', from: undefined, to: undefined, mute: false }]); assert.deepEqual(f.titles, [{ text: 'Hello', from: undefined, to: undefined, place: 'bottom' }]); assert.equal(f.name, 'My trip'); assert.equal(f.fill, true);
  assert.equal(readFilm({}), null); assert.equal(seconds('90s'), 90); assert.equal(seconds('1:02:03'), 3723); assert.equal(seconds('soon'), undefined); assert.equal(fileName('', 'Video'), 'Video');
});
test('finds the file they mean', () => {
  const all = [{ path: '/m/Beach day.mp4', name: 'Beach day.mp4', changed: 1 }, { path: '/d/Screen Recording 2026-12-23.mov', name: 'Screen Recording 2026-12-23.mov', changed: 3 }, { path: '/d/Beach 2.mov', name: 'Beach 2.mov', changed: 2 }], of = (t: string) => pickFiles(t, all).map((f) => f.name);
  assert.deepEqual(of('my latest video'), ['Screen Recording 2026-12-23.mov', 'Beach 2.mov', 'Beach day.mp4']); assert.deepEqual(of('the beach video'), ['Beach 2.mov', 'Beach day.mp4']); assert.deepEqual(of('beach day.mp4'), ['Beach day.mp4']); assert.deepEqual(of('wedding'), []);
});
test('a drawing is only ever a drawing', () => {
  const ok = readDrawing('```svg\n<svg viewBox="0 0 1600 900" width="10"><path d="M0 0h9"/></svg>```')!; assert.equal(ok.w, 2400); assert.equal(ok.h, 1350); assert.match(ok.svg, /^<svg xmlns=.* viewBox="0 0 1600 900" width="2400" height="1350">/);
  for (const bad of ['<svg><path/></svg>', '<svg viewBox="0 0 9 9"><script>1</script></svg>', '<svg viewBox="0 0 9 9"><image href="x"/></svg>', '<svg viewBox="0 0 9 9"><rect fill="url(https://a.b)"/></svg>', '<svg viewBox="0 0 9 9" onload="x()"></svg>', 'a cat']) assert.equal(readDrawing(bad), null, bad);
});
test('plain wishes for a video need no model', () => {
  assert.deepEqual(videoAsk('cut the first 10 seconds of my beach video'), { clips: [{ file: 'beach video', from: 10 }] }); assert.deepEqual(videoAsk('remove the last ten seconds of the beach video and add the title Goa Trip'), { clips: [{ file: 'beach video', drop_end: 10 }], titles: [{ text: 'Goa Trip', place: 'bottom' }] });
  assert.deepEqual(videoAsk('Make my latest video vertical for shorts and twice as fast.'), { clips: [{ file: 'latest video', speed: 2 }], shape: 'story', fill: true }); assert.deepEqual(videoAsk('mute my screen recording'), { clips: [{ file: 'screen recording', mute: true }] }); assert.deepEqual(videoAsk('can you make the video square'), { clips: [{ file: 'latest video' }], shape: 'square', fill: true });
  for (const t of ['play the video about cats', 'cut the boring parts of my video', 'send the video to Maya', 'cut the first 5 seconds of my video and send it to Maya', 'write a video script']) assert.equal(videoAsk(t), null, t);
});
