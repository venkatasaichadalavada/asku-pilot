import { readArt } from '../../src/core/poster.ts';
import { readSteps } from '../../src/core/tools.ts';
import { ProviderProblem } from '../../src/core/providers/http.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Agent, unbacked, asWritten, lost, needsThought, onlyTitle, onlyWords, corrects, pointsBack, type Computer, type Person, type Rules } from '../../src/core/agent.ts';
import type { Approval, Mark, Provider, Reply, Request, ScreenElement, Snapshot } from '../../src/core/types.ts';

const el = (id: number, role: string, name: string, more: Partial<ScreenElement> = {}): ScreenElement => ({ id, role, name, value: '', rect: [id * 10, 100, 40, 20], focused: false, enabled: true, ...more });
const rules: Rules = { askFor: { send: true, delete: true, pay: true, system: true, install: true }, blockedApps: ['Bank'], pauseAfter: 50 };

function setup(o: { elements?: ScreenElement[]; app?: string; yes?: boolean; words?: string; onDo?: (did: string) => void } = {}) {
  const did: string[] = [], approvals: Approval[] = [], drawn: Mark[][] = [], facts: string[] = [];
  const state = { app: o.app ?? 'Mail', elements: o.elements ?? [el(1, 'button', 'Send'), el(2, 'textarea', 'Message'), el(3, 'button', 'Attach')] };
  const act = (s: string) => { did.push(s); o.onDo?.(s); };
  const computer: Computer = {
    look: async ({ image }) => ({ app: state.app, pid: 1, window: 'Window', display: [0, 0, 1000, 500], elements: state.elements, ...(image ? { image: { jpeg: 'x', w: 500, h: 250 } } : {}) }) as Snapshot,
    at: async () => ({ role: 'button', name: 'Pay now', secure: false }),
    point: async () => {},
    click: async (c) => act(`click ${c.element ?? `${c.x},${c.y}`}${c.count === 2 ? ' twice' : ''}`),
    drag: async (a, b) => act(`drag ${a} ${b}`), scroll: async (_x, _y, _dx, dy) => act(`scroll ${dy}`),
    type: async (t, e) => act(`type ${t}${e === undefined ? '' : ` in ${e}`}`), key: async (k) => act(`key ${k}`),
    openApp: async (n) => { act(`open ${n}`); state.app = n; return n; }, openUrl: async (u) => act(`url ${u}`),
  };
  const person: Person = {
    status: () => {}, saying: () => {}, approve: async (a) => { approvals.push(a); return { yes: o.yes ?? true, words: o.words ?? '' }; },
    ask: async () => 'the blue one', draw: (m) => { drawn.push(m); }, remember: (f) => { facts.push(f); }, keepGoing: async () => false,
  };
  return { agent: new Agent(computer, person), did, approvals, drawn, facts, state };
}
/** A model that answers from a list, and keeps what it was sent. */
function script(...replies: (Partial<Reply> | ((r: Request) => Partial<Reply> | Promise<Partial<Reply>>))[]) {
  const seen: Request[] = [];
  const provider: Provider = {
    complete: async (r) => {
      seen.push(structuredClone({ ...r, signal: undefined, onText: undefined }));
      const next = replies.shift() ?? { text: 'Done.' }, reply = typeof next === 'function' ? await next(r) : next;
      return { text: '', calls: [], usage: { input: 10, output: 5, cached: 0 }, ...reply };
    },
  };
  return { provider, seen };
}
const act = (...steps: object[]): Partial<Reply> => ({ calls: [{ id: 'c1', name: 'act', args: { say: 'Working', steps } }] });
const run = (s: ReturnType<typeof setup>, p: Provider, task = 'do it', r = rules) => s.agent.run(task, p, 'gpt-6.1-terra', 'system', r);

test('does several steps from one answer, then finishes with text', async () => {
  const s = setup(), m = script(act({ do: 'click', id: 3 }, { do: 'type', id: 2, text: 'Hello' }, { do: 'key', keys: 'cmd+s' }), { text: 'Saved the draft.' });
  const r = await run(s, m.provider);
  assert.deepEqual(s.did, ['click 3', 'type Hello in 2', 'key cmd+s']);
  assert.equal(r.outcome, 'done'); assert.equal(r.reply, 'Saved the draft.'); assert.equal(r.input, 20);
  assert.match(m.seen[1]!.turns.at(-1)!.role === 'results' ? JSON.stringify(m.seen[1]!.turns.at(-1)) : '', /The screen now/);
});

