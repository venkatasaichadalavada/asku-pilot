import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addressIn, begun, endsWatch, factsEnd, isHere, publicAddress, publicNumber, reachedSays, reads, readWatches, stoppedSays, stopTime, turnedAway, watchRequest, type Watching } from '../../src/core/watch.ts';
import { chatter } from '../../src/core/speech.ts';
import { readSettings } from '../../src/core/state.ts';

const now = new Date(2026, 11, 23, 10, 0), at = (h: number, m = 0, d = 23) => new Date(2026, 11, d, h, m).getTime();
const read = (t: string) => watchRequest(t, now);
const short = (t: string) => { const w = read(t); return w && [w.kind, w.goal, w.compare === 'atMost' ? 'down' : 'up', w.of, w.everyMinutes, w.what].join('|'); };

test('until a number, the way it is said in the US and in India', () => {
  for (const t of ['Look at this video until it reaches 100K views', 'keep an eye on this video until it reaches 100k views', 'please watch this video until it reaches 100,000 views.', 'look at this video until it hits a hundred thousand views'.replace('a hundred', '100'), 'watch this video until it reaches 100k']) assert.equal(short(t), 'number|100000|up|views|2|this video', t);
  assert.equal(short('tell me when this gets 1 lakh views'), 'number|100000|up|views|2|this'); assert.equal(short('when this gets one lakh views let me know'), 'number|100000|up|views|2|this');
  assert.equal(short('see this video till it crosses 2 crore views and refresh it every 5 minutes'), 'number|20000000|up|views|5|this video');
  assert.equal(short('notify me as soon as it hits half a million likes'), 'number|500000|up|likes|2|it');
  assert.equal(short('keep refreshing until the price is below $200'), 'number|200|down|price|2|the price'); assert.equal(short('tell me when the price drops below 1,499 rupees'), 'number|1499|down|price|2|the price');
  assert.equal(short('check the bitcoin price every 15 minutes until it goes above 100,000 dollars'), 'number|100000|up|price|15|the bitcoin price');
});
test('until words or a change', () => {
  assert.equal(short('keep refreshing this page until it says in stock'), 'text|in stock|up||2|this page'); assert.equal(short('until it says in stock keep checking and tell me'), 'text|in stock|up||2|it');
  assert.equal(short('let me know when the match score changes'), 'change||up|score|2|the match score'); assert.equal(read('tell me every time the score changes')!.again, true);
  assert.equal(short('tell me when the price drops'), 'change|lower|down|price|2|the price'); assert.equal(short('tell me when the results are out'), 'change||up||2|the results');
  const w = read('every 5 minutes refresh this page and tell me when tickets are available, stop at 9 pm')!; assert.deepEqual([w.kind, w.goal, w.of, w.everyMinutes, w.stopAt, w.day], ['text', 'available', 'tickets', 5, at(21), false]);
  assert.equal(read('check this page every 30 seconds until it is back in stock')!.everyMinutes, 1);
});
test('until a time, and tasks', () => {
  const task = (t: string) => { const w = read(t); return w && [w.kind, w.what, w.everyMinutes, w.stopAt]; };
  assert.deepEqual(task('keep checking my inbox until 5 pm'), ['task', 'Check my inbox', 5, at(17)]); assert.deepEqual(task('every 10 minutes check for new mail from Ravi until 6 pm'), ['task', 'Check for new mail from Ravi', 10, at(18)]);
  assert.deepEqual(task('keep doing this for an hour'), ['task', 'this', 5, at(11)]); assert.equal(read('keep checking the price for the next 2 hours')!.stopAt, at(12));
  assert.equal(read('let me know when I get an email from Ravi')!.kind, 'task');
  assert.equal(read('look at this video until it reaches 100k views and stop at 6:30')!.stopAt, at(18, 30)); assert.equal(read('please watch this page for changes until 6 30')!.stopAt, at(18, 30));
  assert.equal(read('keep checking this page until tomorrow morning')!.stopAt, at(8, 0, 24)); assert.equal(read('keep checking the score until 9 am')!.stopAt, at(9, 0, 24));
  const open = read('watch this video until it reaches 100K views')!; assert.equal(open.day, true); assert.equal(open.stopAt, at(10, 0, 24));
  assert.equal(stopTime('stop at 6:30', now), at(18, 30)); assert.equal(stopTime('stop the music at 6:30', now), null); assert.equal(stopTime('stop', now), null);
});
test('leaves everything else alone', () => {
  for (const t of ['Watch this video', 'watch Avengers', 'watch out', 'keep it', 'keep it until 5 pm', 'watch this video until the end', 'watch Avengers for 2 hours', 'play music for an hour', 'keep scrolling for 5 minutes', 'keep going', 'tell me when the store is open', 'tell me when it is 5 pm', 'tell me when you’re done', 'tell me if the price is below $200', 'check if this is in stock', 'tell Sam to keep checking until 5 pm', 'remind me in 20 minutes to check the oven', 'every weekday at 9 open my email', 'every 10 minutes check my email', 'wait until the page loads', 'keep the lights on until 5 pm', 'tell me when the next train leaves', 'look at this', 'let me know when the movie starts', 'check my calendar for 2 hours free', 'tell me when the new iPhone is released', 'keep watching this video', 'watch the match at 5 pm', 'search for videos over 1 million views', 'open YouTube', 'check in for my flight at 5 pm']) assert.equal(read(t), null, t);
  for (const t of ['stop watching', 'Stop checking.', 'stop checking the page', 'you can stop watching it now']) assert.equal(endsWatch(t), 'all', t);
  assert.equal(endsWatch('cancel that'), 'last'); for (const t of ['stop', 'stop the video', 'stop watching Avengers at 5', 'cancel my order']) assert.equal(endsWatch(t), null, t);
});
test('said out loud, these are requests and not talk in the room', () => { for (const t of ['look at this video until it reaches 100k views', 'keep refreshing until the price is below 200 dollars', 'tell me when this gets 1 lakh views', 'stop checking']) assert.equal(chatter(t, 1e9, false), false, t); });

