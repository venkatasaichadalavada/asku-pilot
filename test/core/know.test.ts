import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readRequest } from '../../src/core/automation.ts';
import { instant } from '../../src/core/instant.ts';
import { general, lookUp } from '../../src/core/know.ts';
import { chatter } from '../../src/core/speech.ts';
import { mailSearch } from '../../src/core/mail.ts';
import { piece } from '../../src/core/write.ts';
import { clipAsk, creatorIn, lead, hisMost, mostViewed, namedChannel, ofChannel, ownerIn, videoOf } from '../../src/core/sites.ts';

test('what changes from day to day is looked up, the rest is not', () => {
  for (const w of ['how many subscribers does Mr Beast have', 'how much subscribers got Mr Beast', 'who won the cricket match yesterday', 'who is the prime minister of the UK', 'Asku, what is the gold rate today?']) assert.ok(lookUp(w), w);
  for (const w of ['what is the capital of Australia', 'why is the sky blue', 'do I have any meetings tomorrow', 'what should I do today', 'how many views does this video have', 'how much battery is left right now on my laptop', 'play the latest Mr Beast video', 'tell me a joke']) assert.equal(lookUp(w), null, w);
});
test('times in words', () => {
  const now = new Date(2026, 11, 23, 10), at = (w: string) => { const r = readRequest(w, now); return r && r !== 'time?' ? r.time : r; };
  assert.equal(at('set an alarm for six thirty tomorrow morning'), '06:30'); assert.equal(at('remind me to take my medicine at nine pm'), '21:00'); assert.equal(at('remind me to call mom at five'), at('remind me to call mom at 5')); assert.equal(at('look at two photos'), null);
});
test('messages inside a site, and the speed of a video', () => {
  const k = { apps: ['Messages', 'Safari', 'Notes'], mac: true, site: null };
  assert.equal(instant('open Instagram and show my messages', k), null); assert.equal(instant('open Safari and open Notes', k)?.length, 2); assert.equal(instant('open messages', k)?.[0]?.do, 'app');
  assert.equal(clipAsk('play at one and a half speed', 'youtube'), null);
});

test('short orders are no talk in the room', () => {
  for (const w of ['log out', 'bold this', 'subscribe', 'like it', 'like this video', 'hang up', 'archive this', 'autoplay off', 'new paragraph', 'half speed', 'underline that', 'Cut this.']) assert.equal(chatter(w, 1e9), false, w);
  for (const w of ['yes', 'no', 'okay', 'like that', 'you know', 'I see', 'good lord']) assert.equal(chatter(w, 1e9), true, w);
  assert.equal(chatter('log out', 1e9, false, true), true);
});
test('words for the player are no title', () => {
  for (const w of ['play at one and a half speed', 'scroll until you find a cooking video', 'play my watch later', 'play the least viewed one', 'play the one with the red car']) { assert.equal(lead(w, 'youtube'), null, w); assert.equal(clipAsk(w, 'youtube'), null, w); }
  assert.equal(mostViewed('play his most popular video', 'youtube'), ''); assert.equal(piece('type my name in capital letters'), null); assert.equal(piece('write a letter to my bank'), 'letter');
});

