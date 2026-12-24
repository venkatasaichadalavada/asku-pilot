import { test } from 'node:test';
import assert from 'node:assert/strict';
import { current, gear, pickQuality, qualityAsk, qualityLine, sizeName } from '../../src/core/quality.ts';

test('what they want done to the quality', () => {
  const yes: [string, unknown][] = [
    ['increase the video quality', 'higher'], ['Can you increase the video quality of it', 'higher'], ['Asku, increase the quality', 'higher'], ['improve the video quality please', 'higher'],
    ['make the quality better', 'higher'], ['raise the resolution', 'higher'], ['turn up the video quality', 'higher'], ['set the quality to the highest', 'highest'], ['max quality', 'highest'],
    ['set the video quality to max', 'highest'], ['best quality please', 'highest'], ['change the quality to the best', 'highest'], ['put the quality as high as possible', 'highest'],
    ['lower the video quality', 'lower'], ['reduce the quality', 'lower'], ['decrease the resolution', 'lower'], ['set the quality to the lowest', 'lowest'],
    ['set the quality to 1080p', 1080], ['change the video quality to 720', 720], ['quality to 4k', 2160], ['play it in 1080p', 1080], ['play this video in 4k', 2160], ['switch to 720p', 720],
    ['set the quality to auto', 'auto'], ['put the quality back to automatic', 'auto'], ['change the quality', 'highest'], ['make it HD', 1080], ['watch it in 480p', 480],
    ['the video is blurry, fix it', 'higher'], ['make it clearer', 'higher'], ['video quality 1440p', 1440], ['set resolution to full hd', 1080],
  ];
  for (const [said, want] of yes) assert.equal(qualityAsk(said), want, said);
  for (const no of ['what is the video quality', 'why is the quality so bad', 'open quality street', 'write a note about quality control', 'search for 4k tvs', 'play the song 1080', 'find a 720p monitor on Amazon',
    'the quality of this essay is low, improve it and send it to Maya because she asked for a better one today', 'is this video in 4k', 'increase the volume', 'make it louder', 'play it', 'turn up the brightness',
    'tell me about hd radio', 'quality', 'download this video in 1080p from the site', 'which quality is best for slow internet'])
    assert.equal(qualityAsk(no), null, no);
});

const el = (id: number, role: string, name: string, y = 700, value = '') => ({ id, role, name, value, rect: [100 + id * 40, y, 36, 36] as [number, number, number, number], enabled: true });
test('the gear of the player, and the quality line', () => {
  const page = [el(1, 'button', 'Settings', 90), el(2, 'button', 'Play', 700), el(3, 'button', 'Subtitles/closed captions unavailable', 700), el(4, 'button', 'Settings', 700), el(5, 'button', 'Theater mode (t)', 700), el(6, 'button', 'Full screen (f)', 700)];
  assert.equal(gear(page)?.id, 4); assert.equal(gear([el(1, 'button', 'Settings', 90), el(2, 'button', 'Settings', 400)]), null); assert.equal(gear([el(9, 'button', 'Settings')])?.id, 9);
  const menu = [el(1, 'menuitem', 'Stable Volume'), el(2, 'menuitem', 'Subtitles/CC (1) Off'), el(3, 'menuitem', 'Playback speed Normal'), el(4, 'menuitem', 'Quality Auto (720p)')];
  assert.equal(qualityLine(menu)?.id, 4); assert.equal(current(qualityLine(menu)), 720); assert.equal(current(el(1, 'menuitem', 'Quality', 0, '1080p HD')), 1080); assert.equal(qualityLine([el(1, 'menuitem', 'Playback speed')]), null);
});
test('which line of the list is pressed', () => {
  const list = [el(1, 'menuitemradio', '2160p 4K'), el(2, 'menuitemradio', '1440p HD'), el(3, 'menuitemradio', '1080p Premium Enhanced bitrate'), el(4, 'menuitemradio', '1080p HD'), el(5, 'menuitemradio', '720p60'), el(6, 'menuitemradio', '480p'), el(7, 'menuitemradio', '144p'), el(8, 'menuitemradio', 'Auto')];
  const id = (r: ReturnType<typeof pickQuality>) => ('press' in r ? r.press.id : r.problem);
  assert.equal(id(pickQuality(list, 'highest', 720)), 1); assert.equal(id(pickQuality(list, 'higher', 720)), 1); assert.equal(id(pickQuality(list, 'higher', 2160)), 'top');
  assert.equal(id(pickQuality(list, 1080, 720)), 4, 'never the paid line'); assert.equal(id(pickQuality(list, 720, null)), 5); assert.equal(id(pickQuality(list, 'lowest', 720)), 7);
  assert.equal(id(pickQuality(list, 'lower', 720)), 6); assert.equal(id(pickQuality(list, 'lower', 144)), 'bottom'); assert.equal(id(pickQuality(list, 'auto', 720)), 8);
  assert.equal(id(pickQuality(list, 240, 720)), 'missing'); assert.equal(id(pickQuality([el(1, 'menuitem', 'Stable Volume')], 'highest', null)), 'none');
  assert.equal(sizeName(2160), '2160p (4K)'); assert.equal(sizeName(0), 'Auto'); assert.equal(sizeName(720), '720p');
});

test('the gear is found when the browser calls it a pop-up button', () => {
  const el = (id: number, role: string, name: string, y: number) => ({ id, role, name, value: '', rect: [1000 + id * 48, y, 48, 40] as [number, number, number, number], enabled: true });
  const page = [el(1, 'checkbox', 'Subtitles/closed captions unavailable', 812), el(2, 'popup', 'Settings', 812), el(3, 'button', 'Theater mode (t)', 812), el(4, 'button', 'Full screen (f)', 812), el(5, 'button', 'Settings', 20)];
  assert.equal(gear(page)?.id, 2);
});
