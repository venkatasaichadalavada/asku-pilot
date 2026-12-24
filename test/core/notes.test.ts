import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Transcript, about, askPrompt, callOver, clock, fileName, fileTitle, firstTime, found, groups, joinPrompt, keptNote, lines, markdown, merge, notesAsk, paragraphs, piecePrompt, pieces, readResult, room, said, spokenStop, titleFrom, written, type Heard, type Line } from '../../src/core/notes.ts';

const t0 = Date.UTC(2026, 11, 24, 15, 0, 0);
const h = (who: 'me' | 'them', at: number, text: string, final = true): Heard => ({ who, text, final, at: t0 + at * 1000 });
const call = () => { const t = new Transcript(t0); for (const e of [h('them', 5, 'Hi everyone, thanks for joining.'), h('me', 9, 'Hi Maya.'), h('them', 14, 'Let us start with the budget. Ravi, can you send the new numbers by Friday?'), h('them', 31, 'Yes, I will send them on Thursday.'), h('me', 40, 'I will book the room for the review.'), h('them', 55, 'We agreed to move the launch to March. Who talks to the printer is still open.')]) t.add(e); return t; };

test('starting notes is understood, and so is everything that is not that', () => {
  for (const said of ['take notes of this call', 'Take notes of this Teams meeting.', 'note down what they say', 'summarise this meeting when it ends', 'summarize this call when it is over', 'take notes', 'start taking notes', 'Asku, take notes of this meeting', 'can you take notes of this call', 'please take notes on this lecture',
    'take notes for me', 'take notes during this call', 'keep notes of this meeting', 'write down what is said', 'write down what they are saying', 'write down everything they say', 'transcribe this call', 'transcribe this meeting for me', 'take minutes of this meeting', 'take the minutes',
    'be my note taker', 'listen to this call and take notes', 'take notes of this video', 'take notes of this podcast', 'jot down what everyone says', 'take notes of what they say', 'make notes of this webinar', 'summarise this lecture once it is over', 'take meeting notes', 'start taking notes of this interview', 'hey Asku take notes of our call']) assert.deepEqual(notesAsk(said, false), { do: 'start' }, said);
  for (const said of ['take a note: buy milk', 'take a note that Maya called', 'make a quick note', 'open my notes', 'open the notes app', 'take notes in Notion about the trip', 'write a note to Ravi', 'what did they say about the budget', 'stop taking notes', 'that’s it', 'summarise this page', 'summarise this meeting',
    'summarize this article', 'note', 'notes', 'play some notes on the piano', 'show my notes from yesterday', 'delete the notes', 'send the notes to Sam', 'find my meeting notes', 'join the call', 'start the meeting', 'transcribe this file', 'call Maya', 'write down my shopping list', 'take notes in the notes app', 'email the minutes to Sam', 'don’t keep it', 'add this to my notes', 'new note']) assert.equal(notesAsk(said, false), null, said);
});

test('while he listens: stopping, a question, and throwing it away', () => {
  for (const said of ['stop taking notes', 'Stop taking notes.', 'that’s it', "that's it", 'that is all', 'stop notes', 'stop the notes', 'end the notes', 'you can stop taking notes now', 'finish the notes', 'the call is over', 'the meeting ended', 'the meeting has ended', 'we are done', 'I’m done', 'stop listening', 'stop listening to the call', 'done with the notes', 'ok stop taking notes', 'Asku, stop taking notes', 'stop now', 'stop transcribing', 'no more notes']) assert.deepEqual(notesAsk(said, true), { do: 'stop' }, said);
  for (const said of ['what did they just say about the budget', 'what did they say about the budget?', 'what did Maya say about the launch', 'did they mention the price', 'did anyone say when it ships', 'what was said about hiring', 'what did I miss', 'catch me up', 'what has been decided so far', 'summarise so far', 'any action items so far', 'who said they would send the numbers', 'what did he just say', 'what are they talking about', 'has Ravi mentioned the deadline', 'what have they decided', 'when did they say the launch is', 'recap so far']) assert.equal(notesAsk(said, true)?.do, 'ask', said);
  assert.deepEqual(notesAsk('What did they just say about the budget?', true), { do: 'ask', question: 'What did they just say about the budget?' });
  for (const said of ['don’t keep it', "don't keep that", 'do not save it', 'delete the notes', 'discard the notes', 'throw it away', 'don’t keep the notes', 'forget it', 'delete it', 'no need to keep it', 'throw the notes away', 'don’t save any of it']) assert.deepEqual(notesAsk(said, true), { do: 'drop' }, said);
  // None of this means anything when no notes are being taken.
  for (const said of ['stop taking notes', 'that’s it', 'what did they say about the budget', 'don’t keep it', 'the call is over']) assert.equal(notesAsk(said, false), null, said);
  // Other tasks go on as usual while he listens.
  for (const said of ['open my email', 'what is the weather', 'turn the volume down', 'stop the music', 'what did I ask you yesterday to buy', 'message Maya that I am late', 'that’s it for the slides, now open the sheet']) assert.equal(notesAsk(said, true), null, said);
});

