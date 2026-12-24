import test from 'node:test';
import assert from 'node:assert/strict';
import { addScript, addedSays, agenda, calendarAsk, deleteCard, deleteScript, findEvents, important, importantNote, moveCard, moveScript, moved, noteHtml, noteScript, noteText, parseEvents, readScript, winEvents, within, type CalEvent } from '../../src/core/calendar.ts';
import type { ScreenElement } from '../../src/core/types.ts';

// Thursday, ten in the morning.
const now = new Date(2026, 11, 24, 10, 0), d = (day: number, h = 0, m = 0) => new Date(2026, 11, day, h, m);
const ev = (id: string, title: string, start: Date, minutes: number, more: Partial<CalEvent> = {}): CalEvent => ({ id, title, start, end: new Date(start.getTime() + minutes * 60_000), allDay: false, place: '', people: 0, calendar: 'Home', ...more });
const el = (id: number, role: string, name: string, value = ''): ScreenElement => ({ id, role, name, value, rect: [300, id * 30, 300, 24], focused: false, enabled: true });

test('asking what is on it', () => {
  const cases: [string, Date, Date, string][] = [
    ['What’s on my calendar today', d(24), d(25), 'today'], ['what is on my calendar', d(24), d(25), 'today'], ['whats on my calendar tomorrow', d(25), d(26), 'tomorrow'], ['What do I have today?', d(24), d(25), 'today'],
    ['what do i have tomorrow', d(25), d(26), 'tomorrow'], ['what do I have on Friday', d(25), d(26), 'tomorrow'], ['what do I have on Monday', d(28), d(29), 'Monday'], ['show me my calendar for tomorrow', d(25), d(26), 'tomorrow'],
    ['show my schedule', d(24), d(25), 'today'], ['what’s my schedule today', d(24), d(25), 'today'], ['do I have anything tomorrow afternoon', d(25, 12), d(25, 17), 'tomorrow afternoon'], ['do i have any meetings today', d(24), d(25), 'today'],
    ['am I free this afternoon', d(24, 12), d(24, 17), 'this afternoon'], ['am i busy tomorrow morning', d(25), d(25, 12), 'tomorrow morning'], ['what meetings do I have tomorrow', d(25), d(26), 'tomorrow'], ['what’s on today', d(24), d(25), 'today'],
    ['what is on tomorrow', d(25), d(26), 'tomorrow'], ['what does my day look like', d(24), d(25), 'today'], ['how does my week look', d(24), d(31), 'this week'], ['what’s on my calendar this week', d(24), d(31), 'this week'],
    ['read me my calendar', d(24), d(25), 'today'], ['tell me what is on my calendar on the 28th', d(28), d(29), 'Monday'], ['what do I have tonight', d(24, 17), d(25), 'tonight'], ['check my calendar for Saturday', d(26), d(27), 'Saturday'],
    ['Hey Asku, can you tell me what’s on my calendar today please', d(24), d(25), 'today'], ['what am I doing tomorrow', d(25), d(26), 'tomorrow'], ['what’s on my agenda today', d(24), d(25), 'today'], ['list my meetings for tomorrow', d(25), d(26), 'tomorrow'],
    ['what is happening this weekend', d(26), d(28), 'this weekend'], ['do I have anything on Friday evening', d(25, 17), d(26), 'tomorrow evening'], ['what do i have', d(24), d(25), 'today'], ['what’s next on my calendar', d(24), d(25), 'today'],
    ['what have I got on tomorrow', d(25), d(26), 'tomorrow'], ['any meetings today', d(24), d(25), 'today'], ['what’s on my calendar next week', d(28), new Date(2027, 0, 4), 'next week'], ['give me my schedule for Monday', d(28), d(29), 'Monday'],
    ['what events do I have on December 30', d(30), d(31), 'Wednesday'], ['how is my afternoon looking', d(24, 12), d(24, 17), 'this afternoon'], ['pull up my calendar for today', d(24), d(25), 'today'], ['what is scheduled for tomorrow', d(25), d(26), 'tomorrow'],
  ];
  for (const [said, from, to, label] of cases) assert.deepEqual(calendarAsk(said, now), { do: 'read', from, to, label }, said);
});

