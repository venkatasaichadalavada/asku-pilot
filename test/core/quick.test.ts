// How long it takes from the words to the first thing that happens, with a pretend computer and a pretend clock. The times
// of the helper are typical ones; what counts here is how many calls and how much waiting come before the first action.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EventEmitter } from 'node:events';
import { after, mock, test } from 'node:test';

const dir = mkdtempSync(join(tmpdir(), 'pilot-quick-')); (globalThis as any).quickTest = { dir, onOpen: (_: string) => {} };
after(() => rmSync(dir, { recursive: true, force: true }));
const electron = `const t = globalThis.quickTest, open = async (u) => { t.onOpen(u); return ''; };
export const app = { getPath: (n) => t.dir + '/' + n, getAppPath: () => t.dir, isPackaged: false, getVersion: () => '1.0.0' }, shell = { openPath: open, openExternal: open }, screen = { getCursorScreenPoint: () => ({ x: 0, y: 0 }), dipToScreenPoint: (p) => p, screenToDipPoint: (p) => p, getDisplayNearestPoint: () => ({ bounds: { x: 0, y: 0, width: 1, height: 1 } }), on() {} }, safeStorage = { isEncryptionAvailable: () => false };
export class BrowserWindow {}; export class Notification { static isSupported() { return false; } }
export const session = {}, net = {}, powerMonitor = { on() {} }; export default {};`;
registerHooks({ resolve: (s, c, next) => (s === 'electron' ? { url: `data:text/javascript,${encodeURIComponent(electron)}`, shortCircuit: true } : next(s, c)) });
const { Pilot } = await import('../../src/main/pilot.ts'), { Store } = await import('../../src/main/store.ts');
const real = setImmediate;

type El = { id: number; role: string; name: string; value: string; rect: [number, number, number, number]; focused: boolean; enabled: boolean };
let ids = 0; const el = (role: string, name: string, y: number, value = '', w = 300): El => ({ id: ++ids, role, name, value, rect: [100, y, w, 30], focused: false, enabled: true });
const buttons = Array.from({ length: 10 }, (_, i) => el('button', `Tool ${i}`, i * 20));
const mice = ['Logitech Wireless Mouse M185', 'Acme Wireless Mouse Slim', 'Trust Wireless Mouse Primo'], results = mice.flatMap((m, i) => [el('link', m, 300 + i * 150), el('text', `$${12 + i}.99`, 340 + i * 150, '', 60)]);
const films = [1, 2, 3].map((i) => el('link', `Avengers Doomsday trailer ${i} by Marvel ${i}M views 2 minutes`, i * 150));

/** What each call costs on a computer that is neither new nor old, in milliseconds. */
const cost = (m: string, p: any) => m === 'snapshot' ? (p.elements === false ? 15 : (p.limit ?? 180) > 400 ? 120 : 60) + (p.image === false ? 0 : 60) : m === 'click' ? 60 : m === 'key' ? 50 : m === 'type' ? 60 + p.text.length * 4 : m === 'scroll' ? 90 : m === 'open_url' ? 120 : m === 'arrange' ? 60 : 3;
const acts = /^(?:click|key|type|scroll|open_url|open_app|arrange|open)$/;

