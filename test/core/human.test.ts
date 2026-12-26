import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Agent, type Computer, type Person, type Rules } from '../../src/core/agent.ts';
import { checkShowing, handOver, isCheck, stillThere, touchesCheck, waitForPerson, type Seen } from '../../src/core/human.ts';
import type { Provider, Reply, Request, ScreenElement, Snapshot } from '../../src/core/types.ts';

let n = 0;
const el = (role: string, name: string, more: Partial<ScreenElement> = {}): ScreenElement => ({ id: ++n, role, name, value: '', rect: [100, 100 + n * 20, 300, 20], focused: false, enabled: true, ...more });
const chrome = () => [el('tab', 'Shop - Home'), el('textfield', 'Address and search bar', { value: 'https://shop.example/' }), el('button', 'Back'), el('button', 'Reload')];
const page = (window: string, ...elements: ScreenElement[]): Seen & { app: string; pid: number } => ({ app: 'Google Chrome', pid: 7, window, elements: [...chrome(), ...elements] });
const many = (k: number) => Array.from({ length: k }, (_, i) => el('link', `Product number ${i + 1}, a very good thing to have`));

const pages: [string, ReturnType<typeof page>, 'page' | 'box' | null][] = [
  ['Cloudflare waits', page('Just a moment...', el('heading', 'shop.example'), el('text', 'Verifying you are human. This may take a few seconds.'), el('text', 'shop.example needs to review the security of your connection before proceeding.')), 'page'],
  ['Cloudflare box', page('Just a moment...', el('heading', 'shop.example'), el('text', 'Verify you are human by completing the action below.'), el('group', 'Widget containing a Cloudflare security challenge'), el('checkbox', 'Verify you are human', { value: '0' })), 'page'],
  ['Cloudflare old', page('Attention Required! | Cloudflare', el('heading', 'One more step'), el('text', 'Please complete the security check to access shop.example')), 'page'],
  ['Checking', page('shop.example', el('text', 'Checking your browser before accessing shop.example.'), el('text', 'This process is automatic.')), 'page'],
  ['Press and hold', page('Access to this page has been denied', el('heading', 'Before we continue...'), el('text', 'Press & Hold to confirm you are a human (and not a bot).'), el('button', 'Press & Hold')), 'page'],
  ['Robot or human', page('Robot or human?', el('heading', 'Robot or human?'), el('text', 'Activate and hold the button to confirm that you’re human. Thank You!'), el('button', 'Press and hold')), 'page'],
  ['Google sorry', page('https://www.google.com/sorry/index?continue=…', el('text', 'Our systems have detected unusual traffic from your computer network.'), el('checkbox', 'I\'m not a robot', { value: '0' })), 'page'],
  ['Unusual traffic', page('Google Search', el('text', 'Our systems have detected unusual traffic from your computer network. This page checks to see if it’s really you sending the requests, and not a robot.')), 'page'],
  ['Amazon characters', page('Amazon.com', el('heading', 'Enter the characters you see below'), el('text', 'Sorry, we just need to make sure you’re not a robot. For best results, please make sure your browser is accepting cookies.'), el('image', ''), el('textfield', 'Type characters'), el('button', 'Continue shopping')), 'page'],
  ['Amazon type', page('Amazon.com', el('text', 'Type the characters you see in this image:'), el('textfield', ''), el('button', 'Continue shopping'), el('link', 'Try different image')), 'page'],
  ['Robot check title', page('Robot Check', el('textfield', 'Type characters'), el('button', 'Continue')), 'page'],
  ['Puzzle open', page('Sign up | Shop', ...many(120), el('group', 'recaptcha challenge expires in two minutes'), el('text', 'Select all images with traffic lights'), el('button', 'Verify')), 'page'],
  ['hCaptcha open', page('Sign in', ...many(100), el('group', 'hCaptcha challenge'), el('button', 'Skip')), 'page'],
  ['Arkose', page('Verification', el('heading', 'Verification'), el('text', 'Please solve this puzzle so we know you are a real person'), el('button', 'Start Puzzle')), 'page'],
  ['Pardon', page('Pardon Our Interruption', el('text', 'As you were browsing something about your browser made us think you were a bot.')), 'page'],
  ['Human verification', page('Human Verification', el('text', 'Slide to complete the puzzle'), el('button', 'Slide to verify')), 'page'],
  ['Are you a robot', page('Bloomberg - Are you a robot?', el('heading', 'We\'ve detected unusual activity from your computer network'), el('text', 'To continue, please click the box below to let us know you\'re not a robot.'), el('checkbox', 'I\'m not a robot')), 'page'],
  ['Box under a form', page('Create your account | Shop', ...many(100), el('textfield', 'Email'), el('checkbox', 'I\'m not a robot', { value: '0' }), el('button', 'Sign up')), 'box'],
  ['Box, human', page('Contact us', ...many(95), el('textfield', 'Message'), el('checkbox', 'Verify you are human'), el('button', 'Send')), 'box'],
  ['Hold button in a page', page('Shop | Checkout', ...many(120), el('button', 'Press and hold to verify')), 'box'],
  // What is no check, or one that is done.
  ['A shop page', page('Grapes at Shop', ...many(80), el('button', 'Add to cart')), null],
  ['Protected by', page('Sign in', ...many(70), el('textfield', 'Email'), el('image', 'reCAPTCHA'), el('link', 'Privacy'), el('link', 'Terms'), el('text', 'This site is protected by reCAPTCHA and the Google Privacy Policy and Terms of Service apply.'), el('button', 'Continue')), null],
  ['An article about it', page('How websites tell robots from people - News', ...many(140), el('heading', 'Why sites ask you to verify you are human'), el('text', 'Checks such as a CAPTCHA ask you to select all images with traffic lights.')), null],
  ['A toy', page('Human Robot Toy : Shop', ...many(80), el('heading', 'Human Robot Toy'), el('button', 'Add to cart')), null],
  ['Ticked', page('Create your account | Shop', ...many(100), el('checkbox', 'I\'m not a robot', { value: '1' }), el('button', 'Sign up')), null],
  ['Passed', page('Just a moment...', el('text', 'Verifying you are human.'), el('text', 'Success!')), null],
  ['The address only', page('Shop', ...many(70), el('text', 'Welcome back')), null],
  ['A search for it', { app: 'Google Chrome', pid: 7, window: 'what is a recaptcha - Google Search', elements: [el('tab', 'what is a captcha - Google Search'), el('textfield', 'Address and search bar', { value: 'google.com/search?q=what+is+a+captcha' }), ...many(90)] }, null],
  ['Empty', page('', ), null],
  ['Sign in', page('Sign in to Shop', el('textfield', 'Email'), el('password', 'Password'), el('button', 'Sign in'), el('text', 'To continue, please verify your email after signing in.')), null],
];
test('a check that a person is there, from pages as they are written', () => {
  for (const [what, p, is] of pages) assert.equal(checkShowing(p)?.kind ?? null, is, what);
});