test('adding something', () => {
  const cases: [string, string, Date, Date, string?][] = [
    ['add lunch with Ravi tomorrow at 1', 'Lunch with Ravi', d(25, 13), d(25, 14)], ['Add a meeting with Sam on Friday at 3 for 30 minutes', 'Meeting with Sam', d(25, 15), d(25, 15, 30)],
    ['schedule a call with Maya tomorrow from 2 to 3', 'Call with Maya', d(25, 14), d(25, 15)], ['put dentist on my calendar for Monday at 10', 'Dentist', d(28, 10), d(28, 11)],
    ['add dinner with Maya tonight at 8', 'Dinner with Maya', d(24, 20), d(24, 21)], ['create an event called Team offsite on Monday at 9 for 2 hours', 'Team offsite', d(28, 9), d(28, 11)],
    ['add gym to my calendar tomorrow at 6 am', 'Gym', d(25, 6), d(25, 7)], ['schedule a standup tomorrow at 9:30', 'Standup', d(25, 9, 30), d(25, 10)], ['add coffee with Sam at 4', 'Coffee with Sam', d(24, 16), d(24, 17)],
    ['add lunch with Ravi tomorrow at 1 at Cafe Uno', 'Lunch with Ravi', d(25, 13), d(25, 14), 'Cafe Uno'], ['add a doctor appointment on the 28th at 11 am', 'Doctor appointment', d(28, 11), d(28, 12)],
    ['Schedule an interview with Maya on Monday from 2 to 3:30 pm', 'Interview with Maya', d(28, 14), d(28, 15, 30)], ['add haircut on Saturday at noon', 'Haircut', d(26, 12), d(26, 13)],
    ['add a call with Ravi tomorrow morning', 'Call with Ravi', d(25, 9), d(25, 9, 30)], ['put lunch with Sam in my calendar tomorrow at 12:30', 'Lunch with Sam', d(25, 12, 30), d(25, 13, 30)],
    ['add project review on Tuesday at 2 for an hour and a half', 'Project review', d(29, 14), d(29, 15, 30)], ['set up a meeting with Maya and Ravi on Friday at 11', 'Meeting with Maya and Ravi', d(25, 11), d(25, 12)],
    ['create a meeting called Budget talk tomorrow at 3 pm', 'Budget talk', d(25, 15), d(25, 16)], ['add an event to my calendar: dinner at 7 pm tomorrow', 'Dinner', d(25, 19), d(25, 20)],
    ['book a meeting with Sam tomorrow at 10', 'Meeting with Sam', d(25, 10), d(25, 11)], ['add yoga class on Sunday at 8 in the morning', 'Yoga class', d(27, 8), d(27, 9)], ['add a flight to Delhi on January 5 at 6 am', 'Flight to Delhi', new Date(2027, 0, 5, 6), new Date(2027, 0, 5, 7)],
    ['add lunch at 1', 'Lunch', d(24, 13), d(24, 14)], ['schedule a catch up with Ravi next Monday at 4', 'Catch up with Ravi', d(28, 16), d(28, 16, 30)], ['please add a meeting with Sam tomorrow at 2 in Room 4', 'Meeting with Sam', d(25, 14), d(25, 15), 'Room 4'],
    ['add a workshop tomorrow from 9 am to 5 pm', 'Workshop', d(25, 9), d(25, 17)], ['block time for writing tomorrow from 2 to 4', 'Writing', d(25, 14), d(25, 16)], ['add breakfast with Maya tomorrow at 8', 'Breakfast with Maya', d(25, 8), d(25, 9)],
    ['add a meeting at half past 3', 'Meeting', d(24, 15, 30), d(24, 16, 30)], ['add a one on one with Sam on Monday at 1 for 45 minutes', 'One on one with Sam', d(28, 13), d(28, 13, 45)],
  ];
  for (const [said, title, start, end, place] of cases) assert.deepEqual(calendarAsk(said, now), { do: 'add', title, start, end, allDay: false, place: place ?? '' }, said);
  assert.deepEqual(calendarAsk('add Maya’s birthday to my calendar on January 5', now), { do: 'add', title: "Maya's birthday", start: new Date(2027, 0, 5), end: new Date(2027, 0, 6), allDay: true, place: '' });
  assert.deepEqual(calendarAsk('add a holiday on Friday', now), { do: 'add', title: 'Holiday', start: d(25), end: d(26), allDay: true, place: '' });
});

