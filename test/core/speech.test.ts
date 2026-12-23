import assert from 'node:assert/strict';
import { test } from 'node:test';
import { abandoned, pauseAfter } from '../../src/core/speech.ts';

test('waits as long as the words need', () => {
  for (const t of ['Can you open', 'open Safari and', 'make a poster with a', 'send a message to', 'um', 'search for']) assert.equal(pauseAfter(t, false), 6000, t);
  assert.equal(pauseAfter('open Safari', true), 450);
  assert.equal(pauseAfter('make a poster', false), 2700); assert.equal(pauseAfter('reply to Maya that I will be late', false), 2300);
  for (const t of ['stop', 'Yes.', 'go on']) assert.equal(pauseAfter(t, false), 600, t);
});
test('short whole commands are not thrown away', () => {
  for (const t of ['Summarize this', 'What is this', 'Translate this', 'Delete that', 'Turn it on', 'Press play']) assert.equal(abandoned(t), false, t);
  for (const t of ['Can you open', 'open', 'um', 'search for']) assert.equal(abandoned(t), true, t);
  assert.equal(pauseAfter('Turn it on', false), 3000);
});
