import { test } from 'node:test';
import assert from 'node:assert/strict';
import { besides, freeSide, windowSays, windowWish, type Desk } from '../../src/core/windows.ts';
import type { Rect } from '../../src/core/types.ts';

const have: Record<string, string> = { brave: 'Brave Browser', excel: 'Microsoft Excel', safari: 'Safari', word: 'Microsoft Word', chrome: 'Google Chrome' };
const app = (n: string) => have[n.replace(/^(?:the|my) /, '')] ?? null;
const is = (words: string) => { const w = windowWish(words, app); return w && w.map((x) => x.how + (x.app ? `:${x.app}` : '')).join(' '); };

test('windows are moved the way people ask for it', () => {
  const want: Record<string, string[]> = {
    minimize: ['Minimize', 'Can I minimise the screen', 'can you minimize the screen', 'minimise this window please', 'please minimize it', 'could you minimise the app', 'make it minimized', 'Minimize the browser', 'now minimise that', 'I want you to minimise this window', 'hide this window', 'Can u minimise the tab'],
    full: ['Full screen', 'Can you make it full screen', 'I ask you full', 'make this full screen', 'fullscreen', 'go to full screen', 'I can make the video full screen', 'Can I make the trailer full screen', 'play it in full screen', 'put the video on full screen', 'open it in full screen', 'full screen the video', 'full screen please', 'make it fool screen', 'turn on full screen mode', 'I asked you to make it full screen', 'show the trailer in full screen', 'Press full screen', 'You can open the full screen of the trailer', 'click on the full screen button', 'press the full screen icon'],
    leave: ['exit full screen', 'Leave full screen', 'come out of full screen', 'can you exit from full screen', 'close full screen mode', 'get out of the full screen please'],
    maximize: ['maximize', 'maximise the window', 'make it bigger', 'increase the screen', 'Can you increase the size of the window', 'make the window larger', 'enlarge this window', 'fill the whole screen'],
    left: ['put it on the left', 'Can you minimise and keep it to the half of the screen', 'left half', 'move this window to the left side of the screen', 'make it half screen', 'keep it on the left half', 'snap the window to the left', 'half of the screen'],
    right: ['move it to the right', 'right half of the screen', 'put this window on the right side', 'keep it half on the right'],
    center: ['put the window in the middle of the screen', 'center the window'],
    restore: ['make it normal size', 'bring back the window', 'restore the window'],
    'minimize:Brave Browser': ['minimise brave', 'can you minimize the Brave browser'],
    'full:Microsoft Excel': ['make Excel full screen', 'open excel in full screen'],
    'right:Safari': ['put Safari on the right'],
    'left:Safari right:Microsoft Word': ['Put Safari on the left and Word on the right', 'keep safari on the left side and word on the right side of the screen'],
  };
  for (const [how, list] of Object.entries(want)) for (const words of list) assert.equal(is(words), how, words);
  assert.equal(windowWish('make the video full screen', app)![0]!.video, true);
});

test('and nothing else is taken for it', () => {
  for (const words of ['how do I minimize a window', 'minimize my taxes', 'can I minimise the cost of the trip', 'increase the volume', 'increase the font size', 'full', 'open the left panel', 'open the trailer', 'put the title on the left', 'move this file to the right folder', 'keep it', 'make it bigger and bold', 'make the text bigger', 'expand the first section', 'extend the meeting by an hour', 'play the full movie',
    'open full screen settings', 'write minimise the risk', 'half of 80', 'what is half of the screen size', 'close the window', 'put milk on the list', 'move to the next page', 'show my screen time', 'take a full screen screenshot', 'maximum temperature today', 'is it full screen', 'bring back the old design', "don't minimize it", 'increase the price to 50', 'send this to the right person', 'the whole page', 'open Excel and make it full screen and type hello']) assert.equal(is(words), null, words);
});

test('"on one side" is understood, whichever side that turns out to be', () => {
  for (const words of ['Keep that on one side.', 'keep it on one side', 'put this window on one side', 'move it to one side of the screen', 'can you keep that to the side', 'Asku, put it aside', 'move the window off to the side', 'keep the video on one side', 'put that on either side']) assert.equal(is(words), 'side', words);
  assert.equal(is('keep Safari on one side'), 'side:Safari'); assert.equal(is('put brave to the side'), 'side:Brave Browser');
  for (const words of ['keep that in mind', 'put it on my side of the bill', 'keep the change aside for later', 'which side is it on', 'take my side', 'put the lamp to one side', 'set that money aside', 'on the side of caution']) assert.equal(is(words), null, words);
});

test('the free half is the left, or the right when a window already stands on the left', () => {
  const area: Rect = [0, 25, 1600, 975], l: Rect = [0, 25, 800, 975], r: Rect = [800, 25, 800, 975], full: Rect = [0, 25, 1600, 975], small: Rect = [300, 200, 500, 400];
  const desk = (...w: [number, Rect][]): Desk => ({ windows: w.map(([pid, rect]) => ({ pid, app: `app${pid}`, rect })), area });
  assert.equal(freeSide(desk([1, full]), 1), 'left');
  assert.equal(freeSide(desk([1, full], [2, l]), 1), 'right'); assert.equal(freeSide(desk([1, full], [2, r]), 1), 'left');
  // The window that moves doesn't count, wherever it stands now, and neither does one hidden behind another.
  assert.equal(freeSide(desk([1, l]), 1), 'left'); assert.equal(freeSide(desk([1, full], [3, full], [2, l]), 1), 'left');
  assert.equal(freeSide(desk([1, full], [2, small]), 1), 'left'); assert.equal(freeSide(desk([1, full], [2, l], [3, r]), 1), 'left');
  // A helper that can't say, or a display it can't measure.
  assert.equal(freeSide({ windows: [], area: [0, 0, 0, 0] }, 1), 'left');
  // The window that comes next: the other half, and only when exactly one is taken.
  assert.equal(besides(desk([9, small], [2, l]), 9), 'right'); assert.equal(besides(desk([9, small], [2, r]), 9), 'left');
  assert.equal(besides(desk([9, small]), 9), null); assert.equal(besides(desk([9, small], [2, l], [3, r]), 9), null);
  assert.equal(windowSays.left, 'On the left half'); assert.equal(windowSays.right, 'On the right half');
});