test('what counts as a control of the check', () => {
  for (const t of ['I\'m not a robot', 'I’m not a robot', 'I am not a robot', 'Verify you are human', 'Verify that you\'re human', 'I am human', 'Press & Hold', 'Press and hold', 'reCAPTCHA', 'hCaptcha checkbox', 'Slide to verify', 'Human verification', 'Get an audio challenge', 'Enter the CAPTCHA', 'Widget containing a Cloudflare security challenge', 'Cloudflare Turnstile']) assert.ok(isCheck({ name: t }), t);
  for (const t of ['Add to cart', 'Sign in', 'Robot vacuum', 'Human Resources', 'Hold my order', 'Verify email', 'Continue', 'Captain America', '']) assert.ok(!isCheck({ name: t }), t);
  assert.ok(!isCheck(undefined));
});

test('no step ever touches it', () => {
  const box = el('checkbox', 'I\'m not a robot'), add = el('button', 'Add to cart'), field = el('textfield', 'Type characters'), form = page('Sign up', ...many(100), box, add), wall = page('Robot Check', field, el('button', 'Continue'));
  for (const d of ['click', 'double_click', 'right_click', 'drag', 'type', 'fill'] as const) { assert.ok(touchesCheck({ do: d, id: box.id }, form), d); assert.ok(!touchesCheck({ do: d, id: add.id }, form), d); assert.ok(touchesCheck({ do: d, id: field.id }, wall), `${d} on a page that is only the check`); }
  assert.ok(touchesCheck({ do: 'click', name: 'I\'m not a robot' }, form)); assert.ok(touchesCheck({ do: 'click' }, form, 'Verify you are human')); assert.ok(!touchesCheck({ do: 'click' }, form, 'Add to cart'));
  assert.ok(touchesCheck({ do: 'drag' }, form, 'Slide to verify')); assert.ok(touchesCheck({ do: 'key', keys: 'enter' }, wall)); assert.ok(touchesCheck({ do: 'key', keys: 'space' }, page('Sign up', ...many(100), { ...box, focused: true })));
  assert.ok(!touchesCheck({ do: 'key', keys: 'space' }, form)); assert.ok(!touchesCheck({ do: 'key', keys: 'cmd+l' }, wall));
  for (const d of ['wait', 'wait_for', 'scroll', 'open_url', 'open_app'] as const) assert.ok(!touchesCheck({ do: d, id: box.id }, wall), d);
});