test('moving one', () => {
  const pick = (at: number | undefined, more: object = {}) => ({ day: d(24), ...(at === undefined ? {} : { at }), ...more });
  const cases: [string, object][] = [
    ['move my 3 o’clock to 4', { which: pick(900, { sure: false }), at: 960, sure: false }], ['Move my 3 pm meeting to 4:30', { which: pick(900, { sure: true }), at: 990, sure: false }],
    ['push my 2 o’clock to tomorrow', { which: pick(840, { sure: false }), day: d(25) }], ['reschedule lunch with Ravi to Friday at 1', { which: pick(undefined, { title: 'lunch with ravi' }), day: d(25), at: 780, sure: false }],
    ['move the dentist appointment to Monday', { which: pick(undefined, { title: 'dentist appointment' }), day: d(28) }], ['push my 3 o’clock back an hour', { which: pick(900, { sure: false }), by: 60 }],
    ['push my 3 o’clock by 30 minutes', { which: pick(900, { sure: false }), by: 30 }], ['move my 11 am call to 2 pm', { which: pick(660, { sure: true }), at: 840, sure: true }],
    ['move tomorrow’s standup to 10', { which: { day: d(25), title: 'standup' }, at: 600, sure: false }], ['shift my meeting with Sam to 5 pm', { which: pick(undefined, { title: 'meeting with sam' }), at: 1020, sure: true }],
    ['move my 9:30 meeting to tomorrow at 11', { which: pick(570, { sure: false }), day: d(25), at: 660, sure: false }], ['bring my 4 o’clock forward 30 minutes', { which: pick(960, { sure: false }), by: -30 }],
    ['postpone my interview to Monday at 3', { which: pick(undefined, { title: 'interview' }), day: d(28), at: 900, sure: false }], ['move my 3 o’clock to half past 4', { which: pick(900, { sure: false }), at: 990, sure: false }],
    ['reschedule my 1 pm lunch to noon', { which: pick(780, { sure: true }), at: 720, sure: true }], ['move my call with Maya to tomorrow afternoon', { which: pick(undefined, { title: 'call with maya' }), day: d(25), at: 840, sure: true }],
    ['push the 2:30 to 3', { which: pick(870, { sure: false }), at: 900, sure: false }], ['delay my 5 pm meeting by 15 minutes', { which: pick(1020, { sure: true }), by: 15 }],
    ['move my 3 o’clock 1 hour earlier', { which: pick(900, { sure: false }), by: -60 }], ['can you move my 3 o’clock to 4 please', { which: pick(900, { sure: false }), at: 960, sure: false }],
  ];
  for (const [said, want] of cases) assert.deepEqual(calendarAsk(said, now), { do: 'move', ...want }, said);
});

test('clearing a stretch and taking one off', () => {
  const clears: [string, Date, Date, string][] = [
    ['clear my afternoon', d(24, 12), d(24, 17), 'this afternoon'], ['clear my calendar tomorrow', d(25), d(26), 'tomorrow'], ['cancel everything today', d(24), d(25), 'today'], ['cancel all my meetings tomorrow morning', d(25), d(25, 12), 'tomorrow morning'],
    ['free up my afternoon', d(24, 12), d(24, 17), 'this afternoon'], ['clear my day', d(24), d(25), 'today'], ['clear my schedule for Friday', d(25), d(26), 'tomorrow'], ['cancel all meetings on Monday', d(28), d(29), 'Monday'],
    ['clear my evening', d(24, 17), d(25), 'this evening'], ['clear the rest of the day', d(24), d(25), 'today'], ['delete everything on my calendar tomorrow', d(25), d(26), 'tomorrow'], ['clear my morning tomorrow', d(25), d(25, 12), 'tomorrow morning'],
  ];
  for (const [said, from, to, label] of clears) assert.deepEqual(calendarAsk(said, now), { do: 'clear', from, to, label }, said);
  const drops: [string, object][] = [
    ['cancel my 3 o’clock', { day: d(24), at: 900, sure: false }], ['delete the meeting with Sam tomorrow', { day: d(25), title: 'meeting with sam' }], ['remove lunch with Ravi from my calendar', { day: d(24), title: 'lunch with ravi' }],
    ['cancel my dentist appointment', { day: d(24), title: 'dentist appointment' }], ['cancel my 2 pm call', { day: d(24), at: 840, sure: true }], ['delete my 9:30 tomorrow', { day: d(25), at: 570, sure: false }],
    ['take the standup off my calendar', { day: d(24), title: 'standup' }], ['cancel tomorrow’s interview', { day: d(25), title: 'interview' }], ['remove the team sync on Monday from my calendar', { day: d(28), title: 'team sync' }], ['cancel my lunch with Maya on Friday', { day: d(25), title: 'lunch with maya' }],
  ];
  for (const [said, which] of drops) assert.deepEqual(calendarAsk(said, now), { do: 'delete', which }, said);
});