test('sends only the newest pictures', async () => {
  const s = setup(), m = script(act({ do: 'click', id: 3 }), act({ do: 'scroll', dy: 5 }), act({ do: 'scroll', dy: 6 }), { text: 'ok' });
  await run(s, m.provider);
  assert.equal(m.seen.at(-1)!.turns.filter((t) => t.role !== 'assistant' && t.image).length, 2);
});

test('a Send button waits for a yes even when the model forgot to ask', async () => {
  const s = setup(), m = script(act({ do: 'click', id: 1 }), { text: 'Sent.' });
  await run(s, m.provider);
  assert.equal(s.approvals.length, 1); assert.equal(s.approvals[0]!.guard, 'send'); assert.deepEqual(s.did, ['click 1']);
});

test('a no leaves the message unsent and tells the model', async () => {
  const s = setup({ yes: false, words: 'make it shorter' }), m = script(act({ do: 'click', id: 1 }), { text: 'Left as a draft.' });
  await run(s, m.provider);
  assert.deepEqual(s.did, []); assert.match(JSON.stringify(m.seen[1]!.turns.at(-1)), /make it shorter/);
});

test('after a plain no to his question he touches nothing more, whatever the button is called', async () => {
  const s = setup({ yes: false, words: '' }), m = script({ calls: [{ id: 'a', name: 'ask_approval', args: { kind: 'system', title: 'Update?', preview: '' } }] }, act({ do: 'click', x: 10, y: 10 }), act({ do: 'type', text: 'hello' }), { text: 'Left as it is.' });
  await run(s, m.provider);
  assert.deepEqual(s.did, []); assert.equal(s.approvals.length, 1); assert.match(JSON.stringify(m.seen[2]!.turns.at(-1)), /said no a moment ago/);
});

test('one yes covers one press, not two', async () => {
  const s = setup(), m = script({ calls: [{ id: 'a', name: 'ask_approval', args: { kind: 'send', title: 'Send?', preview: 'Hi' } }] }, act({ do: 'click', id: 1 }), act({ do: 'click', id: 1 }), { text: 'ok' });
  await run(s, m.provider);
  assert.equal(s.approvals.length, 2); assert.deepEqual(s.did, ['click 1', 'click 1']);
});

test('paying asks even with every check switched off, and a yes to sending does not cover it', async () => {
  const s = setup(), m = script({ calls: [{ id: 'a', name: 'ask_approval', args: { kind: 'send', title: 'Send?', preview: 'Hi' } }] }, act({ do: 'click', x: 10, y: 10 }), { text: 'ok' });
  await run(s, m.provider, 'x', { ...rules, askFor: { send: false, delete: false, pay: false, system: false, install: false } });
  assert.deepEqual(s.approvals.map((a) => a.guard), ['send', 'pay']);
});

test('Return in a chat app is a send', async () => {
  const s = setup({ app: 'Slack' }), m = script(act({ do: 'type', id: 2, text: 'on my way', enter: true }), { text: 'ok' });
  await run(s, m.provider);
  assert.equal(s.approvals[0]!.guard, 'send'); assert.deepEqual(s.did, ['type on my way in 2', 'key enter']);
});

test('never works in a blocked app, and sends no picture of it', async () => {
  const s = setup({ app: 'My Bank' }), m = script(act({ do: 'click', id: 3 }, { do: 'key', keys: 'tab' }), act({ do: 'open_app', name: 'Bank' }), { text: 'You need to do that part.' });
  await run(s, m.provider);
  assert.deepEqual(s.did, []); const first = m.seen[0]!.turns[0]!; assert.ok(first.role === 'user' && !first.image && !first.text.includes('Attach'));
});

test('refuses card numbers and password fields', async () => {
  const s = setup({ elements: [el(2, 'textfield', 'Card'), el(5, 'password', 'Password')] }), m = script(act({ do: 'type', id: 2, text: '4242 4242 4242 4242' }), act({ do: 'type', id: 5, text: 'hunter2' }), { text: 'ok' });
  await run(s, m.provider);
  assert.deepEqual(s.did, []);
});

test('a control that appears later is found by its words', async () => {
  const s = setup({ onDo: (d) => { if (d === 'click 3') setTimeout(() => s.state.elements.push(el(9, 'menuitem', 'Photo or video…')), 60); } });
  const m = script(act({ do: 'click', id: 3 }, { do: 'click', name: 'photo or video' }), { text: 'ok' });
  await run(s, m.provider);
  assert.deepEqual(s.did, ['click 3', 'click 9']);
});

