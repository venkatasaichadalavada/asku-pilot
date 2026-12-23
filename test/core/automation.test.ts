import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeWhen, due, nextRun, readAutomations, readRequest, reminder, type Automation } from '../../src/core/automation.ts';

const now = new Date(2026, 11, 23, 10, 0);   // a Wednesday
const read = (t: string) => { const r = readRequest(t, now); return r && r !== 'time?' ? `${describeWhen(r)}: ${r.task}` : r; };
test('reads times and days the way people say them', () => {
  assert.equal(read('Every day at 9 AM open my email'), 'Every day at 9:00 AM: Open my email');
  assert.equal(read('open Brave every day at 9:30 p.m.'), 'Every day at 9:30 PM: Open Brave');
  assert.equal(read('Can you check the weather every weekday at 7 in the morning?'), 'Every weekday at 7:00 AM: Check the weather');
  assert.equal(read('every Monday and Thursday at 5 send me the news'), 'Every Monday and Thursday at 5:00 PM: Send me the news');
  assert.equal(read('every evening, tidy up my Downloads folder'), 'Every day at 6:00 PM: Tidy up my Downloads folder');
  assert.equal(read('remind me to drink water every day at noon'), 'Every day at 12:00 PM: Remind me to drink water');
  assert.equal(read('tomorrow at 8 am open Spotify'), 'Thursday, December 24 at 8:00 AM: Open Spotify');
  assert.equal(read('remind me in 20 minutes to check the oven'), 'Wednesday, December 23 at 10:20 AM: Remind me to check the oven');
  assert.equal(read('at 9 open Notes'), 'Thursday, December 24 at 9:00 AM: Open Notes');
});
test('leaves ordinary tasks alone, and asks when the time is missing', () => {
  for (const t of ['book a table tomorrow at 7', 'add a meeting every Monday at 10 to my calendar', 'open Brave', 'what happens every day', 'look at this', 'create an event at 5 pm', 'open the notes from today', 'write that I will be there on Monday at 5', 'Email Sam that standup is every weekday at 9', 'Delete the every Monday at 9 automation']) assert.equal(read(t), null, t);
  assert.equal(read('every day open my email'), 'time?');
  assert.equal(reminder('Remind me to drink water'), 'Drink water'); assert.equal(reminder('Open Brave'), null);
});
test('runs once at its time, and not hours later', () => {
  const a: Automation = { id: 'a', task: 'x', time: '09:00', days: [1, 2, 3, 4, 5], on: true, last: new Date(2026, 11, 22, 12).getTime() };
  assert.equal(due([a], new Date(2026, 11, 23, 8, 59)).length, 0); assert.equal(due([a], new Date(2026, 11, 23, 9, 0)).length, 1); assert.equal(due([a], new Date(2026, 11, 23, 9, 20)).length, 1); assert.equal(due([a], new Date(2026, 11, 23, 11)).length, 0);
  assert.equal(due([{ ...a, last: new Date(2026, 11, 23, 9, 0, 5).getTime() }], new Date(2026, 11, 23, 9, 10)).length, 0); assert.equal(due([{ ...a, on: false }], new Date(2026, 11, 23, 9)).length, 0);
  assert.equal(due([{ ...a, time: '23:55', days: [3] }], new Date(2026, 11, 24, 0, 5)).length, 1); assert.equal(due([a], new Date(2026, 11, 26, 9)).length, 0);
  assert.deepEqual(nextRun(a, new Date(2026, 11, 25, 10)), new Date(2026, 11, 28, 9)); assert.equal(readAutomations([{ id: 'x', task: 'y', time: '25:00' }, null, { id: 'z', task: 'ok', time: '07:05' }]).length, 1);
});
