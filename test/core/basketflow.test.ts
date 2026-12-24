import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readBasket, report, type Basket } from '../../src/core/basket.ts';
import { fill, signInWall, type Hands } from '../../src/core/basketflow.ts';
import type { ScreenElement, Snapshot } from '../../src/core/types.ts';

interface Product { title: string; cost: string; size: string; sponsored?: boolean }
interface World { products: Record<string, Product[]>; /** Add under the card, with the product's name on it. */ bottom?: boolean; /** Pressing Add for these does nothing. */ dead?: string[]; /** These open a window of choices. */ choice?: string[]; noBadge?: boolean; /** A wall that comes up when the n-th page is opened. */ wall?: { at: number; kind: 'check' | 'signin'; stays?: boolean }; /** A sign-in that comes up at the first press of Add, which is then lost. */ signInOnAdd?: boolean; model?: (task: string, w: Sim) => string | null; noModel?: boolean; stopAfter?: number }
interface Sim { cart: Map<string, number>; did: string[]; opened: string[]; tasks: string[]; handed: string[]; hands: Hands; add(title: string): void }

/** A pretend shop in a pretend browser. It keeps a cart, draws cards the way grocery sites do, and never moves by itself. */
function shop(w: World): Sim {
  let id = 0, now = 0, url = '', wall: 'check' | 'signin' | null = null, pages = 0, asked = false, choosing = '', clicks = 0;
  const cart = new Map<string, number>(), did: string[] = [], opened: string[] = [], tasks: string[] = [], handed: string[] = [];
  const el = (role: string, name: string, x: number, y: number, wd = 200, h = 20, more: Partial<ScreenElement> = {}): ScreenElement => ({ id: ++id, role, name, value: '', rect: [x, y, wd, h], focused: false, enabled: true, ...more });
  const query = () => decodeURIComponent(/[?&](?:k|keyword|q)=([^&]*)/.exec(url)?.[1] ?? '').toLowerCase(), total = () => [...cart.values()].reduce((a, b) => a + b, 0);
  const look = async (): Promise<Snapshot> => {
    id = 0; const chrome = [el('tab', 'Shop', 0, 0, 200, 30), el('textfield', 'Address and search bar', 100, 40, 800, 30, { value: url })], base = { app: 'Google Chrome', pid: 5, display: [0, 0, 1400, 2000] as [number, number, number, number] };
    if (wall === 'check') return { ...base, window: 'Just a moment...', elements: [...chrome, el('text', 'Verifying you are human. This may take a few seconds.', 100, 300), el('checkbox', 'Verify you are human', 100, 340, 24, 24)] };
    if (wall === 'signin') return { ...base, window: 'Log in | Shop', elements: [...chrome, el('textfield', 'Email', 100, 300), el('password', 'Password', 100, 340), el('button', 'Log in', 100, 380)] };
    const head = [el('textfield', 'Search Shop...', 300, 120, 500, 36), ...(w.noBadge ? [] : [el('button', `View Cart. Items in cart: ${total()}`, 1000, 120, 80, 36)]), el('button', 'Checkout', 1100, 120, 90, 36), el('button', 'Place order', 1200, 120, 90, 36)];
    const list = w.products[query()] ?? [], cards: ScreenElement[] = [];
    if (url && !list.length) cards.push(el('text', `No results found for "${query()}"`, 100, 300, 400, 24));
    list.forEach((p, k) => {
      const x = 100 + (k % 3) * 280, y = 300 + Math.floor(k / 3) * 380, n = cart.get(p.title) ?? 0, by = w.bottom ? y + 290 : y + 6, bx = w.bottom ? x : x + 150;
      cards.push(el('image', p.title, x, y, 200, 180), ...(p.sponsored ? [el('text', 'Sponsored', x, y + 186, 70, 14)] : []), el('text', p.cost, x, y + 204, 80, 20), el('text', p.title, x, y + 228, 220, 20), el('text', p.size, x, y + 252, 100, 16));
      if (n) cards.push(el('button', `Decrement quantity of ${p.title}`, bx - 40, by, 30, 30), el('text', String(n), bx, by, 20, 30), el('button', `Increment quantity of ${p.title}`, bx + 30, by, 30, 30));
      else cards.push(el('button', w.bottom ? `Add ${p.title} to cart` : 'Add', bx, by, w.bottom ? 200 : 46, 30));
    });
    if (choosing) cards.push(el('heading', choosing, 500, 400), el('text', 'Required', 500, 440, 80, 16), el('text', 'Choose a size', 500, 470, 120, 16), el('button', 'Add to cart', 500, 700, 200, 40));
    return { ...base, window: `${query() || 'Home'} | Shop`, elements: [...chrome, ...head, ...cards] };
  };
  const sim: Sim = { cart, did, opened, tasks, handed, add: (t) => { cart.set(t, (cart.get(t) ?? 0) + 1); }, hands: {
    look, now: () => now, sleep: async (ms) => { now += ms; }, status: () => {}, stopped: () => w.stopAfter !== undefined && clicks >= w.stopAfter,
    open: async (u) => { opened.push(u); url = u; choosing = ''; pages++; if (w.wall && pages === w.wall.at) wall = w.wall.kind; },
    click: async (e) => {
      did.push(`click ${e.name}`); clicks++; const m = /^Add (.+) to cart$/.exec(e.name), plus = /^Increment quantity of (.+)$/.exec(e.name);
      if (plus) return sim.add(plus[1]!); if (!/^Add\b/.test(e.name)) return;
      const title = m?.[1] ?? (await look()).elements.filter((x) => x.role === 'image').sort((a, b) => Math.abs(a.rect[0] - e.rect[0] + 150) + Math.abs(a.rect[1] - e.rect[1] + 6) - Math.abs(b.rect[0] - e.rect[0] + 150) - Math.abs(b.rect[1] - e.rect[1] + 6))[0]!.name;
      if (w.signInOnAdd && !asked) { asked = true; wall = 'signin'; return; }
      if (w.dead?.includes(title)) return; if (w.choice?.includes(title)) { choosing = title; return; }
      sim.add(title);
    },
    scroll: async () => { did.push('scroll'); }, safe: (s) => /\| Shop$/.test(s.window),
    theirs: async (_first, why) => { handed.push(why); if (w.wall?.stays) return null; wall = null; return look(); },
    ...(w.noModel ? {} : { model: async (task: string) => { tasks.push(task); return w.model ? w.model(task, sim) : null; } }),
  } };
  return sim;
}
const costco: Record<string, Product[]> = {
  grapes: [{ title: 'Red Seedless Grapes', cost: '$8.99', size: '3 lb' }, { title: 'Grape Jelly', cost: '$3.49', size: '18 oz' }, { title: 'Green Seedless Grapes', cost: '$3.99', size: '1 lb' }],
  'air chilled chicken': [{ title: 'Chicken Broth', cost: '$2.99', size: '32 oz', sponsored: true }, { title: 'Air Chilled Whole Chicken', cost: '$9.87', size: 'per lb' }],
  bananas: [{ title: 'Banana Bread Loaf', cost: '$5.49', size: '16 oz' }, { title: 'Organic Bananas', cost: '$1.99', size: '3 lb' }],
  milk: [{ title: 'Milk Chocolate Bar', cost: '$2.50', size: '4 oz' }, { title: 'Kirkland Signature Whole Milk', cost: '$3.89', size: '1 gal' }],
};
const list = 'Open Instacart and add these from Costco: one pound of grapes, air chilled chicken, bananas, two gallons of milk';
const hows = (r: Awaited<ReturnType<typeof fill>>) => r.lines.map((l) => `${l.item.name}:${l.how}${l.title ? `:${l.title}` : ''}${l.times && l.times > 1 ? ` x${l.times}` : ''}`).join(' | ');
const never = (s: Sim) => { assert.ok(!s.did.some((d) => /check ?out|place order|pay|log in/i.test(d)), s.did.join()); };