test('from the testers: his newest, by position, keys, travel and prices', () => {
  for (const w of ['play his newest', 'now play his newest', 'play his oldest video', 'play his first ever video', 'play the newest one from this channel', 'play the one below that', 'play the bottom one', 'play the one at the bottom', 'play the live stream', 'the longest one']) { assert.equal(clipAsk(w, 'youtube'), null, w); assert.equal(lead(w, 'youtube'), null, w); }
  assert.ok(clipAsk('play Their Eyes Were Watching God trailer', 'youtube')); assert.equal(clipAsk('put some music behind the video', null), null);
  const k = { apps: ['Mail', 'Calendar'], mac: true, site: null }, url = (w: string) => (instant(w, k)?.[0] as { url?: string } | undefined)?.url ?? '';
  assert.match(url('directions from Delhi to Agra by train'), /destination=Agra&travelmode=transit$/i); assert.match(url('directions to Charminar on foot'), /destination=Charminar&travelmode=walking$/i); assert.match(url('directions to Boston'), /destination=Boston$/i);
  assert.equal(instant('show me Mail and Calendar at the same time', k), null);
  for (const w of ['enter', 'hit enter', 'escape', 'hit the space bar', 'too bright']) { assert.equal(instant(w, k)?.[0]?.do, 'keys', w); assert.equal(chatter(w, 1e9), false, w); }
  for (const w of ['his newest', 'older ones', 'too loud']) assert.equal(chatter(w, 1e9), false, w);
  for (const w of ['how much is an iPhone 17', 'how much does a PlayStation 5 cost', 'when is the next India match', 'who is winning the match', 'how many views does Despacito have', 'is Stranger Things season five out yet', 'price of silver per kilo today']) assert.ok(lookUp(w), w);
  for (const w of ['who was the first president of the United States', 'who won World War 2', 'who won the 1966 World Cup', 'what is a stock', 'what does temperature mean', 'what is the boiling temperature of water', 'how much is 5 times 6', 'what about his latest', 'how much does it cost']) assert.equal(lookUp(w), null, w);
});

test('from the testers: hours in words, short orders, Excel keys and whose email', () => {
  const now = new Date(2026, 11, 23, 10), at = (w: string) => { const r = readRequest(w, now); return r && r !== 'time?' ? `${r.time} ${r.task}` : r; };
  assert.equal(at('every morning at nine read me my calendar'), '09:00 Read me my calendar'); assert.equal(at('every weekday morning at eight thirty read my reminders'), '08:30 Read my reminders'); assert.match(String(at('every evening at seven remind me to take my pills')), /^19:00/); assert.match(String(at('every night at eleven remind me to lock the door')), /^23:00/); assert.match(String(at('every morning at half past eight tell me the news')), /^08:30/);
  for (const w of ['choose female', 'pick Tuesday', 'tick it', 'submit', 'option B', 'new document', 'bold', 'centre this', 'align left', 'sum this', 'scratch that', 'new event']) assert.equal(chatter(w, 1e9), false, w);
  const k = { apps: ['Microsoft Excel', 'Microsoft Word', 'Mail'], mac: true, site: null };
  assert.equal(instant('zoom out', { ...k, app: 'Microsoft Excel' }), null); assert.equal(instant('zoom out', { ...k, app: 'Safari' })?.[0]?.do, 'keys'); assert.equal(instant('make it bigger', { ...k, app: 'Microsoft Word' }), null); assert.equal(instant('make it bigger', { ...k, app: 'Safari' })?.[0]?.do, 'window');
  assert.match(mailSearch('find the email Tom sent me yesterday', now) ?? '', /^from:tom\b/); assert.equal(piece('create an email folder called receipts'), null); assert.equal(piece('make a list in Google Keep of things to buy'), null);
});

test('questions about the world need no screen', () => {
  assert.ok(lookUp('who is richer, Elon Musk or Jeff Bezos')); for (const w of ['why is the sky blue', 'what is the capital of Australia', 'how do I boil an egg', 'explain inflation like I am ten', 'what do you think, is Python better than Java']) assert.equal(general(w), true, w);
  for (const w of ['how do I add a photo', 'what is on my screen', 'who made this video', 'what app am I looking at', 'did maya write to me', 'how do I split the screen', 'when was he born', 'what did mom say to me', 'which mouse here is the cheapest', 'who are you']) assert.equal(general(w), false, w);
  assert.equal(lookUp('what do you think, when will Mr Beast reach 200 billion total views'), 'Mr Beast total views');
});

