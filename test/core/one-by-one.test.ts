// The real Pilot with a pretend computer and a pretend model: no window, no app, no network.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EventEmitter } from 'node:events';
import { after, test } from 'node:test';

const dir = mkdtempSync(join(tmpdir(), 'pilot-parts-')); (globalThis as any).pilotTest = { dir, opened: [] as string[], onOpen: (_: string) => {} };
after(() => rmSync(dir, { recursive: true, force: true }));
const electron = `const t = globalThis.pilotTest, open = async (u) => { t.opened.push(u); t.onOpen(u); return ''; };
export const app = { getPath: () => t.dir, getAppPath: () => t.dir, isPackaged: false, getVersion: () => '1.0.0' }, shell = { openPath: open, openExternal: open }, screen = { getCursorScreenPoint: () => ({ x: 0, y: 0 }), dipToScreenPoint: (p) => p, screenToDipPoint: (p) => p, getDisplayNearestPoint: () => ({ bounds: { x: 0, y: 0, width: 1, height: 1 } }), on() {} }, safeStorage = { isEncryptionAvailable: () => false };
export class BrowserWindow {}; export class Notification { static isSupported() { return false; } }
export const session = {}, net = {}, powerMonitor = { on() {} }; export default {};`;
registerHooks({ resolve: (s, c, next) => (s === 'electron' ? { url: `data:text/javascript,${encodeURIComponent(electron)}`, shortCircuit: true } : next(s, c)) });
const { Pilot } = await import('../../src/main/pilot.ts'), { Store } = await import('../../src/main/store.ts'), { ProviderProblem } = await import('../../src/core/providers/index.ts');

