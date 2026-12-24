import test from 'node:test';
import assert from 'node:assert/strict';
import { ics, reminderAsk, remindersScript, scriptDate, scriptProblem, scriptSays, systemReminder, todoBox, todoHas, todoLine, wentSays } from '../../src/core/reminders.ts';
import { readRequest, reminder } from '../../src/core/automation.ts';
import type { ScreenElement } from '../../src/core/types.ts';

// Thursday, ten in the morning.
const now = new Date(2026, 11, 24, 10, 0);
const el = (id: number, role: string, name: string, value = '', y = id * 30): ScreenElement => ({ id, role, name, value, rect: [300, y, 300, 24], focused: false, enabled: true });

test('reminders with a day, a date or "set a reminder"', () => {
  const cases: [string, string, string, string][] = [
    ['Set a reminder for Friday to renew my passport', '2026-12-25', '09:00', 'Remind me to renew my passport'],
    ['set a reminder to call Maya at 5', '2026-12-24', '17:00', 'Remind me to call Maya'],
    ['Add a reminder to pay rent tomorrow at 9', '2026-12-25', '09:00', 'Remind me to pay rent'],
    ['create a reminder for tomorrow at 9 to pay rent', '2026-12-25', '09:00', 'Remind me to pay rent'],
    ['remind me on Friday to renew my passport', '2026-12-25', '09:00', 'Remind me to renew my passport'],
    ['remind me to renew my passport on Friday', '2026-12-25', '09:00', 'Remind me to renew my passport'],
    ['Remind me on the 28th to send the invoice', '2026-12-28', '09:00', 'Remind me to send the invoice'],
    ['remind me on January 5 at 3 pm to call the bank', '2027-01-05', '15:00', 'Remind me to call the bank'],
    ['set a reminder for Monday at 8 am to water the plants', '2026-12-28', '08:00', 'Remind me to water the plants'],
    ['Set a reminder: buy milk tonight', '2026-12-24', '21:00', 'Remind me to buy milk'],
    ['make a reminder for tomorrow morning to email Sam', '2026-12-25', '09:00', 'Remind me to email Sam'],
    ['add a reminder for tomorrow evening to call Ravi', '2026-12-25', '18:00', 'Remind me to call Ravi'],
    ['set a reminder for 4 pm to pick up the kids', '2026-12-24', '16:00', 'Remind me to pick up the kids'],
    ['set a reminder at 9 to stretch', '2026-12-25', '09:00', 'Remind me to stretch'],
    ['put a reminder for next Monday to book flights', '2026-12-28', '09:00', 'Remind me to book flights'],
    ['remind me the day after tomorrow to return the book', '2026-12-26', '09:00', 'Remind me to return the book'],
    ['Hey Asku, can you set a reminder for Friday to renew my passport please', '2026-12-25', '09:00', 'Remind me to renew my passport'],
    ['remind me about the dentist on Tuesday', '2026-12-29', '09:00', 'Remind me about the dentist'],
    ['remind me that the rent is due on the 31st', '2026-12-31', '09:00', 'Remind me that the rent is due'],
    ['set a reminder for December 30 at noon to call Maya', '2026-12-30', '12:00', 'Remind me to call Maya'],
    ['set a reminder for half past 3 to join the call', '2026-12-24', '15:30', 'Remind me to join the call'],
    ['schedule a reminder for Saturday at 10 to wash the car', '2026-12-26', '10:00', 'Remind me to wash the car'],
    ['set me a reminder to take my medicine at 8 pm', '2026-12-24', '20:00', 'Remind me to take my medicine'],
    ['add a reminder for this afternoon to send the report', '2026-12-24', '14:00', 'Remind me to send the report'],
    ['remind me on Sunday at 6 in the evening to call home', '2026-12-27', '18:00', 'Remind me to call home'],
  ];
  for (const [said, once, time, task] of cases) { const r = reminderAsk(said, now); assert.deepEqual(r && [r.once, r.time, r.task, r.days], [once, time, task, []], said); assert.ok(reminder(r!.task), said); }
});
test('what is not one of these', () => {
  for (const said of [
    'set a reminder', 'remind me', 'remind me to call Maya', 'open my reminders', 'show my reminders list', 'delete the reminder for Friday', 'what reminders do I have', 'set a reminder every day at 9 to stretch',
    'remind me every Monday to take out the bins', 'call Maya at 5', 'lunch with Ravi tomorrow at 1', 'set a timer for 10 minutes', 'set a reminder for this morning to call Sam', 'set a reminder for Friday',
    'remind me at 5', 'open the Reminders app', 'reminders', 'what is on my calendar on Friday', 'set an alarm for 7 am', 'set the reminder sound to chime',
    'tell Sam to remind me on Friday', 'turn off my lights', 'extend my display', 'is there a reminder for tomorrow', 'cancel my reminder for tomorrow at 9',
    'how do I set a reminder on Friday', 'write a poem about reminders on Friday', 'the reminder for Friday was wrong', 'set a reminder weekly for Friday to pay Sam', 'set a reminder for weekdays at 9 to stretch',
    'move my 3 o’clock to 4', 'add lunch tomorrow at 1', 'send this to my phone', 'airdrop this at 5', 'remind', 'set reminders up', 'make my reminder louder at 5', 'create an event for Friday at 3',
    'book a table for Friday at 7', 'remind me yesterday at 5 to go',
  ]) assert.equal(reminderAsk(said, now), null, said);
});
test('the ways that were read before still are, and come first', () => {
  for (const said of ['Remind me to call Maya at 5', 'remind me tomorrow at 9 to pay rent', 'remind me in 10 minutes to stretch']) assert.ok(readRequest(said, now), said);
  // And those have a time of their own, so both readers agree where both read.
  const a = readRequest('remind me tomorrow at 9 to pay rent', now), b = reminderAsk('remind me tomorrow at 9 to pay rent', now);
  assert.ok(a && a !== 'time?' && b); assert.deepEqual([a.once, a.time, a.task], [b.once, b.time, b.task]);
});

