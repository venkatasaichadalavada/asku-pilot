import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Agent, type Computer, type Person, type Rules } from '../../src/core/agent.ts';
import { defaults, readSettings } from '../../src/core/state.ts';
import type { Approval, Provider, Reply, ScreenElement, Snapshot } from '../../src/core/types.ts';

const on: Rules = { askFor: { send: true, delete: true, pay: true, system: true, install: true }, autoSend: true, blockedApps: ['Signal'], pauseAfter: 50 };
const el = (id: number, role: string, name: string, more: Partial<ScreenElement> = {}): ScreenElement => ({ id, role, name, value: '', rect: [id * 10, 100, 40, 20], focused: false, enabled: true, ...more });

/** A pretend chat whose box holds what is typed into it. */
async function go(steps: object[] | Partial<Reply>[], o: { task?: string; rules?: Partial<Rules>; app?: string; window?: string; go?: boolean; left?: string; during?: (s: { app: string; window: string; box: ScreenElement }, a: Agent) => void } = {}) {
  const did: string[] = [], asked: Approval[] = [], shown: { text: string; where: string }[] = [], told: string[] = [];
  const s = { app: o.app ?? 'WhatsApp', window: o.window ?? 'WhatsApp', box: el(2, 'textarea', 'Message to Maya', { value: o.left ?? '', focused: true }) };
  const computer = {
    look: async () => ({ app: s.app, pid: 1, window: s.window, display: [0, 0, 1000, 500], elements: [el(1, 'button', 'Send'), { ...s.box }, el(3, 'button', 'Attach'), el(4, 'button', 'Delete chat'), el(5, 'button', 'Post')] }) as Snapshot,
    at: async () => ({ role: 'button', name: '', secure: false }), point: async () => {}, click: async (c: { element?: number }) => { did.push(`click ${c.element}`); }, drag: async () => {}, scroll: async () => {},
    type: async (t: string) => { s.box.value += t; did.push(`type ${t}`); }, key: async (k: string) => { did.push(`key ${k}`); }, openApp: async (n: string) => n, openUrl: async () => {},
  } as Computer;
  const person: Person = { status: () => {}, saying: () => {}, approve: async (a) => { asked.push(a); return { yes: false, words: '' }; }, soon: async (m) => { shown.push(m); o.during?.(s, agent); return o.go ?? true; }, ask: async () => '', draw: () => {}, remember: () => {}, keepGoing: async () => false };
  const agent = new Agent(computer, person), replies = 'calls' in (steps[0] ?? {}) ? (steps as Partial<Reply>[]).slice() : [{ calls: [{ id: 'c', name: 'act', args: { say: 'Working', steps } }] }];
  const model: Provider = { complete: async (r) => { told.push(JSON.stringify(r.turns.at(-1))); return { text: '', calls: [], usage: { input: 1, output: 1, cached: 0 }, ...(replies.shift() ?? { text: 'Done.' }) }; } };
  const r = await agent.run(o.task ?? 'send hello there to Maya', model, 'gpt-6.1-terra', 'system', { ...on, ...o.rules });
  return { did, asked, shown, told, r };
}
const write = { do: 'type', text: 'Hello there' }, enter = { do: 'key', keys: 'enter' }, press = { do: 'click', id: 1 };