test('stops at the first step that fails and says what was left', async () => {
  const s = setup(), m = script(act({ do: 'click', id: 77 }, { do: 'key', keys: 'enter' }), { text: 'ok' });
  await run(s, m.provider);
  assert.deepEqual(s.did, []); assert.match(JSON.stringify(m.seen[1]!.turns.at(-1)), /no control 77.*1 after it were not done/);
});

test('words added while working reach the model before it finishes', async () => {
  const s = setup(), m = script(() => { s.agent.add('also attach the photo'); return { text: 'All done.' }; }, { text: 'Added the photo too.' });
  const r = await run(s, m.provider);
  assert.equal(r.reply, 'Added the photo too.'); assert.match(JSON.stringify(m.seen[1]!.turns.at(-1)), /also attach the photo/);
});

test('pausing holds the next step until resumed', async () => {
  const s = setup({ onDo: (d) => { if (d === 'click 3') s.agent.pause(); } }), m = script(act({ do: 'click', id: 3 }, { do: 'key', keys: 'tab' }), { text: 'ok' });
  const going = run(s, m.provider);
  await new Promise((r) => setTimeout(r, 400));
  assert.deepEqual(s.did, ['click 3']); assert.ok(s.agent.paused);
  s.agent.resume(); await going;
  assert.deepEqual(s.did, ['click 3', 'key tab']);
});

test('stop ends at once, even while paused, and the conversation can go on', async () => {
  const s = setup({ onDo: () => { s.agent.pause(); setTimeout(() => s.agent.stop(), 50); } });
  assert.equal((await run(s, script(act({ do: 'click', id: 3 }, { do: 'key', keys: 'tab' })).provider)).outcome, 'stopped');
  assert.deepEqual(s.did, ['click 3']);
  const m = script({ text: 'Hello again.' });
  assert.equal((await run(s, m.provider, 'hi')).outcome, 'done');
  const turns = m.seen[0]!.turns;
  turns.forEach((t, i) => { if (t.role === 'assistant' && t.calls.length) assert.equal(turns[i + 1]?.role, 'results'); });
});

test('draws at the control it is about, in screen points', async () => {
  const s = setup(), m = script({ calls: [{ id: 'd', name: 'draw', args: { marks: [{ kind: 'arrow', id: 3 }, { kind: 'note', text: 'Press this', x: 250, y: 125 }, { kind: 'box' }] } }] }, { text: 'I marked it.' });
  await run(s, m.provider);
  assert.deepEqual(s.drawn[0], [{ kind: 'arrow', to: [50, 110], from: undefined, rect: [30, 100, 40, 20] }, { kind: 'note', text: 'Press this', from: [500, 250], rect: undefined }]);
});

test('remembers facts but not secrets', async () => {
  const s = setup(), m = script({ calls: [{ id: 'r', name: 'remember', args: { fact: 'Uses Numbers for sheets' } }, { id: 'q', name: 'remember', args: { fact: 'The wifi password is blue42' } }] }, { text: 'ok' });
  await run(s, m.provider);
  assert.deepEqual(s.facts, ['Uses Numbers for sheets']);
});

test('a small model that answers from memory has to look again', async () => {
  const s = setup({ app: 'Calculator', elements: [el(1, 'text', '4 × 1'), el(2, 'button', 'Equals')] });
  const m = script(act({ do: 'click', id: 2 }), { text: 'The result is 816.' }, act({ do: 'click', id: 2 }), { text: 'The result is 816.' });
  const r = await run(s, m.provider, 'work out 48 times 17', { ...rules, small: true });
  assert.deepEqual(s.did, ['click 2', 'click 2']); assert.match(r.reply, /please check it/);
});

test('advice instead of work is sent back once, a question is not', async () => {
  const s = setup(), m = script({ text: 'You can press Attach.' }, act({ do: 'click', id: 3 }), { text: 'Attached.' });
  assert.equal((await run(s, m.provider, 'attach the file')).reply, 'Attached.'); assert.deepEqual(s.did, ['click 3']);
  const q = setup(), n = script({ text: 'It is a draft.' });
  assert.equal((await run(q, n.provider, 'what is this')).reply, 'It is a draft.'); assert.equal(n.seen.length, 1);
});