test('notes of what matters', () => {
  for (const said of ['Adjust my calendar: keep notes of the important things', 'keep notes of the important things on my calendar', 'make a note of my important meetings', 'note down the important events on my calendar', 'write down my important meetings for today and tomorrow', 'adjust my calendar, whatever the important things, keep a notes', 'list the important things on my schedule in a note', 'take notes of the important appointments this week', 'keep a note of the important things today and tomorrow', 'jot down what is important on my calendar']) assert.deepEqual(calendarAsk(said, now), { do: 'notes' }, said);
});

test('what is not about the calendar', () => {
  for (const said of [
    'open my calendar', 'what’s on Netflix', 'what’s on', 'what’s up', 'what is on my screen', 'what do I have in my downloads', 'show me my photos', 'add milk to my shopping list tomorrow', 'add a slide at 3',
    'schedule an email to Sam tomorrow at 9', 'remind me to call Maya at 5', 'set a reminder for Friday to renew my passport', 'move this file to Documents', 'move the window to the left', 'move the cursor to 4',
    'clear my notifications', 'clear my desktop', 'clear the cache today', 'cancel my order', 'cancel my subscription tomorrow', 'delete the file from my desktop', 'delete my 3 photos', 'remove the alarm',
    'book a table for two tomorrow at 7', 'book an uber at 5', 'make a poster for Friday', 'create a document called Lunch', 'add 3 and 4', 'play my 3 o’clock playlist', 'turn off my lights at 5', 'extend my display',
    'what time is it', 'how many days until Friday', 'write a note about the important things', 'take notes of this call', 'what is the weather tomorrow', 'open calendar settings', 'change the calendar color',
    'add Sam to my contacts', 'add a row at 5', 'schedule a post for tomorrow at 9', 'call Maya tomorrow at 1', 'email Ravi about lunch tomorrow', 'move 3 to 4', 'cancel everything', 'clear everything', 'add lunch',
    'what is on sale today', 'what’s the day today', 'tell me the day she was born', 'show me my calendar for tomorrow and move the 3 pm', 'check my calendar for 2 hours free', 'what’s the day and date today', 'add a meeting every Monday at 10 to my calendar', 'schedule a weekly sync with Sam on Friday at 3', 'do I have any emails today', 'what do I have in my cart', 'make a meeting agenda', 'put the kettle on at 5', 'new tab', 'add lunch with Ravi', 'set up my printer tomorrow at 3', 'send this to my phone',
  ]) assert.equal(calendarAsk(said, now), null, said);
});

