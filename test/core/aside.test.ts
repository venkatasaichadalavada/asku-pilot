import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chatter, hearName, inCall, named } from '../../src/core/speech.ts';

test('words to someone else in the room are not a request, even right after an answer', () => {
  for (const t of ['Was it restarted it\'s like a new system', 'You can open and call me direct', 'Yeah', 'Never mind call your name', 'Yeah I\'ll I\'ll fix that husband', 'I\'ll call you back in five minutes', 'he said he would come tomorrow', 'okay okay', 'hmm right', 'we are going to the store', 'tell him I am busy', 'it\'s like a new system'])
    assert.equal(chatter(t, 20_000), true, t);
});
test('requests are still requests', () => {
  for (const t of ['open YouTube', 'can you connect my earphones', 'what is the capital of Australia', 'play some music', 'turn off wifi', 'make it full screen', 'Asku, was it restarted', 'I want to order a pizza', 'I need the weather for tomorrow', 'can you call Maya on WhatsApp', 'you can open the settings Asku', 'search for flights to Delhi', 'not that one, the second'])
    assert.equal(chatter(t, 5_000), false, t);
});
test('an answer to his own question still counts', () => { assert.equal(chatter('yeah', 3_000, true), false); assert.equal(chatter('Maya Rao', 3_000, true), false); });
test('in a call only his name reaches him', () => {
  assert.ok(inCall('FaceTime', '')); assert.ok(inCall('zoom.us', 'Zoom Meeting')); assert.ok(inCall('Brave Browser', 'Meet - abc-defg-hij - Brave')); assert.ok(!inCall('Brave Browser', 'YouTube - Brave')); assert.ok(!inCall('WhatsApp', 'WhatsApp'));
  assert.equal(chatter('open YouTube', 5_000, false, true), true); assert.equal(chatter('Asku open YouTube', 5_000, false, true), false);
  assert.ok(named('hey asku')); assert.ok(!named('I will ask you later'));
});
test('his name, the way a recognizer writes it', () => {
  assert.equal(hearName("Ask you what's the time in Hyderabad right now?"), "Asku, what's the time in Hyderabad right now?");
  assert.equal(hearName('Hey ask you, open YouTube'), 'Hey Asku, open YouTube');
  for (const t of ['ask Maya for the report', 'I will ask you later', 'ask chatgpt what is two plus two', 'Asku, open Notes', 'ask you']) assert.equal(hearName(t), t, t);
});