test('a poster needs no yes, a script asks once per app, and words never become code', async () => {
  const ran: string[] = [], s = setup(); (s.agent as any).computer.script = async (_a: string, code: string) => { ran.push(code); return 'Made it'; };
  const m = script({ calls: [{ id: 'a', name: 'poster', args: { title: '");app.quit();("', style: 'neon', animated: true } }] }, { calls: [{ id: 'b', name: 'script', args: { say: 'Adding', app: 'Photoshop', code: 'app.activeDocument.name' } }] }, { calls: [{ id: 'c', name: 'script', args: { say: 'More', app: 'Photoshop', code: '1' } }] }, { text: 'Done.' });
  await run(s, m.provider, 'design a poster');
  assert.equal(ran.length, 3); assert.equal(s.approvals.length, 1); assert.ok(ran[0]!.includes('\\");app.quit();(\\"'));
  new Function(ran[0]!);
});

test('a small model that is done skips the closing sentence, unless a step failed', async () => {
  const s = setup({ onDo: () => { s.state.elements = [...s.state.elements, el(9, 'row', 'plan.pdf')]; } }), m = script({ calls: [{ id: 'a', name: 'act', args: { say: 'x', done: true, steps: [{ do: 'click', id: 3 }] } }] });
  assert.equal((await run(s, m.provider, 'attach it', { ...rules, small: true })).reply, '**Pressed “Attach”.**'); assert.equal(m.seen.length, 1);
  const n = script({ calls: [{ id: 'a', name: 'act', args: { say: 'x', done: true, steps: [{ do: 'click', id: 99 }] } }] }, { text: 'It is not there.' });
  assert.equal((await run(setup(), n.provider, 'attach it', { ...rules, small: true })).reply, 'It is not there.');
});

test('fills a whole form in one go', async () => {
  const country = el(3, 'popup', 'Country', { value: 'Choose one' }), news = el(4, 'checkbox', 'Newsletter', { value: 'on' }), terms = el(5, 'checkbox', 'Reminders', { value: 'on' });
  const form = [el(1, 'textfield', 'Full name', { value: 'old' }), country, news, terms, el(6, 'slider', 'Day')];
  const s = setup({ app: 'Safari', elements: form, onDo: (d) => {
    if (d === 'click 3') s.state.elements = [...form, el(20, 'menuitem', 'Indonesia'), el(21, 'menuitem', 'India')];
    if (d === 'click 21') { country.value = 'India'; s.state.elements = form; }
    if (d === 'click 4') news.value = 'off';
  } });
  const m = script(act({ do: 'fill', name: 'Full name', text: 'Maya Chen' }, { do: 'fill', name: 'Country', text: 'india' }, { do: 'fill', name: 'Newsletter', text: 'off' }, { do: 'fill', name: 'Reminders', text: 'on' }, { do: 'fill', name: 'Day', text: '14' }), { text: 'Filled in.' });
  const r = await run(s, m.provider);
  assert.deepEqual(s.did, ['click 1', 'key cmd+a', 'type Maya Chen', 'click 3', 'click 21', 'click 4', 'click 6', 'type 14']); assert.equal(r.outcome, 'done');
});
test('says which choices a menu has when the asked one is not there', async () => {
  const form = [el(1, 'popup', 'Size', { value: 'Small' })];
  const s = setup({ app: 'Safari', elements: form, onDo: (d) => { if (d === 'click 1') s.state.elements = [...form, el(8, 'menuitem', 'Medium'), el(9, 'menuitem', 'Large')]; if (d === 'key enter') s.state.elements = form; } });
  const m = script(act({ do: 'fill', name: 'Size', text: 'Huge' }), { text: 'No such size.' });
  await run(s, m.provider);
  assert.match(JSON.stringify(m.seen[1]!.turns.at(-1)), /shows “Small”, not “Huge”.*Medium, Large/);
});
test('never fills a password or a card number', async () => {
  const s = setup({ app: 'Safari', elements: [el(1, 'password', 'Password'), el(2, 'textfield', 'Card')] });
  await run(s, script(act({ do: 'fill', name: 'Password', text: 'x' }), act({ do: 'fill', name: 'Card', text: '4242 4242 4242 4242' }), { text: 'You do those.' }).provider);
  assert.deepEqual(s.did, []);
});