test('what goes into the system: once only, with its own words', () => {
  assert.deepEqual(systemReminder({ time: '17:00', days: [], once: '2026-12-24' }, 'Remind me to call Maya'), { title: 'Call Maya', at: new Date(2026, 11, 24, 17, 0) });
  assert.deepEqual(systemReminder({ time: '09:00', days: [], once: '2027-01-05' }, 'Remind me that rent is due'), { title: 'Rent is due', at: new Date(2027, 0, 5, 9, 0) });
  assert.equal(systemReminder({ time: '09:00', days: [1, 2, 3, 4, 5] }, 'Remind me to stretch'), null, 'repeats');
  assert.equal(systemReminder({ time: '00:00', days: [], every: 30 }, 'Remind me to drink water'), null, 'every half hour');
  assert.equal(systemReminder({ time: '10:10', days: [], once: '2026-12-24' }, 'Remind me that the timer is done: 10 minutes'), null, 'a timer');
  assert.equal(systemReminder({ time: '07:00', days: [], once: '2026-12-25' }, 'Wake me up'), null, 'an alarm');
  assert.equal(systemReminder({ time: '09:00', days: [], once: '2026-12-25' }, 'Open my email'), null, 'a task, not a reminder');
});

test('the date is built from numbers inside the script, never from a written date', () => {
  const lines = scriptDate('d', new Date(2027, 0, 31, 17, 30));
  assert.deepEqual(lines, ['set d to current date', 'set day of d to 1', 'set year of d to 2027', 'set month of d to 1', 'set day of d to 31', 'set time of d to 63000']);
  // The day is 1 before the month changes, and the real day comes after it.
  assert.ok(lines.indexOf('set day of d to 1') < lines.indexOf('set month of d to 1') && lines.indexOf('set month of d to 1') < lines.indexOf('set day of d to 31'));
  assert.equal(scriptDate('x', new Date(2026, 11, 24, 0, 0)).at(-1), 'set time of x to 0');
  for (const l of lines) assert.doesNotMatch(l, /date "/);
});
test('the script for Reminders takes the title as an argument', () => {
  const s = remindersScript(new Date(2026, 11, 24, 17, 0));
  assert.match(s, /^on run argv\n/); assert.match(s, /tell application "Reminders"/); assert.match(s, /make new reminder with properties \{name:\(item 1 of argv\), remind me date:d\}/);
  assert.match(s, /set month of d to 12\n\s+set day of d to 24\n\s+set time of d to 61200/); assert.match(s, /end run$/);
  // No words of the person can be in it, whatever they said.
  assert.equal(s, remindersScript(new Date(2026, 11, 24, 17, 0))); assert.doesNotMatch(s, /Maya|"\s*&/);
});
test('why a script failed, and what he says', () => {
  assert.equal(scriptProblem('execution error: Not authorized to send Apple events to Reminders. (-1743)'), 'denied');
  assert.equal(scriptProblem('34:41: execution error: Asku Pilot is not allowed to send Apple events to Calendar. (-1743)'), 'denied');
  assert.equal(scriptProblem('execution error: Can’t get application "Reminders". (-1728)'), 'missing');
  assert.equal(scriptProblem('execution error: Reminders got an error: AppleEvent timed out. (-1712)'), 'slow');
  assert.equal(scriptProblem('', true), 'slow'); assert.equal(scriptProblem('syntax error'), 'other');
  assert.match(scriptSays('Reminders', 'denied'), /System Settings, under Privacy & Security, Automation/); assert.match(scriptSays('Calendar', 'slow'), /press Allow/);
  for (const p of ['denied', 'missing', 'slow', 'other'] as const) assert.doesNotMatch(scriptSays('Reminders', p), /[—–]| - /);
});
test('where it went, said in one sentence', () => {
  assert.equal(wentSays({ to: 'reminders' }), 'It’s in Reminders too.'); assert.match(wentSays({ to: 'calendar', open: true }), /Press Save/); assert.equal(wentSays({ to: 'none', why: 'x' }), 'x'); assert.match(wentSays({ to: 'todo' }), /To Do/);
});

test('a calendar file any app opens', () => {
  const text = ics({ id: 'a1', title: 'Call Maya, about; rent', start: new Date(2026, 11, 24, 17, 0), alert: 0 });
  assert.match(text, /^BEGIN:VCALENDAR\r\n/); assert.match(text, /DTSTART:20261224T170000\r\n/); assert.match(text, /DTEND:20261224T171500\r\n/); assert.match(text, /SUMMARY:Call Maya\\, about\\; rent\r\n/);
  assert.match(text, /BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:[^\r]+\r\nTRIGGER:-PT0M\r\nEND:VALARM/); assert.match(text, /END:VCALENDAR\r\n$/); assert.doesNotMatch(text, /DTSTART:[^\r]*Z/);
  const two = ics({ id: 'b', title: 'Lunch', start: new Date(2026, 11, 25, 13, 0), end: new Date(2026, 11, 25, 14, 0), place: 'Cafe Uno' });
  assert.match(two, /DTEND:20261225T140000/); assert.match(two, /LOCATION:Cafe Uno/); assert.doesNotMatch(two, /VALARM/);
});
test('Microsoft To Do: the line and the box', () => {
  assert.equal(todoLine({ title: 'Call Maya', at: new Date(2026, 11, 24, 17, 0) }, now), 'Call Maya today at 5:00 PM');
  assert.equal(todoLine({ title: 'Pay rent', at: new Date(2026, 11, 25, 9, 0) }, now), 'Pay rent tomorrow at 9:00 AM');
  assert.equal(todoLine({ title: 'Renew my passport', at: new Date(2027, 0, 5, 12, 30) }, now), 'Renew my passport on January 5 at 12:30 PM');
  const page = [el(1, 'text', 'My Day'), el(2, 'button', 'Suggestions'), el(3, 'textfield', 'Add a task'), el(4, 'text', 'Buy milk')];
  assert.equal(todoBox(page)?.id, 3); assert.equal(todoBox([el(1, 'textfield', 'Search')]), undefined); assert.equal(todoBox([el(1, 'textfield', '', 'Try typing "Pay bills by Friday 6pm"')])?.id, 1);
  assert.equal(todoHas(page, 'Buy milk'), true); assert.equal(todoHas(page, 'Call Maya'), false); assert.equal(todoHas([el(3, 'textfield', 'Add a task', 'Call Maya')], 'Call Maya'), false, 'still in the box is not in the list');
});
