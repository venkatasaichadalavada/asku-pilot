import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pageTitle, wanted, webHit } from '../../src/core/shops.ts';
import { addressOf, atStore, checksHuman, storeNamed, stores } from '../../src/core/stores.ts';

const brief = (t: string) => { const w = wanted(t); return w && [w.shop, w.what.toLowerCase(), w.by, w.buy ?? '-'].join('|'); };
test('any shop can be named', () => {
  for (const [t, is] of [['order running shoes on Nike', 'nike|running shoes|fit|order'], ['buy a desk lamp from Target', 'target|desk lamp|fit|order'], ['order a macbook from apple.com', 'apple|macbook|fit|order'], ['find the cheapest sofa on IKEA', 'ikea|sofa|price|-'], ['buy a kurta from Myntra', 'myntra|kurta|fit|order'],
    ['order a candle from northwind.example', 'northwind.example|candle|fit|order'], ['buy a backpack from Contoso', 'contoso|backpack|fit|order'], ["buy a drill from Lowe's", 'lowes|drill|fit|order'], ['order macbook on bestbuy', 'bestbuy|macbook|fit|order'], ['open Target and buy a desk lamp', 'target|desk lamp|fit|order'], ['order a phone charger from the Home Depot website', 'home depot|phone charger|fit|order']]) assert.equal(brief(t!), is, t);
});
test('what is no shop', () => {
  for (const t of ['order a pizza on Monday', 'buy milk on my phone', 'order dinner from my mom', 'buy a ticket on the website', 'find my notes on my desktop', 'find the best song on spotify', 'order food', 'find the best restaurants in Boston', 'find the cheapest flight on Contoso', 'buy flowers on sale', 'order the files by date in this folder', 'order this list from a to z']) assert.equal(wanted(t), null, `${t} ${brief(t)}`);
});
test('which shop the page in front belongs to', () => {
  const shot = (window: string, value = '') => ({ app: 'Brave Browser', window, elements: [{ id: 1, role: 'textfield', name: 'Address and search bar', value, rect: [0, 0, 9, 9] as [number, number, number, number], enabled: true, focused: false }] });
  assert.ok(atStore('target', stores.target!, shot('desk lamp : Target', 'target.com/s?searchTerm=desk'))); assert.ok(!atStore('target', stores.target!, shot('Target practice', 'example.com/target'))); assert.ok(atStore('nike', stores.nike!, shot('Shoes. Nike.com')));
  const c = storeNamed('Contoso', true)!; assert.ok(atStore(c.id, c.store, shot('Backpack', 'www.contoso.com/p/1'))); assert.ok(!atStore(c.id, c.store, shot('contoso backpack - Google Search', 'google.com/search?q=contoso'))); assert.equal(addressOf(shot('', 'desk lamp').elements), '');
});
test('the right result of a web search, and a page that checks for a person', () => {
  const el = (id: number, name: string, y: number, role = 'link') => ({ id, role, name, rect: [100, y, 500, 24] as [number, number, number, number] }), c = storeNamed('Contoso', true)!;
  const page = [el(1, 'Sponsored', 180, 'text'), el(2, 'Backpacks at Contoso - today only', 210), el(3, 'Best backpacks of the year - Example News', 380), el(4, 'Trail Backpack 30 L Contoso https://www.contoso.com › bags', 460)];
  assert.equal(webHit({ what: 'backpack', store: c.store }, page)?.id, 4); assert.equal(webHit({ what: 'tent', store: c.store }, page), undefined);
  assert.equal(pageTitle('Trail Backpack 30 L | Contoso - Brave', 'Contoso'), 'Trail Backpack 30 L'); assert.ok(checksHuman.test('Robot or human?')); assert.ok(!checksHuman.test('Human Robot Toy'));
});
