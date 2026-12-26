import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keepNote, wantsWritten } from '../../src/core/keep.ts';
test('a note in their words', () => {
  assert.deepEqual(keepNote('make a new note that says call the plumber on Friday'), { text: 'Call the plumber on Friday', named: false });
  assert.deepEqual(keepNote('open Google Keep and take a note: water the plants'), { text: 'Water the plants', named: true });
  assert.deepEqual(keepNote('make a shopping list with milk, eggs and brown bread in Google Keep'), { text: 'Shopping list\nmilk\neggs\nbrown bread', named: true });
  for (const t of ['make a new note', 'delete the note that says plumber', 'open Google Keep', 'what does my note say', 'make a list of the best phones']) assert.equal(keepNote(t), null, t);
  assert.equal(wantsWritten('make a new note that says call the plumber on Friday'), 'call the plumber on Friday'); assert.equal(wantsWritten('open the note about Friday'), null);
});