test('said out loud, “that’s it” belongs to the meeting', () => {
  for (const said of ['stop taking notes', 'Asku, stop taking notes.', 'stop the notes', 'end the notes now', 'stop transcribing']) assert.ok(spokenStop(said), said);
  for (const said of ['that’s it', 'we are done', 'the meeting is over', 'stop now', 'I’m done', 'stop listening']) assert.ok(!spokenStop(said), said);
});

test('when a call is over', () => {
  assert.ok(callOver({ windowGone: false, appGone: true, quietMs: 0 })); assert.ok(callOver({ windowGone: true, appGone: false, quietMs: 25_000 }));
  assert.ok(!callOver({ windowGone: true, appGone: false, quietMs: 3000 }), 'the window only changed its shape while they talk'); assert.ok(!callOver({ windowGone: false, appGone: false, quietMs: 600_000 }), 'a long silence is not the end');
});

test('words still being said are kept apart until they are final', () => {
  const t = new Transcript(t0);
  t.add(h('them', 5, 'Hi every', false)); assert.equal(t.lines.length, 0); assert.equal(t.all().length, 1);
  t.add(h('them', 5, 'Hi everyone thanks', false)); assert.equal(t.all().length, 1); assert.equal(t.all()[0]!.text, 'Hi everyone thanks');
  t.add(h('me', 6, 'Hello', false)); assert.deepEqual(t.all().map((l) => l.who), ['them', 'me']);
  t.add(h('them', 5, 'Hi everyone, thanks for joining.')); assert.equal(t.lines.length, 1); assert.equal(t.lines[0]!.text, 'Hi everyone, thanks for joining.'); assert.equal(t.all().length, 2);
  t.add(h('me', 6, '')); assert.equal(t.all().length, 1, 'a stretch that ended with nothing is gone');
  assert.equal(t.words, 5); assert.equal(t.lastThem, t0 + 5000);
});

test('lines are kept in the order they were said, whatever order they arrive in', () => {
  const t = new Transcript(t0);
  t.add(h('them', 20, 'Second thing.')); t.add(h('me', 10, 'First thing.')); t.add(h('them', 30, 'Third thing.'));
  assert.deepEqual(t.lines.map((l) => l.text), ['First thing.', 'Second thing.', 'Third thing.']);
});

test('repeats are dropped', () => {
  const t = new Transcript(t0);
  t.add(h('them', 10, 'We should move the launch to March'));
  t.add(h('them', 12, 'We should move the launch to March')); assert.equal(t.lines.length, 1, 'the same sentence twice in a row');
  // A request that was cut in the middle of speech starts with the words the last one ended with.
  t.add(h('them', 14, 'the launch to March because the printer is late')); assert.equal(t.lines[1]!.text, 'because the printer is late');
  t.add(h('them', 16, 'the printer is late')); assert.equal(t.lines.length, 2, 'nothing new in it');
  // Much later the same words are said again on purpose.
  t.add(h('them', 400, 'We should move the launch to March')); assert.equal(t.lines.length, 3);
  // Punctuation and empty finals.
  t.add(h('me', 410, ' . ')); t.add(h('me', 411, '')); assert.equal(t.lines.length, 3);
});

test('without earphones the microphone hears the others, and that is not “me”', () => {
  const t = new Transcript(t0);
  t.add(h('them', 10, 'Can you send the new numbers by Friday')); t.add(h('me', 11, 'can you send the new numbers by Friday')); assert.deepEqual(t.lines.map((l) => l.who), ['them']);
  // The microphone was faster this time.
  t.add(h('me', 30, 'we agreed to move the launch to march')); t.add(h('them', 31, 'We agreed to move the launch to March.')); assert.deepEqual(t.lines.map((l) => l.who), ['them', 'them']);
  // A real answer by the person stays, also a short one that shares a word.
  t.add(h('me', 40, 'Yes, Friday works for me.')); t.add(h('me', 44, 'Friday.')); assert.deepEqual(t.lines.map((l) => l.who), ['them', 'them', 'me', 'me']);
  // The same words minutes apart are two people agreeing.
  t.add(h('them', 300, 'Let us move it to March then')); t.add(h('me', 420, 'let us move it to March then')); assert.equal(t.lines.at(-1)!.who, 'me');
});

