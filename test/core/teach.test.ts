import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adapt, goesOnPlaying, keep, listed, locate, nameSaid, plainUrl, playedSays, readSeen, readShown, replay, routeFrom, said, shownNote, taughtAsk, teachAsk, teachDrop, teachEnd, tidy, type Player, type Seen, type Timed } from '../../src/core/teach.ts';
import { findRoute, readSettings } from '../../src/core/state.ts';
import type { Approval, Route, ScreenElement, ShownStep, Snapshot } from '../../src/core/types.ts';

const see = (kind: Seen['kind'], app: string, more: Partial<Seen> = {}): Seen => ({ kind, app, ...more });
const kept = (list: Seen[], blocked: string[] = []) => tidy(list.map((e) => keep(e, blocked)).filter((s): s is ShownStep => !!s));
const askFor = { send: true, delete: true, pay: true, system: true, install: true };

// The report they showed: Mail, a new message to Maya, a subject, and Send.
const report: Seen[] = [
  see('app', 'Mail'),
  see('click', 'Mail', { role: 'button', name: 'New Message' }),
  see('click', 'Mail', { role: 'textfield', name: 'To:' }),
  see('typed', 'Mail', { role: 'textfield', name: 'To:', text: 'maya@example.com' }),
  see('key', 'Mail', { keys: 'tab' }),
  see('typed', 'Mail', { role: 'textfield', name: 'Subject:', text: 'Weekly report for October' }),
  see('click', 'Mail', { role: 'button', name: 'Send' }),
];

test('the words that start and end a lesson', () => {
  assert.deepEqual(teachAsk('Watch me'), { name: '' }); assert.deepEqual(teachAsk('watch me post the weekly report.'), { name: 'Post the weekly report' });
  assert.deepEqual(teachAsk('Asku, let me show you how'), { name: '' }); assert.deepEqual(teachAsk('I’ll teach you how to send the invoice'), { name: 'Send the invoice' });
  assert.deepEqual(teachAsk('learn this'), { name: '' }); assert.deepEqual(teachAsk('watch me do it once'), { name: '' }); assert.deepEqual(teachAsk('let me show you how to file expenses'), { name: 'File expenses' });
  for (const no of ['watch this page and tell me when the price drops', 'open Mail', 'watch a video about cats', 'learn Spanish', 'show me the weather', 'teach me chess']) assert.equal(teachAsk(no), null, no);
  for (const yes of ['done', 'Done.', 'that’s it', "I'm done", 'okay, done', 'stop watching', 'finished', 'that is all, thanks']) assert.ok(teachEnd(yes), yes);
  for (const no of ['done with the first part, now the second', 'open Mail', 'stop the music', 'send it']) assert.ok(!teachEnd(no), no);
  assert.ok(teachDrop('never mind')); assert.ok(teachDrop('don’t save it')); assert.ok(!teachDrop('done'));
  assert.equal(nameSaid('call it weekly report'), 'Weekly report'); assert.equal(nameSaid('“Expenses”.'), 'Expenses'); assert.equal(nameSaid('no, call it Friday numbers'), 'Friday numbers');
  assert.ok(goesOnPlaying('go on')); assert.ok(goesOnPlaying('done, go on')); assert.ok(!goesOnPlaying('go to the store'));
});

test('a report from the helper is read with care', () => {
  assert.equal(readSeen({ kind: 'moved', app: 'Mail' }), null); assert.equal(readSeen(null), null);
  const e = readSeen({ kind: 'typed', app: ' Mail ', name: 'To:', text: 'x'.repeat(5000), secure: 'yes', dy: 'a' })!;
  assert.equal(e.app, 'Mail'); assert.equal(e.text!.length, 2000); assert.equal(e.secure, false);
});

