import assert from 'node:assert/strict';
import { test } from 'node:test';
import { amount, cartTotal, choose, fit, howMany, moreItems, namedOnButton, oneItemTask, readBasket, readItem, readList, report, searchFor, shelfNamed, shelves, sizeOf, tilesOn, type Item, type Tile } from '../../src/core/basket.ts';
import type { ScreenElement } from '../../src/core/types.ts';

const one = (i: Item) => `${amount(i) || '-'}|${i.note ?? '-'}|${i.name}`;
const said = (t: string) => { const r = readBasket(t); return r ? `${r.site.id}${r.store ? `@${r.store}` : ''}${r.open ? ' OPEN' : ''} :: ${r.items.map(one).join(' ; ')}` : null; };

test('a list for a cart, the ways people say it', () => {
  const all: [string, string][] = [
    ['Open Instacart and add these from Costco: one pound of grapes, air chilled chicken, bananas, two gallons of milk', 'instacart@Costco :: 1 lb|-|grapes ; -|air chilled|chicken ; -|-|bananas ; 2 gal|-|milk'],
    ['add grapes, bananas and bread to my Instacart cart', 'instacart :: -|-|grapes ; -|-|bananas ; -|-|bread'],
    ['order from DoorDash: two chicken burritos and a coke from Chipotle', 'doordash@Chipotle :: 2|-|chicken burritos ; -|-|coke'],
    ['can you open Instacart and add these items from Costco, add some grapes of 1 LB and some chicken, air chilled and other things like grapes, bananas, everything', 'instacart@Costco :: 1 lb|-|grapes ; -|air chilled|chicken ; -|-|bananas'],
    ['Open Instacart and add one pound of grapes air chilled chicken bananas two gallons of milk from Costco', 'instacart@Costco :: 1 lb|-|grapes ; -|air chilled|chicken ; -|-|bananas ; 2 gal|-|milk'],
    ['add a dozen eggs and 2 lb of chicken thighs to my Walmart cart', 'walmart :: a dozen|-|eggs ; 2 lb|-|chicken thighs'],
    ['add two gallons of milk to my Walmart cart', 'walmart :: 2 gal|-|milk'],
    ['order two chicken burritos from Chipotle on DoorDash', 'doordash@Chipotle :: 2|-|chicken burritos'],
    ['on Instacart, add half a kilo of paneer, 2 packs of maggi and a loaf of bread from Safeway', 'instacart@Safeway :: 0.5 kg|-|paneer ; 2 packs|-|maggi ; 1 loaf|-|bread'],
    ['add mac and cheese, salt and pepper, and half and half to my Instacart cart', 'instacart :: -|-|mac and cheese ; -|-|salt and pepper ; -|-|half and half'],
    ['buy milk, eggs, bread from Costco', 'costco :: -|-|milk ; -|-|eggs ; -|-|bread'],
    ['add grapes bananas bread milk to my instacart cart', 'instacart :: -|-|grapes ; -|-|bananas ; -|-|bread ; -|-|milk'],
    ['Asku, add 3 bananas, 1.5 lbs of ground beef, organic spinach and a case of water to my Costco cart please', 'costco :: 3|-|bananas ; 1.5 lb|-|ground beef ; -|organic|spinach ; 1 case|-|water'],
    ['put a pack of toilet paper and two bottles of olive oil in my Amazon cart', 'amazon :: 1 pack|-|toilet paper ; 2 bottles|-|olive oil'],
    ['open DoorDash and order a large pepperoni pizza and garlic bread from Dominos', 'doordash@Dominos :: -|large|pepperoni pizza ; -|-|garlic bread'],
    ['add eggs a dozen and milk 2 gallons to my instacart cart', 'instacart :: a dozen|-|eggs ; 2 gal|-|milk'],
    ['order from Uber Eats: a butter chicken, two garlic naan and a mango lassi from Tandoori Palace', 'ubereats@Tandoori Palace :: -|-|butter chicken ; 2|-|garlic naan ; -|-|mango lassi'],
    ['get me a couple of avocados, x3 limes and bananas x 2 from Instacart', 'instacart :: 2|-|avocados ; 3|-|limes ; 2|-|bananas'],
    ['add one and a half pounds of salmon and half a gallon of orange juice to my Kroger cart', 'kroger :: 1.5 lb|-|salmon ; 0.5 gal|-|orange juice'],
    ['Open Instacart and add bananas and milk', 'instacart :: -|-|bananas ; -|-|milk'],
    ['go to Costco and add paper towels, olive oil and a rotisserie chicken to my cart', 'costco :: -|-|paper towels ; -|-|olive oil ; -|-|rotisserie chicken'],
    ['add 2 kg of rice, 1 litre of milk and 500 g of paneer to my BigBasket cart', 'bigbasket :: 2 kg|-|rice ; 1 l|-|milk ; 500 g|-|paneer'],
    ['order atta, dal and a dozen eggs from Blinkit', 'blinkit :: -|-|atta ; -|-|dal ; a dozen|-|eggs'],
    ['add tomatoes, onions and potatoes to my Zepto cart', 'zepto :: -|-|tomatoes ; -|-|onions ; -|-|potatoes'],
    ['in Instacart add three avocados and a bunch of cilantro from Sprouts', 'instacart@Sprouts :: 3|-|avocados ; 1 bunch|-|cilantro'],
    ['add boneless skinless chicken breast, large eggs and whole milk to my Instacart cart from Costco', 'instacart@Costco :: -|boneless skinless|chicken breast ; -|large|eggs ; -|-|whole milk'],
    ['open Instacart, add 2 lbs of organic strawberries and a gallon of 2% milk', 'instacart :: 2 lb|organic|strawberries ; 1 gal|2%|milk'],
    ['Add these to my Instacart cart: eggs; bread; butter', 'instacart :: -|-|eggs ; -|-|bread ; -|-|butter'],
    ['please order a pad thai and two spring rolls from Thai Basil on DoorDash', 'doordash@Thai Basil :: -|-|pad thai ; 2|-|spring rolls'],
    ['from Costco on Instacart, add toilet paper and dish soap', 'instacart@Costco :: -|-|toilet paper ; -|-|dish soap'],
    ['add 12 cans of sparkling water and a bag of ice to my Target cart', 'target :: 12 cans|-|sparkling water ; 1 bag|-|ice'],
    ['buy 2 bananas and 1 apple from Walmart', 'walmart :: 2|-|bananas ; 1|-|apple'],
    ['add frozen peas, unsalted butter and low fat yogurt to my Safeway cart', 'safeway :: -|frozen|peas ; -|unsalted|butter ; -|low fat|yogurt'],
    ['I want to order two cheeseburgers and a large fries from Five Guys on Uber Eats', 'ubereats@Five Guys :: 2|-|cheeseburgers ; -|large|fries'],
    ['open Instacart and add these from Costco: a dozen eggs, that\'s all', 'instacart@Costco :: a dozen|-|eggs'],
    ['add 3 lb chicken thighs and 16 oz of sour cream to my Instacart cart', 'instacart :: 3 lb|-|chicken thighs ; 16 oz|-|sour cream'],
    ['could you add bread, peanut butter and jelly, and bananas to my Kroger cart', 'kroger :: -|-|bread ; -|-|peanut butter and jelly ; -|-|bananas'],
    ['hey Asku open Instacart and add a pack of tortillas, shredded cheese, and salsa from Aldi', 'instacart@Aldi :: 1 pack|-|tortillas ; -|shredded|cheese ; -|-|salsa'],
    ['add grapes, one pound, and bananas to my Instacart cart', 'instacart :: 1 lb|-|grapes ; -|-|bananas'],
    ['order from Swiggy: two masala dosas and a filter coffee from Saravana Bhavan', 'swiggy@Saravana Bhavan :: 2|-|masala dosas ; -|-|filter coffee'],
    ['add a jar of pasta sauce, two boxes of spaghetti and garlic to my Instacart cart from Wegmans', 'instacart@Wegmans :: 1 jar|-|pasta sauce ; 2 boxes|-|spaghetti ; -|-|garlic'],
    ['add half a dozen bagels and cream cheese to my Instacart cart', 'instacart :: 0.5 dozen|-|bagels ; -|-|cream cheese'],
    ['open Costco and add two rotisserie chickens to my cart', 'costco :: 2|-|rotisserie chickens'],
    ['add oat milk, cage free eggs and gluten free bread to my Instacart cart', 'instacart :: -|-|oat milk ; -|cage free|eggs ; -|gluten free|bread'],
    ['Open Instacart and add these from Costco: Grapes, 1 LB. Chicken, air chilled. Bananas.', 'instacart@Costco :: 1 lb|-|grapes ; -|air chilled|chicken ; -|-|bananas'],
  ];
  for (const [t, is] of all) assert.equal(said(t), is, t);
});

