import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { cardAnswer, guardFor, hasCardNumber, isBlockedApp, plainYes, scriptProblem, sendYes } from '../../src/core/safety.ts';

const press = (name: string, role = 'button', app = 'Safari') => guardFor({ do: 'click' }, { app, window: '', element: { role, name }, drafting: false });

test('presses that need a yes', () => {
  for (const [name, guard] of [['Send', 'send'], ['Send now', 'send'], ['Post', 'send'], ['Delete', 'delete'], ['Move to Trash', 'delete'], ['Empty Trash', 'delete'], ['Don’t Save', 'delete'],
    ['Place your order', 'pay'], ['Buy now', 'pay'], ['Pay $42.00', 'pay'], ['Transfer', 'pay'], ['Install', 'install'], ['Shut Down…', 'system'], ['Allow', 'system'], ['Submit', 'send']] as const) assert.equal(press(name), guard, name);
});
test('presses that do not', () => {
  for (const name of ['Save', 'Sent', 'Posts', 'Share', 'Downloads', 'Trash', 'Next', 'Cancel', 'Open', 'Clear search', 'Add to cart', 'Payments history report for the last year', 'Sender', 'Sendai']) assert.equal(press(name), null, name);
  assert.equal(press('Delete old files', 'row'), null); assert.equal(press('Send', 'text'), null);
});
test('keys that send or delete', () => {
  const key = (keys: string, app: string, drafting = false) => guardFor({ do: 'key', keys }, { app, window: '', drafting });
  assert.equal(key('enter', 'WhatsApp', true), 'send'); assert.equal(key('enter', 'WhatsApp'), null); assert.equal(key('enter', 'Notes', true), null);
  assert.equal(key('cmd+enter', 'Mail'), 'send'); assert.equal(key('cmd+shift+d', 'Mail'), 'send'); assert.equal(key('cmd+backspace', 'Finder'), 'delete'); assert.equal(key('delete', 'File Explorer'), 'delete'); assert.equal(key('cmd+c', 'Finder'), null);
});
test('a new line in a chat app is a send', () => {
  const type = (text: string, app: string) => guardFor({ do: 'type', text }, { app, window: '', drafting: false });
  assert.equal(type('hi\nthere', 'Slack'), 'send'); assert.equal(type('hi there', 'Slack'), null); assert.equal(type('hi\nthere', 'Notes'), null);
});
test('card numbers', () => {
  assert.ok(hasCardNumber('4242 4242 4242 4242')); assert.ok(hasCardNumber('card 5555-5555-5555-4444 ok'));
  assert.ok(!hasCardNumber('Order 1234567890123')); assert.ok(!hasCardNumber('0000 0000 0000 0000')); assert.ok(!hasCardNumber('+1 860 555 0100'));
});
test('blocked apps', () => { assert.ok(isBlockedApp('1Password 8', [])); assert.ok(isBlockedApp('Chase Bank', ['bank'])); assert.ok(!isBlockedApp('Mail', ['', 'bank'])); });

test('scripts stay inside their app', () => {
  for (const bad of ['do shell script "rm -rf ~"', 'app.system("ls")', 'new File("~/a").execute()', 'new File("x").remove()', 'tell application "Finder" to quit', '$.evalFile("x")', 'send theMessage']) assert.ok(scriptProblem(bad), bad);
  for (const good of ['app.documents.add(1080, 1350, 72, "Send me a message")', 'make new note with properties {name:"Milk"}', 'var l = doc.artLayers.add(); l.name = "Title";']) assert.equal(scriptProblem(good), null, good);
});

test('only a plain yes is a yes', () => {
  for (const t of ['yes', 'Yes.', 'okay, send it', 'go ahead please', 'send it', 'sure, do it', "that\u2019s right", 'yes asku']) assert.equal(plainYes(t), true, t);
  for (const t of ["okay, don't send", 'okay wait', 'go back', 'yes but shorter', 'send it to John', 'send it tomorrow', 'no', 'ok, change the time', '']) assert.equal(plainYes(t), false, t);
});
test('long buttons and hidden Returns still ask', () => {
  const at = (app: string, element?: { role: string; name: string }) => ({ app, window: '', element, drafting: false });
  assert.equal(guardFor({ do: 'click' }, at('Safari', { role: 'button', name: 'Pay $45.00 now with Visa ending in 1234' })), 'pay');
  assert.equal(guardFor({ do: 'click' }, at('Finder', { role: 'link', name: 'Delete the old report, meeting notes from May' })), null);
  assert.equal(guardFor({ do: 'type', text: 'Hello\n' }, at('WhatsApp')), 'send');
  assert.ok(scriptProblem('set s to "Sent"\ntell m to send'));
});

const sendCard = { guard: 'send' as const, title: 'Send this?' };
test('"Looks good. Send it." is a yes for a card that sends', () => {
  for (const t of ['Looks good. Send it.', 'looks good, send it', 'Perfect. Send it!', "That's great, you can send it now", 'Sounds good, go ahead and send the email, thanks', 'yes, looks fine. Send that.', 'It looks right to me. Send the message', 'I like it. Send it, Asku.', 'ok great send it', 'Send it now']) assert.equal(cardAnswer(t, sendCard), true, t);
  for (const t of ['yes', 'Okay, send it', 'go ahead']) for (const g of ['send', 'pay', 'delete', 'system', 'install'] as const) assert.equal(cardAnswer(t, { guard: g, title: 'x' }), true, t);
});
test('a hesitant, changed or negative sentence is never a yes', () => {
  for (const t of ['Looks good, but send it tomorrow', 'looks good. send it to John instead', 'Hmm, looks good I guess, send it?', "I'm not sure. Send it", 'not good. send it', "looks good but don't send it yet", "Don't send it", 'maybe send it', 'wait, send it', 'no, send it later', 'looks good. Send it and delete the draft', 'send it if she is in', 'looks good, make it shorter and send it', 'looks bad. send it', 'should I send it', 'send it?', 'it looks good, send it to everyone', 'never send it', 'looks good, send it after lunch', '']) assert.equal(cardAnswer(t, sendCard), false, t);
});
test('praise alone sends nothing and leaves the card where it is', () => {
  for (const t of ['Looks good', 'That looks great.', 'perfect', 'I like it']) { assert.equal(cardAnswer(t, sendCard), null, t); assert.equal(sendYes(t), false, t); }
});
test('only a plain yes pays, deletes, installs or changes the system, also when the card says it sends', () => {
  for (const g of ['pay', 'delete', 'system', 'install'] as const) assert.equal(cardAnswer('Looks good. Send it.', { guard: g, title: 'Send this?' }), false, g);
  for (const title of ['Send the payment?', 'Send and delete the original?', 'Send this order?', 'Send money to Jane?']) assert.equal(cardAnswer('Looks good. Send it.', { guard: 'send', title }), false, title);
  assert.equal(cardAnswer('Looks good. Send it.', null), false);
});
test('spoken and typed words reach a waiting card through cardAnswer and nothing else', () => {
  const pilot = readFileSync(join(import.meta.dirname, '..', '..', 'src', 'main', 'pilot.ts'), 'utf8');
  assert.match(pilot, /if \(this\.settleApproval\) \{ const yes = cardAnswer\(text, this\.state\.approval\);/);
  // The other callers are the card's own buttons and the end of a lesson, which pass a plain true or false.
  assert.equal([...pilot.matchAll(/answerApproval\(([^)]*)\)/g)].map((m) => m[1]).filter((a) => !/^(?:ok: boolean, words = ''|yes, text|false|true)$/.test(a!)).join(' | '), '');
});
