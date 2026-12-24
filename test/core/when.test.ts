import test from 'node:test';
import assert from 'node:assert/strict';
import { clockText, dayKey, dayText, readClock, readDay, readLength, readSpan } from '../../src/core/when.ts';

// Thursday.
const now = new Date(2026, 11, 24, 10, 0);

test('days as they are said', () => {
  const cases: [string, string][] = [
    ['lunch today', '2026-12-24'], ['call Sam tonight', '2026-12-24'], ['this afternoon', '2026-12-24'], ['tomorrow at 1', '2026-12-25'], ['tomorrow morning', '2026-12-25'],
    ['the day after tomorrow', '2026-12-26'], ['on Friday', '2026-12-25'], ['on friday morning', '2026-12-25'], ['on Thursday', '2026-12-31'], ['this thursday', '2026-12-24'],
    ['on Monday', '2026-12-28'], ['next Monday', '2026-12-28'], ['next friday', '2027-01-01'], ['on Sat', '2026-12-26'], ['on wed', '2026-12-30'], ['by Tuesday', '2026-12-29'],
    ['on December 26', '2026-12-26'], ['on dec 31st', '2026-12-31'], ['on January 5', '2027-01-05'], ['on the 5th of January', '2027-01-05'], ['3 march', '2027-03-03'], ['on March 3, 2028', '2028-03-03'],
    ['on the 28th', '2026-12-28'], ['on the 5th', '2027-01-05'], ['next week', '2026-12-31'], ['for tomorrow', '2026-12-25'], ['on Sunday night', '2026-12-27'],
  ];
  for (const [said, day] of cases) assert.equal(dayKey(readDay(said, now)!.day), day, said);
});
test('words that name no day', () => {
  for (const said of ['call Maya', 'the sun is out', 'a monthly report', 'march to the door', 'open may.pdf please now', 'on february 31', 'satisfy the mayor', 'friction', 'the 5 best phones']) assert.equal(readDay(said, now), null, said);
});
test('the part of the day comes with it', () => {
  assert.equal(readDay('tonight', now)!.part, 'night'); assert.equal(readDay('tomorrow evening', now)!.part, 'evening'); assert.equal(readDay('this morning', now)!.part, 'morning'); assert.equal(readDay('on friday afternoon', now)!.part, 'afternoon'); assert.equal(readDay('tomorrow', now)!.part, undefined);
});

test('times of day', () => {
  const cases: [string, number, string?][] = [
    ['at 5', 17 * 60], ['at 9', 9 * 60], ['at 9 pm', 21 * 60], ['at 5:30', 17 * 60 + 30], ['at 5.30 pm', 17 * 60 + 30], ['at 11', 11 * 60], ['at 12', 12 * 60], ['at 1', 13 * 60], ['at 7 am', 7 * 60], ['at 7 in the morning', 7 * 60],
    ['at 8 in the evening', 20 * 60], ['at 10 at night', 22 * 60], ['5pm', 17 * 60], ['5 p.m.', 17 * 60], ['6:15am', 6 * 60 + 15], ['at noon', 720], ['at midnight', 0], ['midday', 720], ['3 o’clock', 15 * 60], ['at 3 oclock', 15 * 60],
    ['half past 3', 15 * 60 + 30], ['quarter to 4', 15 * 60 + 45], ['quarter past nine', 9 * 60 + 15], ['at five', 17 * 60], ['at ten', 10 * 60], ['17:30', 17 * 60 + 30], ['at 14:00', 14 * 60], ['by 6', 18 * 60], ['around 2', 14 * 60],
    ['at 8', 20 * 60, 'night'], ['at 8', 8 * 60, 'morning'], ['at 3', 15 * 60, 'afternoon'], ['at 12 am', 0], ['at 12 pm', 720], ['at 5 30 pm', 17 * 60 + 30],
  ];
  for (const [said, at, part] of cases) assert.equal(readClock(said, part)?.at, at, said);
});
test('numbers that are no time', () => {
  for (const said of ['call Maya', 'for 5 people', 'at 5 percent', 'buy 3 apples', 'at 25', 'in 10 minutes', 'at 5 minutes past', 'room 12', 'the 5th', 'at 30 degrees', 'for 2 hours']) assert.equal(readClock(said), null, said);
});
test('whether AM or PM was said', () => {
  assert.equal(readClock('at 5')!.sure, false); assert.equal(readClock('at 5 pm')!.sure, true); assert.equal(readClock('at noon')!.sure, true); assert.equal(readClock('at 15:00')!.sure, true); assert.equal(readClock('at 9')!.sure, false);
});

test('how long', () => {
  const cases: [string, number][] = [['for 2 hours', 120], ['for an hour', 60], ['for 1 hour', 60], ['for 30 minutes', 30], ['for 45 mins', 45], ['for an hour and a half', 90], ['for half an hour', 30], ['for 1.5 hours', 90], ['for two hours', 120], ['for 1 hour 30 minutes', 90], ['for 2 hours and 15 minutes', 135], ['a 30 minute call', 30], ['a 2 hour workshop', 120], ['for fifteen minutes', 15], ['for two and a half hours', 150]];
  for (const [said, minutes] of cases) assert.equal(readLength(said)?.minutes, minutes, said);
  for (const said of ['lunch with Ravi', 'for Sam', 'for the team', 'at 2', 'hours of fun']) assert.equal(readLength(said), null, said);
});

test('from one time to another', () => {
  const cases: [string, number, number][] = [['from 1 to 2', 780, 840], ['from 9 to 10:30', 540, 630], ['1-2pm', 780, 840], ['from 11 to 1 pm', 660, 780], ['between 3 and 4', 900, 960], ['from 9 am to 5 pm', 540, 1020], ['2:30 to 3:15', 870, 915], ['from 10 until 11', 600, 660], ['from 8 pm to 9 pm', 1200, 1260], ['from 2 till 4', 840, 960]];
  for (const [said, from, to] of cases) { const r = readSpan(said); assert.deepEqual(r && [r.from, r.to], [from, to], said); }
  for (const said of ['lunch at 1', 'Sam and Ravi', 'pages 3 to 4', '3 and 4', 'from 5 to 4', 'call 2 to 3 people']) assert.equal(readSpan(said), null, said);
});

test('said back', () => {
  assert.equal(clockText(780), '1 PM'); assert.equal(clockText(545), '9:05 AM'); assert.equal(clockText(0), '12 AM'); assert.equal(clockText(720), '12 PM');
  assert.equal(dayText(now, now), 'today'); assert.equal(dayText(new Date(2026, 11, 25), now), 'tomorrow'); assert.equal(dayText(new Date(2026, 11, 28), now), 'Monday'); assert.equal(dayText(new Date(2027, 0, 5), now), 'Tuesday, January 5');
});