test('what was seen becomes the fewest steps, in order', () => {
  const steps = kept(report);
  assert.deepEqual(steps.map((s) => s.do), ['app', 'click', 'type', 'type', 'click']);
  assert.deepEqual(steps[2], { do: 'type', app: 'Mail', role: 'textfield', name: 'To:', text: 'maya@example.com' });
  assert.equal(listed(steps), '1. Opened Mail.\n2. Pressed “New Message”.\n3. Typed “maya@example.com” in “To:”.\n4. Typed “Weekly report for October” in “Subject:”.\n5. Pressed “Send”.');
});
test('his own window, double reports, scrolls and switches are cleaned away', () => {
  const steps = kept([
    see('app', 'Notes'), see('click', 'Asku Pilot', { role: 'textfield', name: 'Ask' }), see('typed', 'Asku Pilot', { role: 'textfield', text: 'hello' }),
    see('click', 'Notes', { role: 'row', name: 'Shopping' }), see('click', 'Notes', { role: 'row', name: 'Shopping', double: true }),
    see('scroll', 'Notes', { dy: 1 }), see('scroll', 'Notes', { dy: 1 }), see('scroll', 'Notes', { dy: -1 }),
    see('key', 'Notes', { keys: 'cmd+tab' }), see('click', 'Dock', { role: 'button', name: 'Safari' }), see('app', 'Finder'), see('app', 'Safari'),
    see('click', 'Safari', { role: 'link', name: 'Reports' }), see('url', 'Safari', { url: 'https://example.com/reports?token=abc' }),
    see('key', 'Safari', { keys: 'escape' }),
  ]);
  assert.deepEqual(steps, [
    { do: 'app', app: 'Notes' }, { do: 'double_click', app: 'Notes', role: 'row', name: 'Shopping' }, { do: 'scroll', app: 'Notes', dy: -1 },
    { do: 'app', app: 'Safari' }, { do: 'click', app: 'Safari', role: 'link', name: 'Reports' },
  ]);
});
test('two presses of the same button stay two, a double report within a moment is one', () => {
  const press = (at: number): Timed => ({ do: 'click', app: 'Calculator', role: 'button', name: 'Add', at });
  assert.equal(tidy([{ do: 'app', app: 'Calculator' }, press(1000), press(3000)]).length, 3);
  assert.equal(tidy([{ do: 'app', app: 'Calculator' }, press(1000), press(1200)]).length, 2);
  assert.ok(!('at' in tidy([press(1)])[1]!));
});
test('an app that came to the front by a click is opened first', () => {
  assert.deepEqual(kept([see('app', 'Mail'), see('click', 'Numbers', { role: 'cell', name: 'B2' })]).map((s) => `${s.do} ${s.app}`), ['app Mail', 'app Numbers', 'click Numbers']);
});
test('an address typed in the browser is the page it opened', () => {
  const steps = kept([see('app', 'Safari'), see('url', 'Safari', { url: 'https://start.example.com/' }), see('click', 'Safari', { role: 'textfield', name: 'Address and search bar' }),
    see('typed', 'Safari', { role: 'textfield', name: 'Address and search bar', text: 'example.com/reports' }), see('key', 'Safari', { keys: 'return' }), see('url', 'Safari', { url: 'https://example.com/reports' })]);
  assert.deepEqual(steps, [{ do: 'app', app: 'Safari' }, { do: 'url', app: 'Safari', url: 'https://example.com/reports' }]);
  assert.equal(said(steps[1]!), 'Went to example.com/reports.');
  assert.equal(plainUrl('https://shop.example.com/find?q=blue+mug&session=SECRET#top'), 'https://shop.example.com/find?q=blue+mug'); assert.equal(plainUrl('file:///etc/passwd'), null);
});