test('bad events do no harm', () => {
  const t = new Transcript(t0);
  for (const e of [{ who: 'someone', text: 'x', final: true, at: 1 }, { who: 'me', text: null, final: true, at: 2 }, { who: 'them', final: true }, {}]) t.add(e as unknown as Heard);
  assert.equal(t.lines.length, 0); t.clear(); assert.equal(t.all().length, 0);
});

test('times, paragraphs and the transcript a model reads', () => {
  assert.equal(clock(5000), '0:05'); assert.equal(clock(12 * 60_000 + 40_000), '12:40'); assert.equal(clock(3723_000), '1:02:03'); assert.equal(clock(-5), '0:00');
  const t = call(), p = paragraphs(t.lines);
  assert.equal(p.length, 5, 'two lines by them in a row are one paragraph'); assert.match(p[2]!.text, /by Friday\? Yes, I will send them on Thursday\.$/);
  assert.equal(t.lines.length, 6, 'the lines themselves are untouched');
  assert.equal(written(t.lines, t0).split('\n')[0], '[0:05] Them: Hi everyone, thanks for joining.'); assert.match(written(t.lines, t0), /\[0:40\] Me: I will book the room/);
});

test('pieces a model can take', () => {
  assert.ok(room(true) < 4000 && room(false) > 50_000);
  const text = Array.from({ length: 60 }, (_, i) => `[${clock(i * 30_000)}] Them: This is sentence number ${i} of a long meeting about the budget.`).join('\n'), cut = pieces(text, 600);
  assert.ok(cut.length > 5); for (const p of cut) { assert.ok(p.length <= 600, String(p.length)); assert.match(p, /^\[\d+:\d\d\] Them:/, 'cut at the start of a line'); }
  assert.equal(cut.join('\n'), text, 'nothing is lost');
  assert.deepEqual(pieces('short', 600), ['short']); assert.deepEqual(pieces('', 600), []);
  // One line alone that is too long is cut between words.
  const long = pieces(`[0:00] Them: ${'word '.repeat(400)}`.trim(), 500); assert.ok(long.length >= 4); for (const p of long) assert.ok(p.length <= 500 && !/^\s|\s$/.test(p));
  assert.equal(long.join(' ').replace(/\s+/g, ' '), `[0:00] Them: ${'word '.repeat(400)}`.trim());
  const g = groups(['a'.repeat(900), 'b'.repeat(900), 'c'.repeat(900), 'd'.repeat(100)], 2000); assert.deepEqual(g.map((x) => x.length), [2, 2]); assert.deepEqual(groups([], 100), []); assert.deepEqual(groups(['x'.repeat(5000)], 100).length, 1);
});

test('the prompts ask for the strict shape', () => {
  const p = piecePrompt('[0:05] Them: Hi.', { n: 2, of: 5 });
  assert.match(p, /^This is part 2 of 5 of a longer transcript\./); assert.match(p, /TITLE:.*\nSUMMARY:.*\nDECISION:.*\nACTION: what is to be done \| who does it \| by when\nQUESTION:/); assert.match(p, /Do not guess/);
  assert.doesNotMatch(piecePrompt('x'), /This is part/); assert.match(joinPrompt(['SUMMARY: a', 'SUMMARY: b']), /Part 1:\nSUMMARY: a\n\nPart 2:\nSUMMARY: b/); assert.match(joinPrompt(['a']), /Say each thing once/);
  assert.match(askPrompt('What about the budget?', '[0:14] Them: budget'), /Transcript so far:\n\[0:14\] Them: budget\n\nQuestion: What about the budget\?$/);
});