test('what counts as important', () => {
  assert.equal(important(ev('1', 'Standup', d(24, 9), 15)), false); assert.equal(important(ev('2', 'Standup', d(24, 9), 15, { people: 3 })), true, 'other people');
  assert.equal(important(ev('3', 'Lunch', d(24, 13), 60, { place: 'Cafe Uno' })), true, 'somewhere'); assert.equal(important(ev('4', 'Job interview', d(24, 15), 30)), true, 'a word');
  for (const w of ['Maths exam', 'Flight to Delhi', 'Doctor', 'Deadline: tax return', 'INTERVIEWS']) assert.equal(important(ev('5', w, d(24, 8), 30)), true, w);
  assert.equal(important(ev('6', 'Deep work', d(24, 14), 90)), true, 'longer than an hour'); assert.equal(important(ev('7', 'Deep work', d(24, 14), 60)), false, 'an hour is not longer than an hour');
  assert.equal(important(ev('8', 'Sam’s birthday', d(24), 1440, { allDay: true })), false, 'a whole day is not long'); assert.equal(important(ev('9', 'Exam week', d(24), 1440, { allDay: true })), true);
  assert.equal(important(ev('10', 'Walk', d(24, 7), 30, { place: '  ' })), false); assert.equal(important(ev('11', 'Doctorate reading', d(24, 7), 30)), false, 'whole words only');
});

test('the note for today and tomorrow, important ones first', () => {
  const list = [ev('a', 'Standup', d(24, 9), 15), ev('b', 'Lunch with Ravi', d(24, 13), 60, { place: 'Cafe Uno', people: 1 }), ev('c', 'Job interview', d(24, 16), 45), ev('d', 'Walk', d(25, 7), 30), ev('e', 'Flight to Delhi', d(25, 18), 150), ev('f', 'Later', d(26, 9), 30)];
  const n = importantNote(list, now);
  assert.equal(n.title, 'Important on my calendar, December 24'); assert.equal(n.count, 5); assert.equal(n.flagged, 3);
  assert.deepEqual(n.lines, ['Today, Thursday, December 24', 'Important. 1 PM to 2 PM: Lunch with Ravi, Cafe Uno, with 1 other', 'Important. 4 PM to 4:45 PM: Job interview', '9 AM to 9:15 AM: Standup', '', 'Tomorrow, Friday, December 25', 'Important. 6 PM to 8:30 PM: Flight to Delhi', '7 AM to 7:30 AM: Walk']);
  assert.deepEqual(importantNote([], now).lines, ['Today, Thursday, December 24', 'Nothing on the calendar.', '', 'Tomorrow, Friday, December 25', 'Nothing on the calendar.']);
  assert.match(noteHtml(n), /<h1>Important on my calendar, December 24<\/h1>/); assert.match(noteHtml(n), /<b>Important\. 4 PM to 4:45 PM: Job interview<\/b>/); assert.match(noteHtml({ ...n, lines: ['a <b> & c'] }), /a &lt;b&gt; &amp; c/);
  assert.match(noteText(n), /^Important on my calendar, December 24\r\n\r\nToday/);
});

test('which event is meant', () => {
  const list = [ev('a', 'Standup', d(24, 9), 15), ev('b', 'Design review', d(24, 15), 60), ev('c', 'Lunch with Ravi', d(24, 13), 60), ev('d', 'Standup', d(25, 9), 15), ev('e', 'Night call', d(24, 3), 30), ev('f', 'Sam’s birthday', d(24), 1440, { allDay: true }), ev('g', 'Budget review', d(24, 15), 30)];
  const ids = (p: Parameters<typeof findEvents>[1]) => findEvents(list, p).map((e) => e.id);
  assert.deepEqual(ids({ day: d(24), at: 900, sure: false }), ['b', 'g'], 'two at three: he asks'); assert.deepEqual(ids({ day: d(24), at: 900, title: 'design' }), ['b']);
  assert.deepEqual(ids({ day: d(24), at: 780 }), ['c']); assert.deepEqual(ids({ day: d(24), title: 'lunch with ravi' }), ['c']); assert.deepEqual(ids({ day: d(25), title: 'standup' }), ['d']);
  assert.deepEqual(ids({ day: d(24), at: 180, sure: true }), ['e']); assert.deepEqual(ids({ day: d(24), at: 540, sure: false }), ['a']); assert.deepEqual(ids({ day: d(24), at: 1260, sure: false }), ['a'], '"my 9 o’clock" heard as the evening still finds the morning one');
  assert.deepEqual(ids({ day: d(24), at: 1260, sure: true }), [], 'but not when PM was said'); assert.deepEqual(ids({ day: d(24), title: 'dentist' }), []); assert.deepEqual(ids({ day: d(24), title: 'birthday' }), ['f']);
  assert.deepEqual(within(list, d(24, 12), d(24, 17)).map((e) => e.id), ['c', 'b', 'g']); assert.deepEqual(within(list, d(24), d(25)).map((e) => e.id), ['e', 'a', 'c', 'b', 'g'], 'never the birthday');
});