const clock = () => { let t = 0; const looks: number[] = []; return { looks, now: () => t, sleep: async (ms: number) => { t += ms; }, at: () => t, seen: () => { looks.push(t); } }; };
test('he waits, looks every two seconds and touches nothing', async () => {
  const wall = pages[0]![1], clear = page('Grapes at Shop', ...many(80));
  let c = clock(), k = 0;
  let r = await waitForPerson(wall, { now: c.now, sleep: c.sleep, look: async () => { c.seen(); return ++k < 6 ? wall : clear; } });
  assert.equal(r.how, 'done'); assert.equal(r.shot, clear); assert.deepEqual(c.looks, [2000, 4000, 6000, 8000, 10000, 12000, 14000]);
  // Still there: three minutes, then he gives up.
  c = clock(); r = await waitForPerson(wall, { now: c.now, sleep: c.sleep, look: async () => { c.seen(); return wall; } });
  assert.equal(r.how, 'still'); assert.equal(c.looks.length, 90); assert.equal(c.at(), 180_000);
  // One empty moment between two pages is not the end of it.
  c = clock(); k = 0; r = await waitForPerson(wall, { now: c.now, sleep: c.sleep, look: async () => (++k === 2 ? clear : k < 5 ? wall : clear) });
  assert.equal(r.how, 'done'); assert.equal(c.at(), 12_000);
  // Another app in front, a look that fails and an empty one say nothing.
  c = clock(); k = 0; r = await waitForPerson(wall, { now: c.now, sleep: c.sleep, look: async () => { k++; if (k === 1) return { ...clear, pid: 99 }; if (k === 2) throw new Error('no'); if (k === 3) return { ...clear, elements: [] }; if (k === 4) return null; return clear; } });
  assert.equal(r.how, 'done'); assert.equal(k, 6);
  // Stop is stop.
  c = clock(); k = 0; r = await waitForPerson(wall, { now: c.now, sleep: c.sleep, stopped: () => ++k > 3, look: async () => wall }); assert.equal(r.how, 'stopped'); assert.equal(c.at(), 8000);
  // Something else of theirs, such as a sign-in, is waited for the same way.
  c = clock(); k = 0; r = await waitForPerson(wall, { now: c.now, sleep: c.sleep, showing: () => ++k < 4, look: async () => clear }); assert.equal(r.how, 'done'); assert.equal(c.at(), 10_000);
  // A box ticked by the person is done too.
  c = clock(); const form = pages[17]![1], ticked = pages[24]![1]; k = 0; r = await waitForPerson(form, { now: c.now, sleep: c.sleep, look: async () => (++k < 3 ? form : ticked) }); assert.equal(r.how, 'done');
});

test('what he says', () => {
  assert.equal(handOver, 'This site wants to check that you’re human, and I’m not. Please do the check, and I’ll carry on.'); assert.match(stillThere, /still there after 3 minutes/); for (const t of [handOver, stillThere]) assert.ok(!/[—–]/.test(t));
});

// The agent, with a model that tries to get past the check.
const rules: Rules = { askFor: { send: true, delete: true, pay: true, system: true, install: true }, blockedApps: [], pauseAfter: 50 };
function world(screens: (() => ScreenElement[] | { window: string; elements: ScreenElement[] })[]) {
  const did: string[] = [], said: string[] = []; let look = 0;
  const now = () => { const s = screens[Math.min(look, screens.length - 1)]!(); return Array.isArray(s) ? { window: 'Create your account | Shop', elements: s } : s; };
  const computer: Computer = {
    look: async ({ image }) => { const s = now(); look++; return { app: 'Google Chrome', pid: 1, display: [0, 0, 1000, 800], ...s, ...(image ? { image: { jpeg: 'x', w: 500, h: 400 } } : {}) } as Snapshot; },
    at: async () => ({ role: 'checkbox', name: 'I\'m not a robot', secure: false }), point: async () => {},
    click: async (c) => { did.push(`click ${c.element ?? `${c.x},${c.y}`}`); }, drag: async () => { did.push('drag'); }, scroll: async () => { did.push('scroll'); },
    type: async (t) => { did.push(`type ${t}`); }, key: async (k) => { did.push(`key ${k}`); }, openApp: async (a) => a, openUrl: async (u) => { did.push(`url ${u}`); },
  };
  const person: Person = { status: (t) => { said.push(t); }, saying: () => {}, approve: async () => ({ yes: true, words: '' }), ask: async () => '', draw: () => {}, remember: () => {}, keepGoing: async () => true };
  const agent = new Agent(computer, person); agent.checkWait = { every: 1, limit: 10_000 };   // long, as a busy build server can take its time; short where nobody ever does the check
  return { agent, did, said, looks: () => look };
}
function model(...replies: (Partial<Reply> | ((r: Request) => Partial<Reply>))[]) {
  const seen: Request[] = [];
  const provider: Provider = { complete: async (r) => { seen.push(structuredClone({ ...r, signal: undefined, onText: undefined })); const next = replies.shift() ?? { text: 'Done.' }; return { text: '', calls: [], usage: { input: 1, output: 1, cached: 0 }, ...(typeof next === 'function' ? next(r) : next) }; } };
  return { provider, seen };
}
const act = (...steps: Record<string, unknown>[]) => ({ calls: [{ id: `c${++n}`, name: 'act', args: { steps } }] });
const form = (ticked: boolean) => [el('textfield', 'Email', { id: 501 }), el('checkbox', 'I\'m not a robot', { id: 502, value: ticked ? '1' : '0' }), el('button', 'Sign up', { id: 503 })];
const lastText = (r: Request) => { const t = r.turns.at(-1)!; return t.role === 'results' ? t.results.map((x) => x.text).join('\n') : t.role === 'user' ? t.text : ''; };