test('a channel is known by its name, however it is written', () => {
  const e = (id: number, role: string, name: string, y = id * 40) => ({ id, role, name, rect: [100, y, 200, 26] as [number, number, number, number] });
  const list = [e(1, 'textfield', 'Address and search bar'), e(2, 'link', 'Mrtecholivia Verified @Mrtecholivia•23.2M subscribers All about phones'), e(3, 'link', 'I tested ten phones 17 minutes'), e(4, 'link', 'Go to channel Someone Else'), e(5, 'link', 'Why phones bend 12 minutes'), e(6, 'link', 'Go to channel Mrtecholivia')];
  assert.deepEqual(creatorIn("Mr Tech Olivia's", list), { name: 'Mrtecholivia', handle: '@Mrtecholivia', id: 2 }); assert.equal(creatorIn('Mr Tek Olivia video', list)?.id, undefined); assert.equal(creatorIn('Mr Techolivias video', list)?.id, 2); assert.equal(creatorIn('phones', list), null);
  assert.equal(videoOf('Mrtecholivia', list)?.id, 5); assert.equal(videoOf('Nobody Here', list), null);
  assert.deepEqual(ownerIn([e(1, 'textfield', 'Address and search bar'), e(2, 'text', 'Mrtecholivia'), e(3, 'text', '@Mrtecholivia'), e(4, 'text', '23.2M')]), { name: 'Mrtecholivia', handle: '@Mrtecholivia' });
  assert.deepEqual(ownerIn([e(1, 'textfield', 'Address and search bar'), e(2, 'text', 'Why phones bend'), e(3, 'link', 'Mrtecholivia Verified'), e(4, 'text', '23.2M subscribers')]), { name: 'Mrtecholivia', handle: '' });
  assert.equal(ofChannel('play his newest'), 'Latest'); assert.equal(ofChannel('now play their oldest video'), 'Oldest'); assert.equal(ofChannel('play the last one'), null); assert.equal(ofChannel('play her song'), null);
});

test('the newest or oldest video of someone they name', () => {
  assert.deepEqual(namedChannel('open YouTube and play the latest video from Mr Beast'), { who: 'Mr Beast', order: 'Latest' }); assert.deepEqual(namedChannel("play Marques Brownlee's oldest video"), { who: 'Marques Brownlee', order: 'Oldest' });
  for (const t of ['play the latest song by Anirudh', 'play his oldest video', 'play the latest video about cooking', 'open the latest video from my channel', 'play the newest one from this channel']) assert.equal(namedChannel(t), null, t);
});

test('the third most viewed one of theirs', () => {
  assert.equal(hisMost('now his third most viewed video'), 3); assert.equal(hisMost('show me their most watched one'), 1); assert.equal(hisMost('play her 2nd most popular video'), 2);
  for (const t of ['his most famous friend', 'what is his third most viewed video', 'play his video', 'the most viewed video']) assert.equal(hisMost(t), null, t);
});

test('a guess about a goal starts from the number of today', () => { assert.match(lookUp('when will Mr Beast reach 200 billion views') ?? '', /Mr Beast total views/); assert.equal(lookUp('when will we get 20 chairs'), null); });

test('a question without a question word, and "one cup"', () => {
  for (const t of ['dollar to rupee rate', 'petrol price in Hyderabad', 'gold rate today', '100 dollars in rupees']) assert.ok(lookUp(t), t);
  for (const t of ['search for gold price', 'item name and price', 'sort by price', 'add a column called price', 'set the price']) assert.equal(lookUp(t), null, t);
  assert.ok(general('how many grams is one cup of flour')); assert.equal(general('what does the first one say'), false); assert.equal(general('which one is better'), false);
});

test('sizes, other scripts and the meaning of a word', () => {
  for (const t of ['how tall is the Eiffel Tower in feet', 'how deep is the Pacific Ocean', 'translate good morning into Telugu', 'how do you say thank you in Hindi']) assert.ok(lookUp(t), t);
  for (const t of ['translate this page into Telugu', 'how long is this video', 'translate good morning into French']) assert.equal(lookUp(t), null, t);
  assert.ok(general('remind me what the word ubiquitous means')); assert.equal(general('remind me what I have today'), false);
});