const good = `TITLE: Budget and launch review
SUMMARY: The team went through the budget and moved the launch to March.
It was a short call.
DECISION: Move the launch to March
DECISION: Move the launch to March.
ACTION: Send the new numbers | Ravi | Thursday
ACTION: Book the room for the review | Me |
ACTION: Order the banners | Priyanka | next week
ACTION: none
QUESTION: Who talks to the printer?
QUESTION: N/A`;
test('what a model gives back is read strictly', () => {
  const t = call(), r = readResult(good, written(t.lines, t0))!;
  assert.equal(r.title, 'Budget and launch review'); assert.equal(r.summary, 'The team went through the budget and moved the launch to March. It was a short call.');
  assert.deepEqual(r.decisions, ['Move the launch to March'], 'said once');
  assert.deepEqual(r.actions, [{ what: 'Send the new numbers', who: 'Ravi', when: 'Thursday' }, { what: 'Book the room for the review', who: 'Me' }, { what: 'Order the banners', when: 'next week' }], 'a name that was never said is not kept');
  assert.deepEqual(r.questions, ['Who talks to the printer?']);
  // The same as JSON, with a fence and a sentence around it.
  const j = readResult('Here are the notes:\n```json\n{"title":"Budget","summary":"They moved the launch.","decisions":["Move the launch to March"],"actions":[{"what":"Send the numbers","who":"Ravi","when":"Thursday"},{"what":"Call the printer","who":"Nobody Known"},"Book a room"],"questions":[]}\n```', written(t.lines, t0))!;
  assert.equal(j.summary, 'They moved the launch.'); assert.deepEqual(j.actions, [{ what: 'Send the numbers', who: 'Ravi', when: 'Thursday' }, { what: 'Call the printer' }, { what: 'Book a room' }]);
  // Markdown, numbers and other headings a small model adds.
  const m = readResult('**Summary:** They talked about the budget.\n- **Decision**: Keep the price\n1. Action item: Write to Sam | Sam | tomorrow\nOpen questions: When does it ship?\nThanks for reading!', 'sam said hello')!;
  assert.equal(m.summary, 'They talked about the budget.'); assert.deepEqual(m.decisions, ['Keep the price']); assert.deepEqual(m.actions, [{ what: 'Write to Sam', who: 'Sam', when: 'tomorrow' }]); assert.deepEqual(m.questions, ['When does it ship?']);
});
test('nothing usable is nothing, and nothing grows without end', () => {
  for (const bad of ['', 'I am sorry, I cannot help with that.', 'SUMMARY: none', 'TITLE: A call', '{"summary": ""}', '{"summary": 5', 'DECISION: n/a\nACTION: - | - | -']) assert.equal(readResult(bad), null, bad);
  const many = readResult(`SUMMARY: ${'x'.repeat(5000)}\n${Array.from({ length: 80 }, (_, i) => `DECISION: decision ${i}\nACTION: do thing ${i} | ${'n'.repeat(200)} | ${'w'.repeat(200)}\nQUESTION: question ${i}?`).join('\n')}`)!;
  assert.equal(many.summary.length, 1200); assert.equal(many.decisions.length, 30); assert.equal(many.actions.length, 40); assert.equal(many.questions.length, 30); assert.ok(many.actions[0]!.when!.length <= 60);
  // With no transcript to check against, a name is taken as given, cut short.
  assert.deepEqual(readResult('SUMMARY: ok.\nACTION: call | Sam Example |')!.actions, [{ what: 'call', who: 'Sam Example' }]);
  // A summary alone is a result.
  assert.deepEqual(readResult('SUMMARY: A short chat about lunch.'), { title: '', summary: 'A short chat about lunch.', decisions: [], actions: [], questions: [] });
});
test('the notes of one piece are handed on in the same shape', () => {
  const r = readResult(good, 'ravi')!, again = readResult(lines(r), 'ravi')!;
  assert.deepEqual({ ...again, title: '' }, { ...r, title: '' });
});

test('a question about the call so far', () => {
  const t = call();
  assert.equal(about(t.lines, 'what did they say about the budget', t0, 10_000), written(t.lines, t0), 'all of it when it fits');
  const longCall = new Transcript(t0); for (let i = 0; i < 200; i++) longCall.add(h(i % 3 ? 'them' : 'me', i * 45, i === 20 ? 'The budget for the printer is four thousand.' : `Sentence number ${i} about something else entirely here.`));
  const part = about(longCall.lines, 'what did they say about the budget', t0, 1500);
  assert.ok(part.length <= 1500); assert.match(part, /budget for the printer is four thousand/); assert.match(part, /Sentence number 199/, 'the last minute is always there'); assert.doesNotMatch(part, /Sentence number 100 /);
  assert.match(found(t.lines, 'what did they say about the budget', t0), /^0:14 Them: Let us start with the budget/); assert.equal(found(t.lines, 'what did they say about giraffes', t0), ''); assert.equal(found(t.lines, 'what did they say', t0), '');
});