test('a password, a card number and a code are never kept', () => {
  const steps = kept([
    see('app', 'Safari'), see('typed', 'Safari', { role: 'textfield', name: 'Email', text: 'maya@example.com' }),
    see('click', 'Safari', { role: 'password', name: 'Password', secure: true }), see('typed', 'Safari', { role: 'password', name: 'Password', secure: true, text: 'hunter2-should-never-arrive' }),
    see('typed', 'Safari', { role: 'textfield', name: 'Card', text: '4111 1111 1111 1111' }), see('typed', 'Safari', { role: 'textfield', name: 'Verification code', text: '482913' }),
    see('typed', 'Safari', { role: 'textfield', name: 'PIN', text: '9921' }), see('typed', 'Safari', { role: 'textarea', name: 'Notes', text: '' }),
    see('click', 'Safari', { role: 'button', name: 'Sign in' }),
  ]);
  const all = JSON.stringify(steps) + JSON.stringify(routeFrom('Sign in', steps));
  for (const secret of ['hunter2', '4111', '482913', '9921']) assert.ok(!all.includes(secret), secret);
  assert.deepEqual(steps.map((s) => (s.do === 'yours' ? s.why : s.do)), ['app', 'type', 'password', 'card', 'code', 'password', 'unread', 'click']);
  assert.match(listed(steps), /Typed your password yourself\./); assert.match(routeFrom('Sign in', steps).hints.join(' '), /types their password themselves: stop here/);
  // A text with a code in a window that asks for one, and a card number shown on a button.
  assert.equal(keep(see('typed', 'Safari', { name: '', text: '482913', window: 'Two-factor verification' }), [])!.do, 'yours');
  assert.equal(keep(see('click', 'Safari', { role: 'text', name: 'Card 4111 1111 1111 1111' }), [])!.name, '');
});
test('nothing from a blocked app or a password manager is kept', () => {
  assert.equal(keep(see('typed', 'Signal', { name: 'Message', text: 'hi' }), ['signal']), null); assert.equal(keep(see('click', '1Password', { role: 'button', name: 'Copy' }), []), null);
  assert.deepEqual(kept([see('app', 'Notes'), see('app', 'Signal'), see('click', 'Signal', { role: 'button', name: 'Maya' }), see('click', 'Notes', { role: 'button', name: 'New Note' })], ['Signal']).map((s) => s.app), ['Notes', 'Notes']);
});

test('a route from what was shown, and old settings still load', () => {
  const steps = kept(report), r = routeFrom('post the weekly report', steps);
  assert.equal(r.name, 'Post the weekly report'); assert.equal(r.task, 'Post the weekly report. Do it the way the person showed once, in Mail.');
  assert.equal(r.hints[1], '2. Click the button “New Message”'); assert.equal(r.hints[2], '3. Type “maya@example.com” in the field “To:”');
  const s = readSettings({ routes: [{ id: 'a', ...r }, { id: 'b', name: 'Old', task: 'open mail', hints: ['x'] }, { id: 'c', name: 'Odd', task: 't', hints: [], shown: [{ do: 'explode', app: 'x' }, { do: 'type', app: 'Mail' }, { do: 'type', app: 'Mail', text: '4111 1111 1111 1111' }, 7, { do: 'key', app: 'Mail', keys: 'cmd+s' }] }] });
  assert.deepEqual(s.routes[0]!.shown, steps); assert.ok(!('shown' in s.routes[1]!)); assert.deepEqual(s.routes[2]!.shown, [{ do: 'key', app: 'Mail', keys: 'cmd+s' }]);
  assert.deepEqual(readShown('nonsense'), []); assert.equal(findRoute(s.routes, 'run my post the weekly report')?.id, 'a');
  assert.match(shownNote(steps, { change: 'for Ravi', done: 2, stuck: 'I could not find step 3.' }), /1\. Open Mail; 2\. Click the button “New Message”.*“for Ravi”.*Steps 1 to 2 were just done again\. I could not find step 3\..*never place an order or pay/s);
});

