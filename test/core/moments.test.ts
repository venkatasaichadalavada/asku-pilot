// "Go to where Thor is fighting": the words, the player, the places to look at, the answers, and the real Pilot with a pretend video.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EventEmitter } from 'node:events';
import { after, test } from 'node:test';
import { whereabouts, another, apart, at, begins, chosen, clock, closer, lines, moment, played, player, route, stops, woven, written } from '../../src/core/moments.ts';
import { parts } from '../../src/core/parts.ts';

const yes: [string, string][] = [
  ['go to where Thor is fighting', 'Thor is fighting'], ['skip to the part where the car explodes', 'the car explodes'], ['take me to the scene with the red dress', 'the red dress'], ['find the moment he scores the goal', 'he scores the goal'], ['show me the part with Hulk', 'Hulk'], ['go to when they start singing', 'they start singing'],
  ['go to where Thor is fighting in the trailer', 'Thor is fighting'], ['can you go to the part where Hulk comes in the video please', 'Hulk comes'], ['go to wear Thor is fighting', 'Thor is fighting'], ['go to were Thor is fighting', 'Thor is fighting'], ['skip to the seen with the red car', 'the red car'], ['goto where Iron Man flies', 'Iron Man flies'], ['jump to the part were they dance', 'they dance'], ['go 2 where Thor is fighting', 'Thor is fighting'],
  ['go to where the car crash is', 'the car crash is'], ['where the hero enters', 'the hero enters'], ['the scene where they are dancing', 'they are dancing'], ['the part with the dog', 'the dog'], ['when the villain’s face is shown', 'the villain’s face is shown'], ['go to the last fight', 'fight'], ['the first time we see Hulk', 'Hulk'], ['go to the car chase scene', 'car chase'], ['take me to the fight scene', 'fight'],
  ['find the scene where Thor lifts the hammer', 'Thor lifts the hammer'], ['play the part where they kiss', 'they kiss'], ['scroll the playback to where Thor is there', 'Thor is there'], ['go to the exact moment the bomb goes off', 'the bomb goes off'], ['show me when the lion attacks', 'the lion attacks'], ['play from where the singer comes on stage', 'the singer comes on stage'], ['rewind to the part where he falls', 'he falls'],
  ['fast forward to the final battle scene', 'battle'], ['I want to see the part with the dragon', 'the dragon'], ['go to the point where the plane takes off', 'the plane takes off'], ['where he says I am Iron Man', 'he says I am Iron Man'], ['go to when they talk about the price', 'they talk about the price'], ['jump to the part about the battery', 'the battery'], ['show me the last scene with Captain America', 'Captain America'],
  ['in the video go to where the baby laughs', 'the baby laughs'], ['go to the part of the video where the dog jumps', 'the dog jumps'], ['skip ahead to where the train arrives', 'the train arrives'], ['go to where Thor and Hulk fight', 'Thor and Hulk fight'], ['move it to where Spiderman swings', 'Spiderman swings'], ['find the explosion scene', 'explosion'], ['the last time Loki smiles', 'Loki smiles'],
];
const not = ['go to where I work', 'go to the part about pricing on this page', 'go to 1:20', 'take me to where Ravi lives', 'go to where I left off', 'skip the part where he talks', 'skip the intro', 'go to the next part', 'go to the middle', 'go to the end of the video', 'go to the first tab', 'go to the last page', 'where is Thor', 'when does the movie end', 'show me where the settings are', 'find where the file is saved', 'go to youtube', 'find the place where I parked', 'go to the first video', 'play the second one', 'open the Thor trailer', 'play the fight song', 'go to the comments where people laugh', 'remind me when the show starts', 'tell me when he arrives', 'go to the last message', 'what happens when Thor fights', 'don’t go to where Thor fights', 'go to where it is', 'go to 10 percent', 'go to the part where I am in the document', 'scroll to the bottom', 'go to where Thor is fighting and pause', 'play the last song', 'go to the first link', 'open the last email'];
test('parts of a video, the way people ask for them', () => { assert.ok(yes.length >= 40); for (const [w, what] of yes) assert.equal(moment(w)?.what, what, w); });
test('and what is no part of a video', () => { assert.ok(not.length >= 30); for (const w of not) assert.equal(moment(w), null, w); });
test('how it is said back, and first and last', () => {
  assert.equal(moment('go to where Thor is fighting')!.say, 'the part where Thor is fighting'); assert.equal(moment('go to the last fight')!.say, 'the last fight'); assert.equal(moment('the first time we see Hulk')!.say, 'the first part with Hulk');
  assert.deepEqual(['go to the last fight', 'the first time we see Hulk', 'show me the part with Hulk'].map((w) => moment(w)!.order), ['last', 'first', 'best']); assert.deepEqual(['where he says hello', 'jump to the part about the battery', 'go to where Thor is fighting'].map((w) => moment(w)!.spoken), [true, true, false]);
});
test('exact times', () => {
  for (const [w, t] of [['go to 1:20', 80], ['go to 1 minute 20', 80], ['skip to 2:05', 125], ['go to 90 seconds', 90], ['go to one minute twenty', 80], ['jump to 1 minute and 20 seconds', 80], ['go to the 2 minute mark', 120], ['go to minute 3', 180], ['take me to 1:02:03', 3723], ['start from 0:30', 30], ['go to 1:20 in the video', 80]] as const) assert.equal(at(w), t, w);
  for (const w of ['go to 45', 'go to 10 percent', 'skip 10 seconds', 'go forward 90 seconds', 'go to 1:20 pm', 'go to youtube', 'go to channel 5']) assert.equal(at(w), null, w);
  assert.deepEqual([clock(92), clock(3723), clock(5)], ['1:32', '1:02:03', '0:05']);
});
test('the next one', () => { for (const w of ['not that one', 'the next one', 'no, the next one', 'wrong one', 'that’s not it', 'keep looking']) assert.ok(another(w), w); for (const w of ['next video', 'next tab', 'no', 'not now']) assert.ok(!another(w), w); });
test('a longer request keeps the scene whole', () => {
  assert.deepEqual(parts('open Avengers Doomsday trailer in full screen and go to the middle of the trailer and go to where Thor is fighting'), ['open Avengers Doomsday trailer', 'full screen', 'go to the middle of the trailer', 'go to where Thor is fighting']);
  assert.deepEqual(parts('go to where Thor and Hulk fight and make it full screen'), ['go to where Thor and Hulk fight', 'make it full screen']); assert.deepEqual(parts('open the trailer and find the moment when he falls'), ['open the trailer', 'find the moment when he falls']);
  assert.deepEqual(parts('open the trailer go to where Thor is fighting'), ['open the trailer', 'go to where Thor is fighting']); assert.equal(parts('tell Ravi to come and go to where Thor is fighting').length, 1); assert.equal(parts('type go to where Thor is fighting').length, 1);
});
const el = (o: object) => ({ id: 1, role: 'text', name: '', value: '', rect: [0, 0, 40, 12], focused: false, enabled: true, ...o }) as any;
test('reads the slider and the times beside it', () => {
  assert.deepEqual(played('1 minute 14 seconds of 2 minutes 28 seconds'), { at: 74, of: 148 }); assert.deepEqual(played('0 minutes 5 seconds of 1 hour 2 minutes 3 seconds'), { at: 5, of: 3723 }); assert.deepEqual(played('1:14 / 2:28'), { at: 74, of: 148 }); assert.deepEqual(played('74'), { at: 74, of: 0 }); assert.equal(played('100% volume'), null); assert.equal(played(''), null);
  const bar = el({ role: 'slider', name: 'Seek slider', value: '74', rect: [112, 600, 876, 5] }), p = player([bar, el({ role: 'button', name: 'Pause (k)' }), el({ role: 'slider', name: 'Volume', value: '50', rect: [200, 620, 60, 20] }), el({ name: '1:14', rect: [260, 620, 30, 12] }), el({ name: '2:28', rect: [300, 620, 30, 12] })], [0, 0, 1500, 900])!;
  assert.deepEqual([p.at, p.of, p.playing, p.ad], [74, 148, true, false]); assert.equal(p.rect[0], 100); assert.ok(p.rect[1] + p.rect[3] < 600); assert.equal(player([el({ role: 'button', name: 'Play' })], [0, 0, 10, 10]), null);
  assert.ok(player([bar, el({ role: 'button', name: 'Skip', rect: [800, 500, 80, 30] })], [0, 0, 1500, 900])!.ad);
});
test('where to look, and the keys that go there', () => {
  const real = stops(148, false), small = stops(148, true); assert.ok(real.gap <= 5 && real.times.length === 30, `${real.times.length}`); assert.ok(small.gap <= 2.5 && small.times.length <= 62); assert.ok(stops(7200, false).times.length <= 48); assert.ok(stops(20, false).times.every((t) => t > 0 && t < 20));
  assert.deepEqual(closer([50], 5, 1.5, 148, 7), [45.5, 47, 48.5, 50, 51.5, 53, 54.5]); assert.ok(closer([10, 60, 100], 5, 1.5, 148, 21).length <= 24); assert.ok(closer([1], 5, 1.5, 148, 7).every((t) => t >= 0));
  assert.deepEqual(route(74, 148), { keys: ['5'], lands: 74 }); assert.deepEqual(route(30, 148, 25), { keys: ['right'], lands: 30 }); assert.deepEqual(route(15, 148, 25), { keys: ['j'], lands: 15 }); for (let t = 0; t < 148; t += 3) { const r = route(t, 148, null, 8); assert.ok(Math.abs(r.lands - t) <= 5 && r.keys.length <= 8, `${t} ${JSON.stringify(r)}`); }
  assert.deepEqual(apart([50, 52, 90, 48], 5), [50, 90]); assert.equal(begins(53, [53, 50, 51.5, 40], 1.5), 50); assert.deepEqual(woven([[1, 2], [7], []]), [1, 7, 2]);
});
test('what a model answers', () => {
  for (const [s, l] of [['7, 3', [7, 3]], ['none', []], ['None of them shows it.', []], ['Pictures 3 and 5 show Thor fighting.', [3, 5]], ['**4**', [4]], ['[2, 9]', [2, 9]], ['5-7', [5, 6, 7]], ['14, 2', [2]], ['', []], ['1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12', []], ['<think>maybe 4</think> 6', [6]], ['Answer: none', []], ['The clearest is picture 8, then 2', [8]], ['7\n', [7]]] as [string, number[]][]) assert.deepEqual(chosen(s, 12), l, s);
});
test('captions and chapters answer by their words', () => {
  const row = (i: number, name: string) => el({ role: 'button', name, rect: [900, 100 + i * 30, 300, 20] }), list = lines([row(0, '4 seconds welcome everybody'), row(1, '1 minute, 2 seconds the battery lasts two days'), row(2, '1 minute, 30 seconds and now the price'), el({ name: 'Other video 12:01 5M views', rect: [900, 400, 300, 20] })], 148);
  assert.deepEqual(list.map((l) => l.at), [4, 62, 90]); assert.deepEqual(written(moment('go to when they talk about the battery')!, list), [62]); assert.deepEqual(written(moment('where he says welcome')!, list), [4]); assert.deepEqual(written(moment('go to where Thor is fighting')!, list), []);
});