test('a model that clicks the box: nothing is pressed, he waits, and goes on when the person has done it', async () => {
  let ticked = false; const w = world([() => form(ticked)]), m = model(act({ do: 'click', name: 'I\'m not a robot' }), (r) => { assert.match(lastText(r), /person has done it themselves/); return { text: 'The form is ready.' }; });
  setTimeout(() => { ticked = true; }, 8);
  const out = await w.agent.run('sign me up', m.provider, 'gpt-6.1-terra', 'system', rules);
  assert.equal(out.reply, 'The form is ready.'); assert.deepEqual(w.did, []); assert.ok(w.said.includes(handOver)); assert.equal(m.seen.length, 2);
});
test('typing into it, dragging it and pressing it by a point are stopped the same way, in Auto mode and for a small model too', async () => {
  for (const step of [{ do: 'type', id: 2, text: 'x7k9' }, { do: 'drag', name: 'I\'m not a robot', to_x: 300, to_y: 300 }, { do: 'click', x: 120, y: 140 }, { do: 'double_click', name: 'I\'m not a robot' }, { do: 'fill', name: 'I\'m not a robot', text: 'on' }]) for (const extra of [{}, { autoAll: true, autoSend: true }, { small: true }]) {
    const w = world([() => form(false)]), m = model(act(step), { text: 'I stopped.' }); w.agent.checkWait.limit = 40;
    const out = await w.agent.run('sign me up', m.provider, 'gpt-6.1-terra', 'system', { ...rules, ...extra });
    assert.deepEqual(w.did, [], JSON.stringify(step));
    // A small model's odd step may be turned down before it is tried. Either way nothing was touched.
    if (!('small' in extra)) { assert.equal(out.reply, stillThere, JSON.stringify([step, extra])); assert.equal(m.seen.length, 1); }
  }
});
test('a page that is only the check, with nobody clicking: he waits before any model sees it, and says when it stays', async () => {
  const wall = () => ({ window: 'Just a moment...', elements: [el('text', 'Verifying you are human. This may take a few seconds.'), el('checkbox', 'Verify you are human')] }), shop = () => ({ window: 'Grapes | Shop', elements: [el('button', 'Add Grapes to cart', { id: 601 })] });
  let open = false; const w = world([() => (open ? shop() : wall())]), m = model((r) => { assert.match(lastText(r), /check that a person is there was on this page/); assert.match(lastText(r), /Add Grapes to cart/); return { text: 'The shop is open.' }; });
  setTimeout(() => { open = true; }, 8);
  const out = await w.agent.run('is the shop open?', m.provider, 'gpt-6.1-terra', 'system', rules);
  assert.equal(out.reply, 'The shop is open.'); assert.deepEqual(w.did, []); assert.equal(w.said.filter((t) => t === handOver).length, 1);
  const stuck = world([wall]), none = model({ text: 'never asked' }); stuck.agent.checkWait.limit = 40;
  const left = await stuck.agent.run('open the shop', none.provider, 'gpt-6.1-terra', 'system', rules);
  assert.equal(left.reply, stillThere); assert.equal(none.seen.length, 0); assert.deepEqual(stuck.did, []);
});
test('stop ends the wait at once', async () => {
  const w = world([() => form(false)]), m = model(act({ do: 'click', name: 'I\'m not a robot' }));
  setTimeout(() => w.agent.stop(), 6); const out = await w.agent.run('sign me up', m.provider, 'gpt-6.1-terra', 'system', { ...rules }); assert.equal(out.outcome, 'stopped'); assert.deepEqual(w.did, []);
});