function world(o: { app?: string; window?: string; elements?: El[]; badge?: boolean } = {}) {
  mock.timers.reset(); mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_800_000_000_000 });
  const t0 = Date.now(), at = { app: o.app ?? 'Finder', window: o.window ?? 'Desktop', elements: o.elements ?? buttons }, log: { m: string; p: any; at: number }[] = [], asked: { at: number; system: string; tools: string; text: string; max?: number }[] = [];
  let first = 0, picture = 0, cart = 0, typed = '', queue: Promise<unknown> = Promise.resolve(); const later = (ms: number, f: () => void) => void setTimeout(f, ms), act = () => { first ||= Date.now(); };
  const go = (url: string) => {
    const u = new URL(url); at.app = 'Safari'; at.window = 'Untitled'; at.elements = [];
    if (/youtube/.test(url)) { later(300, () => { at.window = `${u.searchParams.get('search_query') ?? ''} - YouTube`; }); later(500, () => { at.elements = films; }); }
    else if (/cart/.test(url)) later(600, () => { at.window = 'Amazon.com Shopping Cart'; at.elements = cart ? [el('link', mice[0]!, 300), el('text', 'Subtotal (1 item): $12.99', 400), el('button', 'Proceed to checkout', 500)] : []; });
    else if (/amazon/.test(url)) { later(300, () => { at.window = 'Amazon.com : wireless mouse'; }); later(800, () => { at.elements = results; }); }
  };
  (globalThis as any).quickTest.onOpen = (u: string) => { act(); log.push({ m: 'open', p: u, at: Date.now() - t0 }); if (/^https?:/.test(u)) go(u); };
  const doIt = (m: string, p: any): any => {
    if (m === 'snapshot') { if (p.image !== false) picture++; return { app: at.app, window: at.window, pid: 7, elements: p.elements === false ? [] : at.elements, display: [0, 0, 1000, 800], image: p.image === false ? undefined : { jpeg: 'x', w: 1000, h: 800 } }; }
    if (m === 'apps') return { apps: [{ name: at.app, pid: 7, front: true }] };
    if (m === 'open_url') go(p.url); if (m === 'type') typed = p.text; if (m === 'key' && p.keys === 'enter' && /^https?:/.test(typed)) { go(typed); typed = ''; }
    if (m === 'click') {
      const e = at.elements.find((x) => x.id === p.element), was = at.window;
      if (e && films.includes(e)) later(300, () => { at.window = `${e.name.split(' by ')[0]} - YouTube`; });
      else if (e?.name === mice[0]) later(500, () => { if (at.window === was) { at.window = `Amazon.com: ${mice[0]}`; at.elements = [el('link', 'Cart 0', 20), el('text', mice[0]!, 200), el('button', 'Add to cart', 400)]; } });
      else if (e?.name === 'Add to cart') later(400, () => { cart++; at.elements = at.elements.map((x) => x.name === 'Cart 0' ? { ...x, name: o.badge === false ? x.name : 'Cart 1' } : x); });
      else if (e?.name === 'Proceed to checkout') later(500, () => { at.window = 'Amazon Checkout'; });
    }
    return {};
  };
  // One request after the other, like the real helper.
  const helper = Object.assign(new EventEmitter(), { call: (m: string, p: any = {}) => { const mine = queue.then(async () => { const ms = cost(m, p); if (acts.test(m)) act(); log.push({ m, p, at: Date.now() - t0 }); await new Promise<void>((r) => setTimeout(r, ms)); return doIt(m, p); }); queue = mine.catch(() => {}); return mine; } });
  const store = new Store(), engine = { awake: () => true, installed: () => ['tiny'], has: () => true, use: async () => ({ key: '', base: '' }) }, w = { isDestroyed: () => false, isFocused: () => false, isVisible: () => true, setBounds() {}, showInactive() {}, webContents: { send() {} }, getBounds: () => ({ x: 0, y: 0, width: 1, height: 1 }) };
  store.log = []; store.settings = { ...store.settings, provider: 'local', model: 'tiny' }; store.record = (() => {}) as any;
  const pilot = new Pilot(helper as any, store, engine as any, w as any, w as any), inner = pilot as any, names = ['Safari', 'Notes'];
  Object.defineProperty(inner.installed, 'names', { value: names }); inner.installed.path = (n: string) => (names.includes(n) ? n : null); inner.installed.refresh = async () => {};
  inner.connect = async () => ({ complete: async (r: any) => { asked.push({ at: Date.now() - t0, system: r.system, tools: JSON.stringify(r.tools), text: r.turns.at(-1)?.text ?? '', max: r.max }); await new Promise<void>((d) => setTimeout(d, 300)); return { text: 'It is a list of tools.', calls: [], usage: { input: 1, output: 1, cached: 0 }, stop: 'end' }; } });
  const turn = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => real(r)); };
  /** Lets the pretend time pass until something is so. */
  const until = async (ok: () => boolean, ms = 60_000) => { for (let i = 0; i < ms / 5 && !ok(); i++) { await turn(); if (!ok()) mock.timers.tick(5); } await turn(); };
  const calls = (m: string) => log.filter((x) => x.m === m).length;
  return { pilot, inner, helper, store, at, log, asked, calls, until, get first() { return first ? first - t0 : -1; }, get pictures() { return picture; }, get now() { return Date.now() - t0; }, get cart() { return cart; },
    before: () => log.slice(0, log.findIndex((x) => acts.test(x.m))).filter((x) => x.m === 'snapshot').length,
    run: async (words: string) => { let over = false; void inner.run(words).then(() => { over = true; }); await until(() => over); assert.ok(over); return Date.now() - t0; } };
}
const say = (w: ReturnType<typeof world>, text: string) => w.helper.emit('speech', { text, final: false });
after(() => mock.timers.reset());