test('where a moved event lands', () => {
  const e = ev('b', 'Design review', d(24, 15), 45);
  assert.deepEqual(moved(e, { at: 960, sure: false }), { start: d(24, 16), end: d(24, 16, 45) }); assert.deepEqual(moved(e, { at: 240, sure: false }), { start: d(24, 16), end: d(24, 16, 45) }, 'the same half of the day');
  assert.deepEqual(moved(e, { at: 240, sure: true }), { start: d(24, 4), end: d(24, 4, 45) }); assert.deepEqual(moved(e, { day: d(25) }), { start: d(25, 15), end: d(25, 15, 45) });
  assert.deepEqual(moved(e, { day: d(28), at: 600, sure: true }), { start: d(28, 10), end: d(28, 10, 45) }); assert.deepEqual(moved(e, { by: 60 }), { start: d(24, 16), end: d(24, 16, 45) }); assert.deepEqual(moved(e, { by: -30 }), { start: d(24, 14, 30), end: d(24, 15, 15) });
  assert.deepEqual(moved(e, { at: 720, sure: true }), { start: d(24, 12), end: d(24, 12, 45) });
});

test('what he says and asks', () => {
  const list = [ev('a', 'Standup', d(24, 9), 15), ev('c', 'Lunch with Ravi', d(24, 13), 60, { place: 'Cafe Uno' }), ev('f', 'Sam’s birthday', d(24), 1440, { allDay: true }), ev('d', 'Standup', d(25, 9), 15)];
  assert.equal(agenda(list, 'today', d(24), d(25), now), '**3 things on your calendar today.**\nAll day: Sam’s birthday\n9 AM to 9:15 AM: Standup\n1 PM to 2 PM: Lunch with Ravi, Cafe Uno');
  assert.equal(agenda(list, 'this afternoon', d(24, 12), d(24, 17), now).split('\n')[0], '**2 things on your calendar this afternoon.**'); assert.equal(agenda([], 'Monday', d(28), d(29), now), '**Nothing on your calendar on Monday.**');
  assert.equal(agenda(list, 'tomorrow', d(25), d(26), now), '**One thing on your calendar tomorrow.**\n9 AM to 9:15 AM: Standup'); assert.match(agenda(list, 'this week', d(24), d(31), now), /\nTomorrow, 9 AM to 9:15 AM: Standup$/);
  const card = moveCard(ev('b', 'Design review', d(24, 15), 60, { people: 2 }), { start: d(24, 16), end: d(24, 17) }, now);
  assert.deepEqual(card, { yes: 'Yes, move it', title: 'Move this event?', detail: '“Design review”, with 2 others invited', preview: 'From 3 PM to 4 PM today\nTo 4 PM to 5 PM today' });
  assert.deepEqual(deleteCard([list[0]!], now), { yes: 'Yes, delete it', title: 'Delete this event?', detail: '“Standup”', preview: 'Standup: 9 AM to 9:15 AM today' });
  assert.equal(deleteCard(list.slice(0, 2), now).title, 'Delete these 2 events?'); assert.equal(deleteCard(list.slice(0, 2), now).yes, 'Yes, delete all 2');
  assert.equal(addedSays({ title: 'Lunch with Ravi', start: d(25, 13), end: d(25, 14), allDay: false, place: 'Cafe Uno' }, now), '**“Lunch with Ravi” is on your calendar tomorrow, 1 PM to 2 PM, at Cafe Uno.**');
  assert.equal(addedSays({ title: 'Holiday', start: d(28), end: d(29), allDay: true, place: '' }, now), '**“Holiday” is on your calendar on Monday.**');
});