test('a list that is still to come', () => {
  for (const [t, is] of [['open Instacart and add these from Costco', 'instacart@Costco OPEN :: '], ['add these to my Instacart cart', 'instacart OPEN :: '], ['add my grocery list to my Instacart cart', 'instacart OPEN :: '], ['order groceries from Instacart', 'instacart OPEN :: '],
    ['Open Instacart and add these items from Costco:', 'instacart@Costco OPEN :: '], ['open DoorDash and order these from Chipotle', 'doordash@Chipotle OPEN :: '], ['add a few things to my Costco cart', 'costco OPEN :: '], ['I want to add some things to my Walmart cart', 'walmart OPEN :: ']] as const) assert.equal(said(t), is, t);
  const m = (t: string) => { const r = moreItems(t); return `${r.items.map(one).join(' ; ')}${r.done ? ' DONE' : ''}${r.dropped ? ' DROPPED' : ''}`; };
  for (const [t, is] of [['grapes', '-|-|grapes'], ['one pound of grapes and bananas', '1 lb|-|grapes ; -|-|bananas'], ['bananas, that\'s all', '-|-|bananas DONE'], ['that\'s it', ' DONE'], ['That\'s all.', ' DONE'], ['never mind', ' DROPPED'], ['cancel that', ' DROPPED'],
    ['two gallons of milk nothing else', '2 gal|-|milk DONE'], ['and also some air chilled chicken', '-|air chilled|chicken'], ['add a dozen eggs', 'a dozen|-|eggs'], ['okay go ahead', ' DONE'], ['bread and that\'s everything', '-|-|bread DONE'], ['I\'m done', ' DONE'], ['organic spinach', '-|organic|spinach'], ['um, bananas', '-|-|bananas']] as const) assert.equal(m(t), is, t);
});

