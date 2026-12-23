import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hintsFor, keepWords, namesIn, readCorrection, respell, saidAgain, sound, understand } from '../../src/core/words.ts';
import { spokenAddress } from '../../src/core/speech.ts';

const know = (...names: string[]) => names.map((means) => ({ heard: '', means }));
test('a half heard name becomes the whole one', () => {
  const w = know('Venkata Sai', 'Mahesh', 'Choudhary');
  assert.equal(understand('can you write an email to Venkata S', w), 'can you write an email to Venkata Sai'); assert.equal(understand('Email venkata sa. that I am late', w), 'Email Venkata Sai that I am late');
  assert.equal(understand('call Chowdary', w), 'call Choudhary'); assert.equal(understand('write to Vencata Sai', w), 'write to Venkata Sai');
  for (const t of ['say hello to everyone', 'open Safari', 'send it to the manager', 'write to Venkata Rao', 'search for sai baba songs', 'message me at nine']) assert.equal(understand(t, w), t);
});
test('corrections are learned, and used only where they fit', () => {
  assert.deepEqual(readCorrection("it's Sai, not say"), [{ heard: 'say', means: 'Sai' }]); assert.deepEqual(readCorrection('No, I said Venkata Sai', 'write an email to Venkata S'), [{ heard: 'Venkata S', means: 'Venkata Sai' }]);
  assert.deepEqual(readCorrection('say is spelled S A I'), [{ heard: 'say', means: 'Sai' }]);
  for (const t of ['no, open the other one', 'no thanks', 'not now', 'I want tea, not coffee', 'write it in blue, not red']) assert.deepEqual(readCorrection(t, 'open the first one'), [], t);
  const w = [{ heard: 'say', means: 'Sai' }]; assert.equal(understand('send an email to say and say hello', w), 'send an email to Sai and say hello');
});
test('saying it again teaches a name, not an everyday word', () => {
  assert.deepEqual(saidAgain('write an email to Venkata S', 'write an email to Venkata Sai'), [{ heard: 'Venkata S', means: 'Venkata Sai' }]); assert.deepEqual(saidAgain('call my friend Mayesh now', 'call my friend Mahesh now'), [{ heard: 'Mayesh', means: 'Mahesh' }]);
  assert.deepEqual(saidAgain('search for cats', 'search for bats'), []); assert.deepEqual(saidAgain('open Gmail', 'open Brave'), []); assert.deepEqual(saidAgain('send it to Ravi', 'send it to Maya'), []);
});
test('typed names and addresses are remembered', () => {
  assert.deepEqual(namesIn('email Venkata Sai at sai.v25@example.com about Friday').map((w) => w.means), ['sai.v25@example.com', 'Venkata Sai']); assert.deepEqual(namesIn('send it to Google and tell me'), []);
  const w = know('sai.v25@example.com'); assert.equal(understand('email sai.b25@example.com', w), 'email sai.v25@example.com'); assert.equal(understand('email sai.v26@example.com', w), 'email sai.v26@example.com');
  assert.equal(keepWords(know('Ana'), know('Ana')).length, 1); assert.equal(keepWords([], [{ heard: 'x', means: '4111111111111111' }]).length, 0); assert.equal(sound('Choudhary'), sound('Chowdary'));
  const h = hintsFor(know('Venkata Sai'), ['Their name is Ana Ruiz'], Array(200).fill('App').map((a, i) => a + i), 'en-IN'); assert.equal(h.length, 100); assert.deepEqual(h.slice(0, 3), ['Asku', 'Ana Ruiz', 'Venkata Sai']); assert.ok(h.includes('Aadhaar'));
});
test('a name that is spelled out right after it', () => {
  const said = (t: string) => { const r = respell(t); return [spokenAddress(r.text), r.learned]; };
  assert.deepEqual(said('Nova Lee Chaudhury, CHAU, CHOWDARY, 25 at gmail.com'), ['novaleechowdary25@gmail.com', [{ heard: 'Chaudhury', means: 'Chowdary' }]]);
  assert.deepEqual(said('send it to Nova Lee Chaudhury C H O W D A R Y 25 at the rate gmail dot com')[0], 'send it to novaleechowdary25@gmail.com'); assert.deepEqual(said('my name is Jon Smith, S M Y T H E.')[0], 'my name is Jon Smythe.');
  for (const t of ['open the NASA page', 'Look at gmail.com', 'send the PDF to Maya', 'I am at Google', 'Maya is at Gmail now']) assert.deepEqual(said(t), [t, []]);
});
