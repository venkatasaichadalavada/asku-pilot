import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bold, habits, keepFact, plainAnswer, readFact } from '../../src/core/personal.ts';
import { readSettings } from '../../src/core/state.ts';

test('keeps what people say about themselves', () => {
  const f = (t: string) => readFact(t)?.fact ?? null;
  assert.equal(f('My name is venkat.'), 'Their name is Venkat'); assert.equal(f('call me Sai'), 'Their name is Sai'); assert.equal(f('I prefer my emails short'), 'They prefer their emails short');
  assert.equal(f('remember that I work from home'), 'They work from home'); assert.equal(f('my favorite music is Telugu songs'), 'Their favorite music is Telugu songs'); assert.equal(readFact('my name is Venkat')!.reply, 'Nice to meet you, Venkat.');
  for (const t of ['open Brave', 'my password is hunter2', 'remember my pin is 1234', 'I want you to open Safari', 'my name is on the list, find it', 'I like this song and play it again', 'call me a taxi now please', 'remember to buy milk', 'I use Brave, then open YouTube', 'my favorite song is playing?']) assert.equal(f(t), null, t);
  assert.deepEqual(keepFact(['Their name is Sai', 'They like tea'], 'Their name is Venkat'), ['They like tea', 'Their name is Venkat']);
});
test('notices habits only after a few times', () => {
  const e = (task: string) => ({ task, outcome: 'done' as const });
  assert.deepEqual(habits([e('open brave'), e('open YouTube')]), []);
  assert.deepEqual(habits([...Array(3)].flatMap(() => [e('open brave and go to YouTube'), e('open photoshop')])), ['Usually browses with Brave', 'Often uses YouTube and Photoshop']);
});
test('nobody ever sees code or a tool call', () => {
  assert.equal(plainAnswer('act {"say":"Opening Safari settings","steps":[{"do":"open_app","name":"Safari"},{"do":"key","keys":"cmd+,"}]}'), null);
  assert.equal(plainAnswer('{"tool": "act", "args": {"steps": ['), null); assert.equal(plainAnswer('```js\nalert(1)\n```'), null); assert.equal(plainAnswer('<tool_call>{"name":"act"}</tool_call>'), null);
  assert.equal(plainAnswer('Your poster is ready. {"say":"done"}'), 'Your poster is ready.'); assert.equal(plainAnswer('**Opened** `Brave`.'), '**Opened** Brave.'); assert.equal(plainAnswer('It costs [about] $5 {maybe}.'), 'It costs [about] $5 {maybe}.'); assert.equal(plainAnswer('48 times 17 = 816'), '48 times 17 = 816');
});
test('English only', () => { assert.equal(readSettings({ language: 'te-IN' }).language, 'en-US'); assert.equal(readSettings({ language: 'en-IN' }).language, 'en-IN'); });
test('the main point is bold', () => {
  assert.equal(bold('The latest is from **Rene**.'), 'The latest is from <b>Rene</b>.'); assert.equal(bold('Your caches are 59 GB. Most of it is safe.'), '<b>Your caches are 59 GB.</b> Most of it is safe.');
  assert.equal(bold('Opened YouTube.'), 'Opened YouTube.'); assert.equal(bold('Half **open'), 'Half open');
});