test('fill never presses buttons, and a new provider does not get the old one\'s own notes', async () => {
  const s = setup({ app: 'Safari', elements: [el(1, 'button', 'Delete account')] });
  await run(s, script(act({ do: 'fill', name: 'Delete account', text: 'x' }), { text: 'Not a field.' }).provider); assert.deepEqual(s.did, []);
  const a = script({ text: 'One.', raw: [{ type: 'text', text: 'One.' }] }), b = script({ text: 'Two.' }), c = setup();
  await run(c, a.provider, 'what is one'); await run(c, b.provider, 'what is two');
  assert.ok(b.seen[0]!.turns.every((t) => t.role !== 'assistant' || t.raw === undefined));
});
test('a reply that breaks off is asked for once more', async () => {
  let n = 0; const s = setup(), m = script(() => { n++; throw new ProviderProblem('offline', 'The connection broke off.', 0, 'cut off'); }, { text: 'Here it is.' });
  const r = await run(s, m.provider, 'what is this'); assert.equal(n, 1); assert.equal(r.reply, 'Here it is.');
});
test('stopping while text is typed leaves Return alone', async () => {
  const s = setup({ app: 'Terminal', elements: [el(1, 'textarea', 'Shell')], onDo: (d) => { if (d.startsWith('type')) s.agent.stop(); } });
  const r = await run(s, script(act({ do: 'type', id: 1, text: 'ls', enter: true })).provider); assert.equal(r.outcome, 'stopped'); assert.ok(!s.did.includes('key enter'));
});

