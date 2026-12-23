// What a hostile tester tried: replies without proof, windows that change in the middle, buttons that buy, and stops that come late.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { aboutBuying } from '../../src/core/orders.ts';
import { guardFor } from '../../src/core/safety.ts';
import { addButton, cartOpen, checkoutButton, inCart, known, ordered, shows, toAdd, wanted, webHit } from '../../src/core/shops.ts';
import { addressOf, atStore, storeNamed, stores } from '../../src/core/stores.ts';

type Rect = [number, number, number, number];
type El = { id: number; role: string; name: string; value: string; focused: boolean; enabled: boolean; rect: Rect };
const el = (id: number, role: string, name: string, rect: Rect = [100, 300 + id * 10, 200, 40], value = ''): El => ({ id, role, name, value, focused: false, enabled: true, rect });

test('only the plain buttons for the cart and the checkout count', () => {
  for (const n of ['Add to cart and check out', 'Add to bag & pay', 'Add to cart with 1-Click', 'Add to cart and buy now']) assert.ok(!addButton.test(n), n);
  for (const n of ['Check out our summer sale', 'Checkout with Shop Pay', 'Check out and place order', 'Checkout with Apple Pay', 'Check out now with PayPal', 'Checkout and pay $20.00']) assert.ok(!checkoutButton.test(n), n);
  for (const n of ['Checkout', 'Check out', 'Proceed to checkout (1 item)', 'Continue to checkout', 'Check out now', 'Proceed to checkout Check out Amazon Cart', 'Checkout $24.99', 'Checkout →']) assert.ok(checkoutButton.test(n), n);
});
test('the cart button of another product is left alone', () => {
  const mine = el(1, 'button', 'Add to cart', [800, 400, 200, 40]), other = el(2, 'button', 'Add to cart, Lumo gaming keyboard', [100, 900, 400, 60]);
  assert.equal(toAdd('Nova wireless mouse', [other, mine]).add?.id, 1); assert.equal(toAdd('Nova wireless mouse', [other]).add, undefined); assert.equal(toAdd('Nova wireless mouse', [el(3, 'button', 'Add to cart - Nova Wireless Mouse')]).add?.id, 3);
  assert.ok(toAdd('Nova wireless mouse', [el(4, 'button', 'Sold out'), other]).sold); assert.deepEqual(toAdd('', []), { add: undefined, sold: false });
});
test('a cart is not a cartridge', () => {
  assert.ok(!cartOpen('Orbit 60 ink cartridge : Amazon.com', 'Orbit 60 ink cartridge')); assert.ok(!cartOpen('Nova gym bag. Nike.com', 'Nova gym bag')); assert.ok(cartOpen('Amazon.com Shopping Cart', 'Orbit 60 ink cartridge')); assert.ok(cartOpen('Cart - Walmart.com', 'Nova gym bag'));
  assert.equal(inCart([el(1, 'text', 'Saved for later (1 item)'), el(2, 'text', 'Subtotal (3 items):')]), 3); assert.ok(ordered('Thank you for your order', [])); assert.ok(!ordered('Checkout', [el(1, 'button', 'Place your order')]));
});
test('a filter is only named where the shop has it', () => {
  assert.equal(shows(wanted('find a desk lamp under $50 on target')!), '**Target shows “desk lamp”.** I can’t filter by price there, so look at the price yourself.'); assert.match(shows(wanted('find a desk lamp under $50 on amazon')!), /“desk lamp” up to \$50\.\*\*$/);
});
test('an address decides whose page it is, and a page can’t fake it', () => {
  const shot = (window: string, ...e: El[]) => ({ app: 'Brave Browser', window, elements: e }), bar = (v: string) => el(1, 'textfield', 'Address and search bar', [100, 40, 800, 30], v);
  assert.ok(!atStore('amazon', known.amazon, shot('Amazon.com: mouse', bar('evil.example/amazon')))); assert.ok(atStore('amazon', known.amazon, shot('Amazon.com: mouse', bar('amazon.com/dp/1')))); assert.ok(atStore('amazon', known.amazon, shot('Amazon.com: mouse')));
  assert.equal(addressOf([el(2, 'textfield', 'Address and search bar', [100, 500, 300, 30], 'amazon.com/dp/1'), bar('evil.example/x')]), 'evil.example/x');
  const c = storeNamed('Contoso', true)!, on = (v: string) => atStore(c.id, c.store, shot('Backpack', bar(v))); assert.ok(on('www.contoso.com/p')); assert.ok(on('shop.contoso.co.uk/p')); for (const v of ['contoso-deals.example/p', 'contoso.evil.example/p', 'notcontoso.com/p']) assert.ok(!on(v), v);
  assert.equal(webHit({ what: 'backpack', store: c.store }, [el(1, 'link', 'Contoso backpack for less https://www.bags.example › sale'), el(2, 'link', 'Trail Backpack https://www.contoso.com › bags')])?.id, 2);
  assert.equal(wanted('find the cheapest चाय on amazon')?.what, 'चाय');
});
test('presses that buy, post or delete under other names', () => {
  const press = (name: string, role = 'button') => guardFor({ do: 'click' }, { app: 'Safari', window: '', element: { role, name }, drafting: false });
  for (const n of ['Place the order', 'Confirm order', 'Complete booking', 'Book now']) assert.equal(press(n), 'pay', n); assert.equal(press('Buy now', 'image'), 'pay'); assert.equal(press('Place your order', 'text'), 'pay'); assert.equal(press('You can place your order by phone', 'text'), null);
  assert.equal(press('Share now'), 'send'); assert.equal(press('Post on Contoso'), 'send'); assert.equal(press('Clear history'), 'delete'); for (const n of ['Share', 'Clear', 'Clear search', 'Posted on Monday']) assert.equal(press(n), null, n);
});
test('rules about buying', () => {
  assert.equal(aboutBuying('Never buy anything.'), 'Never buy anything'); assert.equal(aboutBuying('Be brief. Don’t add things to my cart'), 'Don’t add things to my cart'); assert.equal(aboutBuying('Never order without asking me'), 'ask'); assert.equal(aboutBuying('Write in British English'), null);
});