const views = { kind: 'number' as const, goal: 100_000, compare: 'atLeast' as const, of: 'views' }, price = { ...views, of: 'price', goal: 200, compare: 'atMost' as const };
test('reads the count of this video, not of the ones beside it', () => {
  const page = 'Search\nMeera sings\nMeera Music\n12.4K subscribers\n98,543 views  Dec 1, 2026\nUp next\nCats 24 hours\nCat TV\n3.2M views\n1 year ago';
  assert.deepEqual(reads(page, { ...views, title: 'Meera sings' }), { value: '98,543', n: 98_543, reached: false });
  assert.equal(reads(`Up next\nCats\n3.2M views\n\nMeera sings\n98,543 views`, { ...views, title: 'Meera sings' })!.n, 98_543);
  assert.equal(reads(`98,543 views${factsEnd}Cats\n3.2M views`, views)!.n, 98_543);
  for (const [t, n] of [['100K views', 1e5], ['1.2M views', 1.2e6], ['1 lakh views', 1e5], ['2 crore views', 2e7], ['3,45,678 views', 345_678], ['1.5 lakh views', 1.5e5], ['Views\n101,200', 101_200]] as const) { const r = reads(t, views)!; assert.equal(r.n, n, t); assert.equal(r.reached, true, t); }
  assert.equal(reads('A page about nothing in particular, with no count', views), null); assert.equal(reads('1.2M subscribers', views), null);
});
test('reads prices, stock and scores', () => {
  assert.deepEqual(reads('Lamp\nList price $249.99\n$199.99\n$4.99 shipping', price), { value: '$199.99', n: 199.99, reached: true }); assert.equal(reads('Lamp\n$249.99', price)!.reached, false);
  assert.deepEqual(reads('Kurta\nM.R.P.: ₹2,999\n₹1,499', { ...price, goal: 1500 }), { value: '₹1,499', n: 1499, reached: true }); assert.equal(reads('Kurta\nRs. 1,499', { ...price, goal: 1500 })!.n, 1499);
  const stock = { kind: 'text' as const, goal: 'in stock', compare: 'atLeast' as const, of: '' }, says = (t: string) => reads(t, stock);
  assert.equal(says('Green lamp, 40 cm\nIn stock. Order soon')!.reached, true); assert.equal(says('Green lamp, 40 cm\nNot in stock right now')!.reached, false); assert.deepEqual(says('Green lamp, 40 cm\nOut of stock\nOthers in stock')!, { value: 'Out of stock', n: null, reached: false });
  assert.equal(says('Green lamp, 40 cm\nEmail me when in stock')!.reached, false); assert.equal(says(`$20\nOut of stock${factsEnd}Lamp\nIn stock at other shops`)!.reached, false);
  const score = { kind: 'change' as const, goal: null, compare: 'atLeast' as const, of: 'score' }; assert.deepEqual(reads('Lions 2 - 1 Bears, 63rd minute, 7:30 PM', { ...score, value: '1 - 1' }), { value: '2 - 1', n: 0, reached: true }); assert.equal(reads('IND 187/4 (18.2)', { ...score, value: '187/4' })!.reached, false);
  assert.equal(reads('Lamp\n$180', { ...score, of: 'price', goal: 'lower', value: '$199' })!.reached, true); assert.equal(reads('Lamp\n$210', { ...score, of: 'price', goal: 'lower', value: '$199' })!.reached, false);
});
test('a page changes when its words do, not its clocks', () => {
  const w = { kind: 'change' as const, goal: null, compare: 'atLeast' as const, of: '' }, a = reads('Exam results will be posted here\nUpdated 5 minutes ago, 10:04 AM', w)!; assert.equal(a.reached, false);
  assert.equal(reads('Exam results will be posted here\nUpdated 7 minutes ago, 10:06 AM', { ...w, value: a.value })!.reached, false); assert.equal(reads('Exam results are here: download the list\nUpdated 1 minute ago', { ...w, value: a.value })!.reached, true);
});
test('only public pages, by the address in the browser’s own field', () => {
  for (const u of ['https://www.youtube.com/watch?v=a', 'http://93.184.216.34/']) assert.equal(publicAddress(u), true, u);
  for (const u of ['http://localhost/', 'http://127.0.0.1:80/', 'http://192.168.1.1/', 'http://10.0.0.2/', 'http://172.20.0.1/', 'http://169.254.169.254/', 'http://[::1]/', 'http://[fd00::1]/', 'http://[::ffff:10.0.0.1]/', 'http://router/', 'http://nas.local/', 'http://2130706433/', 'http://0x7f.1/', 'file:///etc/hosts', 'javascript:alert(1)', 'https://me:pass@site.com/']) assert.equal(publicAddress(u), false, u);
  assert.equal(publicNumber('100.64.0.1'), false); assert.equal(publicNumber('2606:4700::1'), true);
  const field = (name: string, value: string, y: number) => ({ id: 1, role: 'textfield', name, value, rect: [0, y, 100, 20] as [number, number, number, number], focused: false, enabled: true });
  assert.equal(addressIn({ app: 'Brave Browser', elements: [field('Website address', 'evil.com/x', 400), field('Address and search bar', 'youtube.com/watch?v=a', 40)] }), 'https://youtube.com/watch?v=a');
  assert.equal(addressIn({ app: 'Safari', elements: [field('smart search field', 'youtube.com', 40)] }), null); assert.equal(addressIn({ app: 'Notes', elements: [field('Address', 'a.com/x', 40)] }), null); assert.equal(addressIn({ app: 'Safari', elements: [field('Address', 'http://192.168.0.1/x', 40)] }), null);
  assert.equal(isHere('this video', 'Cats - YouTube'), true); assert.equal(isHere('the bitcoin price', 'Cats - YouTube'), false); assert.equal(isHere('the bitcoin price', 'Bitcoin price today'), true);
  assert.equal(turnedAway('Just a moment...', ''), true); assert.equal(turnedAway('Lamp', 'A lamp'), false);
});
test('what he says', () => {
  const w = read('look at this video until it reaches 100K views and stop at 6:30')!, one: Watching = { ...w, id: 'a', url: 'https://x.com/a', title: 'Song', value: '99,102', checked: 1, next: 1, fails: 0 };
  assert.equal(begun(w, '98,543', now.getTime()), '**I’ll keep checking until it reaches 100K views.** It has 98,543 now. I look every 2 minutes. I stop at 6:30 PM.');
  assert.equal(reachedSays(w, { value: '100,004', n: 100_004, reached: true }), '**It reached 100K views.**'); assert.equal(stoppedSays(one), '**I stopped at 6:30 PM.** It had 99,102 views.');
  assert.match(begun(read('keep refreshing until the price is below $200')!, '$249', now.getTime()), /until the price is \$200 or less\.\*\* It is \$249 now\. .*24 hours/);
  assert.deepEqual(readWatches([one, null, { id: 'b' }, { ...one, id: 'c', everyMinutes: 0 }]).map((x) => [x.id, x.everyMinutes]), [['a', 2], ['c', 5]]); assert.equal(readWatches(Array.from({ length: 14 }, (_, i) => ({ ...one, id: `${i}` }))).length, 10);
  assert.deepEqual(readSettings({ watches: [one] }).watches[0], one);
});