test('the scripts for the Mac’s Calendar and Notes', () => {
  const r = readScript(d(24), d(26));
  assert.match(r, /tell application "Calendar"/); assert.match(r, /every event of c whose start date >= a and start date < b/); assert.match(r, /set month of a to 12\n\s+set day of a to 24/); assert.match(r, /set day of b to 26/); assert.doesNotMatch(r, /date "/);
  assert.match(r, /ASCII character 31/); assert.match(r, /allday event of e/);
  const a = addScript(d(25, 13), d(25, 14), false);
  assert.match(a, /make new event at end of events of c with properties \{summary:\(item 1 of argv\), start date:a, end date:b, allday event:false\}/); assert.match(a, /first calendar whose writable is true/); assert.match(a, /set time of a to 46800/); assert.match(a, /set time of b to 50400/);
  assert.match(addScript(d(25), d(26), true), /allday event:true/);
  const m = moveScript(d(24, 16), d(24, 17));
  assert.match(m, /first event of calendar \(item 2 of argv\) whose uid is \(item 1 of argv\)/); assert.ok(m.indexOf('if b > (end date of e)') < m.indexOf('set end date of e to b'));
  assert.match(deleteScript(), /delete \(first event of calendar \(item 2 of argv\) whose uid is \(item 1 of argv\)\)/); assert.match(noteScript(), /tell application "Notes"\n\s+make new note with properties \{name:\(item 1 of argv\), body:\(item 2 of argv\)\}/);
  // Nothing the person said is ever part of a script.
  for (const s of [r, a, m, deleteScript(), noteScript()]) assert.doesNotMatch(s, /Ravi|Lunch/);
});
test('what the Calendar printed, read back', () => {
  const us = '\u001f', line = (...f: (string | number)[]) => f.join(us);
  const out = [line('A1', 'Lunch with Ravi', 2026, 12, 24, 46800, 2026, 12, 24, 50400, 'false', 'Cafe Uno', 1, 'Home'), line('B2', '', 2026, 12, 25, 0, 2026, 12, 26, 0, 'true', '', 0, 'Work'), 'broken line', line('', 'no id', 2026, 12, 24, 0, 2026, 12, 24, 0, 'false', '', 0, 'x'), line('C3', 'Bad', 'x', 12, 24, 0, 2026, 12, 24, 0, 'false', '', 0, 'x')].join('\n');
  assert.deepEqual(parseEvents(out), [{ id: 'A1', title: 'Lunch with Ravi', start: d(24, 13), end: d(24, 14), allDay: false, place: 'Cafe Uno', people: 1, calendar: 'Home' }, { id: 'B2', title: 'No title', start: d(25), end: d(26), allDay: true, place: '', people: 0, calendar: 'Work' }]);
  assert.deepEqual(parseEvents(''), []);
});

test('Windows: events as the calendar app names them', () => {
  const page = [el(1, 'button', 'New event'), el(2, 'button', 'Lunch with Ravi, 1:00 PM to 2:00 PM, Thursday, December 24, 2026, Cafe Uno, Busy'), el(3, 'button', 'Standup, 9:00 AM to 9:15 AM, Thursday, December 24, 2026, Busy'), el(4, 'button', 'Dentist, 10:00 AM to 11:00 AM, Friday, December 25, 2026'), el(5, 'text', 'Sam’s birthday, all day, Thursday, December 24, 2026'), el(6, 'textfield', 'Search, 1:00 PM to 2:00 PM'), el(7, 'button', 'Standup, 9:00 AM to 9:15 AM, Thursday, December 24, 2026, Busy'), el(8, 'button', 'Call, 12:30 PM - 1 PM')];
  const got = winEvents(page, d(24));
  assert.deepEqual(got.map((e) => [e.title, e.allDay, e.start.getHours() * 60 + e.start.getMinutes(), e.end.getHours() * 60 + e.end.getMinutes(), e.place]), [['Sam’s birthday', true, 0, 0, ''], ['Standup', false, 540, 555, ''], ['Call', false, 750, 780, ''], ['Lunch with Ravi', false, 780, 840, 'Cafe Uno']]);
  assert.deepEqual(winEvents(page, d(25)).map((e) => e.title), ['Dentist', 'Call'], 'a line with no day is taken as the day in view'); assert.deepEqual(winEvents([el(1, 'button', 'Today'), el(2, 'text', 'December 2026')], d(24)), []);
});