// The real Pilot in a pretend shop

const dir = mkdtempSync(join(tmpdir(), 'pilot-honest-')); (globalThis as any).pilotTest = { dir }; after(() => rmSync(dir, { recursive: true, force: true }));
const electron = `const t = globalThis.pilotTest; export const app = { getPath: () => t.dir, getAppPath: () => t.dir, isPackaged: false, getVersion: () => '1.0.0' }, shell = { openPath: async () => '', openExternal: async () => '' }, screen = { getCursorScreenPoint: () => ({ x: 0, y: 0 }), dipToScreenPoint: (p) => p, screenToDipPoint: (p) => p, getDisplayNearestPoint: () => ({ bounds: { x: 0, y: 0, width: 1, height: 1 } }), on() {} }, safeStorage = { isEncryptionAvailable: () => false };
export class BrowserWindow {}; export class Notification { static isSupported() { return false; } } export const session = {}, net = {}, powerMonitor = { on() {} }; export default {};`;
registerHooks({ resolve: (s, c, next) => (s === 'electron' ? { url: `data:text/javascript,${encodeURIComponent(electron)}`, shortCircuit: true } : next(s, c)) });
const { Pilot } = await import('../../src/main/pilot.ts'), { Store } = await import('../../src/main/store.ts'), { HelperProblem } = await import('../../src/main/helper.ts');