test('what is no list for a cart', () => {
  for (const t of ['add this to my Amazon cart', 'open Instacart', 'what is in my Instacart cart', 'remove bananas from my Instacart cart', 'order a pizza on Monday', 'find the cheapest grapes on Instacart', 'add milk to my shopping list', 'add Maya to the meeting on Teams',
    'add a desk lamp to my Target cart', 'buy a backpack from Walmart', 'order running shoes on Amazon', 'check out my Instacart cart', 'place the order on DoorDash', 'how much is my Costco cart', 'empty my Walmart cart', 'add it to my Instacart cart', 'track my DoorDash order',
    'open Costco', 'add bananas and milk', 'send Maya the Costco list', 'pay for my Instacart order', 'add a note to my calendar', 'play music on Spotify and add it to my playlist', 'cancel my DoorDash order', 'show my Amazon cart', 'compare milk on Walmart and Target']) assert.equal(said(t), null, t);
});

test('one thing, with its amount and what describes it', () => {
  const all: [string, string][] = [
    ['one pound of grapes', '1 lb|-|grapes'], ['1 LB grapes', '1 lb|-|grapes'], ['1lb of grapes', '1 lb|-|grapes'], ['grapes of 1 LB', '1 lb|-|grapes'], ['a dozen eggs', 'a dozen|-|eggs'], ['two dozen eggs', '2 dozen|-|eggs'], ['2 gallons of milk', '2 gal|-|milk'], ['half a kilo of paneer', '0.5 kg|-|paneer'],
    ['a pack of tortillas', '1 pack|-|tortillas'], ['some grapes', '-|-|grapes'], ['a few lemons', '-|-|lemons'], ['air chilled chicken', '-|air chilled|chicken'], ['air-chilled chicken', '-|air chilled|chicken'], ['organic bananas', '-|organic|bananas'], ['boneless skinless chicken thighs', '-|boneless skinless|chicken thighs'],
    ['large eggs', '-|large|eggs'], ['three bananas', '3|-|bananas'], ['3 bananas', '3|-|bananas'], ['bananas x3', '3|-|bananas'], ['2x greek yogurt', '2|-|greek yogurt'], ['a gallon of whole milk', '1 gal|-|whole milk'], ['1.5 pounds of ground beef', '1.5 lb|-|ground beef'], ['one and a half pounds of salmon', '1.5 lb|-|salmon'],
    ['half a gallon of orange juice', '0.5 gal|-|orange juice'], ['a couple of avocados', '2|-|avocados'], ['16 oz sour cream', '16 oz|-|sour cream'], ['500 grams of paneer', '500 g|-|paneer'], ['2 liters of coke', '2 l|-|coke'], ['a bag of ice', '1 bag|-|ice'], ['two boxes of cereal', '2 boxes|-|cereal'], ['a loaf of sourdough bread', '1 loaf|-|sourdough bread'],
    ['chicken, two pounds', '2 lb|-|chicken'], ['milk two gallons', '2 gal|-|milk'], ['a bunch of cilantro', '1 bunch|-|cilantro'], ['the bananas', '-|-|bananas'], ['a rotisserie chicken', '-|-|rotisserie chicken'], ['an onion', '-|-|onion'], ['1/2 lb of sliced turkey', '0.5 lb|sliced|turkey'], ['six pack of beer', '6 packs|-|beer'],
    ['two percent milk', '-|2%|milk'], ['a case of water', '1 case|-|water'], ['twelve eggs', '12|-|eggs'], ['2 lb of organic strawberries', '2 lb|organic|strawberries'],
  ];
  for (const [t, is] of all) assert.equal(one(readItem(t)!), is, t);
  for (const t of ['', 'everything', 'that', 'etc', 'things', '2', 'a']) assert.equal(readItem(t), null, t);
  assert.equal(searchFor(readItem('air chilled chicken')!), 'air chilled chicken'); assert.equal(searchFor(readItem('chicken, boneless')!), 'boneless chicken'); assert.equal(readItem('one pound of grapes')!.said, 'one pound of grapes');
});

