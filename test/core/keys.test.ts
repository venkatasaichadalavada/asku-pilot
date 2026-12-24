import test from 'node:test';
import assert from 'node:assert/strict';
import { enters, escStep, shortcutOf, walk } from '../../src/core/keys.ts';

test('Enter sends, but not the Enter that picks a word in an input method', () => {
  assert.equal(enters({ key: 'Enter' }), true);
  assert.equal(enters({ key: 'Enter', isComposing: true }), false);
  assert.equal(enters({ key: 'Enter', keyCode: 229 }), false);
  assert.equal(enters({ key: 'a' }), false);
});

test('Esc undoes the nearest thing first', () => {
  const at = { mode: 'type' as const, naming: false, draft: '', open: false };
  assert.equal(escStep({ ...at, mode: 'soon', draft: 'hello', open: true }), 'unsend');
  assert.equal(escStep({ ...at, mode: 'reply', naming: true, draft: 'x' }), 'unname');
  assert.equal(escStep({ ...at, draft: 'open my email' }), 'clear');
  assert.equal(escStep({ ...at, mode: 'work', open: true }), 'shut');
  for (const mode of ['type', 'reply', 'problem'] as const) assert.equal(escStep({ ...at, mode }), 'close');
});

test('Esc never answers a question, an approval or a running task by itself', () => {
  for (const mode of ['approve', 'ask', 'more', 'paused', 'work', 'rest'] as const) assert.equal(escStep({ mode, naming: false, draft: '', open: false }), 'none');
});

test('Up and down walk through earlier requests and stop at both ends', () => {
  assert.equal(walk(-1, 3, true), 0);
  assert.equal(walk(2, 3, true), 2);
  assert.equal(walk(0, 3, false), -1);
  assert.equal(walk(-1, 3, false), -1);
});

test('A shortcut needs Control, Option or Command, unless it is a function key', () => {
  assert.equal(shortcutOf({ key: 'Control', code: 'ControlLeft', ctrlKey: true }), '');
  assert.equal(shortcutOf({ key: ' ', code: 'Space', ctrlKey: true }), 'Control+Space');
  assert.equal(shortcutOf({ key: ' ', code: 'Space', ctrlKey: true, shiftKey: true }), 'Control+Shift+Space');
  assert.equal(shortcutOf({ key: 'å', code: 'KeyA', altKey: true, metaKey: true }), 'Alt+Command+A');
  assert.equal(shortcutOf({ key: '1', code: 'Digit1', metaKey: true }), 'Command+1');
  assert.equal(shortcutOf({ key: 'F5', code: 'F5' }), 'F5');
  assert.equal(shortcutOf({ key: 'F12', code: 'F12', shiftKey: true }), 'Shift+F12');
});

test('Keys that would get in the way of typing are refused', () => {
  assert.equal(shortcutOf({ key: 'a', code: 'KeyA' }), 'no');
  assert.equal(shortcutOf({ key: 'A', code: 'KeyA', shiftKey: true }), 'no');
  assert.equal(shortcutOf({ key: ' ', code: 'Space' }), 'no');
  assert.equal(shortcutOf({ key: 'Enter', code: 'Enter', ctrlKey: true }), 'no');
  assert.equal(shortcutOf({ key: 'ArrowUp', code: 'ArrowUp', metaKey: true }), 'no');
});