interface Page { window: string; url: string; elements: El[] }
function desk(o: { start?: Page; app?: string; open?: (url: string, w: any) => Page | null; click?: (id: number, w: any) => void; before?: (m: string, p: any, w: any) => void; extra?: (m: string, p: any, w: any) => unknown; instructions?: string }) {
  const at = { app: o.app ?? 'Safari', pid: 7, page: o.start ?? { window: 'Start', url: 'start.example/', elements: [] } as Page }, did: string[] = [], asked: string[] = [];
  const helper = Object.assign(new EventEmitter(), { call: async (m: string, p: any = {}) => {
    o.before?.(m, p, w); const own = o.extra?.(m, p, w); if (own !== undefined) return own;
    if (m === 'snapshot') return { app: at.app, pid: at.pid, window: at.app === 'Safari' ? at.page.window : at.app, display: [0, 0, 1500, 900], elements: p.elements === false ? [] : at.app === 'Safari' ? [el(900, 'textfield', 'Address and search bar', [100, 40, 800, 30], at.page.url), ...at.page.elements] : [] };
    if (m === 'apps') return { apps: [{ name: at.app, pid: at.pid, front: true }] };
    if ((m === 'key' || m === 'type') && p.pid && p.pid !== at.pid) throw new HelperProblem('moved', 'Another window came to the front.');
    if (m === 'open_url') { did.push(`open ${p.url}`); at.app = 'Safari'; at.pid = 7; const page = o.open?.(p.url, w); if (page) at.page = page; return {}; }
    if (m === 'open_app') return { app: p.name };
    if (m === 'click') { did.push(`click ${p.element ?? 'point'}`); o.click?.(p.element, w); return {}; }
    if (/^(?:scroll|key|type|arrange)$/.test(m)) did.push(`${m} ${at.app} ${p.keys ?? p.text ?? p.how ?? ''}`.trim());
    return {};
  } });
  const win = { isDestroyed: () => false, isFocused: () => false, isVisible: () => true, setBounds() {}, showInactive() {}, focus() {}, webContents: { send() {} }, getBounds: () => ({ x: 0, y: 0, width: 1, height: 1 }) };
  const store = new Store(); store.log = []; store.settings = { ...store.settings, provider: 'local', model: 'tiny', instructions: o.instructions ?? '' };
  const pilot = new Pilot(helper as any, store, { awake: () => true, installed: () => ['tiny'], has: () => true, use: async () => ({ key: '', base: '' }) } as any, win as any, win as any), inner = pilot as any;
  Object.defineProperty(inner.installed, 'names', { value: ['Safari', 'WhatsApp'] }); inner.connect = async () => ({ complete: async (r: any) => { asked.push(r.turns.at(-1)?.text ?? ''); return { text: 'Left to the model.', calls: [], usage: { input: 1, output: 1, cached: 0 }, stop: 'end' }; } });
  const w = { at, did, asked, pilot, inner, helper, store, run: async (words: string) => { await inner.run(words); return pilot.state.reply; } }; return w;
}
const thing = 'Orbit 60 black ink cartridge', results: Page = { window: 'Amazon.com : ink cartridge', url: 'amazon.com/s?k=ink', elements: [el(1, 'link', thing, [300, 300, 500, 40]), el(2, 'text', '$12.99', [300, 350, 60, 20])] };
const product: Page = { window: `Amazon.com: ${thing}`, url: 'amazon.com/dp/1', elements: [el(10, 'text', thing), el(11, 'button', 'Add to cart')] };
const cart = (...e: El[]): Page => ({ window: 'Amazon.com Shopping Cart', url: 'amazon.com/gp/cart', elements: e }), full = cart(el(20, 'link', thing), el(21, 'text', 'Subtotal (1 item): $12.99'), el(22, 'button', 'Proceed to checkout (1 item)'));
const shop = (o: Parameters<typeof desk>[0] & { cart?: Page | null } = {}) => desk({ open: (u) => (/\/s\?/.test(u) ? results : /cart/.test(u) ? o.cart === undefined ? full : o.cart : null), ...o, click: (id, w) => { if (id === 1) w.at.page = product; if (id === 11) w.at.page = { ...product, elements: [...product.elements, el(12, 'text', 'Added to cart')] }; if (id === 22) w.at.page = { window: 'Amazon.com Checkout', url: 'amazon.com/checkout', elements: [el(30, 'button', 'Place your order')] }; o.click?.(id, w); } });