test('the file', () => {
  const day = new Date(2026, 11, 24, 15, 0);
  assert.equal(fileName(day, 'Budget and launch review'), '2026-12-24 Budget and launch review.md');
  assert.equal(fileName(day, 'Q4: plans / "ideas" <draft>?'), '2026-12-24 Q4 plans ideas draft.md'); assert.equal(fileName(day, '...'), '2026-12-24 Notes.md'); assert.equal(fileName(new Date(2026, 0, 5), 'x'), '2026-01-05 x.md');
  assert.equal(fileName(day, 'Call', (n) => n === '2026-12-24 Call.md' || n === '2026-12-24 Call 2.md'), '2026-12-24 Call 3.md');
  assert.ok(fileTitle('a'.repeat(200)).length <= 60); assert.equal(fileTitle('  ../../etc/passwd  '), 'etc passwd');
  assert.equal(titleFrom('zoom.us', 'Zoom Meeting'), 'zoom call'); assert.equal(titleFrom('Microsoft Teams', 'Weekly sync | Microsoft Teams'), 'Weekly sync'); assert.equal(titleFrom('Brave Browser', 'Meet - abc-defg-hij - Brave'), 'abc-defg-hij'); assert.equal(titleFrom('FaceTime', 'FaceTime'), 'FaceTime call'); assert.equal(titleFrom('Safari', ''), 'Call');
  const t = call(), r = readResult(good, written(t.lines, t0))!, md = markdown({ title: r.title, started: new Date(t0), ended: new Date(t0 + 42 * 60_000), result: r, lines: t.lines, by: 'a model on this computer' });
  assert.match(md, /^# Budget and launch review\n\n.*\(42 min\)\n\n## Summary\n\nThe team went through/); assert.match(md, /## Decisions\n\n- Move the launch to March\n/);
  assert.match(md, /## Action items\n\n- \[ \] Send the new numbers \(Ravi, Thursday\)\n- \[ \] Book the room for the review \(Me\)\n- \[ \] Order the banners \(next week\)\n/); assert.match(md, /## Open questions\n\n- Who talks to the printer\?\n/);
  assert.match(md, /## Transcript\n\n\*\*0:05 Them:\*\* Hi everyone, thanks for joining\.\n\n\*\*0:09 Me:\*\* Hi Maya\./); assert.match(md, /Summary by a model on this computer\. Speech recognition makes mistakes/);
  const bare = markdown({ title: 'Call', started: new Date(t0), ended: new Date(t0 + 3 * 3600_000 + 60_000), result: null, lines: t.lines });
  assert.match(bare, /\(3 h 1 min\)/); assert.match(bare, /No summary was written/); assert.doesNotMatch(bare, /## Summary|## Decisions|Summary by/); assert.match(bare, /## Transcript/);
});

test('what he says, and what Settings says, is plain and true', () => {
  const r = readResult(good, 'ravi')!, where = 'Saved in Documents, Asku Pilot, Notes.';
  assert.equal(said(r, 42, where), '**Notes of 42 minutes.** The team went through the budget and moved the launch to March. It was a short call.\n• Send the new numbers (Ravi)\n• Book the room for the review (Me)\n• Order the banners\n1 decision, 3 action items, 1 open question. Saved in Documents, Asku Pilot, Notes.');
  assert.equal(said(null, 5, where), '**The transcript is saved, without a summary.** Saved in Documents, Asku Pilot, Notes.'); assert.match(said({ ...r, decisions: [], actions: [], questions: [] }, 1, where), /^\*\*Notes of 1 minute\.\*\* .*\nSaved in/s);
  assert.match(keptNote('Anthropic'), /the text of the transcript goes to Anthropic\. The sound never does\./); assert.match(keptNote(null), /The summary is written on this computer too\./); assert.match(keptNote(null), /“don’t keep it”/);
  assert.equal(firstTime, 'I’ll write down what is said in this call. Please tell the others that notes are being taken.');
  for (const text of [said(r, 42, where), keptNote('OpenAI'), keptNote(null), firstTime]) assert.ok(!/[—–]| - /.test(text), text);
});

test('notes of the parts become one without a model', () => {
  const a = readResult('TITLE: Budget\nSUMMARY: They went through the budget.\nDECISION: Keep the price\nACTION: Send the numbers | Ravi | Friday\nQUESTION: Who calls the printer?')!, b = readResult('SUMMARY: Then the launch moved.\nDECISION: Keep the price.\nDECISION: Launch in March\nACTION: Send the numbers | Ravi |\nACTION: Book a room | Me |')!;
  const m = merge([a, b]);
  assert.equal(m.title, 'Budget'); assert.equal(m.summary, 'They went through the budget. Then the launch moved.'); assert.deepEqual(m.decisions, ['Keep the price', 'Launch in March']);
  assert.deepEqual(m.actions.map((x) => x.what), ['Send the numbers', 'Book a room']); assert.deepEqual(m.questions, ['Who calls the printer?']); assert.deepEqual(merge([]), { title: '', summary: '', decisions: [], actions: [], questions: [] });
});
