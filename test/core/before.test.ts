import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asksBefore, cancelled, cancels, saidBefore } from '../../src/core/before.ts';
import type { Automation } from '../../src/core/automation.ts';
import { facts } from '../../src/core/facts.ts';
import { instant } from '../../src/core/instant.ts';

const a = (task: string, more: Partial<Automation> = {}) => ({ id: task, task, time: '20:18', days: [], once: '2026-12-25', on: true, last: 0, ...more }) as Automation;
test('a timer is really cancelled, and only a timer', () => {
  for (const [w, k] of [['cancel the timer', 'timer'], ['Asku, please stop the timer', 'timer'], ['turn off my alarm', 'alarm'], ['delete that reminder', 'reminder'], ['cancel all timers', 'timer']] as const) assert.equal(cancels(w), k, w);
  for (const w of ['stop', 'cancel the meeting', 'set a timer for one minute', 'stop the video', 'cancel the reminder about milk and call Ravi']) assert.equal(cancels(w), null, w);
  const list = [a('Remind me that the timer is done: 1 minute'), a('Remind me to buy milk'), a('Remind me that the timer is done: tea', { once: undefined, days: [1] })];
  const r = cancelled(list, 'timer'); assert.equal(r.left.length, 2); assert.match(r.reply, /Cancelled.*1 minute/);
  assert.match(cancelled(r.left, 'timer').reply, /No timer is set/);
  const two = [a('Remind me that the timer is done: 1 minute'), a('Remind me that the timer is done: 5 minutes')]; assert.equal(cancelled(two, 'timer').left.length, 2); assert.equal(cancelled(two, 'timer', true).left.length, 0);
});
test('what they asked before', () => {
  for (const w of ['what did I ask you before this', 'what did I just say', "what's my last question", 'what was my previous request']) assert.ok(asksBefore(w), w);
  for (const w of ['what did I ask Maya', 'what did you say', 'what is the last question on this page']) assert.equal(asksBefore(w), false, w);
  assert.match(saidBefore([{ task: 'mute it', reply: '**Muted**' }]), /mute it.*Muted/); assert.match(saidBefore([]), /Nothing yet/);
});
test('savings over time, and "find me"', () => {
  assert.match(facts('if I save 200 a month how much is that in 3 years', new Date()) ?? '', /7,200/); assert.match(facts('if I spend 5 dollars every day how much is that in 2 weeks', new Date()) ?? '', /70/);
  const url = (w: string) => JSON.stringify(instant(w, { apps: [], mac: true, app: 'Finder' } as never)); assert.match(url('find me a pasta recipe video on YouTube'), /search_query=a%20pasta|search_query=pasta/); assert.match(url('search for Me Before You on YouTube'), /Me%20Before%20You/i);
});