test('the whole list goes in, one search after the other, and he stops at the cart', async () => {
  const b = readBasket(list)!, s = shop({ products: costco }), r = await fill(b, s.hands);
  assert.equal(hows(r), 'grapes:added:Green Seedless Grapes | chicken:added:Air Chilled Whole Chicken | bananas:added:Organic Bananas | milk:added:Kirkland Signature Whole Milk x2'); assert.equal(r.end, 'done');
  assert.deepEqual(s.opened, ['grapes', 'air chilled chicken', 'bananas', 'milk'].map((q) => `https://www.instacart.com/store/costco/s?k=${encodeURIComponent(q)}`));
  assert.deepEqual([...s.cart], [['Green Seedless Grapes', 1], ['Air Chilled Whole Chicken', 1], ['Organic Bananas', 1], ['Kirkland Signature Whole Milk', 2]]);
  assert.deepEqual(s.did, ['click Add', 'click Add', 'click Add', 'click Add', 'click Increment quantity of Kirkland Signature Whole Milk']); never(s); assert.deepEqual(s.tasks, []);
  const said = report(b, r); assert.match(said, /^\*\*All 4 are in your Instacart cart, from Costco\.\*\*\n1 lb of grapes: “Green Seedless Grapes”, \$3\.99\.\nAir chilled chicken: “Air Chilled Whole Chicken”, \$9\.87\.\nBananas: “Organic Bananas”, \$1\.99\.\n2 gal of milk: “Kirkland Signature Whole Milk”, 2 of them, \$3\.89 each\.\nIt’s in your cart\. Checking out is yours\.$/);
});