test('things said in one breath, and things that are one with "and" in them', () => {
  const l = (t: string) => readList(t).map(one).join(' ; ');
  for (const [t, is] of [['grapes bananas bread milk', '-|-|grapes ; -|-|bananas ; -|-|bread ; -|-|milk'], ['chicken broth eggs', '-|-|chicken broth ; -|-|eggs'], ['air chilled chicken bananas organic spinach', '-|air chilled|chicken ; -|-|bananas ; -|organic|spinach'],
    ['paper towels dish soap', '-|-|paper towels ; -|-|dish soap'], ['orange juice eggs', '-|-|orange juice ; -|-|eggs'], ['two pounds of chicken thighs a dozen eggs three avocados', '2 lb|-|chicken thighs ; a dozen|-|eggs ; 3|-|avocados'], ['cheese enchiladas', '-|-|cheese enchiladas'],
    ['green onions red bell peppers', '-|-|green onions ; -|-|red bell peppers'], ['chicken burritos coke', '-|-|chicken burritos ; -|-|coke'], ['mac and cheese and fish and chips', '-|-|mac and cheese ; -|-|fish and chips'], ['half and half, salt and pepper', '-|-|half and half ; -|-|salt and pepper'],
    ['bread, butter and jam', '-|-|bread ; -|-|butter ; -|-|jam'], ['eggs, eggs, milk', '-|-|eggs ; -|-|milk'], ['chicken, air chilled, boneless', '-|air chilled boneless|chicken'], ['almond milk', '-|-|almond milk'], ['peanut butter', '-|-|peanut butter']] as const) assert.equal(l(t), is, t);
});

