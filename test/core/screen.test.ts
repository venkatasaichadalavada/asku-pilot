import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Space, describe, findByName } from '../../src/core/screen.ts';
import { readSteps } from '../../src/core/tools.ts';
import { textCalls } from '../../src/core/providers/text-tools.ts';
import { tools } from '../../src/core/tools.ts';
import type { ScreenElement, Snapshot } from '../../src/core/types.ts';

const shot: Snapshot = { app: 'Notes', pid: 1, window: 'Trip', display: [1512, 0, 1920, 1080], image: { jpeg: '', w: 1280, h: 720 }, elements: [
  { id: 4, role: 'button', name: 'New Note', value: '', rect: [1612, 40, 40, 20], focused: false, enabled: true },
  { id: 5, role: 'text', name: 'New Note', value: '', rect: [1612, 40, 40, 20], focused: false, enabled: true },
  { id: 6, role: 'textarea', name: '', value: 'Pack\nbags', rect: [2000, 200, 400, 300], focused: true, enabled: false },
] };

test('points go to the right place on a second display, in pixels and on the 0 to 1000 grid', () => {
  assert.deepEqual(new Space(shot, 'pixels').toScreen(640, 360), [2472, 540]); assert.deepEqual(new Space(shot, 'thousand').toScreen(500, 500), [2472, 540]);
  assert.deepEqual(new Space(shot, 'pixels').toModel(2472, 540), [640, 360]); assert.deepEqual(new Space(shot, 'pixels').toScreen(9999, -5), [3431, 0]);
});
test('the screen as text', () => {
  const t = describe(shot, new Space(shot, 'pixels'));
  assert.match(t, /4 button "New Note" @80,33/); assert.ok(!t.includes('5 text')); assert.match(t, /6 textarea = "Pack bags" @459,233 focused disabled/);
});
test('controls are found by their words', () => {
  const list = ['Save As…', 'Save', 'Autosave'].map((name, id): ScreenElement => ({ id, role: 'menuitem', name, value: '', rect: [0, 0, 1, 1], focused: false, enabled: true }));
  assert.equal(findByName(list, 'save')?.id, 1); assert.equal(findByName(list, 'Save as')?.id, 0); assert.equal(findByName(list, 'print'), undefined);
});
test('steps are read leniently', () => {
  assert.deepEqual(readSteps({ steps: '[{"action":"tap","element":"7"}]' }).steps, [{ do: 'click', id: 7 }]);
  assert.deepEqual(readSteps({ do: 'hotkey', key: 'cmd+n' }).steps, [{ do: 'key', keys: 'cmd+n' }]);
  assert.match(readSteps({ steps: [{ do: 'click' }] }).problem!, /needs id/); assert.match(readSteps({}).problem!, /steps is missing/);
  assert.match(readSteps({ steps: [{ do: 'dance' }] }).problem!, /not something you can do/);
});
test('calls written as text are found', () => {
  const r = textCalls('Opening it.\n```json\n{"tool":"act","args":{"say":"Open {x}","steps":[{"do":"open_app","name":"Notes"}]}}\n```', tools);
  assert.equal(r.text, 'Opening it.'); assert.equal(r.calls[0]!.name, 'act'); assert.equal((r.calls[0]!.args.steps as unknown[]).length, 1);
  assert.equal(textCalls('Use {braces} freely', tools).calls.length, 0);
  assert.equal(textCalls('<tool_call>\n{"name":"draw","arguments":{"marks":[]}}\n</tool_call>', tools).calls[0]!.name, 'draw');
});