type El = { id: number; role: string; name: string; value?: string; focused?: boolean; rect: [number, number, number, number] };
const film = (id: number, name: string): El => ({ id, role: 'link', name, rect: [500, id * 150, 400, 40] });
const films = [film(1, 'Sponsored Avengers Doomsday trailer game 1M views 1 minute'), film(2, 'Avengers: Doomsday | Official Trailer by Marvel 90M views 2 minutes'), film(3, 'Avengers Doomsday Telugu Trailer by Marvel India 5M views 2 minutes'), film(4, 'Avengers Endgame Telugu Trailer by Marvel India 7M views 2 minutes'), film(5, 'Avengers Assemble scene by Marvel 7M views 2 minutes')];
/** A computer that only remembers. Addresses become pages, clicks on a film open it. */
function world(o: { app?: string; window?: string; elements?: El[]; model?: (task: string) => string | Error; dead?: boolean } = {}) {
  const at = { app: o.app ?? 'Finder', window: o.window ?? 'Desktop', elements: o.elements ?? [] as El[] }, did: string[] = [], asked: string[] = [], t = (globalThis as any).pilotTest;
  const go = (url: string) => { did.push(`url ${url}`); const u = new URL(url), q = u.searchParams.get('search_query'); if (!/Safari|Brave/.test(at.app)) at.app = 'Safari'; at.window = /youtube/.test(u.hostname) ? (q ? `${q} - YouTube` : 'YouTube') : u.hostname; at.elements = q ? films : []; };
  t.opened = []; t.onOpen = (u: string) => (/^https?:/.test(u) ? go(u) : (did.push(`app ${u}`), at.app = u, at.window = u === 'Microsoft Excel' ? 'Book1' : u, at.elements = u === 'Microsoft Excel' ? [{ id: 1, role: 'cell', name: 'A1', value: '', rect: [0, 0, 9, 9] }] : []));
  const helper = Object.assign(new EventEmitter(), { call: async (m: string, p: any = {}) => {
    if (m === 'snapshot') return { app: at.app, window: at.window, pid: 7, elements: p.elements === false ? [] : at.elements, display: [0, 0, 1000, 800], image: undefined };
    if (m === 'apps') return { apps: [{ name: at.app, pid: 7, front: true }] };
    if (m === 'open_url') { go(p.url); return {}; }
    if (m === 'open_app') { if (!names.includes(p.name)) throw new Error('No such app'); t.onOpen(p.name); return { app: p.name }; }
    if (m === 'type') { did.push(`type ${p.text}`); typed = p.text; return {}; }
    if (m === 'key') { did.push(`key ${p.keys}`); if (/Excel/.test(at.app)) { if (p.keys === 'ctrl+g') at.window = 'Go To'; else if (p.keys === 'enter' && at.window === 'Go To') { at.window = 'Book1'; row = 0; } else if (p.keys === 'enter' && typed) { at.elements = [...at.elements.filter((e) => e.name !== `A${++row}`), { id: 20 + row, role: 'cell', name: `A${row}`, value: typed, rect: [0, row * 9, 9, 9] }]; } if (p.keys === 'enter') typed = ''; return {}; } if (p.keys === 'enter' && /^https?:/.test(typed)) go(typed); if (p.keys === 'enter') typed = ''; return {}; }
    if (m === 'click') { const e = at.elements.find((x) => x.id === p.element); did.push(`click ${e?.name.split(' by ')[0]}`); if (e?.role === 'link' && !o.dead) { at.window = `${e.name.split(' by ')[0]} - YouTube`; at.elements = [{ id: 50, role: 'button', name: 'Full screen (f)', rect: [0, 0, 9, 9] }]; } return {}; }
    if (m === 'arrange') { did.push(`window ${p.how}`); return {}; }
    return {};
  } });
  const names = ['Brave Browser', 'Microsoft Word', 'Microsoft Excel', 'Safari']; let typed = '', row = 0;
  const store = new Store(), engine = { awake: () => true, installed: () => ['tiny'], has: () => true, use: async () => ({ key: '', base: '' }) }, wc = { send() {} }, w = { isDestroyed: () => false, isFocused: () => false, isVisible: () => true, setBounds() {}, showInactive() {}, webContents: wc, getBounds: () => ({ x: 0, y: 0, width: 1, height: 1 }) };
  store.log = []; store.settings = { ...store.settings, provider: 'local', model: 'tiny' };
  const pilot = new Pilot(helper as any, store, engine as any, w as any, w as any), inner = pilot as any;
  Object.defineProperty(inner.installed, 'names', { value: names }); inner.installed.path = (n: string) => (names.includes(n) ? n : null); inner.openIn = async (b: string, u: string) => { at.app = b; go(u); return true; };
  inner.connect = async () => ({ complete: async (r: any) => { const said = r.turns.at(-1)?.text ?? ''; asked.push(said); const a = o.model?.(said) ?? 'Done.'; if (a instanceof Error) throw a; return { text: a, calls: [], usage: { input: 1, output: 1, cached: 0 }, stop: 'end' }; } });
  return { pilot, store, did, asked, at, run: async (words: string) => { await inner.run(words); return { reply: pilot.state.reply, log: store.log, mode: pilot.state.mode }; } };
}
const clicks = (w: ReturnType<typeof world>) => w.did.filter((d) => /^(?:click|window)/.test(d));

