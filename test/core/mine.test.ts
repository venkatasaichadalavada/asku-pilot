import assert from 'node:assert/strict';
import { test } from 'node:test';
import { batterySays, busySays, filesSay, mineAsk } from '../../src/core/mine.ts';

test('questions about this computer', () => {
  for (const [w, k] of [['how much space is left on this computer', 'space'], ['is my disk full', 'space'], ['how much storage do I have', 'space'], ["what's my battery level", 'battery'], ['how much battery is left', 'battery'], ["what's using my battery", 'busy'], ['why is my mac so slow', 'busy'], ['find the biggest file in my downloads', 'biggest'], ['show me the files I downloaded today', 'today'], ['what did I download today', 'today']] as const) assert.equal(mineAsk(w)?.what, k, w);
  for (const w of ['open battery settings', 'how much space is there in the solar system', 'what is the biggest file size in email', 'download the file', 'how much does a battery cost', 'biggest country', 'delete the biggest file in my downloads', "today's news"]) assert.equal(mineAsk(w), null, w);
});
test('the answers', () => {
  assert.match(batterySays("Now drawing from 'AC Power'\n -InternalBattery-0 (id=1)\t100%; charged; 0:00 remaining present: true")!, /100%\*\* and plugged in\.$/); assert.match(batterySays(' -InternalBattery-0 (id=1)\t54%; discharging; 3:10 remaining present: true')!, /54%\*\*, about 3 h 10 min left/); assert.equal(batterySays('nothing'), null);
  assert.match(busySays(' %CPU COMM\n 46 WindowServer\n 30.0 Brave Browser Helper (Renderer)\n 9.0 Brave Browser\n 5.0 Notes')!, /Brave Browser\*\*.*After it: Notes/);
  const now = new Date(2026, 11, 25, 20), items = [{ name: 'a.zip', bytes: 5e9, at: now.getTime() - 1e6 }, { name: 'b.pdf', bytes: 2e6, at: now.getTime() - 9e8 }];
  assert.match(filesSay({ what: 'biggest', folder: 'downloads' }, items, now), /a\.zip.*5\.0 GB/); assert.match(filesSay({ what: 'today', folder: 'downloads' }, items, now), /1 file today:\*\* a\.zip/); assert.match(filesSay({ what: 'today', folder: 'downloads' }, [], now), /Nothing/);
});