test('takes a drawing only when it is plain shapes', () => {
  const ok = readArt('Here: <svg viewBox="0 0 800 800" width="20"><circle r="5"/></svg> done')!;
  assert.match(ok, /^<svg viewBox="0 0 800 800" xmlns|^<svg xmlns/); assert.match(ok, /width="1400" height="1400">/); assert.ok(!ok.includes('width="20"'));
  for (const bad of ['', '<svg viewBox="0 0 1 1"><script>x</script></svg>', '<svg viewBox="0 0 1 1"><image href="https://x"/></svg>', '<svg viewBox="0 0 1 1" onload="x()"></svg>', '<svg><circle/></svg>']) assert.equal(readArt(bad), null, bad);
});
test('phone numbers and long numbers stay as they were said', () => {
  for (const [v, w] of [['0400 123 456', "'0400 123 456"], ['+1 860 555 0100', "'+1 860 555 0100"], ['123456789112345', "'123456789112345"], ['40', '40'], ['=A1+B1', '=A1+B1'], ['Maya', 'Maya'], ['0.5', '0.5']] as const) assert.equal(asWritten(v), w);
  assert.deepEqual(readSteps({ steps: [{ do: 'cells', cell: 'A2', values: [['Maya', 1], ['Ravi', '']] }] }).steps, [{ do: 'cells', name: 'A2', text: 'Maya\t1\nRavi\t' }]); assert.match(readSteps({ steps: [{ do: 'cells', text: 'a' }] }).problem!, /first cell/);
});
test('a name that was written over in a sheet is noticed', () => {
  const at = [{ role: 'cell' as const, name: 'A2', value: 'Maya Ravi' }], put = (text: string) => [{ steps: [{ do: 'cells', name: 'A2', text }] }];
  assert.equal(lost('keep Maya in row 1 and Ravi in row 2', at, put('Maya')), 'Ravi'); assert.equal(lost('keep Maya in row 1 and Ravi in row 2', at, put('Maya\nRavi')), null); assert.equal(lost('delete Ravi', at, put('Maya')), null); assert.equal(lost('add Leo in row 3', at, put('Leo')), null);
  for (const t of ['No, remove Ravi from there', 'I told you Maya in row 1', 'keep Maya in row 1 and Ravi in row 2']) assert.ok(needsThought(t), t); for (const t of ['open youtube', 'search for lamps']) assert.ok(!needsThought(t), t);
});
test('a heading alone is not the list they asked for', () => {
  assert.ok(onlyTitle('make a packing list for a two day trip', 'Packing list for a two day trip')); assert.ok(!onlyTitle('make a packing list for a two day trip', 'Packing list\n- shirts\n- socks')); assert.ok(!onlyTitle('add milk to my shopping list', 'milk')); assert.ok(!onlyTitle('make a note that says to do list', 'to do list'));
});
test('words are answered in words, and a correction is one', () => {
  for (const t of ['give me three ideas for dinner', 'suggest some names and tips for my cafe', 'tell me a joke']) assert.ok(onlyWords(t), t); for (const t of ['give me the ideas in a note', 'tell mom I am late', 'give me directions to Dallas', 'suggest a reply to this message']) assert.ok(!onlyWords(t), t);
  for (const t of ['no make it 7', 'No, I said Ravi', 'make it 7', 'I told you row 2']) assert.ok(corrects(t), t); for (const t of ['note down milk', 'make it dark and save the file', 'nothing is on the screen']) assert.ok(!corrects(t), t);
});
test('a voice in the room is not talked into a task, and leaves the talk as it was', async () => {
  const none = 'I cannot act without a clear instruction or task.', s = setup(), m = script({ text: 'The bank is open until five.' }, { text: none }, { text: 'Until five.' });
  await run(s, m.provider, 'when does it close?'); const r = await run(s, m.provider, 'Chinnaga EPPS Chinna meeda', { ...rules, heard: true });
  assert.equal(r.reply, none); assert.equal(m.seen.length, 2); s.agent.ignore();
  await run(s, m.provider, 'what did you say?'); assert.ok(!JSON.stringify(m.seen[2]).includes('Chinnaga')); assert.ok(JSON.stringify(m.seen[2]).includes('until five'));
  // Real words get the second push, and so does everything that was typed.
  const real = setup(), twice = script({ text: none }, act({ do: 'click', id: 3 })); await run(real, twice.provider, 'attach it and send', { ...rules, heard: true }); assert.deepEqual(real.did, ['click 3']);
});
test('the last request is only told when they point back at it', () => { for (const t of ['now send it', 'make it longer', 'who won', 'the second one']) assert.ok(pointsBack(t), t); for (const t of ['keep headers like name phone number email address', 'open the bluetooth settings', 'write a packing list for a two day trip']) assert.ok(!pointsBack(t), t); });
test('cells are written only once Excel is at the place, also when its title changes', async () => {
  const excel = (works: boolean) => {
    const did: string[] = []; let window = 'Budget.xlsx', book = window, held = '', at = ''; const put = new Map<string, string>();
    const pc = { look: async () => ({ app: 'Microsoft Excel', pid: 1, window, display: [0, 0, 1000, 500], elements: ['A2', 'A3'].map((n, i) => el(i + 1, 'cell', n, { value: put.get(n) ?? '' })) }) as Snapshot, point: async () => {},
      type: async (t: string) => { did.push(t); held = t; }, key: async (k: string) => { if (k === 'ctrl+g' && works) window = 'Go To'; else if (k === 'enter') { if (window === 'Go To') { at = held; window = book; } else { put.set(at, held); window = book = 'Budget — Edited'; } } } } as unknown as Computer;
    return { did, put, agent: new Agent(pc, { status: () => {}, saying: () => {}, approve: async () => ({ yes: true, words: '' }) } as unknown as Person) };
  };
  const two = { steps: [{ do: 'cells', name: 'A2', text: 'Maya' }, { do: 'cells', name: 'A3', text: 'Ravi' }] }, ok = excel(true), m = script({ calls: [{ id: '1', name: 'act', args: two }] }, { text: 'Done.' });
  await run({ agent: ok.agent } as ReturnType<typeof setup>, m.provider, 'fill it in'); assert.deepEqual([...ok.put], [['A2', 'Maya'], ['A3', 'Ravi']]);
  // Its Go To window never came: typing now would put "A2" into whatever cell is chosen.
  const no = excel(false), n = script({ calls: [{ id: '1', name: 'act', args: two }] }, { text: 'It did not work.' });
  await run({ agent: no.agent } as ReturnType<typeof setup>, n.provider, 'fill it in'); if (process.platform === 'darwin') assert.deepEqual(no.did, []);
});