test('the places with a cart', () => {
  assert.equal(shelves.instacart!.search!('air chilled chicken', 'Costco'), 'https://www.instacart.com/store/costco/s?k=air%20chilled%20chicken'); assert.equal(shelves.instacart!.search!('grapes', 'Sam\'s Club'), 'https://www.instacart.com/store/sams-club/s?k=grapes'); assert.equal(shelves.instacart!.search!('grapes'), 'https://www.instacart.com/store/s?k=grapes');
  assert.equal(shelves.doordash!.search!('Chipotle'), 'https://www.doordash.com/search/store/Chipotle/'); assert.equal(shelves.costco!.kind, 'grocery'); assert.equal(shelves.doordash!.kind, 'food');
  assert.equal(shelfNamed('Insta cart')!.id, 'instacart'); assert.equal(shelfNamed('door dash')!.id, 'doordash'); assert.equal(shelfNamed('Walmart')!.kind, 'shop'); assert.match(shelfNamed('walmart')!.search!('milk'), /walmart\.com.*milk/); assert.equal(shelfNamed('Target')!.id, 'target'); assert.equal(shelfNamed('my mom'), null); assert.equal(shelfNamed(''), null);
});

// Pages of results, written by hand the way such pages are read.
let n = 0;
const el = (role: string, name: string, x: number, y: number, w = 200, h = 20, more: Partial<ScreenElement> = {}): ScreenElement => ({ id: ++n, role, name, value: '', rect: [x, y, w, h], focused: false, enabled: true, ...more });
/** A card as a grocery site draws it: picture, Add on its corner, price, name, size. */
const card = (k: number, name: string, cost: string, size: string, o: { button?: string; sponsored?: boolean } = {}) => { const x = 100 + (k % 3) * 280, y = 300 + Math.floor(k / 3) * 380; return [el('image', name, x, y, 200, 180), el('button', o.button ?? 'Add', x + 150, y + 6, 46, 30), ...(o.sponsored ? [el('text', 'Sponsored', x, y + 186, 70, 14)] : []), el('text', cost, x, y + 204, 80, 20), el('text', name, x, y + 228, 220, 20), el('text', size, x, y + 252, 100, 16)]; };
const top = () => [el('link', 'Costco', 100, 120, 80, 30), el('textfield', 'Search Costco...', 300, 120, 500, 36), el('button', 'View Cart. Items in cart: 2', 1000, 120, 80, 36), el('button', 'Checkout', 1100, 120, 90, 36), el('button', 'Add address', 100, 170, 100, 24), el('button', 'Add promo code', 220, 170, 100, 24)];

