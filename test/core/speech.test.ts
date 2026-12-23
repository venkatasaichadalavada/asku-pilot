import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Voice, abandoned, chatter, gibberish, goesOn, mayBeNothing, noRequest, notForAsku, onlySwearing, pauseAfter, spokenAddress } from '../../src/core/speech.ts';

test('waits as long as the words need', () => {
  for (const t of ['Can you open', 'open Safari and', 'make a poster with a', 'send a message to', 'um', 'search for']) assert.equal(pauseAfter(t, false), 6000, t);
  assert.equal(pauseAfter('open Safari', true), 450);
  assert.equal(pauseAfter('make a poster', false), 3400); assert.equal(pauseAfter('reply to Maya that I will be late', false), 3100);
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
