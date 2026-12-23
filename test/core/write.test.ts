import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyPage, oneMore, pageIn, piece, ready } from '../../src/core/write.ts';
test('one piece of writing is known by its words', () => {
  assert.equal(piece('write a packing list for a two day trip'), 'packing list'); assert.equal(piece('Can you write me a short thank you letter to a teacher?'), 'letter'); assert.equal(piece('draft a poem about rain'), 'poem');
  for (const no of ['write a note in Word', 'write a letter and send it', 'write a summary of this page', 'open notes', 'write Maya in row 1', 'make a list from the screen', 'write an email to Maya and send it']) assert.equal(piece(no), null, no);
});
test('only an empty page in an editor is written on', () => {
  const page = (app: string, value: string) => ({ app, window: 'Untitled', elements: [{ id: 3, role: 'textarea', name: '', value, rect: [0, 0, 600, 400] }] });
  assert.equal(emptyPage(page('TextEdit', ''))?.id, 3); assert.equal(emptyPage(page('TextEdit', 'Dear all')), null); assert.equal(emptyPage(page('Slack', '')), null);
});
test('half words and signs wait', () => {
  assert.equal(ready('Two sh', false), 'Two'); assert.equal(ready('**Packing**\n- Two shirts\n- So', false), 'Packing\n- Two shirts'); assert.equal(ready('# Trip\n* Shirts\n', true), 'Trip\n- Shirts'); assert.equal(ready('Hel', false), '');
  // What was typed never changes when more arrives.
  const all = 'Packing list\n\n- Two shirts and socks\n- Phone charger\n\nHave fun - really'; let had = ''; for (let i = 1; i <= all.length; i++) { const now = ready(all.slice(0, i), i === all.length); if (now.length > had.length) { assert.ok(now.startsWith(had), `${had} | ${now}`); had = now; } } assert.equal(had, all);
});
test('one more thing goes under a plain list', () => {
  const list = 'Trip\n- Shirts\n- Socks'; assert.equal(oneMore('also add a phone charger', list), '- Phone charger'); assert.equal(oneMore('add sunscreen to the list please', list), null); assert.equal(oneMore('add sunscreen to the list', list), '- Sunscreen');
  assert.equal(oneMore('also add a phone charger', 'Clothes\n- Shirts\nTech\n- Cable\nFood\n- Nuts'), null); assert.equal(oneMore('add it in front', list), null);
});
test('an app can be named first', () => {
  assert.deepEqual(pageIn('open Word, make a new document and write a short thank you letter to a teacher'), { app: 'Microsoft Word', text: 'write a short thank you letter to a teacher' }); assert.deepEqual(pageIn('Open TextEdit and write a poem about rain'), { app: 'TextEdit', text: 'write a poem about rain' }); assert.equal(pageIn('open Word'), null); assert.equal(pageIn('open Slack and write a note'), null);
});
