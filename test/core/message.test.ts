import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chatBox, holds, isPlace, message, theirs, title, writeIn, type Box, type Shot } from '../../src/core/message.ts';

const apps = ['Claude', 'ChatGPT', '\u200eWhatsApp', 'Slack', 'Messages', 'Telegram', 'Microsoft Teams', 'Terminal', 'Notes', 'Mail'];
const is = (words: string, app: string, to: string | null, text: string) => assert.deepEqual(message(words, apps), { app, to, text }, words);
const none = (...all: string[]) => assert.deepEqual(all.flatMap((w) => { const m = message(w, apps); return m ? [[w, m]] : []; }), []);

test('words for an assistant', () => {
  is('Send this in Claude Code: fix the login bug', 'Claude Code', null, 'fix the login bug'); is('send this in claude code fix the login bug', 'Claude Code', null, 'fix the login bug');
  is('Can you send this to Claude Code, fix the login bug', 'Claude Code', null, 'fix the login bug'); is('tell Claude Code to fix the login bug and add a test', 'Claude Code', null, 'fix the login bug and add a test');
  is('Asku, tell Claude to explain the error', 'Claude', null, 'explain the error'); is('ask ChatGPT why the sky is blue', 'ChatGPT', null, 'why the sky is blue'); is('ask Claude Code: why does the build fail?', 'Claude Code', null, 'why does the build fail?');
  is('type fix the login bug in Claude and send it', 'Claude', null, 'fix the login bug'); is('type run the tests in claude code and press enter', 'Claude Code', null, 'run the tests');
  is('open Claude Code and send fix the login bug', 'Claude Code', null, 'fix the login bug'); is('send this in Claude Code: “The page is white, fix it.”', 'Claude Code', null, 'The page is white, fix it.');
  is('tell Claude Code to find the cheapest mouse on Amazon', 'Claude Code', null, 'find the cheapest mouse on Amazon'); is('tell Claude Code to open a pull request', 'Claude Code', null, 'open a pull request');
  is('type this in Claude: hello there and send it', 'Claude', null, 'hello there');
});
test('words for a person', () => {
  is("message Maya on WhatsApp that I'm running late", 'WhatsApp', 'Maya', "I'm running late"); is('message Maya on WhatsApp that I’m running late', 'WhatsApp', 'Maya', "I'm running late");
  is("text mom I'm home", 'Messages', 'mom', "I'm home"); is("text my mom that I'll be home at 5", 'Messages', 'mom', "I'll be home at 5"); is('send hi to Ravi on Slack', 'Slack', 'Ravi', 'hi');
  is('message ravi on whatsapp i will be there in ten minutes', 'WhatsApp', 'ravi', 'i will be there in ten minutes'); is('send a message to Ravi Kumar on Teams saying the call is moved', 'Microsoft Teams', 'Ravi Kumar', 'the call is moved');
  is("tell Maya on WhatsApp that I'm on my way", 'WhatsApp', 'Maya', "I'm on my way"); is('ask Ravi on Slack to call me', 'Slack', 'Ravi', 'call me'); is('whatsapp Ravi I am coming', 'WhatsApp', 'Ravi', 'I am coming');
  is("message Maya that I'm running late on WhatsApp", 'WhatsApp', 'Maya', "I'm running late"); is('send Priya a WhatsApp message saying happy birthday', 'WhatsApp', 'Priya', 'happy birthday'); is('ping Ravi on Slack: she is here', 'Slack', 'Ravi', 'she is here');
  is("text John Smith I'm outside", 'Messages', 'John Smith', "I'm outside"); is('send this on WhatsApp to Maya: see you soon', 'WhatsApp', 'Maya', 'see you soon'); is('send this in WhatsApp: on my way', 'WhatsApp', null, 'on my way');
});
test('everything else stays with the model', () => {
  none('tell me a joke', 'send me the weather', 'message settings', 'text to speech', 'tell Asku to stop', 'open WhatsApp', 'open Claude', 'text size bigger', 'text editor', 'type hello', 'write a poem', 'send it', 'message', 'show my messages', 'read my messages on WhatsApp', 'what is Claude Code', 'text box is broken', 'tell her I am late');
  none('send this in Claude Code', 'Send this in Claude Code:', 'message Maya on WhatsApp', 'send this to Maya on WhatsApp', 'send this in WhatsApp to Maya', 'type this in Claude', 'type hello in Claude');
  none('message Maya and Ravi on WhatsApp that I am late', 'message Maya, Ravi on WhatsApp that I am late', 'text everyone happy new year', 'message them on Slack that I am late', 'message the team on Slack that I am late');
  none('send the photo to Maya on WhatsApp', 'send my location to Ravi on WhatsApp', 'send a file to Ravi on Slack', 'send this screenshot to Claude', 'send 500 to Ravi on WhatsApp', 'send money to Ravi on WhatsApp', 'send screenshot to Claude Code');
  none('email Maya that I am late', 'send an email to Maya saying hi', 'message Maya on Gmail that I am late', 'send hi to ravi@x.com on Slack', 'send hi to Ravi on Signal', 'message Maya that I am late');
  none('at 5 pm send hi to Ravi on Slack', 'send hi to Ravi on Slack at 5 pm', 'message Maya on WhatsApp at 5 pm that I am late', 'tomorrow message Maya on WhatsApp that I am late', 'send this in Claude Code at 5 pm: fix it', 'text mom happy birthday at midnight', 'text mom when I get home');
  none('message Maya on WhatsApp that I am late and open Slack', 'send this in Claude Code: fix the bug, then open Slack', 'tell Claude Code to fix the bug and play some music', 'text mom I am home and call dad', 'message Maya on WhatsApp that I am late and message Ravi');
  none('tell Maya on WhatsApp that she is late', 'message Maya on WhatsApp that I love her', 'message Maya on WhatsApp about dinner', 'message Maya on WhatsApp the report', 'write a message to Maya on WhatsApp about the trip', 'ask Maya on WhatsApp if she is coming', 'text Maya call me on WhatsApp');
  // Signs that open a menu, run a command or press Return.
  none('send this in Claude Code: /clear', 'send this in Claude Code: !rm -rf x', 'send this in Slack: hi @ravi', 'send this in Claude Code: one\ntwo', 'text ravi kumar im late');
  assert.equal(message('send hi to Ravi on Slack', ['Notes']), null);
});