test('a small model that did nothing never says it did', async () => {
  const little = { ...rules, small: true }, no = /^\*\*I couldn’t do that\.\*\* /;
  for (const [task, said] of [['Can I minimise the screen', 'Try using the keyboard shortcut cmd + h.'], ['I can open the trailer in full screen', 'Opened trailer in full screen.'], ['make it full screen', 'Full screen is already active.'], ['could you mute the video?', 'The video is now muted.']] as const) {
    const s = setup(), m = script({ text: said }, { text: said }), r = await run(s, m.provider, task, little);
    assert.match(r.reply, no, task); assert.equal(m.seen.length, 2, task); assert.ok(JSON.stringify(m.seen[1]!.turns.at(-1)).includes(task), task); assert.deepEqual(s.did, []);
  }
  // The second round does the work.
  const s = setup({ onDo: () => { s.state.elements = [el(9, 'image', 'Attachment plan.pdf')]; } }), m = script({ text: 'Done.' }, act({ do: 'click', id: 3 }), { text: 'Opened the attachment.' });
  assert.equal((await run(s, m.provider, 'open the attachment', little)).reply, 'Opened the attachment.'); assert.deepEqual(s.did, ['click 3']);
  // Waiting is not doing, also when the model calls it done.
  const w = setup(), n = script({ calls: [{ id: 'a', name: 'act', args: { say: 'Opening the trailer', done: true, steps: [{ do: 'wait', seconds: 0.01 }] } }] }, { text: 'Opened the trailer.' }, { text: 'It is open.' });
  assert.match((await run(w, n.provider, 'open the trailer', little)).reply, no);
});
test('honest answers, questions and chat stay as they are', async () => {
  const little = { ...rules, small: true };
  for (const [task, said, asked] of [['what is this?', 'It is already open.', 1], ['how do I close a tab', 'Press cmd+w.', 1], ['is the video muted', 'It is muted.', 1], ['thanks', 'Done.', 1], ['can I open an account online?', 'You can click Sign up.', 1], ['can you play chess?', 'Yes, a little.', 1], ['open the trailer', 'I can’t find a trailer on this page.', 2]] as const) {
    const m = script({ text: said }, { text: said }), r = await run(setup(), m.provider, task, little);
    assert.equal(r.reply, said, task); assert.equal(m.seen.length, asked, task);
  }
  // The bigger models are not held to this.
  const m = script({ text: 'Opened it.' }, { text: 'Opened it.' }); assert.equal((await run(setup(), m.provider, 'open the trailer')).reply, 'Opened it.');
  for (const t of ['I don’t see that tab.', 'Which tab do you mean?', 'There is no video here.', 'The latest message is from Maya.']) assert.ok(!unbacked(t), t);
  for (const t of ['Done.', 'I have opened it.', 'Playing the video.', 'You can press F11.', 'The tab is closed.', 'I can’t do that. Try pressing cmd+m.']) assert.ok(unbacked(t), t);
});
/** The words of the last turn a model was sent. */
const words = (r: Request): string => { const t = r.turns.at(-1)!; return t.role === 'results' ? '' : t.text ?? ''; };
test('ideas asked for out loud are answered in words too, with a key', async () => {
  const { heardNote } = await import('../../src/core/speech.ts');
  for (const said of ['give me three ideas for dinner', 'translate good morning to Telugu']) {
    const s = setup(), m = script({ text: 'Here you go.' }); await run(s, m.provider, `${said}${heardNote}`, { ...rules, heard: true });
    assert.deepEqual(m.seen[0]!.tools, [], said); assert.equal(m.seen[0]!.system, 'system', said); assert.ok(words(m.seen[0]!).includes(said), said);
  }
  // What needs the computer keeps its tools, said or typed.
  for (const said of ['open my notes and give me ideas', 'tell Maya I am late']) { const s = setup(), m = script({ text: 'Done.' }); await run(s, m.provider, `${said}${heardNote}`, { ...rules, heard: true }); assert.ok(m.seen[0]!.tools.length > 0, said); }
});
test('a model on this computer keeps their instructions when it only talks', async () => {
  const small = { ...rules, small: true, instructions: 'Always answer in Telugu.' };
  const s = setup(), m = script({ text: 'Idli, dosa, upma.' }); await run(s, m.provider, 'give me three ideas for breakfast', small);
  assert.deepEqual(m.seen[0]!.tools, []); assert.match(words(m.seen[0]!), /Always answer in Telugu\./);
  // Without instructions nothing is added.
  const t = setup(), n = script({ text: 'Idli, dosa, upma.' }); await run(t, n.provider, 'give me three ideas for breakfast', { ...rules, small: true });
  assert.equal(words(n.seen[0]!), 'give me three ideas for breakfast');
});
test('what needs the computer is not answered in words alone', async () => {
  for (const t of ['share my recipes folder with Maya', 'tell Maya the options for dinner', 'give Ravi some tips in the doc', 'give me ideas from the web', 'recommend some examples and put them in a document', 'translate my resume to French', 'translate the article into Hindi', 'translate these subtitles to Telugu']) assert.ok(!onlyWords(t), t);
  for (const t of ['give me three ideas for dinner', 'give us a few ideas for the party', 'share some tips for a first interview', 'tell a joke', 'recommend some recipes with paneer', 'translate good morning to Telugu', 'translate the word hello into French', 'how do you say thank you in Hindi', 'what is water in Tamil?']) assert.ok(onlyWords(t), t);
  // A page to sum up and then something to do with it: a small model keeps its tools for the second half.
  const page = [el(1, 'heading', 'Bridge opens in May'), el(2, 'text', 'The new bridge opens in May.'), el(3, 'link', 'Read more'), el(4, 'text', 'By the city.'), el(5, 'textarea', 'Reply')];
  for (const said of ['summarize this page and reply to Maya', 'summarize this email and forward it to Ravi', 'summarize this article in a new note']) { const s = setup({ elements: page }), m = script({ text: 'Done.' }); await run(s, m.provider, said, { ...rules, small: true }); assert.ok(m.seen[0]!.tools.length > 0, said); }
  const s = setup({ elements: page }), m = script({ text: 'A bridge opens in May.' }); await run(s, m.provider, 'summarize this page', { ...rules, small: true }); assert.deepEqual(m.seen[0]!.tools, []);
});