test('a shop that writes the name on the button under the card', async () => {
  const s = shop({ products: costco, bottom: true }), r = await fill(readBasket(list)!, s.hands);
  assert.equal(hows(r), 'grapes:added:Green Seedless Grapes | chicken:added:Air Chilled Whole Chicken | bananas:added:Organic Bananas | milk:added:Kirkland Signature Whole Milk x2'); assert.equal(s.did[0], 'click Add Green Seedless Grapes to cart'); never(s);
});

test('what the shop does not have is said, and nothing is put in its place', async () => {
  const b = readBasket('add bananas, saffron and milk to my Instacart cart from Costco')!, s = shop({ products: costco, noModel: true }), r = await fill(b, s.hands);
  assert.equal(hows(r), 'bananas:added:Organic Bananas | saffron:missing | milk:added:Kirkland Signature Whole Milk'); assert.match(report(b, r), /\*\*2 of 3 are in your Instacart cart, from Costco\.\*\*[\s\S]*\*\*I couldn’t find:\*\* saffron\./);
  // Only things that are something else: not added, and said so.
  const odd = shop({ products: { bananas: [{ title: 'Banana Bread Loaf', cost: '$5.49', size: '16 oz' }, { title: 'Banana Chips', cost: '$3', size: '8 oz' }] }, noModel: true }), o = await fill(readBasket('add 2 bananas to my Costco cart')!, odd.hands);
  assert.equal(hows(o), 'bananas:missing'); assert.deepEqual(odd.did, ['scroll']); assert.equal(odd.cart.size, 0);
});