const el = (id: number, role: string, name: string, value: string, rect: number[], focused = false): Box => ({ id, role, name, value, rect, focused });
const shot = (app: string, window: string, ...elements: Box[]): Shot => ({ app, window, elements });
test('the box to write in', () => {
  const search = el(1, 'textfield', 'Search', '', [10, 40, 240, 28], true), box = el(2, 'textarea', 'Message Maya', '', [320, 700, 600, 40]);
  assert.equal(chatBox(shot('Slack', '', search, box))?.id, 2); assert.equal(chatBox(shot('Slack', '', search)), null); assert.equal(chatBox(shot('Slack', '')), null);
  assert.equal(chatBox(shot('Slack', '', search, { ...box, value: 'half a thought' })), null); assert.equal(chatBox(shot('Slack', '', { ...box, value: '\u200b\n' }))?.id, 2); assert.equal(chatBox(shot('Slack', '', { ...box, value: 'Message Maya' }))?.id, 2);
  assert.equal(chatBox(shot('Slack', '', { ...box, rect: [320, 700, 90, 40] })), null);
  // A thread beside the channel: the one with the keyboard, otherwise neither.
  const thread = el(3, 'textarea', 'Reply', '', [940, 705, 300, 40]); assert.equal(chatBox(shot('Slack', '', box, thread)), null); assert.equal(chatBox(shot('Slack', '', box, { ...thread, focused: true }))?.id, 3);
  assert.equal(chatBox(shot('Slack', '', box, { ...thread, focused: true, value: 'started' })), null);
});
test('Claude Code is not the chat beside it', () => {
  const box = el(2, 'textarea', '', '', [320, 700, 600, 40]);
  assert.equal(writeIn(shot('Claude', 'Claude', el(1, 'tab', 'Code', 'off', [0, 40, 60, 20]), box), 'Claude Code'), null); assert.equal(writeIn(shot('Claude', 'Claude', el(1, 'tab', 'Code', 'on', [0, 40, 60, 20]), box), 'Claude Code')?.id, 2);
  assert.ok(isPlace('Claude', 'Claude Code')); assert.ok(isPlace('\u200eWhatsApp', 'WhatsApp')); assert.ok(isPlace('Terminal', 'Claude Code')); assert.ok(!isPlace('Terminal', 'Claude')); assert.ok(!isPlace('Slack', 'WhatsApp'));
});
test('a terminal only counts while an assistant runs in it', () => {
  const line = '─'.repeat(60), term = (window: string, value: string) => shot('Terminal', window, el(1, 'textarea', '', value, [0, 30, 800, 600], true)), ask = (t: string) => `Welcome\n\n${line}\n❯ ${t}\n${line}\n  ? for shortcuts\n`;
  assert.equal(writeIn(term('site — ✳ Claude Code — 80×24', ask('')), 'Claude Code')?.id, 1); assert.equal(writeIn(term('✳ Claude Code', ask('Try "fix lint errors"')), 'Claude Code')?.id, 1);
  assert.equal(writeIn(term('site — zsh — 80×24', ask('')), 'Claude Code'), null); assert.equal(writeIn(term('claude — zsh', 'maya@mac site % '), 'Claude Code'), null); assert.equal(writeIn(term('Claude Code', ask('half')), 'Claude Code'), null);
  // It ended: the box is still on the screen, with the shell under it.
  assert.equal(writeIn(term('Claude Code', `${ask('')}${'done\n'.repeat(8)}maya@mac % `), 'Claude Code'), null); assert.equal(writeIn(term('vim claude.md', ask('')), 'Claude Code'), null);
  assert.ok(holds(term('Claude Code', ask('fix the login\n  bug')), 'Claude Code', 'fix the login bug')); assert.ok(!holds(term('Claude Code', ask('fix the')), 'Claude Code', 'fix the login bug'));
});
test('the words must still be there, and nothing else', () => {
  const box = (value: string, focused = true) => shot('Slack', '', el(2, 'textarea', '', value, [320, 700, 600, 40], focused));
  assert.ok(holds(box('I’m late'), 'Slack', "I'm late")); assert.ok(!holds(box("I'm late too"), 'Slack', "I'm late")); assert.ok(!holds(box(''), 'Slack', "I'm late"));
  const other = box("I'm late", false); other.elements.push(el(3, 'textfield', 'Search', '', [0, 0, 200, 30], true)); assert.ok(!holds(other, 'Slack', "I'm late"));
  assert.equal(title('(3) Maya - Slack'), title('Maya - Slack')); assert.equal(title('✳ Fix login'), title('· Fix login')); assert.notEqual(title('Room 1'), title('Room 2'));
});
test('whose conversation is in front', () => {
  const box = el(9, 'textarea', '', '', [400, 700, 500, 40]), ok = (app: string, window: string, to: string, ...e: Box[]) => theirs(shot(app, window, ...e, box), to, box);
  assert.ok(ok('Messages', 'Mom', 'mom')); assert.ok(ok('Messages', 'Maya Rao', 'Maya')); assert.ok(ok('Slack', 'Ravi Kumar (DM) - Acme - Slack', 'Ravi')); assert.ok(ok('Discord', '@ravi - Discord', 'Ravi'));
  assert.ok(!ok('Slack', 'Ravi, Maya (DM) - Acme - Slack', 'Ravi')); assert.ok(!ok('Slack', '#maya - Acme - Slack', 'maya')); assert.ok(!ok('Messages', "Maya's birthday", 'Maya')); assert.ok(!ok('Messages', 'Mayank', 'Maya')); assert.ok(!ok('Messages', 'Maya Family Group', 'Maya')); assert.ok(!ok('Messages', 'Ravi', 'Maya'));
  const list = el(1, 'text', 'Maya', '', [60, 60, 100, 18]), header = (n: string) => el(2, 'text', n, '', [380, 50, 120, 20]);
  assert.ok(ok('WhatsApp', 'WhatsApp', 'Maya', list, header('Maya'))); assert.ok(!ok('WhatsApp', 'WhatsApp', 'Maya', list, header('Ravi'))); assert.ok(!ok('WhatsApp', 'WhatsApp', 'Maya', list));
  // Her name further down is something someone wrote.
  assert.ok(!ok('WhatsApp', 'WhatsApp', 'Maya', list, el(3, 'text', 'Maya', '', [420, 400, 60, 18])));
});