// The real Pilot

const dir = mkdtempSync(join(tmpdir(), 'pilot-moments-')); (globalThis as any).pilotTest = { dir }; after(() => rmSync(dir, { recursive: true, force: true }));
const electron = `const t = globalThis.pilotTest; export const app = { getPath: () => t.dir, getAppPath: () => t.dir, isPackaged: false, getVersion: () => '1.0.0' }, shell = { openPath: async () => '', openExternal: async () => '' }, screen = { getCursorScreenPoint: () => ({ x: 0, y: 0 }), dipToScreenPoint: (p) => p, screenToDipPoint: (p) => p, getDisplayNearestPoint: () => ({ bounds: { x: 0, y: 0, width: 1, height: 1 } }), on() {} }, safeStorage = { isEncryptionAvailable: () => false };
export class BrowserWindow {}; export class Notification { static isSupported() { return false; } } export const session = {}, net = {}, powerMonitor = { on() {} }; export default {};`;
registerHooks({ resolve: (s, c, next) => (s === 'electron' ? { url: `data:text/javascript,${encodeURIComponent(electron)}`, shortCircuit: true } : next(s, c)) });
const { Pilot } = await import('../../src/main/pilot.ts'), { Store } = await import('../../src/main/store.ts');

/** A film of 148 seconds. A "picture" is the second it was taken at; the pretend page hands those through, and the pretend model knows what is on. */
function cinema(o: { scenes?: [number, number][]; preview?: boolean; typing?: boolean; at?: number; model?: (times: number[]) => string; onLook?: (n: number, w: any) => void; stuck?: boolean } = {}) {
  const of = 148, scenes = o.scenes ?? [[90, 97]], bar: [number, number, number, number] = [112, 600, 876, 5], v = { t: o.at ?? 20, playing: true, app: 'Safari', window: 'Avengers Doomsday Trailer - YouTube', over: null as number | null }, did: string[] = [], sheets: number[][] = [];
  let looks = 0; const go = (t: number) => { if (!o.stuck) v.t = Math.min(of, Math.max(0, t)); };
  const elements = () => [el({ id: 1, role: 'slider', name: 'Seek slider', value: String(Math.floor(v.t)), rect: bar }), el({ id: 2, role: 'button', name: v.playing ? 'Pause (k)' : 'Play (k)', rect: [112, 615, 30, 30] }), el({ id: 3, name: clock(v.t), rect: [260, 620, 30, 12] }), el({ id: 4, name: clock(of), rect: [300, 620, 30, 12] }), el({ id: 5, role: 'button', name: 'Full screen (f)', rect: [950, 615, 30, 30] }), el({ id: 6, role: 'textfield', name: 'Search', rect: [400, 60, 300, 30], focused: !!o.typing })];
  const helper = Object.assign(new EventEmitter(), { call: async (m: string, p: any = {}) => {
    if (m === 'snapshot') { if (p.image) o.onLook?.(++looks, w); return { app: v.app, pid: 7, window: v.window, display: [0, 0, 1500, 900], elements: p.elements === false ? [] : elements(), image: p.image ? { jpeg: JSON.stringify({ t: v.t, over: v.over }), w: 1280, h: 768 } : undefined }; }
    if (m === 'apps') return { apps: [{ name: v.app, pid: 7, front: true }] };
    if (m === 'key') { did.push(p.keys); if (/^\d$/.test(p.keys)) go(Number(p.keys) * of / 10); else if (p.keys === 'l') go(v.t + 10); else if (p.keys === 'j') go(v.t - 10); else if (p.keys === 'right') go(v.t + 5); else if (p.keys === 'left') go(v.t - 5); else if (p.keys === 'k') v.playing = !v.playing; return {}; }
    if (m === 'click') { did.push(p.element ? `press ${p.element}` : 'click bar'); if (p.element === 2) v.playing = !v.playing; if (!p.element) go(of * (p.x - bar[0]) / bar[2]); return {}; }
    if (m === 'hover') { if (!o.preview) throw new Error('no such method'); did.push('hover'); const was = { x: 5, y: 6 }; v.over = Math.abs(p.y - 602) < 4 ? of * (p.x - bar[0]) / bar[2] : null; return was; }
    return {};
  } });
  /** Plays the page that cuts pictures: what it is asked for shows in the script. */
  const page = async (js: string): Promise<unknown> => {
    const load = [...js.matchAll(/load\(("(?:[^"\\]|\\.)*")\)/g)].map((m) => JSON.parse(JSON.parse(m[1]!)));
    if (/const col = /.test(js)) return [358 * 1280 / 1500, 100, 160 * 1280 / 1500, 90 * 1280 / 1500];
    if (/const l = await Promise\.all/.test(js)) return `sheet:${/Promise\.all\((\[.*?\])\.map\(load\)/s.exec(js)![1]}`;
    const t = load[0].over ?? load[0].t; return { jpeg: String(t), sign: Array.from({ length: 144 }, (_, i) => (Math.round(t * 10) * 37 + i * 53) % 256) };
  };
  const wc = { send() {}, executeJavaScript: page }, win = { isDestroyed: () => false, isFocused: () => false, isVisible: () => true, setBounds() {}, showInactive() {}, focus() {}, webContents: wc, getBounds: () => ({ x: 0, y: 0, width: 1, height: 1 }) };
  const store = new Store(); store.log = []; store.settings = { ...store.settings, provider: 'local', model: 'tiny' };
  const pilot = new Pilot(helper as any, store, { awake: () => true, installed: () => ['tiny'], has: () => true, use: async () => ({ key: '', base: '' }) } as any, win as any, win as any), inner = pilot as any, statuses = new Set<string>(); pilot.onState = (s) => { statuses.add(s.status); };
  Object.defineProperty(inner.installed, 'names', { value: ['Safari'] });
  inner.connect = async () => ({ complete: async (r: any) => { const j = r.turns.at(-1).image?.jpeg as string | undefined; if (!j) return { text: 'Done.', calls: [], usage: { input: 1, output: 1, cached: 0 } }; const times = (JSON.parse(j.slice(6)) as string[]).map(Number); sheets.push(times); const text = o.model?.(times) ?? (times.flatMap((t, i) => (scenes.some(([a, b]) => t >= a && t <= b) ? [i + 1] : [])).join(', ') || 'none'); return { text, calls: [], usage: { input: 900, output: 4, cached: 0 } }; } });
  const w = { v, did, sheets, statuses, pilot, store, helper, run: async (words: string) => { await inner.run(words); return pilot.state.reply; } }; return w;
}
test('finds the scene, goes to where it begins and plays', async () => {
  const w = cinema(), r = await w.run('go to where Thor is fighting'); assert.match(r, /^\*\*This looks like the part where Thor is fighting, at 1:3[0-2]\.\*\*$/); assert.ok(w.v.t >= 85 && w.v.t <= 90, `${w.v.t}`); assert.ok(w.v.playing);
  assert.ok(w.sheets.length >= 4 && w.sheets.every((s) => s.length <= 12)); assert.ok([...w.statuses].some((s) => /^Looking through the video, 6 of 30$/.test(s))); assert.equal(w.store.log.length, 1); assert.equal(w.store.log[0]!.outcome, 'done'); assert.equal(w.store.log[0]!.model, 'tiny');
});
test('the small pictures above the bar are quicker, and the pointer goes back', async () => {
  const w = cinema({ preview: true, scenes: [[91, 94]] }), r = await w.run('go to where Thor is fighting'); assert.match(r, /at 1:3[0-4]/); assert.ok(w.did.filter((d) => d === 'hover').length > 50); assert.equal(w.v.over, null); assert.ok(w.v.t >= 86 && w.v.t <= 92, `${w.v.t}`); assert.ok(w.v.playing);
});
test('first, last, and the next one', async () => {
  const scenes: [number, number][] = [[30, 37], [70, 77], [120, 127]], first = cinema({ scenes }), last = cinema({ scenes }); await first.run('go to the first time we see Hulk'); assert.ok(first.v.t >= 25 && first.v.t <= 31, `${first.v.t}`); await last.run('go to the last fight'); assert.ok(last.v.t >= 115 && last.v.t <= 121, `${last.v.t}`);
  const next = await last.run('not that one'); assert.match(next, /^\*\*This may be the last fight, at /); assert.ok(last.v.t < 100, `${last.v.t}`);
});
test('nothing there: looked twice, said plainly, put back', async () => {
  const w = cinema({ scenes: [], at: 40 }), r = await w.run('go to where Thor is fighting'); assert.match(r, /^\*\*I didn’t find the part where Thor is fighting in this video\.\*\*/); assert.ok(Math.abs(w.v.t - 40) < 1, `${w.v.t}`); assert.ok(w.v.playing); assert.ok([...w.statuses].some((s) => /^Looking again/.test(s))); assert.equal(w.store.log[0]!.outcome, 'failed');
});
test('Stop puts the video back, their own hands leave it alone', async () => {
  const w = cinema({ at: 40, onLook: (n, w) => { if (n === 12) w.pilot.stop(); } }); await w.run('go to where Thor is fighting'); assert.ok(Math.abs(w.v.t - 40) < 1, `${w.v.t}`); assert.ok(w.v.playing); assert.equal(w.pilot.busy, false); assert.equal(w.store.log[0]!.outcome, 'stopped');
  let n = 0; const h = cinema({ at: 40, onLook: (k, w) => { if (k === 50) { w.helper.emit('user_input', { kind: 'click', x: 700, y: 700 }); n = w.did.length; } } }), r = await h.run('go to where Thor is fighting'); assert.match(r, /You took over/); assert.equal(h.did.length, n);
});
test('no letters while a text box has the keyboard', async () => { const w = cinema({ typing: true }), r = await w.run('go to where Thor is fighting'); assert.match(r, /This looks like/); assert.ok(w.did.every((d) => /^(?:click bar|press 2)$/.test(d)), w.did.join()); });
test('exact times, and after the middle the whole video is still looked at', async () => {
  const w = cinema(); assert.match(await w.run('go to 1:20'), /At 1:(?:19|20|21)/); assert.ok(Math.abs(w.v.t - 80) < 1); assert.equal(w.sheets.length, 0); assert.match(await w.run('go to 9:00'), /only 2:28 long/);
  const both = cinema({ scenes: [[30, 37]] }), r = await both.run('go to the middle of the trailer and go to where Thor is fighting'); assert.match(r, /In the middle\. \*\*This looks like the part where Thor is fighting, at 0:3/); assert.equal(both.store.log.length, 1); assert.ok(both.v.t >= 25 && both.v.t < 31, `${both.v.t}`);
});
test('a video that does not move, and a page without one', async () => {
  const w = cinema({ stuck: true }); assert.match(await w.run('go to where Thor is fighting'), /doesn’t move/); const none = cinema(); none.v.window = 'News'; none.v.app = 'Notes'; await none.run('go to where Thor is fighting'); assert.equal(none.did.length, 0); assert.equal(none.sheets.length, 0);
});

test('a logo, the credits or a battle can be the part itself', () => {
  for (const [said, what] of [['go to the Marvel Studios logo', 'Marvel Studios logo'], ['skip to the credits', 'credits'], ['go to the big battle', 'big battle']]) assert.equal(moment(said!)?.what, what);
  for (const said of ['go to my account', 'go to the settings', 'go to the next video']) assert.equal(moment(said), null);
});

test('where to look again, in their own words', () => {
  assert.deepEqual(whereabouts('I think it’s in the beginning itself'), [0, 0.3]); assert.deepEqual(whereabouts('no, it is near the end of the trailer'), [0.7, 1]); assert.deepEqual(whereabouts('somewhere in the middle'), [0.3, 0.7]); assert.equal(whereabouts('it was before that'), 'before'); assert.equal(whereabouts('a bit later'), 'after');
  for (const t of ['go to the end', 'start', 'the end of the document needs a title', 'I think it is too expensive', 'put it in the beginning of the email']) assert.equal(whereabouts(t), null, t);
  assert.equal(moment('Show me the part of trailer with iron Man heart')?.what, 'iron Man heart');
});