test('into the cart, and to the checkout without ordering', async () => {
  const w = shop(), [a, b] = await Promise.all([shop().run('add an ink cartridge to my amazon cart'), w.run('order an ink cartridge on amazon')]); assert.match(a, /is in your Amazon cart\.\*\*$/); assert.match(b, /is at the Amazon checkout.*I haven’t ordered it/); assert.ok(!w.did.includes('click 30'));
});
test('in the cart only when it is', async () => {
  const never = shop({ cart: null }), seen = shop({ cart: cart(el(20, 'text', 'Your Amazon Cart is empty'), el(21, 'link', thing)) }), [a, b] = await Promise.all([never.run('add an ink cartridge to my amazon cart'), seen.run('add an ink cartridge to my amazon cart')]);
  for (const r of [a, b]) assert.match(r, /I don’t see it in the cart/);
});
test('Stop and their own mouse end it, and what was pressed is told', async () => {
  const stop = shop({ click: (id, w) => { if (id === 11) w.pilot.stop(); } }); assert.match(await stop.run('order an ink cartridge on amazon'), /^\*\*Stopped\.\*\* I had already pressed “Add to cart”.*Nothing was ordered/); assert.ok(!stop.did.some((d) => /gp\/cart/.test(d))); assert.equal(stop.pilot.busy, false); assert.equal(stop.asked.length, 0);
  let looks = 0; const hands = shop({ before: (m, _, w) => { if (m === 'snapshot' && ++looks === 9) { w.inner.looking.since = 0; w.helper.emit('user_input', { kind: 'mouse', x: 700, y: 700 }); } }, open: () => ({ ...results, elements: [] }) }), n = await hands.run('order an ink cartridge on amazon'); assert.match(n, /You took over/); assert.equal(hands.asked.length, 0); assert.equal(hands.inner.looking, null);
});
test('nothing starts over after the cart was pressed', async () => {
  let pressed = false; const w = shop({ click: (id) => { if (id === 11) pressed = true; }, before: (m) => { if (pressed && m === 'open_url') throw new Error('gone'); } }); assert.match(await w.run('order an ink cartridge on amazon'), /couldn’t finish this.*already pressed/); assert.equal(w.asked.length, 0); assert.equal(w.did.filter((d) => d === 'click 11').length, 1);
});
test('another window in front is not scrolled, and is not the product', async () => {
  const w = shop({ click: (id, w) => { if (id === 1) { w.at.page = { window: 'Mail', url: 'mail.example/', elements: [el(11, 'button', 'Add to cart')] }; } } }), r = await w.run('order an ink cartridge on amazon'); assert.doesNotMatch(r, /Opened/); assert.ok(!w.did.includes('click 11'));
  const many = { ...results, elements: [0, 1].flatMap((i) => [el(i * 10 + 1, 'link', `Case for Orbit phone number ${i}`, [300, 300 + i * 200, 500, 40]), el(i * 10 + 2, 'text', '4.5 out of 5 stars', [300, 350 + i * 200, 60, 20])]) };
  let scrolls = 0; const away = desk({ open: () => ({ ...many, window: 'Amazon.com : orbit phone' }), before: (m, _, w) => { if (m === 'scroll' && !scrolls++) { w.did.push('scroll Safari'); w.at.app = 'WhatsApp'; w.at.pid = 9; } } }); await away.run('find the best rated orbit phone on amazon'); assert.ok(away.did.filter((d) => d === 'scroll WhatsApp').length <= 1, away.did.join());
});
test('their rules hold for a shop', async () => {
  const w = shop({ instructions: 'Never buy anything.' }); assert.match(await w.run('order an ink cartridge on amazon'), /I left that alone/); assert.equal(w.did.length, 0);
  const named = desk({ instructions: 'Never open Myntra.' }); assert.match(await named.run('find the cheapest kurta on Myntra'), /I left that alone/); assert.equal(named.did.length, 0); assert.ok(!stores.myntra!.find);
});
test('sorting is said when it is seen, and Stop stops it', async () => {
  const start = { window: 'Amazon.com : mouse', url: 'amazon.com/s?k=mouse', elements: [] }, sorted = desk({ start, open: (u) => ({ ...start, url: u }) }), lost = desk({ start, open: () => ({ ...start, window: 'No internet', url: 'amazon.com/' }) });
  const [a, b] = await Promise.all([sorted.run('sort by price'), lost.run('sort by price')]); assert.match(a, /^\*\*Lowest price first\*\* on Amazon/); assert.match(b, /can’t see that page yet/);
  let n = 0; const w = desk({ start, before: (m, p, w) => { if (m === 'snapshot' && p.elements !== false && p.limit === 600 && !n++) w.pilot.stop(); } }); await w.run('sort by price'); assert.equal(w.did.length, 0, w.did.join());
});
test('an address is never typed into a chat that comes to the front', async () => {
  const w = desk({ start: { window: 'YouTube', url: 'youtube.com/', elements: [] }, before: (m, _, w) => { if (m === 'type') { w.at.app = 'WhatsApp'; w.at.pid = 9; } } }); await w.inner.openPage('https://www.youtube.com/results?search_query=cats'); assert.ok(!w.did.some((d) => /WhatsApp/.test(d)), w.did.join()); assert.equal(w.inner.place, 0);
});
test('only the named app is moved', async () => {
  const w = desk({}); await w.run('minimize WhatsApp'); assert.ok(!w.did.some((d) => /^arrange/.test(d)), w.did.join()); assert.notEqual(w.pilot.state.reply, 'Minimized');
});