test('the window first, then the trailer, with one entry and one answer', async () => {
  const w = world({ app: 'Safari', window: 'News' }), r = await w.run('Now increase the screen and put Avengers Doomsday trailer latest film');
  assert.deepEqual(clicks(w), ['window maximize', 'click Avengers: Doomsday | Official Trailer']); assert.equal(w.asked.length, 0);
  assert.equal(r.log.length, 1); assert.equal(r.log[0]!.outcome, 'done'); assert.match(r.reply, /Made it bigger\. Playing “Avengers: Doomsday \| Official Trailer”/); assert.equal(w.store.gathered, null);
});
test('Brave, YouTube and the film in Telugu', async () => {
  const w = world(); await w.run('Can you open Brave and search for YouTube and open Avengers Endgame Telugu trailer');
  assert.equal(w.at.app, 'Brave Browser'); assert.deepEqual(clicks(w), ['click Avengers Endgame Telugu Trailer']); assert.equal(w.asked.length, 0);
});
test('a search, then "play the trailer", "the Telugu one", and once more after the page is gone', async () => {
  const w = world(); await w.run('Can you open YouTube and search for Avengers Doomsday'); await w.run('play the trailer'); assert.deepEqual(clicks(w), ['click Avengers: Doomsday | Official Trailer']);
  await w.run('open the Telugu trailer'); assert.equal(clicks(w).at(-1), 'click Avengers Doomsday Telugu Trailer');
  w.at.app = 'Finder'; w.at.window = 'Desktop'; w.at.elements = []; await w.run('open the trailer'); assert.equal(clicks(w).length, 3); assert.equal(w.asked.length, 0);
});
test('"Open Avengers" on YouTube searches and plays', async () => {
  const w = world({ app: 'Safari', window: 'YouTube' }), r = await w.run('Open Avengers');
  assert.ok(w.did.some((d) => /search_query=Avengers$/.test(d)), w.did.join()); assert.equal(clicks(w).length, 1); assert.match(r.reply, /^Playing “Avengers/); assert.equal(w.asked.length, 0);
});
test('search, play it and keep it full screen', async () => {
  const w = world(); await w.run('Open YouTube and search for Avengers Doomsday and play it and keep it full screen');
  assert.deepEqual(clicks(w), ['click Avengers: Doomsday | Official Trailer', 'click Full screen (f)']); assert.equal(w.store.log.length, 1);
});
test('nothing is said to play while the title stays the same', async () => {
  const w = world({ app: 'Safari', window: 'YouTube', dead: true, model: () => 'I can’t open it.' }), r = await w.run('Open Avengers'); assert.doesNotMatch(r.reply, /Playing/); assert.ok(w.asked.length > 0);
});
test('only the part nothing here knows goes to the model, and a failure is told plainly', async () => {
  const w = world({ app: 'Safari', window: 'News', model: () => new ProviderProblem('offline', 'The model does not answer') }), r = await w.run('mute the sound and click on the red lamp and open Brave');
  assert.ok(w.asked.length > 0 && w.asked.every((a) => /Already done, don’t do it again: mute the sound/.test(a) && /Do only this part of it now: click on the red lamp/.test(a)), w.asked[0]);
  assert.equal(w.at.app, 'Safari'); assert.equal(r.log.length, 1); assert.equal(r.log[0]!.outcome, 'failed'); assert.match(r.log[0]!.reply, /couldn’t finish this part: “click on the red lamp”.*Done before that: “mute the sound”\. Not started: “open Brave”/); assert.equal(r.mode, 'problem');
});
test('names in rows go into the sheet without asking the model', async () => {
  const w = world(), r = await w.run('Open Excel, put Venkat in row 1 and Triveni in row 2'); assert.equal(w.asked.length, 0, w.asked[0]); assert.deepEqual(w.at.elements.map((e) => `${e.name} ${e.value}`), ['A1 Venkat', 'A2 Triveni']); assert.match(r.reply, /Venkat in row 1 and Triveni in row 2/); assert.equal(r.log.length, 1);
});
test('Stop ends all of it', async () => {
  const w = world({ app: 'Safari', window: 'News' }), going = w.run('Now increase the screen and put Avengers Doomsday trailer latest film'); setTimeout(() => w.pilot.stop(), 60);
  const r = await going; assert.equal(r.log.length, 1); assert.equal(r.log[0]!.outcome, 'stopped'); assert.match(r.reply, /^Stopped\./); assert.ok(!w.did.some((d) => /^click/.test(d))); assert.equal(w.pilot.busy, false);
});
test('rules in the instructions hold for every part, and a bigger model gets the whole request', async () => {
  const w = world({ app: 'Safari', window: 'News' }); w.store.settings = { ...w.store.settings, instructions: 'Never open YouTube.' };
  const r = await w.run('Now increase the screen and put Avengers Doomsday trailer latest film'); assert.match(r.reply, /I left that alone/); assert.ok(!w.did.some((d) => /youtube/.test(d)));
  const big = world({ app: 'Safari', window: 'News' }); big.store.settings = { ...big.store.settings, provider: 'custom', model: 'big', customBase: 'http://127.0.0.1:1' } as any; await big.run('Now increase the screen and put Avengers Doomsday trailer latest film');
  assert.ok(big.asked.length > 0 && /^Now increase the screen and put Avengers/.test(big.asked[0]!), big.asked[0]); assert.deepEqual(clicks(big), []);
});