test('off by default, and an odd value stays off', () => { assert.equal(defaults.autoSend, false); assert.equal(readSettings({ autoSend: 'yes' }).autoSend, false); assert.equal(readSettings({ autoSend: true }).autoSend, true); });
test('a simple message is shown and then sent, by Return or by the button', async () => {
  for (const last of [enter, press]) { const x = await go([write, last]); assert.deepEqual(x.shown, [{ text: 'Hello there', where: 'To Maya in WhatsApp' }]); assert.equal(x.asked.length, 0); assert.equal(x.did.length, 2); }
  const x = await go([{ ...write, enter: true }]); assert.equal(x.shown.length, 1); assert.deepEqual(x.did, ['type Hello there', 'key enter']);
});
test('with the setting off it asks, as before', async () => { const x = await go([write, enter], { rules: { autoSend: false } }); assert.equal(x.shown.length, 0); assert.equal(x.asked.length, 1); assert.deepEqual(x.did, ['type Hello there']); });
test('stopping it leaves the draft, ends the task and says so', async () => {
  const x = await go([write, enter], { go: false }); assert.deepEqual(x.did, ['type Hello there']); assert.equal(x.told.length, 1); assert.match(x.r.reply, /didn’t send it.*draft is still there/); assert.equal(x.asked.length, 0);
});
test('another window, another app or other words in the box stop it too', async () => {
  for (const during of [(s: any) => { s.app = 'Notes'; }, (s: any) => { s.window = 'Family'; }, (s: any) => { s.box.value += ' and more'; }]) { const x = await go([write, enter], { during }); assert.deepEqual(x.did, ['type Hello there']); assert.match(x.r.reply, /window changed/); }
  const x = await go([write, enter], { during: (s) => { s.window = '(1) WhatsApp'; } }); assert.equal(x.did.length, 2);   // only a new unread message
});
test('"make it shorter" stops it and reaches the model, and after that he asks', async () => {
  const again = { calls: [{ id: 'd', name: 'act', args: { steps: [enter] } }] };
  const x = await go([{ calls: [{ id: 'c', name: 'act', args: { steps: [write, enter] } }] }, again], { go: false, during: (_s, a) => a.add('make it shorter') });
  assert.match(x.told[1]!, /make it shorter/); assert.equal(x.shown.length, 1); assert.equal(x.asked.length, 1); assert.deepEqual(x.did, ['type Hello there']);
});
test('what is not simple still asks', async () => {
  const asks = async (steps: object[], o: Parameters<typeof go>[1] = {}) => { const x = await go(steps, o); assert.equal(x.shown.length, 0, JSON.stringify([steps, o])); assert.equal(x.asked.length, 1, JSON.stringify([steps, o])); };
  await asks([{ do: 'type', text: 'Hi Maya, hope you are well' }, enter]);
  await asks([write, enter], { left: 'Old draft. ' });                       // words that were there already would go along
  await asks([write, { do: 'click', id: 3 }, press]);                         // something may have been attached
  await asks([write, { do: 'key', keys: 'cmd+v' }, press]);                   // or pasted
  await asks([write, { do: 'click', id: 5 }]);                                // Post is not Send
  await asks([press]);                                                        // nothing was typed by him
  await asks([{ do: 'click', id: 2 }, write, { do: 'click', id: 4 }]);        // deleting never goes by itself
  await asks([write, press], { app: 'Mail', window: 'New Message' });
  await asks([write, enter], { rules: { instructions: 'Always ask before you send a message.' } });
});
test('blocked apps and their own rules still win', async () => {
  let x = await go([write, enter], { app: 'Signal', window: 'Signal' }); assert.deepEqual([x.did, x.shown, x.asked], [[], [], []]);
  x = await go([write, enter], { rules: { instructions: 'Never use WhatsApp.' } }); assert.deepEqual([x.did, x.shown], [[], []]);
});
test('the model’s own question goes the same way, for that text only', async () => {
  const act = (...steps: object[]) => ({ calls: [{ id: 'a', name: 'act', args: { steps } }] }), ask = (kind: string) => ({ calls: [{ id: 'q', name: 'ask_approval', args: { kind, title: 'Send?', preview: 'Something else' } }] });
  let x = await go([act(write), ask('send'), act(press)]); assert.deepEqual(x.shown.map((m) => m.text), ['Hello there']); assert.equal(x.asked.length, 0); assert.deepEqual(x.did, ['type Hello there', 'click 1']);
  x = await go([act(write), ask('send'), act({ do: 'type', text: ' darling' }, press)]); assert.equal(x.shown.length, 1); assert.equal(x.asked.length, 1); assert.ok(!x.did.includes('click 1'));
  for (const kind of ['delete', 'pay', 'install', 'system']) { x = await go([act(write), ask(kind)]); assert.equal(x.shown.length, 0); assert.equal(x.asked.length, 1); }
  x = await go([act(write), ask('send'), act(press)], { go: false }); assert.deepEqual(x.did, ['type Hello there']); assert.match(x.r.reply, /didn’t send/);
});
test('an assistant in a terminal waits as well, and a shell is left as it was', async () => {
  const task = 'ask Claude Code to fix the login page', fix = { do: 'type', text: 'Fix the login page' }, window = 'app — ✳ Claude Code — claude — 80×24';
  let x = await go([fix, enter], { task, app: 'Terminal', window }); assert.equal(x.shown.length, 1); assert.equal(x.did.length, 2);
  x = await go([{ do: 'type', text: 'Fix the login page and rewrite all the tests' }, enter], { task, app: 'Terminal', window }); assert.equal(x.shown.length, 0); assert.equal(x.asked.length, 1);
  x = await go([fix, enter], { task, app: 'Terminal', window: 'app — -zsh — 80×24' }); assert.equal(x.shown.length, 0);
});
test('auto mode: what is not simple goes after two seconds as well, and deleting still asks', async () => {
  const auto = { rules: { autoAll: true } };
  let x = await go([{ do: 'type', text: 'Hi Maya, hope you are well' }, enter], auto); assert.equal(x.shown.length, 1); assert.equal(x.asked.length, 0); assert.equal(x.did.length, 2);
  x = await go([write, press], { ...auto, app: 'Mail', window: 'New Message' }); assert.equal(x.shown.length, 1); assert.equal(x.asked.length, 0);
  x = await go([write, { do: 'click', id: 5 }], auto); assert.equal(x.shown.length, 1, 'a post goes the same way'); assert.equal(x.asked.length, 0);
  x = await go([{ do: 'click', id: 2 }, write, { do: 'click', id: 4 }], auto); assert.equal(x.asked.length, 1, 'deleting never goes by itself');
  x = await go([write, enter], { ...auto, go: false }); assert.deepEqual(x.did, ['type Hello there']); assert.match(x.r.reply, /didn’t send it/);
  x = await go([write, enter], { rules: { autoAll: true, instructions: 'Always ask before you send a message.' } }); assert.equal(x.shown.length, 0); assert.equal(x.asked.length, 1);
  assert.equal(defaults.auto, false); assert.equal(readSettings({ auto: true }).auto, true); assert.equal(readSettings({ auto: 'yes' }).auto, false);
});