test('an app opens with no look at the screen before it', async () => { const w = world(), ms = await w.run('open Notes'); assert.equal(w.before(), 0); assert.ok(w.first <= 5, `${w.first}`); assert.ok(ms <= 50, `${ms}`); });
test('a site opens after one look at the window in front', async () => { const w = world(), ms = await w.run('open amazon.com'); assert.equal(w.before(), 1); assert.ok(w.first <= 40, `${w.first}`); assert.ok(ms <= 1000, `${ms}`); });
test('a window moves after one short look', async () => { const w = world(), ms = await w.run('make this window bigger'); assert.equal(w.calls('arrange'), 1); assert.equal(w.before(), 1); assert.ok(w.first <= 40, `${w.first}`); assert.ok(ms <= 1000, `${ms}`); });
test('a shop: the window in front is asked for once, and its page opens at once', async () => {
  const w = world(), ms = await w.run('find the cheapest wireless mouse on Amazon'); assert.equal(w.before(), 1); assert.ok(w.first <= 40, `${w.first}`); assert.match(w.at.window, /M185/); assert.ok(ms <= 3500, `${ms}`);
});
test('into the cart: a new number on the sign ends the wait, and the cart itself still has to show it', async () => {
  const w = world(), ms = await w.run('add the cheapest wireless mouse on Amazon to my cart'); assert.equal(w.cart, 1); assert.match(w.pilot.state.reply, /is in your Amazon cart/); assert.ok(ms <= 6500, `${ms}`);
  const slow = world({ badge: false }), long = await slow.run('add the cheapest wireless mouse on Amazon to my cart'); assert.match(slow.pilot.state.reply, /is in your Amazon cart/); assert.ok(long > ms + 3000 && long < 12_000, `${long}`);
});
test('a video is searched for after one full look, and played as soon as the results are there', async () => {
  const w = world(), ms = await w.run('play Avengers Doomsday trailer'); assert.match(w.at.window, /trailer 1 - YouTube/); assert.ok(w.first <= 250, `${w.first}`); assert.ok(ms <= 2000, `${ms}`);
});
test('a model on this computer gets its first question within a quarter of a second, with no picture taken for it', async () => {
  const w = world(); await w.run('what are the tools on this screen for'); assert.ok(w.asked[0]!.at <= 250, `${w.asked[0]!.at}`); assert.equal(w.pictures, 0);
});
test('a list that says too little still brings the picture', async () => { const w = world({ elements: buttons.slice(0, 2) }); await w.run('click on the red lamp in the middle'); assert.ok(w.pictures > 0); });
test('a status shows before the first look comes back', async () => { const w = world(); void w.inner.run('click on the red lamp in the middle'); assert.equal(w.pilot.state.mode, 'work'); assert.ok(w.pilot.state.status); await w.until(() => !w.inner.starting); });

test('the screen is read while they speak, and the real request begins with the very same words', async () => {
  const w = world({ elements: buttons }); w.pilot.state.listening = true; const task = 'click on the big red lamp in the middle';
  say(w, 'click on the big'); await w.until(() => w.asked.length === 1, 2000); assert.equal(w.asked[0]!.max, 1);
  say(w, task); const said = w.now; await w.until(() => w.asked.some((a) => a.max !== 1), 5000);
  const ahead = w.asked.filter((a) => a.max === 1), first = w.asked.find((a) => a.max !== 1)!; assert.equal(ahead.length, 2);
  assert.ok(first.at - said <= 1250, `${first.at - said}`); assert.equal(ahead[1]!.system, first.system); assert.equal(ahead[1]!.tools, first.tools); assert.equal(ahead[1]!.text, first.text); assert.equal(w.pictures, 0);
  assert.ok(first.text.startsWith(ahead[0]!.text.trimEnd()));
});
test('reading ahead never decides where text goes', async () => { const w = world(); w.pilot.state.listening = true; say(w, 'click on the big'); await w.until(() => w.asked.length === 1, 2000); assert.equal(w.inner.place, 0); });
test('nothing gets ready for talk that asks for nothing', async () => { const w = world(); w.pilot.state.listening = true; say(w, 'yeah he was there with us'); await w.until(() => false, 1500); assert.equal(w.asked.length, 0); });

/** How long he stays silent after these words before he begins. */
const pause = async (text: string) => { const w = world(); w.pilot.state.listening = true; let begun = -1; w.inner.request = () => { begun = w.now; }; say(w, text); await w.until(() => begun >= 0, 8000); return begun; };
test('a clear request starts within a second, and what is written, sent, bought or kept waits longer', async () => {
  for (const t of ['open Safari', 'go to 2:30 in the video', 'click on the big red lamp in the middle', 'find the cheapest wireless mouse on amazon']) assert.ok(await pause(t) <= 850, t);
  for (const t of ['tell Maya I will be late today', 'delete the old files in my downloads', 'add the cheapest wireless mouse on amazon to my cart', 'write a packing list for my trip to Paris', 'every day at 9 AM open my email please', 'reply to Maya that I will be late']) assert.ok(await pause(t) >= 1500, t);
  assert.ok(await pause('click on the big red lamp and') >= 6000);
});
test('the room has to be quiet for just under half a second, not for a whole new round', async () => {
  const w = world(); w.pilot.state.listening = true; let begun = -1; w.inner.request = () => { begun = w.now; }; say(w, 'open Safari'); setTimeout(() => { w.inner.voice.at = Date.now(); }, 100); await w.until(() => begun >= 0, 3000); assert.ok(begun >= 540 && begun <= 600, `${begun}`);
});
test('an address is only typed into the app that was looked at', async () => {
  const w = world({ app: 'Safari', window: 'YouTube' }); let over = false; void w.inner.openPage('https://www.youtube.com/results?search_query=cats').then(() => { over = true; }); await w.until(() => over);
  const keys = w.log.filter((x) => /^(?:key|type)$/.test(x.m)); assert.ok(keys.length >= 4 && keys.every((k) => k.p.pid === 7)); assert.equal(w.inner.place, 0);
});
test('Stop ends a shop search in the middle', async () => { const w = world(); setTimeout(() => w.pilot.stop(), 900); await w.run('find the cheapest wireless mouse on Amazon'); assert.equal(w.calls('click'), 0); assert.equal(w.pilot.busy, false); });
