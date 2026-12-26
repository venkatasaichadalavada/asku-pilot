import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { Agent, type Computer, type Person, type Rules } from '../../src/core/agent.ts';
import { about, changes, claimsSent, dodges, holds, sameWord, strayWords, suspect, underway } from '../../src/core/proof.ts';
import { parseArgs } from '../../src/core/providers/http.ts';
import { oneAct, textCalls } from '../../src/core/providers/text-tools.ts';
import { smallTools } from '../../src/core/small.ts';
import { readSteps } from '../../src/core/tools.ts';
import type { Provider, Reply, Request, ScreenElement, Snapshot } from '../../src/core/types.ts';

const el = (id: number, role: string, name: string, more: Partial<ScreenElement> = {}): ScreenElement => ({ id, role, name, value: '', rect: [10, id * 22, 300, 20], focused: false, enabled: true, ...more });
const little: Rules = { askFor: { send: true, delete: true, pay: true, system: true, install: true }, blockedApps: [], pauseAfter: 50, small: true };
type Screen = { app: string; window: string; elements: ScreenElement[] };

/** The agent numbers the controls in the order it first sees them: what comes after the fourteen of `home` starts at 15. */
/** A pretend computer. `then` says what a step does to the screen, at once or after a while. */
function setup(first: Partial<Screen>, then: (did: string, s: Screen) => void = () => {}, looked?: (n: number, s: Screen) => void) {
  const did: string[] = [], said: string[] = [], state: Screen = { app: 'Google Chrome', window: 'Window', elements: [], ...first }; let looks = 0;
  const act = (d: string) => { did.push(d); then(d, state); };
  const computer = {
    look: async () => { looked?.(++looks, state); return { ...state, pid: 1, display: [0, 0, 1000, 1000], elements: [...state.elements] } as Snapshot; },
    at: async () => ({ role: 'other', name: '', secure: false }), point: async () => {}, drag: async () => {},
    click: async (c: { element?: number }) => act(`click ${c.element}`), scroll: async () => act('scroll'),
    type: async (t: string, e?: number) => act(`type ${t}${e === undefined ? '' : ` in ${e}`}`), key: async (k: string) => act(`key ${k}`),
    openApp: async (n: string) => { act(`open ${n}`); return n; }, openUrl: async (u: string) => act(`url ${u}`),
  } as unknown as Computer;
  const person = { status: () => {}, saying: (t: string) => { said.push(t); }, approve: async () => ({ yes: true, words: '' }), ask: async () => 'the first', draw: () => {}, remember: () => {}, keepGoing: async () => false } as unknown as Person;
  return { agent: new Agent(computer, person), did, said, state };
}
const act = (say: string, done: boolean | string, ...steps: object[]): Partial<Reply> => ({ calls: [{ id: `c${Math.random()}`, name: 'act', args: { say, done, steps } }] });
async function go(s: ReturnType<typeof setup>, task: string, ...replies: (Partial<Reply> | (() => Partial<Reply>))[]) {
  const seen: Request[] = [], t = Date.now();
  const provider: Provider = { complete: async (r) => { seen.push(structuredClone({ ...r, signal: undefined, onText: undefined })); const n = replies[seen.length - 1] ?? { text: 'I can’t do more here.' }, x = typeof n === 'function' ? n() : n; if (x.text) r.onText?.(x.text); return { text: '', calls: [], usage: { input: 1, output: 1, cached: 0 }, ...x }; } };
  const r = await s.agent.run(task, provider, 'local', 'system', little);
  return { reply: r.reply, rounds: seen.length, ms: Date.now() - t, sent: (i: number) => JSON.stringify(seen[i]?.turns.at(-1) ?? '') };
}
const home = (...more: ScreenElement[]) => [...['Home', 'Shorts', 'Subscriptions', 'You', 'Guide', 'Create', 'Notifications'].map((n, i) => el(i + 1, 'button', n)), el(8, 'textfield', 'Search'), ...['Cooking pasta at home with Ana', 'Ten minute yoga for beginners', 'Building a boat from scratch', 'City walk in the rain', 'Best phones this winter', 'Cricket highlights day two'].map((n, i) => el(i + 9, 'link', n)), ...more];
const tube = 'YouTube', failed = /^\*\*That didn’t work\.\*\* /;

