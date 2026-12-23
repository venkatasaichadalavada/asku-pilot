import assert from 'node:assert/strict';
import { test } from 'node:test';
import { guardFor, hasCardNumber, isBlockedApp, scriptProblem } from '../../src/core/safety.ts';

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
