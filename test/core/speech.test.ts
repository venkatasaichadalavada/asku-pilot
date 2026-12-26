import assert from 'node:assert/strict';
import { test } from 'node:test';
import { called, farewell, toThePoint, Voice, abandoned, chatter, gibberish, goesOn, mayBeNothing, noRequest, notForAsku, onlySwearing, pauseAfter, spokenAddress } from '../../src/core/speech.ts';

test('waits as long as the words need', () => {
  for (const t of ['Can you open', 'open Safari and', 'make a poster with a', 'send a message to', 'um', 'search for']) assert.equal(pauseAfter(t, false), 6000, t);
  assert.equal(pauseAfter('open Safari', true), 450);
  assert.equal(pauseAfter('make a poster', false), 2200); assert.equal(pauseAfter('reply to Maya that I will be late', false), 1500);
  for (const t of ['stop', 'Yes.', 'go on']) assert.equal(pauseAfter(t, false), 600, t);
});
test('short whole commands are not thrown away', () => {
  for (const t of ['Summarize this', 'What is this', 'Translate this', 'Delete that', 'Turn it on', 'Press play']) assert.equal(abandoned(t), false, t);
  for (const t of ['Can you open', 'open', 'um', 'search for']) assert.equal(abandoned(t), true, t);
  assert.equal(pauseAfter('Turn it on', false), 3000);
});
test('a spoken email address becomes a written one', () => {
  for (const [a, b] of [['send it to maya at the rate gmail.com', 'send it to maya@gmail.com'], ['Leo Choudhary 25@rategmail.com', 'leochoudhary25@gmail.com'], ['ana at the rate gmail dot com please', 'ana@gmail.com please'], ['meet me at the rate office', 'meet me at the rate office'], ['maya@example.com', 'maya@example.com'], ['what is the rate of gold', 'what is the rate of gold']]) assert.equal(spokenAddress(a!), b);
});
test('a sentence that goes on after a pause belongs to the one before', () => {
  for (const t of ['and search for cats', 'with a blue background', 'saying I will be late', 'for tomorrow at nine', 'then close it']) assert.equal(goesOn(t), true, t);
  for (const t of ['open Safari', 'what is the time', 'write an email to Maya', 'make it bigger']) assert.equal(goesOn(t), false, t);
});
test('a voice is told from the room it is in', () => {
  const quiet = new Voice(); for (let i = 0; i < 50; i++) quiet.hear(0.1, i); assert.equal(quiet.at, 0); quiet.hear(0.5, 99); assert.equal(quiet.at, 99);
  const loud = new Voice(); for (let i = 0; i < 2000; i++) loud.hear(0.45, i); loud.at = 0; loud.hear(0.46, 5000); assert.equal(loud.at, 0); loud.hear(0.75, 5001); assert.equal(loud.at, 5001);
});
test('an address with a name and a number in it is put together', () => {
  assert.equal(spokenAddress('keep email address Nova Lee Chen 25@gmail.com in the sheet'), 'keep email address novaleechen25@gmail.com in the sheet'); assert.equal(spokenAddress('Nova Chen 25@rategmail.com'), 'novachen25@gmail.com');
  assert.equal(spokenAddress('send it to Nova Chen 25 at the rate gmail dot com'), 'send it to novachen25@gmail.com'); assert.equal(spokenAddress('Tell Nova that 25@gmail.com is wrong'), 'Tell Nova that 25@gmail.com is wrong');
});
test('talk in the room is not a request', () => {
  for (const t of ['What the hell', 'Oh my god.', 'damn it']) assert.ok(chatter(t, 1000), t); for (const t of ['No', 'okay', 'yeah right', 'Maya']) { assert.ok(chatter(t, 120_000), t); assert.ok(!chatter(t, 5000), t); }
  for (const t of ['open brave', 'send it', 'dark mode please now', 'help', 'mute', 'what now', 'delete the second row']) assert.ok(!chatter(t, 120_000), t);
  assert.ok(notForAsku('NOTHING.')); assert.ok(!notForAsku('Nothing was found in the sheet.'));
});
test('another language written down as nonsense asks for nothing', () => {
  for (const t of ['Kahi Praveen Singh B6 Anta', 'Chinnaga EPPS Chinna EPS meeda']) { assert.ok(gibberish(t), t); assert.ok(chatter(t, 1000), t); assert.ok(chatter(t, 120_000), t); assert.ok(!chatter(t, 1000, true), t); }
  for (const t of ['play Shape of You', 'message Ravi Teja', 'open Kahaani on Netflix', 'Ravi ko message karo', 'Telugu songs pettu', 'oka manchi paata play chey', 'mujhe batao ek kilo mein kitne gram', 'latest Telugu songs', 'Ravi Teja, 0400 123 456', 'a poster for Ravi', 'తెలుగు పాటలు పెట్టు దయచేసి']) for (const ms of [1000, 120_000]) assert.ok(!chatter(t, ms), t);
});
test('swearing is nothing, unless it is about what he just did', () => {
  for (const t of ['What the hell', 'oh shit man', 'What the hell, seriously', 'oh my God!']) { assert.ok(onlySwearing(t), t); assert.ok(chatter(t, 1000, true), t); }
  for (const t of ['what the hell is this', 'What the hell are you doing?']) { assert.ok(!onlySwearing(t), t); assert.ok(!chatter(t, 1000), t); assert.ok(chatter(t, 120_000), t); }
  for (const t of ['damn, open brave', 'come on, play it', 'what the hell is a blockchain']) assert.ok(!chatter(t, 120_000), t);
});
test('an answer that only says nothing was asked', () => {
  for (const t of ['I cannot perform actions on the computer without a clear instruction or task. Please specify what you want me to do.', 'I don’t see a clear request here.', 'What would you like me to do?', 'There is no specific task in your message.', 'I did not understand the request. Please say it again.', 'Sorry, I’m not sure what you mean.']) { assert.ok(noRequest(t), t); assert.ok(mayBeNothing(t), t); }
  for (const t of ['I can’t find a channel called Nova on YouTube.', 'Which Ravi do you mean?', 'I don’t see anything ready to send. Tell me what to write and who it’s for.', 'The page gives no clear instructions for the refund.', 'No task is due today.', 'Please tell me what you want to write.', 'I couldn’t make out the text in the photo.', 'India won by 22 runs.', 'I am Asku, your assistant. What would you like me to do?', 'The file is open. Let me know what you want changed.', 'I can’t do that in this app.']) assert.ok(!noRequest(t), t);
});
test('telling somebody something is not asking', () => {
  for (const t of ['yeah he was there with us on Sunday and it was so hot', 'I told him it was too late', 'they had dinner already']) { assert.ok(chatter(t, 120_000), t); assert.ok(!chatter(t, 1000), t); }
  for (const t of ['I want a new poster', 'I would like some pizza', 'I have to send an email to Maya', 'you were going to open Notes', 'that was the wrong song']) assert.ok(!chatter(t, 120_000), t);
});