test('the products on a page, each with its own button', () => {
  const page = [...top(), ...card(0, 'Kirkland Signature Organic Bananas', '$1.99', '3 lb'), ...card(1, 'Banana Bread Loaf', '$5.49', '16 oz'), ...card(2, 'Green Seedless Grapes', '$7.99', '3 lb', { sponsored: true }), ...card(3, 'Chiquita Bananas', '$0.59', 'per lb')], t = tilesOn(page);
  assert.deepEqual(t.map((x) => x.title), ['Kirkland Signature Organic Bananas', 'Banana Bread Loaf', 'Green Seedless Grapes', 'Chiquita Bananas']); assert.deepEqual(t.map((x) => x.price), ['$1.99', '$5.49', '$7.99', '$0.59']); assert.deepEqual(t.map((x) => x.sponsored), [false, false, true, false]);
  assert.ok(t.every((x) => x.add.role === 'button' && /^Add$/.test(x.add.name))); assert.match(t[0]!.text, /3 lb/);
  // The name on the button itself, as a screen reader hears it.
  const named = tilesOn([...top(), el('button', 'Add 1 ct Organic Bananas', 250, 306, 46, 30), el('text', '$1.99', 100, 504, 80, 20), el('button', 'Add Banana Bread Loaf to cart', 530, 306, 46, 30), el('button', 'Add to cart', 810, 306, 90, 30), el('text', 'Whole Milk, 1 gal', 660, 528, 220, 20)]);
  assert.deepEqual(named.map((x) => x.title), ['Organic Bananas', 'Banana Bread Loaf', 'Whole Milk, 1 gal']);
  // What orders, pays or adds something else is never a product.
  assert.equal(tilesOn([...top(), el('button', 'Add all to cart', 100, 300), el('button', 'Add to list', 100, 340), el('button', 'Add protection plan', 100, 380), el('button', 'Add a tip', 100, 420), el('button', 'Place order', 100, 460), el('button', 'Buy now', 100, 500)]).length, 0);
  for (const [b, is] of [['Add 1 ct Bananas', 'Bananas'], ['Add Organic Bananas to cart', 'Organic Bananas'], ['Add', ''], ['Add to cart', ''], ['+ Add', ''], ['Add 1 lb Chicken Thighs to your cart', 'Chicken Thighs'], ['Add 1 item Kirkland Grapes', 'Kirkland Grapes']] as const) assert.equal(namedOnButton(b), is, b);
});

const tile = (at: number, title: string, text = '', more: Partial<Omit<Tile, 'add'>> = {}): Tile<ScreenElement> => ({ add: el('button', 'Add', 100 + at * 280, 300, 46, 30), title, text: `${title} · ${text}`, sponsored: false, similar: false, at, ...more });
const pick = (item: string, tiles: Tile<ScreenElement>[], store = '') => { const c = choose(readItem(item)!, tiles, store); return c ? `${c.tile.title}|${c.times}|${c.sure ? 'sure' : 'unsure'}` : null; };
test('which product is the one that was asked for', () => {
  // The thing itself, and not what is made from it.
  assert.equal(pick('bananas', [tile(0, 'Banana Bread Loaf'), tile(1, 'Banana Chips, Sweetened', '8 oz'), tile(2, 'Organic Bananas', '3 lb'), tile(3, 'Banana Flavored Yogurt')]), 'Organic Bananas|1|sure');
  assert.equal(pick('grapes', [tile(0, 'Grape Juice, 64 fl oz'), tile(1, 'Welch\'s Grape Jelly'), tile(2, 'Green Seedless Grapes', '2 lb')]), 'Green Seedless Grapes|1|sure');
  assert.equal(pick('milk', [tile(0, 'Milk Chocolate Bar'), tile(1, 'Kirkland Signature Whole Milk', '1 gal'), tile(2, 'Almond Milk Creamer')]), 'Kirkland Signature Whole Milk|1|sure');
  // A plain one before a sponsored one that is no better. A sponsored one when it is the only one.
  assert.equal(pick('bananas', [tile(0, 'Bananas', '', { sponsored: true }), tile(1, 'Bananas, 3 lb')]), 'Bananas, 3 lb|1|sure'); assert.equal(pick('bananas', [tile(0, 'Organic Bananas', '', { sponsored: true }), tile(1, 'Banana Bread')]), 'Organic Bananas|1|sure');
  // Under "similar items" only when nothing else is it.
  assert.equal(pick('eggs', [tile(0, 'Large Eggs, 12 ct', '', { similar: true }), tile(1, 'Cage Free Large Eggs, 18 ct')]), 'Cage Free Large Eggs, 18 ct|1|sure');
  // What describes it counts: air chilled, organic, boneless.
  assert.equal(pick('air chilled chicken', [tile(0, 'Chicken Breast Family Pack', '5 lb'), tile(1, 'Air Chilled Whole Chicken', 'per lb'), tile(2, 'Chicken Broth')]), 'Air Chilled Whole Chicken|1|sure');
  assert.equal(pick('organic spinach', [tile(0, 'Baby Spinach', '10 oz'), tile(1, 'Organic Baby Spinach', '16 oz')]), 'Organic Baby Spinach|1|sure');
  // The pack nearest the asked weight, and how many of it.
  assert.equal(pick('one pound of grapes', [tile(0, 'Red Seedless Grapes', '3 lb'), tile(1, 'Green Seedless Grapes', '1 lb')]), 'Green Seedless Grapes|1|sure');
  assert.equal(pick('two gallons of milk', [tile(0, 'Whole Milk', 'Half Gallon, 64 fl oz'), tile(1, 'Whole Milk', '1 gal')]), 'Whole Milk|2|sure'); assert.equal(choose(readItem('two gallons of milk')!, [tile(0, 'Whole Milk', 'Half Gallon, 64 fl oz'), tile(1, 'Whole Milk', '1 gal')])!.tile.at, 1);
  assert.equal(pick('a dozen eggs', [tile(0, 'Large Eggs', '6 ct'), tile(1, 'Large Eggs', '12 ct')]), 'Large Eggs|1|sure'); assert.equal(pick('3 bananas', [tile(0, 'Bananas', 'each')]), 'Bananas|3|sure');
  // Nothing on the page is it.
  assert.equal(pick('saffron', [tile(0, 'Bananas'), tile(1, 'Whole Milk')]), null); assert.equal(pick('bananas', []), null); assert.equal(pick('dragon fruit', [tile(0, 'Dragon Fruit Flavored Sparkling Water')]), null);
  // Another store's product, where the card says whose it is.
  assert.equal(pick('bananas', [tile(0, 'Bananas', 'sold by Safeway'), tile(1, 'Bananas', 'sold by Costco')], 'Costco'), 'Bananas|1|sure');
  assert.ok(fit(readItem('bananas')!, tile(0, 'Organic Bananas')) > fit(readItem('bananas')!, tile(0, 'Banana Bread'))); assert.equal(fit(readItem('bananas')!, tile(0, 'Whole Milk')), 0);
});