test('asking for it a little differently', () => {
  const routes: Route[] = [{ id: 'a', ...routeFrom('Weekly report', kept(report)) }, { id: 'b', name: 'Weekly', task: 'x', hints: [] }];
  assert.equal(taughtAsk(routes, 'weekly report'), null); assert.equal(taughtAsk(routes, 'weekly reports for Ravi'), null); assert.equal(taughtAsk(routes, 'weekly for Ravi'), null);
  assert.deepEqual(taughtAsk(routes, 'Do the weekly report for Ravi.')?.change, 'for Ravi');
  assert.equal(taughtAsk(routes, 'weekly report, but with November instead of October')?.change, 'but with November instead of October');
  const shown = routes[0]!.shown!, text = (a: ReturnType<typeof adapt>) => a?.steps.filter((s) => s.do === 'type').map((s) => s.text);
  assert.deepEqual(text(adapt(shown, 'with November instead of October')), ['maya@example.com', 'Weekly report for November']);
  assert.deepEqual(adapt(shown, 'replace october with November')?.swaps, [['October', 'November']]);
  assert.deepEqual(text(adapt(shown, 'but with November')), ['maya@example.com', 'Weekly report for November']);   // a month for the month
  assert.deepEqual(text(adapt(shown, 'for ravi@example.com')), ['ravi@example.com', 'Weekly report for October']);   // an address for the address
  assert.deepEqual(text(adapt(shown, 'for Ravi')), ['Ravi', 'Weekly report for October']);   // the box that takes a person
  assert.equal(adapt(shown, 'with a nicer tone'), null); assert.equal(adapt(shown, 'with December instead of March'), null); assert.equal(adapt(shown, 'shorter'), null);
  // Only what was typed changes: the button keeps its name.
  assert.deepEqual(adapt(shown, 'with Post instead of Send'), null);
  const one = kept([see('app', 'Notes'), see('typed', 'Notes', { role: 'textarea', name: '', text: 'Milk' })]);
  assert.deepEqual(text(adapt(one, 'with Bread and eggs')), ['Bread and eggs']);
});

// A made-up screen that answers the way an app would.
function desk(app: string, elements: Partial<ScreenElement>[], o: { say?: (a: Approval) => boolean; appears?: Record<string, number> } = {}) {
  const did: string[] = [], asked: Approval[] = []; let front = 'Finder', looks = 0;
  const all = elements.map((e, i): ScreenElement => ({ id: i + 1, role: 'button', name: '', value: '', rect: [0, i * 30, 100, 20], focused: false, enabled: true, ...e }));
  const p: Player = {
    look: async (): Promise<Snapshot> => { looks++; return { app: front, pid: 1, window: 'Window', display: [0, 0, 1000, 800], elements: front === app ? all.filter((e) => looks > (o.appears?.[e.name] ?? 0)) : [] }; },
    click: async (e, c) => { did.push(`${c.count === 2 ? 'double ' : c.right ? 'right ' : ''}click ${e.name}`); },
    type: async (text, e) => { did.push(`type ${text}${e ? ` in ${e.name}` : ''}`); if (e) e.value = text; },
    key: async (keys) => { did.push(`key ${keys}`); },
    openApp: async (name) => { if (name === 'Missing') throw new Error('no such app'); did.push(`open ${name}`); front = name; return name; },
    openUrl: async (url) => { did.push(`url ${url}`); }, scroll: async (_s, dy) => { did.push(`scroll ${dy}`); },
    approve: async (a) => { asked.push(a); return o.say ? o.say(a) : true; }, wait: async () => {},
  };
  return { p, did, asked };
}
const mail = [{ name: 'New Message' }, { role: 'textfield', name: 'To:' }, { role: 'textfield', name: 'Subject:' }, { name: 'Send' }, { role: 'text', name: 'Send' }, { name: 'Send Later' }];