test('his name alone is a call, and a sentence that goes on after it is not', () => {
  for (const t of ['Asku?', 'asku', 'Hey Asku', 'Asku!', 'hey, Asku?', 'Okay Asku...']) { assert.equal(called(t), true, t); assert.equal(pauseAfter(t, false), 700, t); }
  for (const t of ['Asku, open Brave', 'Asku open your settings', 'Hey', 'Asku Asku play music', 'is Asku there', '']) assert.equal(called(t), false, t);
});

test('the talk before a request goes, and the request stays as it was said', () => {
  const to = (t: string) => toThePoint(t).text;
  assert.deepEqual(toThePoint('Oh, one more thing, Asku. I forgot. Open your settings.'), { text: 'Asku, open your settings.', named: true, offline: false });
  assert.equal(to('By the way, play some jazz music'), 'Play some jazz music'); assert.equal(to('Before I forget, remind me to call mom at 5'), 'Remind me to call mom at 5');
  assert.equal(to('Oh, I almost forgot. Hey Asku, open Safari'), 'Asku, open Safari'); assert.equal(to('One last thing: close Word'), 'Close Word'); assert.equal(to('That reminds me, open my calendar'), 'Open my calendar');
  // Whatever could be the request itself is left alone.
  for (const t of ['I forgot my password', 'I forgot to send the email to Jane, write it', 'right click the file', 'wait for five minutes', 'look up the weather', 'good morning', 'well done', 'one more thing', 'so what is 12 times 3', 'Asku, open Brave', 'Hey Asku open Brave', 'thanks. now open word', 'okay google it', 'Now email it to my manager, Jane.', 'I forgot', 'by the way']) assert.equal(to(t), t, t);
});

test('"I\'m offline. Can you still …" is the task, and says that there is no internet', () => {
  assert.deepEqual(toThePoint("I'm offline. Can you still turn my notes into a to-do list?"), { text: 'Turn my notes into a to-do list?', named: false, offline: true });
  assert.deepEqual(toThePoint('I’m offline. Can you still turn my notes into a to-do list?'), { text: 'Turn my notes into a to-do list?', named: false, offline: true });
  assert.deepEqual(toThePoint('No internet here, so can you still write a packing list'), { text: 'Write a packing list', named: false, offline: true });
  assert.deepEqual(toThePoint('The wifi is down. Summarise my notes'), { text: 'Summarise my notes', named: false, offline: true });
  assert.deepEqual(toThePoint('We are offline right now, could you still make a list of what I have open?'), { text: 'Make a list of what I have open?', named: false, offline: true });
  // Said alone it asks for nothing, and "offline" inside a request is part of it.
  for (const t of ["I'm offline", 'can you still hear me', 'is the wifi down', 'make my notes available offline', 'why am I offline']) { assert.equal(toThePoint(t).offline, false, t); assert.equal(toThePoint(t).text, t, t); }
});

test('a goodbye is understood, and whether it is said to him', () => {
  for (const t of ["I think that's all for today. You can take a rest, Asku.", 'Thanks Asku, good night', 'you can rest now', "Okay Asku, we're done for today. Thank you!", 'take a rest', "That's everything for now, Asku. Go and get some rest.", 'Asku, you can go now', 'Good job today. Take a break, Asku!', 'I’m done for today, you may rest']) assert.deepEqual(farewell(t), { toHim: true }, t);
  for (const t of ["That's all for today", 'bye', 'see you later', "that's all I need, thanks", 'good night', 'Goodbye!']) assert.deepEqual(farewell(t), { toHim: false }, t);
  for (const t of ['take a rest day off my calendar', "that's all for today's notes, write them up", 'put the computer to sleep', 'Thanks', 'take a break reminder every hour', 'good night moon book search', 'I am done with this draft, send it', 'stop listening', "that's all for today, now email it to Jane", 'you can rest the cursor on the button', 'Asku?', 'bye bye birdie play it', 'rest api docs', '', 'thank you Asku', 'take a rest and then open Brave']) assert.equal(farewell(t), null, t);
});

test('"offline" said once or twice in front of a request', () => {
  for (const t of ['Off-line off-line Open camera', 'offline, open camera', 'Offline. Offline. Open camera']) { const r = toThePoint(t); assert.equal(r.offline, true, t); assert.match(r.text, /^open camera$/i, t); }
  for (const t of ['offline maps for Paris', 'open offline maps']) assert.equal(toThePoint(t).offline, false, t);
});