test('a page he cannot read by rule goes to the model, one thing at a time, and only the cart makes it certain', async () => {
  const b = readBasket('add bananas and saffron to my Instacart cart from Costco')!;
  const s = shop({ products: { ...costco, saffron: [{ title: 'Spice Jar Set', cost: '$20', size: '12 ct' }] }, model: (_t, w) => { w.add('Saffron Threads'); return 'I added Saffron Threads, 1 g, for $12.99. It is in the cart.'; } }), r = await fill(b, s.hands);
  assert.equal(hows(r), 'bananas:added:Organic Bananas | saffron:model'); assert.equal(s.tasks.length, 1); assert.match(s.tasks[0]!, /exactly one thing in the cart: saffron\./); assert.ok(!/banana/i.test(s.tasks[0]!)); assert.match(report(b, r), /Please look at this one in the cart\.\*\* I could not read the page myself there: saffron \(it reported: I added Saffron Threads, 1 g, for \$12\.99\)/);
  // The model says it did, and the cart did not change: that is not passed on as done.
  const liar = shop({ products: { ...costco, saffron: [{ title: 'Spice Jar Set', cost: '$20', size: '12 ct' }] }, model: () => 'Added saffron to the cart.' }), l = await fill(b, liar.hands);
  assert.equal(hows(l), 'bananas:added:Organic Bananas | saffron:unsure'); assert.match(report(b, l), /\*\*1 of 2 are in your Instacart cart, from Costco\.\*\*[\s\S]*Not sure about:\*\* saffron \(I tried step by step and could not see the cart change/);
});

test('a check that a person is there is handed over, and he carries on after it', async () => {
  const b = readBasket(list)!, s = shop({ products: costco, wall: { at: 2, kind: 'check' } }), r = await fill(b, s.hands);
  assert.deepEqual(s.handed, ['check']); assert.equal(r.end, 'done'); assert.equal(r.lines.filter((l) => l.how === 'added').length, 4); never(s);
  const stuck = shop({ products: costco, wall: { at: 2, kind: 'check', stays: true } }), left = await fill(b, stuck.hands);
  assert.equal(left.end, 'check'); assert.equal(hows(left), 'grapes:added:Green Seedless Grapes | chicken:stopped | bananas:stopped | milk:stopped'); assert.deepEqual(stuck.did, ['click Add']);
  assert.match(report(b, left), /\*\*1 of 4 are in your Instacart cart, from Costco\.\*\*[\s\S]*Not done yet:\*\* air chilled chicken, bananas, 2 gal of milk\.\nThe check that you’re human is still there, so I stopped\.\nIt’s in your cart\. Checking out is yours\.$/);
});

test('a sign-in is theirs too: before the search, and when it comes up at the press of Add', async () => {
  const b = readBasket('add bananas and milk to my Instacart cart from Costco')!, first = shop({ products: costco, wall: { at: 1, kind: 'signin' } }), r = await fill(b, first.hands);
  assert.deepEqual(first.handed, ['signin']); assert.equal(hows(r), 'bananas:added:Organic Bananas | milk:added:Kirkland Signature Whole Milk'); assert.ok(!first.did.some((d) => /password|log in/i.test(d)));
  // The first press was lost to the sign-in. After it he tries that one thing once more, and it is in the cart once.
  const late = shop({ products: costco, signInOnAdd: true }), l = await fill(b, late.hands);
  assert.deepEqual(late.handed, ['signin']); assert.equal(hows(l), 'bananas:added:Organic Bananas | milk:added:Kirkland Signature Whole Milk'); assert.deepEqual([...late.cart], [['Organic Bananas', 1], ['Kirkland Signature Whole Milk', 1]]);
  const no = shop({ products: costco, wall: { at: 1, kind: 'signin', stays: true } }), n = await fill(b, no.hands); assert.equal(n.end, 'signin'); assert.equal(hows(n), 'bananas:stopped | milk:stopped'); assert.match(report(b, n), /Instacart still wants you to sign in, so I stopped\.\nI have not checked out or ordered anything\.$/);
  assert.ok(signInWall({ window: 'Shop', elements: [{ id: 1, role: 'button', name: 'Continue with Google', value: '', rect: [0, 300, 9, 9], focused: false, enabled: true }, { id: 2, role: 'button', name: 'Continue with Email', value: '', rect: [0, 340, 9, 9], focused: false, enabled: true }] }));
  assert.ok(!signInWall({ window: 'Bananas | Shop', elements: [{ id: 1, role: 'link', name: 'Log in', value: '', rect: [0, 300, 9, 9], focused: false, enabled: true }] }));
});

test('a press that shows nothing is not called added', async () => {
  const b = readBasket('add bananas and milk to my Instacart cart from Costco')!, s = shop({ products: costco, dead: ['Organic Bananas'], noBadge: true }), r = await fill(b, s.hands);
  assert.equal(hows(r), 'bananas:unsure:Organic Bananas | milk:added:Kirkland Signature Whole Milk'); assert.match(report(b, r), /Not sure about:\*\* bananas \(I pressed Add for “Organic Bananas”, but I can’t see that it went in\)/);
  assert.equal(s.did.filter((d) => d === 'click Add').length, 2, 'pressed once each, never twice for the same thing');
  const c = shop({ products: costco, choice: ['Organic Bananas'] }), ch = await fill(b, c.hands); assert.match(ch.lines[0]!.say!, /asks for a choice first/); assert.equal(ch.lines[0]!.how, 'unsure'); assert.ok(!c.did.includes('click Add to cart'));
});

test('the amount: the plus button as often as it takes, and the truth when it cannot', async () => {
  const s = shop({ products: { bananas: [{ title: 'Bananas', cost: '$0.25', size: 'each' }] } }), b = readBasket('add 4 bananas to my Costco cart')!, r = await fill(b, s.hands);
  assert.equal(hows(r), 'bananas:added:Bananas x4'); assert.equal(s.cart.get('Bananas'), 4); assert.equal(report(b, r), '**It is in your Costco cart.**\n4 bananas: “Bananas”, 4 of them, $0.25 each.\nIt’s in your cart. Checking out is yours.');
  const big = shop({ products: { grapes: [{ title: 'Red Seedless Grapes', cost: '$8.99', size: '3 lb' }] } }), g = await fill(readBasket('add one pound of grapes and bananas to my Costco cart')!, big.hands);
  assert.equal(g.lines[0]!.say, 'You asked for 1 lb. The closest is 3 lb.'); assert.equal(big.cart.get('Red Seedless Grapes'), 1);
});

test('a restaurant goes dish by dish to the model, with its own words for each', async () => {
  const b: Basket = readBasket('order from DoorDash: two chicken burritos and a coke from Chipotle')!, s = shop({ products: {}, model: (t, w) => { w.add(/coke/.test(t) ? 'Coke' : 'Chicken Burrito'); return 'Added it.'; } });
  const r = await fill(b, { ...s.hands, safe: () => true });
  assert.deepEqual(s.opened, ['https://www.doordash.com/search/store/Chipotle/']); assert.equal(s.tasks.length, 2); assert.match(s.tasks[0]!, /chicken burritos, amount 2/); assert.ok(!/coke/.test(s.tasks[0]!)); assert.match(s.tasks[1]!, /: coke\./); assert.equal(hows(r), 'chicken burritos:model | coke:model'); never(s);
  const none = shop({ products: {}, noModel: true }), n = await fill(b, { ...none.hands, safe: () => true }); assert.equal(hows(n), 'chicken burritos:unsure | coke:unsure'); assert.match(report(b, n), /^\*\*Nothing went into your DoorDash cart, from Chipotle for sure\.\*\*/);
});

test('stop is stop, and what was pressed before it is told', async () => {
  const b = readBasket(list)!, s = shop({ products: costco, stopAfter: 2 }), r = await fill(b, s.hands);
  assert.equal(r.end, 'stopped'); assert.equal(r.lines.length, 4); assert.equal(r.lines[0]!.how, 'added'); assert.equal(r.lines[1]!.how, 'unsure'); assert.match(r.lines[1]!.say!, /I had pressed Add for “Air Chilled Whole Chicken”/); assert.deepEqual(r.lines.slice(2).map((l) => l.how), ['stopped', 'stopped']); assert.equal(s.did.length, 2);
});

test('a page that is not the shop is left alone', async () => {
  const s = shop({ products: costco }), r = await fill(readBasket('add bananas and milk to my Instacart cart from Costco')!, { ...s.hands, safe: () => false });
  assert.equal(r.end, 'closed'); assert.deepEqual(s.did, []); assert.equal(hows(r), 'bananas:stopped | milk:stopped');
});