test('doing it again finds every control by its name, and asks before it sends', async () => {
  const steps = kept(report), d = desk('Mail', mail), r = await replay(steps, d.p, { askFor, blockedApps: [] });
  assert.deepEqual(r, { end: 'done', done: 5, at: 5 });
  assert.deepEqual(d.did, ['open Mail', 'click New Message', 'type maya@example.com in To:', 'type Weekly report for October in Subject:', 'click Send']);
  assert.equal(d.asked.length, 1); assert.deepEqual({ guard: d.asked[0]!.guard, detail: d.asked[0]!.detail }, { guard: 'send', detail: 'Press “Send” in Mail' });
  assert.equal(playedSays('Weekly report', steps, r), '**Done: Weekly report.**');
});
test('a no leaves it unsent and nothing is claimed', async () => {
  const steps = kept(report), d = desk('Mail', mail, { say: () => false }), r = await replay(steps, d.p, { askFor, blockedApps: [] });
  assert.equal(r.end, 'no'); assert.equal(r.done, 4); assert.ok(!d.did.includes('click Send'));
  assert.equal(playedSays('Weekly report', steps, r), '**Okay, I left it as it is.** I stopped at step 5 of 5. Steps 1 to 4 are done.');
});
test('with the new value, and it says what it changed', async () => {
  const a = adapt(kept(report), 'with November instead of October')!, d = desk('Mail', mail), r = await replay(a.steps, d.p, { askFor, blockedApps: [] });
  assert.ok(d.did.includes('type Weekly report for November in Subject:')); assert.equal(playedSays('Weekly report', a.steps, r, a.swaps), '**Done: Weekly report.** With “November” in place of “October”.');
});
test('a control that is not there stops it honestly, at that step', async () => {
  const steps = kept(report), d = desk('Mail', mail.filter((e) => e.name !== 'Subject:')), r = await replay(steps, d.p, { askFor, blockedApps: [], waitMs: 500 });
  assert.deepEqual(r, { end: 'lost', done: 3, at: 3, why: 'I could not find the field “Subject:” in Mail.' });
  assert.deepEqual(d.did, ['open Mail', 'click New Message', 'type maya@example.com in To:']);
  assert.equal(playedSays('Weekly report', steps, r), '**I stopped at step 4 of 5.** I could not find the field “Subject:” in Mail. Steps 1 to 3 are done.');
  const gone = await replay([{ do: 'app', app: 'Missing' }], desk('Mail', []).p, { askFor, blockedApps: [], waitMs: 100 }); assert.equal(gone.end, 'lost'); assert.equal(gone.done, 0);
  const grey = await replay(kept(report), desk('Mail', mail.map((e) => (e.name === 'New Message' ? { ...e, enabled: false } : e))).p, { askFor, blockedApps: [], waitMs: 100 });
  assert.equal(grey.why, '“New Message” in Mail can’t be pressed right now.');
  const bare = await replay([{ do: 'app', app: 'Mail' }, { do: 'click', app: 'Mail', role: 'other', name: '' }], desk('Mail', mail).p, { askFor, blockedApps: [] }); assert.equal(bare.end, 'lost'); assert.match(bare.why!, /without a name/);
});
test('a control that takes a moment to appear is waited for', async () => {
  const d = desk('Mail', mail, { appears: { 'New Message': 4 } }), r = await replay(kept(report), d.p, { askFor, blockedApps: [] });
  assert.equal(r.end, 'done');
});
test('a password is the person’s: it stops there and can go on after', async () => {
  const steps: ShownStep[] = [{ do: 'app', app: 'Safari' }, { do: 'type', app: 'Safari', role: 'textfield', name: 'Email', text: 'maya@example.com' }, { do: 'yours', app: 'Safari', why: 'password' }, { do: 'click', app: 'Safari', role: 'button', name: 'Continue' }];
  const d = desk('Safari', [{ role: 'textfield', name: 'Email' }, { role: 'password', name: 'Password' }, { name: 'Continue' }]), r = await replay(steps, d.p, { askFor, blockedApps: [] });
  assert.deepEqual(r, { end: 'yours', done: 2, at: 2, why: 'password' }); assert.ok(!d.did.some((x) => /Password|Continue/.test(x)));
  assert.equal(playedSays('Sign in', steps, r), '**The next step is yours.** Type your password yourself, then say “go on”. Steps 1 to 2 are done.');
  const rest = await replay(steps, d.p, { askFor, blockedApps: [], from: r.at + 1 }); assert.equal(rest.end, 'done'); assert.equal(d.did.at(-1), 'click Continue');
  // Even a step that slipped into a file by hand is not typed into a password box.
  const forged = await replay([{ do: 'app', app: 'Safari' }, { do: 'type', app: 'Safari', role: 'textfield', name: 'Password', text: 'x' }], d.p, { askFor, blockedApps: [] }); assert.equal(forged.end, 'yours');
});
test('a replay never pays, also when asking is turned off', async () => {
  const steps: ShownStep[] = [{ do: 'app', app: 'Safari' }, { do: 'click', app: 'Safari', role: 'button', name: 'Add to cart' }, { do: 'click', app: 'Safari', role: 'button', name: 'Place your order' }];
  const d = desk('Safari', [{ name: 'Add to cart' }, { name: 'Place your order' }]), r = await replay(steps, d.p, { askFor: { send: false, delete: false, pay: false, system: false, install: false }, blockedApps: [] });
  assert.deepEqual(r, { end: 'yours', done: 2, at: 2, why: 'pay' }); assert.deepEqual(d.did, ['open Safari', 'click Add to cart']); assert.equal(d.asked.length, 0);
  assert.match(playedSays('Order', steps, r), /^\*\*I stopped before paying\.\*\*/);
});
test('a Return that sends a chat message asks first, and deleting does too', async () => {
  const chat: ShownStep[] = [{ do: 'app', app: 'WhatsApp' }, { do: 'type', app: 'WhatsApp', role: 'textarea', name: 'Type a message', text: 'On my way' }, { do: 'key', app: 'WhatsApp', keys: 'return' }];
  const d = desk('WhatsApp', [{ role: 'textarea', name: 'Type a message' }], { say: () => false }), r = await replay(chat, d.p, { askFor, blockedApps: [] });
  assert.equal(r.end, 'no'); assert.equal(d.asked[0]!.guard, 'send'); assert.equal(d.asked[0]!.preview, 'On my way'); assert.ok(!d.did.includes('key return'));
  const bin = desk('Photos', [{ name: 'Delete' }]), b = await replay([{ do: 'app', app: 'Photos' }, { do: 'click', app: 'Photos', role: 'button', name: 'Delete' }], bin.p, { askFor, blockedApps: [] });
  assert.equal(b.end, 'done'); assert.equal(bin.asked[0]!.guard, 'delete');
});
test('a blocked app and a stop end it at once', async () => {
  const d = desk('Signal', [{ name: 'Maya' }]), r = await replay([{ do: 'app', app: 'Signal' }, { do: 'click', app: 'Signal', role: 'button', name: 'Maya' }], d.p, { askFor, blockedApps: ['signal'] });
  assert.equal(r.end, 'blocked'); assert.deepEqual(d.did, []);
  const s = desk('Mail', mail), stopped = await replay(kept(report), { ...s.p, stopped: () => s.did.length >= 2 }, { askFor, blockedApps: [] });
  assert.equal(stopped.end, 'stopped'); assert.equal(s.did.length, 2); assert.equal(playedSays('x', kept(report), stopped), 'Stopped.');
});
test('the name has to be the same, a counter in it may differ', () => {
  const el = (role: string, name: string, enabled = true): ScreenElement => ({ id: 1, role, name, value: '', rect: [0, 0, 1, 1], focused: false, enabled });
  const list = [el('text', 'Send'), el('button', 'Send Later'), el('button', 'Send'), el('row', 'Inbox, 5 unread')];
  assert.equal(locate(list, { role: 'button', name: 'Send' }), list[2]); assert.equal(locate(list, { role: 'button', name: 'Sen' }), undefined);
  assert.equal(locate(list, { role: 'row', name: 'Inbox, 3 unread' }), list[3]); assert.equal(locate(list, { role: 'link', name: 'send' }), list[2]); assert.equal(locate(list, { role: 'button', name: '' }), undefined);
});