// A video

const video = (o: { stuck?: boolean; film?: (p: any, w: any) => unknown; look?: (n: number, w: any) => void }) => {
  const v = { t: 20, playing: true }, bar: Rect = [112, 600, 876, 5]; let n = 0; const page = (): Page => ({ window: 'Orbit Trailer - YouTube', url: 'youtube.com/watch', elements: [el(1, 'slider', 'Seek slider', bar, `${v.t} seconds of 148 seconds`), el(2, 'button', v.playing ? 'Pause (k)' : 'Play (k)', [112, 615, 30, 30])] });
  const w: any = desk({ start: page(), before: (m, p) => { if (m === 'snapshot' && p.image) o.look?.(++n, w); }, extra: (m, p) => {
    if (m === 'film') return o.film && p.stops.length ? o.film(p, w) : { count: o.film ? 0 : undefined }; if (m === 'film_stop') { w.did.push('film_stop'); return {}; }
    if (m === 'key') { w.did.push(`key ${p.keys}`); const k = p.keys, to = /^\d$/.test(k) ? Number(k) * 14.8 : k === 'l' ? v.t + 10 : k === 'j' ? v.t - 10 : k === 'right' ? v.t + 5 : k === 'left' ? v.t - 5 : v.t; if (k === 'k') v.playing = !v.playing; if (!o.stuck) v.t = Math.round(Math.max(0, to)); w.at.page = page(); return {}; }
    if (m === 'click') { w.did.push(`click ${p.element ?? 'bar'} ${p.pid ?? ''}`.trim()); if (!p.element && !o.stuck) v.t = Math.round(148 * (p.x - bar[0]) / bar[2]); w.at.page = page(); return {}; }
    if (m === 'snapshot' && p.image) return { app: 'Safari', pid: 7, window: page().window, display: [0, 0, 1500, 900], elements: p.elements === false ? [] : page().elements, image: { jpeg: 'x', w: 1280, h: 768 } };
    return undefined;
  } }); w.v = v; w.page = page; return w;
};
test('a time is said only when the player went there', async () => { assert.match(await video({ stuck: true }).run('go to 1:20'), /still shows the old time/); const w = video({}); assert.match(await w.run('go to 1:20'), /At 1:/); assert.ok(w.did.every((d: string) => d !== 'click bar'), w.did.join()); });
test('Stop is heard before the quick look begins, and the video goes back to where it was', { skip: process.platform !== 'darwin' }, async () => {
  let ran = 0; const early = video({ film: () => { ran++; return { count: 1 }; }, look: (_, w) => w.pilot.stop() }); await early.run('go to where Thor is fighting'); assert.equal(ran, 0);
  const late = video({ film: (_, w) => { w.v.t = 100; w.at.page = w.page(); w.pilot.stop(); throw new HelperProblem('stopped', 'Stopped.'); } }); late.v.t = 4; late.at.page = late.page(); await late.run('go to where Thor is fighting'); assert.ok(late.v.t <= 6, String(late.v.t)); assert.ok(late.v.playing); assert.equal(late.pilot.busy, false);
});
test('Stop right after the Return still says that it was pressed', async () => {
  let typed = ''; const w = desk({ app: 'WhatsApp', extra: (m, p, w) => { if (m === 'snapshot') return { app: 'WhatsApp', pid: 7, window: 'WhatsApp', display: [0, 0, 1500, 900], elements: [{ ...el(1, 'textarea', 'Type a message', [300, 800, 700, 40], typed), focused: true }] }; if (m === 'type') { typed += p.text; return {}; } if (m === 'key' && p.keys === 'enter') { w.did.push('enter'); w.pilot.stop(); return {}; } return undefined; } });
  w.pilot.onState = (s) => { if (s.mode === 'approve') setTimeout(() => w.pilot.answerApproval(true)); }; assert.match(await w.run('send hello there in WhatsApp'), /already pressed Return/); assert.deepEqual(w.did, ['enter']); assert.equal(w.store.log.length, 1);
});