test('sizes, and how many times it goes in', () => {
  assert.deepEqual(sizeOf('Grapes · 3 lb'), { grams: 3 * 453.6, shown: '3 lb' }); assert.equal(sizeOf('Whole Milk, 1 gal').ml, 3785); assert.equal(sizeOf('Eggs · 12 ct').count, 12); assert.equal(sizeOf('Eggs, 1 dozen').count, 12); assert.equal(sizeOf('Sparkling Water 12 x 12 fl oz').ml, 12 * 12 * 29.57); assert.ok(sizeOf('Bananas · $0.59 / lb').byWeight); assert.deepEqual(sizeOf('Bananas'), {});
  const h = (item: string, text: string) => { const r = howMany(readItem(item)!, { title: text, text }); return `${r.times}|${r.say}`; };
  assert.equal(h('bananas', 'Bananas'), '1|'); assert.equal(h('3 bananas', 'Bananas'), '3|'); assert.equal(h('two bottles of olive oil', 'Olive Oil 1 l'), '2|'); assert.equal(h('two gallons of milk', 'Whole Milk · 1 gal'), '2|'); assert.equal(h('one pound of grapes', 'Grapes · 1 lb'), '1|');
  assert.equal(h('one pound of grapes', 'Grapes · 3 lb'), '1|You asked for 1 lb. The closest is 3 lb.'); assert.equal(h('2 lb of chicken', 'Chicken Thighs · 1 lb'), '2|'); assert.equal(h('one pound of grapes', 'Grapes'), '1|I couldn’t read its size, so I added one. You asked for 1 lb.');
  assert.equal(h('2 lb of bananas', 'Bananas · $0.59 / lb'), '2|It is sold by weight. I set it to 2, so check that the cart says 2 lb.'); assert.equal(h('a dozen eggs', 'Large Eggs · 12 ct'), '1|'); assert.equal(h('two dozen eggs', 'Large Eggs · 12 ct'), '2|'); assert.equal(h('a dozen eggs', 'Large Eggs · 18 ct'), '1|You asked for a dozen. It comes as 18, so I added one.');
  assert.equal(h('40 bananas', 'Bananas'), '20|'); assert.equal(h('half a gallon of milk', 'Whole Milk · 1 gal'), '1|You asked for 0.5 gal. The closest is 1 gal.');
});