test('he never types the request itself into a box', () => {
  const said = 'Can you open brave right now And continue playing the video of that something interesting can you maximise the screen and say which video is it';
  assert.ok(Agent.echoes('brave right now And continue playing the video of that something interesting can you maximise the screen and say which video is it', said));
  assert.ok(!Agent.echoes('something interesting', said)); assert.ok(!Agent.echoes('Hi Maya, I will be ten minutes late for the meeting today, sorry', 'message Maya on WhatsApp: Hi Maya, I will be ten minutes late for the meeting today, sorry'));
  assert.ok(!Agent.echoes('I will be ten minutes late for the meeting today sorry', 'type I will be ten minutes late for the meeting today sorry'));
  assert.ok(!Agent.echoes('the weather is nice and we should go for a walk today', 'open notes and write a note saying the weather is nice and we should go for a walk today'));
});

test('a control that got a new number between the look and the press is found again and pressed once', async () => {
  const gone = () => Object.assign(new Error('Element 3 is from an older look at the screen.'), { code: 'stale' });
  // A stale control, then the screen as it is now.
  const after = (now: ScreenElement[], step: object, app = 'Mail', elements?: ScreenElement[]) => {
    const s = setup({ elements }), pc = (s.agent as any).pc ?? (s.agent as any).computer, click = pc.click, type = pc.type; let first = true;
    const once = () => { if (!first) return; first = false; s.state.elements = now; s.state.app = app; throw gone(); };
    pc.click = async (c: any) => { once(); return click(c); }; pc.type = async (t: string, e?: number) => { once(); return type(t, e); };
    return run(s, script(act(step), { text: 'Done.' }).provider).then(() => s);
  };
  const moved = [el(1, 'button', 'Send'), el(12, 'textarea', 'Message'), el(13, 'button', 'Attach')];
  assert.deepEqual((await after(moved, { do: 'click', id: 3 })).did, ['click 13']);
  assert.deepEqual((await after(moved, { do: 'type', id: 2, text: 'Hello' })).did, ['type Hello in 12']);
  // Two alike, none left, or another app in front: nothing is guessed.
  assert.deepEqual((await after([...moved, el(14, 'button', 'Attach')], { do: 'click', id: 3 })).did, []);
  assert.deepEqual((await after([el(1, 'button', 'Send')], { do: 'click', id: 3 })).did, []);
  assert.deepEqual((await after(moved, { do: 'click', id: 3 }, 'Notes')).did, []);
  // Two rows with the same button, and one is gone: the one left belongs to the other row.
  assert.deepEqual((await after([el(9, 'button', 'Open file')], { do: 'click', id: 1 }, 'Mail', [el(1, 'button', 'Open file'), el(2, 'button', 'Open file')])).did, []);
});
test('with no window open he still opens an app', async () => {
  const s = setup({ app: '', elements: [] }), m = script(act({ do: 'open_app', name: 'Safari' }), { text: 'Safari is open.' }), r = await run(s, m.provider, 'open Safari and find lamps');
  assert.deepEqual(s.did, ['open Safari']); assert.equal(r.outcome, 'done'); assert.match(JSON.stringify(m.seen[0]!.turns), /No window is open/);
});

test('one suggestion is words too, a place near them or a shop is not', () => {
  for (const t of ['suggest a movie for a rainy evening', 'recommend me a good book', 'suggest something to cook', 'recommend some places for a honeymoon']) assert.ok(onlyWords(t), t);
  for (const t of ['suggest a restaurant near me', 'recommend a phone on Amazon', 'suggest a movie and play it', 'suggest a name for this file']) assert.equal(onlyWords(t), false, t);
});
