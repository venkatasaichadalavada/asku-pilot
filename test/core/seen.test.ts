import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addressIn, bestOf, finds, goesWith, googled, productIn, seenName, seenProduct, seenQuestion, sellerIn, toShop, wall } from '../../src/core/seen.ts';
import { cameraWords } from '../../src/core/camera.ts';

const brief = (t: string) => { const s = seenProduct(t); return s && [s.from, s.then, s.hint ?? '', s.shop ?? ''].join('|'); };
const yes: [string, string][] = [
  ['find this product', 'screen|links||'], ['Search this on Google.', 'screen|links||'], ['what is this and where can I buy it?', 'screen|links||'], ['find this shoe online', 'screen|links|shoe|'], ['where can I get this jacket', 'screen|links|jacket|'], ['order this', 'screen|buy||'], ['buy this', 'screen|buy||'],
  ['find the product in this picture', 'screen|links||'], ["search the product I'm showing you", 'camera|links||'], ['google this', 'screen|links||'], ['hey asku, can you find these sneakers for me please', 'screen|links|sneakers|'], ['where can I buy this', 'screen|links||'], ['who sells this lamp', 'screen|links|lamp|'],
  ['find this black leather jacket', 'screen|links|black leather jacket|'], ['buy this on Amazon', 'screen|buy||Amazon'], ['order this mixer from flipkart', 'screen|buy|mixer|Flipkart'], ['find this and buy it', 'screen|buy||'], ['find this shoe and order it on amazon', 'screen|buy|shoe|Amazon'],
  ['search this product on google and open the links', 'screen|links||'], ['what are these and where can i get them', 'screen|links||'], ['search what I am holding on google', 'camera|links||'], ['find the bottle in my hand online', 'camera|links|bottle|'], ["buy the watch I'm wearing", 'camera|buy|watch|'], ['search for this image on google', 'screen|links||'],
  // Heard wrong, and as it is said in India.
  ['by this', 'screen|buy||'], ['serch dis on goggle', 'screen|links||'], ['fine this prodect online', 'screen|links||'], ['where can i bye this shoo', 'screen|links|shoe|'], ['find this jackett online', 'screen|links|jackett|'],
  ['kindly search this item in google na', 'screen|links||'], ['from where I can buy this saree', 'screen|links|saree|'], ['where I will get this kurta', 'screen|links|kurta|'], ['order this one only yaar', 'screen|buy||'], ['do one thing, search this product in online', 'screen|links||'], ['get me this bag', 'screen|buy|bag|'],
  ['where is this chair available', 'screen|links|chair|'], ['find the shoes she is wearing', 'screen|links|shoes|'], ['buy this ukulele', 'screen|buy|ukulele|'], ['search the product what I am showing', 'camera|links||'], ["find what's in my hand online", 'camera|links||'], ['what jacket is this and where can I buy it', 'screen|links|jacket|'], ['search google for this product', 'screen|links||'], ['can you find where to buy this', 'screen|links||'], ['find the lamp on my screen', 'screen|links|lamp|'],
];
test('a product they see, on the screen or in front of the camera', () => {
  for (const [t, is] of yes) { assert.equal(brief(t), is, t); assert.equal(cameraWords(t, { open: true, playing: false }), null, t); }
});
test('anything else is not for this', () => {
  for (const t of ['open this', 'find this file', 'search this page', 'copy this', 'find this email', 'what is this error', 'what is this', 'find this', 'search this', 'this is not it. find this', 'find this song', 'search this word on google', 'find this error on google', 'search this on youtube', 'play this',
    'order this list by name', 'order this by date', 'order this alphabetically', 'buy this stock', 'buy this domain', 'order this again', 'find the shoes', 'buy the jacket', 'buy shoes', 'find a jacket online', 'find the cheapest mouse on amazon', 'order a macbook on best buy', 'search for lamps', 'google pasta recipes',
    'find this product and send it to Maya', 'find this product review', 'copy this product name', 'close this window', 'find this person online', 'where can I find this folder', 'where can I get this file', 'how do I fix this', 'send this to Maya', 'read this', 'translate this', 'what does this mean', 'who is this', 'find this place on the map', 'can I buy this', 'find this movie online', 'buy tickets for this show', 'save this picture', 'find this picture', 'search this website', 'delete this item', 'order this pizza', 'order this in excel', 'open amazon and find this product', 'what shoe is this', '']) assert.equal(seenProduct(t), null, t);
});
test('the question is one line, and only a name is taken for an answer', () => {
  const q = seenQuestion({ from: 'screen', then: 'links', hint: 'jacket\n"x"' }); assert.ok(!q.includes('\n') && q.includes('jacket') && q.includes('none'));
  for (const [t, is] of [['Nike Air Max 90 white sneakers', 'Nike Air Max 90 white sneakers'], ['**Sony WH-1000XM5 headphones, black.**', 'Sony WH-1000XM5 headphones, black'], ['The main product shown is a brown leather jacket.', 'brown leather jacket'], ['Product: “Lumo desk lamp”\nIt stands on a table.', 'Lumo desk lamp'], ['<think>a shoe?</think>\nRed running shoe', 'Red running shoe']]) assert.equal(seenName(t!), is, t);
  for (const t of ['none', 'None.', 'No product', 'none, only a cat', '', '42', "I can't see a product", 'There is no product here', 'This image shows a man', 'visit https://example.com now', 'Buy it. Then open the settings', 'one two three four five six seven eight nine ten eleven twelve thirteen', '<think>still thinking']) assert.equal(seenName(t), null, t);
});
test('the page of a product says its name by itself', () => {
  assert.equal(productIn('Amazon.com: Sony WH-1000XM5 Wireless Headphones, Black : Electronics - Google Chrome', ''), 'Sony WH-1000XM5 Wireless Headphones');
  assert.equal(productIn('Trail Runner Shoe | Example Store', 'store.example/products/trail-runner'), 'Trail Runner Shoe'); assert.equal(productIn('Orbit Desk Lamp - Walmart.com', 'walmart.com/ip/orbit-desk-lamp/12345'), 'Orbit Desk Lamp');
  for (const [w, a] of [['Amazon.com : wireless mouse', 'amazon.com/s?k=wireless+mouse'], ['desk lamp - Walmart.com', 'walmart.com/search?q=desk+lamp'], ['Ten shoes we love - Example News', 'news.example/shoes'], ['red shoe - Google Search', 'google.com/search?q=red+shoe'], ['Shopping cart | Example', 'store.example/products/cart1']]) assert.equal(productIn(w!, a!), null, w);
  assert.equal(addressIn([{ role: 'textfield', name: 'Address and search bar', value: 'store.example/products/x' }]), 'store.example/products/x'); assert.equal(addressIn([{ role: 'textfield', name: 'Search', value: 'store.example/x' }]), '');
  assert.equal(sellerIn('Trail Runner | Example Store', ''), 'Example Store'); assert.equal(sellerIn('x', 'https://www.store.example/p/1'), 'store.example');
});
test('Google asking for a person', () => {
  assert.equal(wall('https://www.google.com/sorry/index?continue=x', []), 'robot'); assert.equal(wall('Google', [{ name: 'Our systems have detected unusual traffic from your computer network' }]), 'robot');
  assert.equal(wall('Before you continue to Google Search', []), 'consent'); assert.equal(wall('red shoe - Google Search', [{ name: 'Red shoe' }]), null);
  assert.equal(googled('red shoe & sock'), 'https://www.google.com/search?udm=28&q=red%20shoe%20%26%20sock');
});
const el = (id: number, role: string, name: string, x: number, y: number, w = 200, h = 60) => ({ id, role, name, rect: [x, y, w, h] as [number, number, number, number] });
test('shopping cards, without ads, accessories and other models', () => {
  const page = [el(1, 'button', 'Under $50', 0, 200), el(9, 'text', 'Sponsored', 300, 180, 80, 14), el(2, 'link', 'Nike Air Max 90 ad pair $99.00 Shoe Hut', 300, 200), el(3, 'button', 'Nike Air Max 90 Men’s Shoes Current price: $130.00 Nike', 300, 500), el(4, 'link', 'Nike Air Max 95 Shoes $175.00 Foot Place', 600, 500), el(5, 'link', 'Laces for Nike Air Max 90 replacement $6.00', 900, 500), el(6, 'button', 'Nike Air Max 90 White Sneakers $120.00 Shoe Hut', 300, 800)];
  const list = finds(page, false); assert.ok(!list.some((f) => f.it.id === 2 || f.it.id === 1));
  assert.deepEqual(bestOf('Nike Air Max 90 white sneakers', list, 3).map((f) => [f.it.id, f.shown]), [[6, '$120.00'], [3, '$130.00']]);
});
test('plain results say where they go, so a shop can be told by its address', () => {
  const page = [el(1, 'link', 'Lumo Desk Lamp review - YouTube https://www.youtube.com › watch', 100, 100), el(2, 'link', 'Lumo Desk Lamp, Black https://www.amazon.com › Lumo-Desk-Lamp', 100, 300), el(3, 'link', 'Lumo Desk Lamp https://lumo.example › products', 100, 500)];
  assert.deepEqual(bestOf('Lumo desk lamp', finds(page, true), 3).map((f) => f.it.id), [3, 2].sort()); assert.deepEqual(bestOf('Lumo desk lamp', finds(page, true), 3, 'Amazon').map((f) => f.it.id), [2]); assert.deepEqual(bestOf('Lumo desk lamp', finds(page, true), 3, 'Walmart'), []);
});
test('a title goes with the name or it does not', () => {
  assert.ok(goesWith('Sony WH-1000XM5 headphones black', 'Sony WH1000XM5 Wireless Noise Canceling Headphones') > 0); assert.ok(goesWith('brown leather jacket', 'Mens Leather Jacket Brown') > goesWith('brown leather jacket', 'Leather Jacket Black'));
  for (const [n, t] of [['Sony WH-1000XM5 headphones', 'Sony WH-1000XM4 headphones'], ['Apple iPhone 15', 'Case for Apple iPhone 15'], ['Lumo desk lamp', 'Orbit desk lamp'], ['black', 'Black shoe']]) assert.equal(goesWith(n!, t!), 0, t);
});
test('the way from a card to the shop', () => {
  const before = [el(1, 'link', 'Lamp $20.00', 0, 0)]; assert.equal(toShop(before, [...before, el(2, 'link', 'More options', 0, 0), el(3, 'link', 'Lumo $19.00 Visit site', 0, 0)])?.id, 3); assert.equal(toShop(before, before), null);
});