test('the report says only what the page confirmed, and where he stops', () => {
  const b = readBasket('Open Instacart and add these from Costco: one pound of grapes, air chilled chicken, bananas, two gallons of milk')!, [grapes, chicken, bananas, milk] = b.items as [Item, Item, Item, Item];
  const r = report(b, { end: 'done', total: 'a subtotal of $31.46', lines: [{ item: grapes, how: 'added', title: 'Green Seedless Grapes', price: '$7.99', times: 1, say: 'You asked for 1 lb. The closest is 3 lb.' }, { item: chicken, how: 'missing' }, { item: bananas, how: 'added', title: 'Organic Bananas', price: '$1.99', times: 1 }, { item: milk, how: 'unsure', say: 'I pressed Add for “Whole Milk”, but I can’t see that it went in' }] });
  assert.equal(r, '**2 of 4 are in your Instacart cart, from Costco.**\n1 lb of grapes: “Green Seedless Grapes”, $7.99. You asked for 1 lb. The closest is 3 lb.\nBananas: “Organic Bananas”, $1.99.\n**I couldn’t find:** air chilled chicken.\n**Not sure about:** 2 gal of milk (I pressed Add for “Whole Milk”, but I can’t see that it went in).\nThe cart shows a subtotal of $31.46.\nIt’s in your cart. Checking out is yours.');
  assert.ok(!/[—–]/.test(r));
  const none = report(b, { end: 'check', lines: b.items.map((item) => ({ item, how: 'stopped' as const })) }); assert.match(none, /^\*\*Nothing went into your Instacart cart, from Costco for sure\.\*\*/); assert.match(none, /Not done yet:\*\* 1 lb of grapes, air chilled chicken, bananas, 2 gal of milk\./); assert.match(none, /check that you’re human is still there/); assert.match(none, /I have not checked out or ordered anything\.$/);
  const all = report({ site: shelves.costco! }, { end: 'done', lines: [{ item: bananas, how: 'added', title: 'Bananas', times: 3, price: '$0.25' }] }); assert.equal(all, '**It is in your Costco cart.**\nBananas: “Bananas”, 3 of them, $0.25 each.\nIt’s in your cart. Checking out is yours.');
  assert.match(report(b, { end: 'stopped', lines: [{ item: grapes, how: 'model', say: 'it reported: Added Grapes for $5.' }, { item: chicken, how: 'stopped' }] }), /Please look at this one in the cart\.\*\* I could not read the page myself there: 1 lb of grapes \(it reported: Added Grapes for \$5\)\.\n.*\nYou stopped me there\.\nIt’s in your cart\. Checking out is yours\.$/s);
});

test('one thing at a time for a model, and never the checkout', () => {
  const b = readBasket('order from DoorDash: two chicken burritos and a coke from Chipotle')!, t = oneItemTask(b, b.items[0]!);
  assert.match(t, /Chipotle on DoorDash/); assert.match(t, /exactly one thing/); assert.match(t, /chicken burritos, amount 2/); assert.match(t, /set the quantity to 2/); assert.match(t, /do not check out, do not place an order, do not sign in/); assert.ok(!t.includes('coke'));
  assert.equal(cartTotal([{ name: 'Subtotal $31.46' }]), 'a subtotal of $31.46'); assert.equal(cartTotal([{ name: 'Cart total: ₹512' }]), 'a total of ₹512'); assert.equal(cartTotal([{ name: 'You saved $4.00 in total' }, { name: 'Add $12 for free delivery' }]), null); assert.equal(cartTotal([{ name: 'Bananas $1.99' }]), null);
});