// Side by side, because every step that fails is waited for.
describe('what a small model says is checked', { concurrency: 12 }, () => {
// The owner's own cases.
test('"Open Avengers": pressing something else on YouTube is stopped, and the search counts', async () => {
  const s = setup({ window: tube, elements: home() }, (d, x) => { if (d.startsWith('url')) x.window = 'avengers - YouTube'; });
  const r = await go(s, 'Open Avengers', act('Opened Avengers trailer', true, { do: 'click', id: 9 }), act('Searching', true, { do: 'open_url', text: 'https://www.youtube.com/results?search_query=avengers' }));
  assert.deepEqual(s.did, ['url https://www.youtube.com/results?search_query=avengers']); assert.match(r.reply, /avengers - YouTube” is open/); assert.match(r.sent(1), /nothing listed on this page fits/);
});
test('"Open Avengers": the video that fits is taken instead of a random one', async () => {
  const s = setup({ window: tube, elements: home(el(20, 'button', 'More actions for Avengers'), el(21, 'link', 'Marvel Studios’ Avengers: Doomsday | Official Trailer')) }, (d, x) => { if (d === 'click 21') x.window = 'Avengers: Doomsday | Official Trailer - YouTube'; });
  const r = await go(s, 'Open Avengers', act('Opened Avengers trailer', true, { do: 'click', id: 9 }));
  assert.deepEqual(s.did, ['click 21']); assert.equal(r.reply, '**“Avengers: Doomsday | Official Trailer - YouTube” is open.**'); assert.equal(r.rounds, 1); assert.ok(r.ms < 700, `${r.ms}`);
});
test('"Press full screen" with nothing happening is never called full screen', async () => {
  for (const task of ['Press full screen', 'You can open the full screen of the trailer']) {
    const s = setup({ window: tube, elements: [el(1, 'button', 'Full screen (f)'), el(2, 'button', 'Play (k)')] }), step = act('Entered full screen', true, { do: 'click', id: 1 }), r = await go(s, task, step, step);
    assert.match(r.reply, failed, task); assert.match(r.reply, /“Full screen \(f\)”, but nothing changed/); assert.equal(r.rounds, 2); assert.ok(!s.said.join().includes('Entered'));
  }
});
test('full screen is proven by its exit button, by the picture filling the screen, or by the bar going away', async () => {
  const bar = el(5, 'textfield', 'Address and search bar'), list = [bar, el(1, 'button', 'Full screen'), el(2, 'button', 'Play')];
  for (const after of [[bar, el(1, 'button', 'Exit full screen'), el(2, 'button', 'Play')], [bar, el(2, 'image', 'Player', { rect: [0, 0, 1000, 1000] })], [el(1, 'button', 'Play'), el(2, 'button', 'Mute')]]) {
    const r = await go(setup({ elements: list }, (_d, x) => { x.elements = after; }), 'make it full screen', act('x', true, { do: 'click', id: 2 }));
    assert.equal(r.reply, '**It’s in full screen.**'); assert.equal(r.rounds, 1);
  }
});
test('a page full of videos without a full screen button: nothing is pressed', async () => {
  const s = setup({ window: tube, elements: home() }), r = await go(s, 'Press full screen', act('Entered full screen', true, { do: 'click', id: 9 }), act('Entered full screen', true, { do: 'click', id: 10 }), { text: 'Entered full screen.' });
  assert.deepEqual(s.did, []); assert.match(r.reply, /^\*\*I couldn’t do that\.\*\* I don’t see a full screen button/); assert.ok(r.rounds <= 3);
});
test('leaving full screen has to leave it', async () => {
  const s = setup({ elements: [el(1, 'button', 'Exit full screen'), el(2, 'button', 'Play')] }, (_d, x) => { x.elements = [el(1, 'button', 'Full screen'), el(2, 'button', 'Play')]; });
  assert.equal((await go(s, 'exit full screen', act('x', true, { do: 'click', id: 1 }))).reply, '**Out of full screen.**');
});

// Waiting, and pages with a life of their own.
test('a slow page is waited for, and a good one ends at once', async () => {
  const s = setup({ window: tube, elements: home(el(21, 'link', 'Avengers trailer')) }, (_d, x) => { setTimeout(() => { x.window = 'Avengers trailer - YouTube'; }, 900); }), r = await go(s, 'play avengers', act('x', true, { do: 'click', id: 15 }));
  assert.match(r.reply, /Avengers trailer - YouTube” is open/); assert.equal(r.rounds, 1);
});
test('a very slow page that comes up while the model thinks again is not pressed twice', async () => {
  const s = setup({ window: tube, elements: home(el(21, 'link', 'Avengers trailer')) }), r = await go(s, 'play avengers', act('x', true, { do: 'click', id: 15 }), () => { s.state.window = 'Avengers trailer - YouTube'; return act('x', true, { do: 'click', id: 15 }); });
  assert.deepEqual(s.did, ['click 21']); assert.match(r.reply, /is open/);
});
test('a page that changes by itself proves nothing', async () => {
  let n = 0; const s = setup({ elements: [el(1, 'button', 'Export'), el(2, 'text', 'Story 0'), el(3, 'text', '10:01:02')] }, undefined, (_n, x) => { x.elements = [x.elements[0]!, el(2, 'text', `Story ${++n}`), el(3, 'text', `10:01:${10 + n}`)]; });
  const r = await go(s, 'press export', act('Exported', true, { do: 'click', id: 1 }), act('Exported', true, { do: 'click', id: 1 }));
  assert.match(r.reply, failed); assert.match(r.reply, /nothing changed/);
});
test('a carousel does not open a film', async () => {
  let n = 0; const s = setup({ window: tube, elements: home(el(21, 'link', 'Avengers trailer')) }, undefined, (_n, x) => { x.elements = home(el(21, 'link', 'Avengers trailer'), el(30, 'link', `Advert ${++n}`)); });
  const step = act('Opened it', true, { do: 'click', id: 15 }); assert.match((await go(s, 'open avengers', step, step)).reply, failed);
});
test('clocks are not changes', () => { const l = (t: string) => ({ app: 'a', window: 'w', display: [0, 0, 9, 9] as [number, number, number, number], elements: [el(1, 'text', t), el(2, 'slider', 'Seek', { value: t })] }); assert.equal(changes(l('0:34 / 2:30'), l('0:35 / 2:30')).came.length, 0); assert.equal(changes(l('Saved'), l('Not saved')).came.length, 1); });

// The second try.
test('nothing changed: the model hears it plainly, and its second try can work', async () => {
  const s = setup({ elements: [el(1, 'button', 'Export'), el(2, 'button', 'Export as PDF')] }, (d, x) => { if (d === 'click 2') x.elements = [...x.elements, el(3, 'button', 'Choose a place')]; });
  const r = await go(s, 'export it', act('Exported', true, { do: 'click', id: 1 }), act('Exported', true, { do: 'click', id: 2 }));
  assert.equal(r.reply, '**Pressed “Export as PDF”.**'); assert.match(r.sent(1), /You pressed “Export”, but nothing changed.*They asked: \\"export it\\".*The screen now/s); assert.equal(r.rounds, 2);
});
test('never more than two extra rounds', async () => {
  const s = setup({ elements: [el(1, 'button', 'Export'), el(2, 'button', 'Other')] }), more = act('x', false, { do: 'click', id: 2 }), r = await go(s, 'export it', act('x', true, { do: 'click', id: 1 }), more, more, more, more);
  assert.equal(r.rounds, 3); assert.match(r.reply, failed);
});
test('a claim in words after a step that did nothing is held back, an honest answer is not', async () => {
  const list = { window: tube, elements: home(el(21, 'link', 'Avengers trailer')) }, press = act('x', false, { do: 'click', id: 15 }), s = setup(list), r = await go(s, 'open avengers', press, { text: 'Opened Avengers trailer.' }, { text: 'Opened Avengers trailer.' });
  assert.match(r.reply, failed); assert.ok(!s.said.includes('Opened Avengers trailer.'));
  assert.equal((await go(setup(list), 'open avengers', act('x', true, { do: 'click', id: 15 }), { text: 'I can’t open it, the page does not react.' })).reply, 'I can’t open it, the page does not react.');
});
test('the wrong thing opened: said so, and tried once more', async () => {
  const s = setup({ window: tube, elements: [el(1, 'link', 'Cooking pasta'), el(2, 'link', 'Yoga')] }, (d, x) => { x.window = d === 'click 1' ? 'Cooking pasta - YouTube' : 'Yoga for all - YouTube'; });
  const r = await go(s, 'open avengers', act('Opened Avengers', true, { do: 'click', id: 1 }), act('Opened Avengers', true, { do: 'click', id: 2 }));
  assert.equal(r.reply, '**That didn’t work.** I pressed “Yoga”, but “Yoga for all - YouTube” opened.'); assert.match(r.sent(1), /“Cooking pasta - YouTube” opened/);
});
test('sending is not tried a second time, however still the screen is', async () => {
  const s = setup({ app: 'Slack', elements: [el(1, 'button', 'Send'), el(2, 'textarea', 'Message')] }), r = await go(s, 'send it to Maya', act('Sent it', true, { do: 'click', id: 1 }));
  assert.deepEqual(s.did, ['click 1']); assert.equal(r.rounds, 1); assert.match(r.reply, /please check/);
});

// Fields, boxes and buttons.
const writes = (value: (t: string) => string, role = 'textfield', name = 'Phone') => setup({ app: 'Safari', elements: [el(1, role, name), el(2, 'button', 'Next')] }, (d, x) => { const t = /^type (.*?)(?: in \d+)?$/.exec(d); if (t) x.elements = [{ ...x.elements[0]!, value: value(t[1]!) }, x.elements[1]!]; });
test('typed text is read back from the field, also when the field writes it its own way', async () => {
  const r = await go(writes((t) => t, 'textfield', 'Title'), 'write hello in the title', act('x', true, { do: 'type', id: 1, text: 'hello' })); assert.equal(r.reply, '**“Title” now says “hello”.**'); assert.ok(r.ms < 500);
  assert.equal((await go(writes(() => '(860) 555-0100'), 'put 8605550100 in the phone field', act('x', true, { do: 'type', id: 1, text: '8605550100' }))).reply, '**“Phone” now says “(860) 555-0100”.**');
  for (const [v, t] of [['$1,200.00', '1200'], ['12/24/2026', '2026-12-24'], ['24 December 2026', 'Dec 24, 2026'], ['4,000', '4000'], ['HELLO THERE', 'hello there'], ['+1 860-555-0100', '860 555 0100'], ['Buy milk\nand eggs', 'buy milk and eggs']] as const) assert.ok(holds(v, t), `${v} / ${t}`);
  for (const [v, t] of [['', 'hello'], ['Name', 'hello'], ['15', '27'], ['Hall 12', 'Room 12'], ['5', '55']] as const) assert.ok(!holds(v, t), `${v} / ${t}`);
});
test('a field that stays empty is not filled in', async () => {
  const step = act('Filled the title', true, { do: 'type', id: 1, text: 'hello' }), r = await go(writes(() => '', 'textfield', 'Title'), 'write hello in the title', step, step);
  assert.equal(r.reply, '**That didn’t work.** I typed “hello”, but “Title” is still empty.');
});
test('a field that says something else is reported as it is', async () => {
  assert.equal((await go(writes(() => 'India', 'textfield', 'Country'), 'write Bharat as the country', act('x', true, { do: 'type', id: 1, text: 'Bharat' }))).reply, '**“Country” now says “India”.**');
});
test('an app that does not say what is written: no claim, and no failure', async () => {
  const s = setup({ app: 'Notes', elements: [el(1, 'textarea', 'Note'), el(2, 'button', 'New'), el(3, 'button', 'Share')] }), r = await go(s, 'write buy milk', act('Wrote it', true, { do: 'type', id: 1, text: 'buy milk' }));
  assert.match(r.reply, /Typed “buy milk”.*can’t read it back/); assert.equal(r.rounds, 1);
});
test('words written but the form not sent off', async () => {
  const s = writes((t) => t, 'textfield', 'City'), step = act('Went on', true, { do: 'type', id: 1, text: 'Dallas' }, { do: 'click', id: 2 }); assert.match((await go(s, 'enter Dallas as the city and go on', step, step)).reply, failed);
});
test('a checkbox is what it shows', async () => {
  const box = (value: string) => [el(1, 'checkbox', 'Newsletter', { value }), el(2, 'button', 'OK'), el(3, 'button', 'Help')], step = act('Turned on', true, { do: 'click', id: 1 });
  assert.equal((await go(setup({ elements: box('off') }, (_d, x) => { x.elements = box('on'); }), 'tick the newsletter box', step)).reply, '**“Newsletter” is on.**');
  assert.match((await go(setup({ elements: box('off') }), 'tick the newsletter box', step, step)).reply, /it didn’t change/);
});
test('copying and volume change nothing you can see, and are not failures', async () => {
  const list = [el(1, 'button', 'Copy link'), el(2, 'button', 'Reply'), el(3, 'text', 'Hello')];
  for (const [task, step, reply] of [['copy the link', { do: 'click', id: 1 }, '**Pressed “Copy link”.**'], ['copy that line of text', { do: 'key', keys: 'cmd+c' }, '**Copied it.**'], ['make it a lot louder than now', { do: 'key', keys: 'volumeup' }, '**Turned the volume up.**']] as const) {
    const r = await go(setup({ elements: list }), task, act('Did it', true, step)); assert.equal(r.reply, reply); assert.equal(r.rounds, 1); assert.ok(r.ms < 700, `${task} ${r.ms}`);
  }
});
test('an app that lists nothing: honest about it, no second try', async () => {
  const r = await go(setup({ app: 'Chess', elements: [] }), 'press the middle', act('Pressed it', true, { do: 'click', x: 500, y: 500 })); assert.match(r.reply, /can’t see from here/); assert.equal(r.rounds, 1);
});

// Apps and addresses.
test('an app is open when it is in front', async () => {
  assert.equal((await go(setup({}, (_d, x) => { x.app = 'Calculator'; x.window = 'Calculator'; }), 'open the calculator', act('x', true, { do: 'open_app', name: 'Calculator' }))).reply, '**Calculator is open.**');
  const step = act('Opened it', true, { do: 'open_app', name: 'Calculator' }); assert.match((await go(setup({ window: 'Mail list' }), 'open the calculator', step, step)).reply, /Google Chrome is still in front/);
});
test('an address that ends on an error page is not open', async () => {
  const step = act('Opened it', true, { do: 'open_url', text: 'https://shop.test/lamps' }); assert.match((await go(setup({ elements: home() }, (_d, x) => { x.window = '404 Not Found'; }), 'open the lamps page', step, step)).reply, /the page says “404 Not Found”/);
});
test('helpful steps on the way are left alone', async () => {
  const s = setup({ window: 'Editor', app: 'Pages', elements: home(el(20, 'button', 'More')) }, (d, x) => { x.elements = d === 'click 20' ? [el(21, 'menuitem', 'Rename'), el(1, 'button', 'Home')] : [el(22, 'textfield', 'New name'), el(1, 'button', 'Home')]; });
  assert.equal((await go(s, 'rename this document', act('x', false, { do: 'click', id: 15 }), act('x', true, { do: 'click', id: 16 }))).reply, '**Pressed “Rename”.**'); assert.deepEqual(s.did, ['click 20', 'click 21']);
});
test('settings by another name are not a wrong thing', async () => {
  const s = setup({ elements: home(el(20, 'button', 'Shopping basket')) }, (_d, x) => { x.window = 'Your basket'; x.elements = [el(1, 'button', 'Check out')]; }), r = await go(s, 'open my cart', act('x', true, { do: 'click', id: 15 })); assert.match(r.reply, /Your basket” is open/); assert.equal(r.rounds, 1);
});
test('a name in another alphabet is not called wrong', async () => {
  const s = setup({ window: tube, elements: home(el(20, 'link', 'బాహుబలి ట్రైలర్')) }, (_d, x) => { x.window = 'బాహుబలి ట్రైలర్'; }); assert.match((await go(s, 'open bahubali', act('x', true, { do: 'click', id: 15 }))).reply, /బాహుబలి/); assert.deepEqual(s.did, ['click 20']);
});
test('questions and bigger models are as before', async () => {
  const s = setup({ elements: [el(1, 'button', 'Export')] }), p: Provider = { complete: async (r) => ({ text: r.turns.length > 1 ? 'Opened it.' : '', calls: r.turns.length > 1 ? [] : [{ id: 'a', name: 'act', args: { say: 'x', steps: [{ do: 'click', id: 1 }] } }], usage: { input: 1, output: 1, cached: 0 } }) };
  assert.equal((await s.agent.run('open it', p, 'gpt-6.1-terra', 'system', { ...little, small: false })).reply, 'Opened it.');
});

test('which words the request is about, and which are the same', () => {
  for (const [t, w] of [['Open Avengers', 'avengers'], ['can you play the Avengers trailer on YouTube', 'avengers'], ['open the trailer', 'trailer'], ['open the first video', ''], ['open youtube', 'youtube']] as const) assert.equal(about(t).join(' '), w, t);
  for (const [a, b] of [['avenger', 'avengers'], ['choudhary', 'chowdary'], ['doomsday', 'domsday']] as const) assert.ok(sameWord(a, b), a); for (const [a, b] of [['save', 'send'], ['2025', '2026'], ['cart', 'card'], ['pasta', 'yoga']] as const) assert.ok(!sameWord(a, b), a);
  assert.equal(underway('Opened Avengers trailer'), 'Opening Avengers trailer'); assert.equal(underway('Opening it'), 'Opening it');
});

// How small models write their calls.
test('calls written as text, in many ways, are read', () => {
  const steps = [{ do: 'click', id: 3 }], ways = [
    'act {"say":"Go","done":true,"steps":[{"do":"click","id":3}]}', '```json\n{"name":"act","parameters":{"say":"Go","done":true,"steps":[{"do":"click","id":3}]}}\n```', '{"say":"Go","done":true,"steps":[{"do":"click","id":3}]}',
    '{"act":{"say":"Go","done":true,"steps":[{"do":"click","id":3}]}}', '<|tool_call>call:act{say:<|"|>Go<|"|>,done:true,steps:[{do:<|"|>click<|"|>,id:3}]}<tool_call|>', '<start_function_call>call:act{say:<escape>Go<escape>,done:true,steps:[{do:<escape>click<escape>,id:3}]}<end_function_call>',
    '```tool_code\nact(say="Go", done=True, steps=[{"do": "click", "id": 3}])\n```', "[act(say='Go', done=True, steps=[{'do': 'click', 'id': 3}])]", '{"name":"functions.act","arguments":"{\\"say\\":\\"Go\\",\\"done\\":true,\\"steps\\":[{\\"do\\":\\"click\\",\\"id\\":3}]}"}', '{"say":"Go","done":true,"steps":[{"do":"click","id":3,},]}',
  ];
  for (const w of ways) { const r = textCalls(w, smallTools); assert.equal(r.calls.length, 1, w); assert.equal(r.calls[0]!.name, 'act', w); assert.deepEqual(r.calls[0]!.args, { say: 'Go', done: true, steps }, w); assert.ok(!/act|\{/.test(r.text), `${w} -> ${r.text}`); }
  assert.deepEqual(textCalls('{"do":"click","id":3}', smallTools).calls.map((c) => c.args), [{ do: 'click', id: 3 }]); assert.deepEqual(readSteps({ do: 'click', id: 3 }).steps, steps);
  for (const plain of ['The act (part one) is over.', 'Set x = {1, 2} in the text.', 'It costs {a lot}.', '{"name":"Maya","age":3}']) assert.deepEqual(textCalls(plain, smallTools), { text: plain, calls: [] });
});
test('texts inside a call stay exactly as they are', () => {
  const t = 'He said: "True, a:b, {x}", don\'t = stop'; assert.equal((textCalls(`act(say="x", steps=[{'do': 'type', 'text': ${JSON.stringify(t)}}])`, smallTools).calls[0]!.args as any).steps[0].text, t);
  assert.equal((parseArgs(`{say:"a", steps:[{"do":"type","text":${JSON.stringify(t)}},]}`) as any).steps[0].text, t);
});
test('two acts become one, the same one twice stays one', () => {
  const a = '{"say":"A","done":true,"steps":[{"do":"click","id":1}]}', b = '{"say":"B","done":false,"steps":[{"do":"click","id":2}]}';
  assert.deepEqual(parseArgs(a + b), { say: 'A', done: false, steps: [{ do: 'click', id: 1 }, { do: 'click', id: 2 }] }); assert.deepEqual(parseArgs(`${a}\n${a}`), JSON.parse(a)); assert.deepEqual(parseArgs('nonsense'), { _unreadable: 'nonsense' });
  assert.equal(oneAct(textCalls(`${a}\n${b}`, smallTools).calls).length, 1); const other = [{ id: '1', name: 'act', args: JSON.parse(a) }, { id: '2', name: 'draw', args: {} }]; assert.equal(oneAct(other).length, 2);
});
test('numbers as text, names where numbers belong, and "done" as a word', async () => {
  for (const id of ['12', '#12', 'id 12', '[12]', 12]) assert.equal(readSteps({ steps: [{ do: 'click', id }] }).steps[0]!.id, 12, String(id));
  assert.deepEqual(readSteps({ steps: [{ do: 'click', id: 'Save' }] }).steps, [{ do: 'click', name: 'Save' }]); assert.deepEqual(readSteps({ steps: [{ do: 'type', id: 1, text: 42 }] }).steps, [{ do: 'type', id: 1, text: '42' }]);
  const s = setup({ elements: [el(1, 'button', 'Export')] }, (_d, x) => { x.elements = [el(2, 'button', 'Done')]; }); assert.equal((await go(s, 'export it', act('x', 'true', { do: 'click', id: '1' }))).rounds, 1);
});

// Measured on real models: messages, shops and plain questions.
const chat = (...more: ScreenElement[]) => ({ app: 'WhatsApp', window: 'WhatsApp', elements: [el(1, 'textfield', 'Search'), el(2, 'row', 'Mom'), el(3, 'row', 'Ravi'), ...more] });
const writing = (d: string, x: Screen) => { const t = /^type (.*) in (\d+)$/.exec(d); if (d === 'click 2') x.elements = [...x.elements.slice(0, 3), el(4, 'textarea', 'Type a message')]; else if (t) x.elements = x.elements.map((e) => (e.id === Number(t[2]) ? { ...e, value: t[1]! } : e)); else if (d === 'key enter') x.elements = [...x.elements.slice(0, 3), { ...x.elements[3]!, value: '' }, el(5, 'text', 'I reached home')]; };
test('a message never lands in the search field, and is sent only by Return', async () => {
  const s = setup(chat(), writing), r = await go(s, 'tell mom I reached home', act('Sent message to Mom', true, { do: 'click', id: 2 }, { do: 'type', id: 1, text: 'I reached home' }));
  assert.deepEqual(s.did, ['click 2', 'type I reached home in 4', 'key enter']); assert.equal(r.reply, '**Sent.**');
  const f = setup(chat(el(4, 'textarea', 'Type a message')), writing); await go(f, 'reply to ravi saying ok thanks', act('x', false, { do: 'fill', id: 1, text: 'ok thanks' })); assert.ok(f.did.includes('click 4') && !f.did.includes('click 1'));
});
test('without a message box nothing is typed, and nothing is called sent', async () => {
  const s = setup(chat()), r = await go(s, 'tell mom I reached home', act('Sent message to Mom', true, { do: 'type', id: 1, text: 'I reached home' }), { text: 'Sent message to Mom.' }, { text: 'Sent message to Mom.' });
  assert.deepEqual(s.did, []); assert.match(r.reply, /not sent|couldn’t do that/); assert.match(r.sent(1), /Open the chat first/);
});
test('searching for the person, and real searches, still go in the search field', () => {
  for (const [f, t, task] of [['Search', 'Mom', 'tell mom I reached home'], ['Search', 'Ravi Kumar', 'reply to ravi saying ok'], ['Search', 'Maya', 'send hello to Maya'], ['Search', 'red lamps', 'search for red lamps'], ['Address and search bar', 'lamps', 'open lamps'], ['Email address', 'I am home', 'tell mom I am home'], ['Message', 'hello', 'tell mom hello']] as const) assert.ok(!strayWords(f, t, task), `${t} / ${task}`);
  for (const [t, task] of [['I reached home', 'tell mom I reached home'], ['hello', 'send hello to Maya'], ['ok', 'reply to ravi ok'], ['buy milk', 'write a note that says buy milk']] as const) assert.ok(strayWords('Search', t, task), `${t} / ${task}`);
  for (const t of ['Sent message to Mom.', 'The message has been sent.', '**I’ve sent it.**', 'I replied to Ravi.']) assert.ok(claimsSent(t), t); for (const t of ['I haven’t sent it.', 'It was not sent.', 'Who should it be sent to?']) assert.ok(!claimsSent(t), t);
});
test('"open" on the real shop page takes the product, never its Add button', () => {
  const elements = (JSON.parse(readFileSync(new URL('./pages/walmart.json', import.meta.url), 'utf8')) as any[]).map((e) => ({ value: '', focused: false, enabled: true, ...e })) as ScreenElement[], shop = { app: 'Safari', window: 'mouse - Walmart.com', display: [0, 0, 1512, 982] as [number, number, number, number], elements };
  const pick = (task: string, id: number) => suspect(task, [{ do: 'click', id }], shop, true);
  assert.deepEqual(pick('open the purple logitech mouse', 1181), { at: 0, id: 1180 }); assert.deepEqual(pick('show me the pink one', 1182), { at: 0, id: 1179 }); assert.equal(pick('open the purple logitech mouse', 1180), null); assert.equal(pick('add the purple logitech mouse to my cart', 1181), null);
  const only = suspect('open the lamp', [{ do: 'click', id: 1 }], { ...shop, elements: [el(1, 'button', 'Buy now'), el(2, 'button', 'Back')] }, false); assert.ok(only && 'no' in only);
});
test('a plain question that was dodged is asked once more, without tools and with the page', async () => {
  const list = [el(1, 'text', 'The bridge opens in May.'), el(2, 'button', 'Share')], r = await go(setup({ window: 'Bridge news', elements: list }), 'what is the capital of Australia', { text: 'I do not have access to general knowledge.' }, { text: 'Canberra.' });
  assert.equal(r.reply, 'Canberra.'); assert.equal(r.rounds, 2); assert.match(r.sent(1), /bridge opens in May.*capital of Australia/s);
  assert.equal((await go(setup({ elements: list }), 'summarize this page', { text: 'Tell me what you want me to do.' }, { text: 'A bridge opens in May.' })).reply, 'A bridge opens in May.');
  assert.equal((await go(setup({ elements: list }), 'what is the capital of Australia', { text: 'I do not have access to general knowledge.' }, { text: 'I do not have access to general knowledge.' })).rounds, 2);
  for (const t of ['Canberra.', 'The page doesn’t say.', 'I don’t see a price here.']) assert.ok(!dodges(t), t);
});
test('waiting alone is not work, also with "done"', async () => { const w = act('x', true, { do: 'wait', seconds: 0.01 }); assert.match((await go(setup({ elements: home() }), 'open avengers', w, { text: 'Opened it.' }, { text: 'Opened it.' })).reply, /couldn’t do that/); });
});

test('asking for more information is no answer either', async () => { const { dodges } = await import('../../src/core/proof.ts'); assert.ok(dodges('I need more information to summarize the page.')); assert.ok(!dodges('You need a passport and a visa.')); });

test('the buttons of the window itself are not pressed for something else', () => {
  const zoom = 'this button also has an action to zoom the window', at = (name: string, task: string) => suspect(task, [{ do: 'click', id: 1 }], { app: 'Notes', window: 'Notes', display: [0, 0, 1000, 700], elements: [el(1, 'button', name), el(2, 'button', 'New note')] }, true);
  for (const n of [zoom, 'Minimize', 'Maximize', 'Restore', 'minimise button']) { const r = at(n, 'can you open the camera'); assert.ok(r && 'no' in r, n); }
  for (const [n, t] of [[zoom, 'make the window bigger'], ['Minimize', 'minimize this'], ['Maximize', 'full screen please'], ['Restore Purchases', 'get my purchases back'], ['New note', 'can you start a note']] as const) assert.equal(at(n, t), null, t);
});
