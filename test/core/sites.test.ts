import assert from 'node:assert/strict';
import { test } from 'node:test';
import { instant } from '../../src/core/instant.ts';
import { lead, listed, mostViewed, pick, fitting, topViewed, views, watched, query, results, sameTab, searchHere, siteInFront, titleOf, twoThings } from '../../src/core/sites.ts';

const at = (window: string, app = 'Brave Browser') => siteInFront({ app, window });
test('knows the site in front from the title of the window', () => {
  for (const t of ['YouTube', '(1) YouTube', '(1) Nova Kitchen - YouTube', 'Nova Kitchen - YouTube - Brave', 'lofi - YouTube - Audio playing - Google Chrome']) assert.equal(at(t), 'youtube', t);
  assert.equal(at('shoes - Google Search'), 'web'); assert.equal(at('shoes - Brave Search - Brave'), 'web'); assert.equal(at('New Tab'), 'new tab'); assert.equal(at('Amazon.com : lamps'), 'amazon'); assert.equal(at('Hyderabad - Wikipedia'), 'wikipedia');
  for (const t of ['Channel content - YouTube Studio', 'How YouTube works', 'Inbox (3) - Gmail', '']) assert.equal(at(t), null, t);
  assert.equal(at('Nova - YouTube', 'Notes'), null);
});
test('a search stays on the site that is open', () => {
  const url = (t: string, site: any) => { const r = instant(t, { apps: ['Safari'], mac: true, site }); return r && r[0]!.do === 'url' ? decodeURIComponent((r[0] as any).url) : null; };
  assert.equal(url('Search for Nova Kitchen', 'youtube'), 'https://www.youtube.com/results?search_query=Nova Kitchen'); assert.equal(url('can you search for desk lamps', 'amazon'), 'https://www.amazon.com/s?k=desk lamps');
  assert.equal(url('search for Nova Kitchen', null), null); assert.equal(url('search for my passport in finder', 'youtube'), null); assert.equal(url('search for lamps on ebay', 'youtube'), 'https://www.ebay.com/sch/i.html?_nkw=lamps');
  for (const t of ['search for this', 'search for the first one', 'search for lamps and add one to my cart', 'open the second video']) assert.equal(searchHere(t, 'youtube'), null, t);
});
test('a channel or a video starts with a search on YouTube', () => {
  for (const t of ['Open Nova Kitchen YouTube channel', 'open Nova Kitchen channel on YouTube.', 'Can you open Nova Kitchen’s YouTube channel please', 'open the YouTube channel Nova Kitchen', 'and open the channel called Nova Kitchen on youtube']) { const l = lead(t, null); assert.equal(l?.what, 'Nova Kitchen', t); assert.match(l!.url, /^https:\/\/www\.youtube\.com\/results\?search_query=Nova%20Kitchen&sp=/); }
  assert.equal(lead('open Nova Kitchen channel', 'youtube')?.what, 'Nova Kitchen'); assert.equal(lead('open Nova Kitchen channel', null), null); assert.equal(lead('play lofi music on youtube', null)?.what, 'lofi music'); assert.equal(lead('play lofi music', 'youtube')?.what, 'lofi music');
  for (const t of ['open my youtube channel', 'open this channel', 'open the channel', 'play the second video', 'play it', 'play Halo and like it', 'open youtube', 'play music on spotify', 'open the first channel']) assert.equal(lead(t, 'youtube'), null, t);
  for (const t of ['open Nova Kitchen youtube channel', 'open Nova Kitchen channel on youtube', 'play lofi on youtube']) assert.equal(instant(t, { apps: [], mac: true }), null, t);
});
test('only another look around the same site takes the tab', () => {
  assert.ok(sameTab('youtube', 'https://www.youtube.com/results?search_query=a')); assert.ok(sameTab('new tab', 'https://github.com')); assert.ok(sameTab('web', 'https://www.google.com/search?q=a'));
  for (const [s, u] of [['youtube', 'https://www.google.com/search?q=a'], ['youtube', 'https://studio.youtube.com'], ['youtube', 'https://notyoutube.com'], ['web', 'https://mail.google.com'], ['reddit', 'https://www.reddit.com/search/?q=a'], [null, 'https://a.com']] as const) assert.equal(sameTab(s, u), false, u);
});
test('nothing by that name: once more with fewer words', () => {
  assert.deepEqual(lead('open Amara Jane Okafor youtube channel', null)!.shorter!.map((x) => x.what), ['Amara Jane', 'Amara Okafor', 'Jane Okafor']); assert.deepEqual(lead('open Nova Kitchen youtube channel', null)!.shorter, []);
  const links = (...names: string[]) => names.map((name) => ({ role: 'link' as const, name }));
  assert.ok(listed('Amara Okaphor', links('Cine Talkies', 'Amara Okafor @amara 78 subscribers'))); assert.ok(listed('Priya Chaudhary', links('Priya Chowdary'))); assert.equal(listed('Amara Jane Okafor', links('Amara Okafor', 'Raw Talks')), false);
  assert.equal(listed('Nova Kitchen', links('Search instead for Nova Kitchen')), false); assert.equal(listed('Nova Kitchen', [{ role: 'text', name: 'Nova Kitchen' }]), false);
});
test('what to search for, without the words around it', () => {
  for (const [a, b] of [['Latest Telugu songs right now which is trending', 'Latest Telugu songs trending'], ['restaurants open right now', 'restaurants open right now'], ['which is better, tea or coffee', 'which is better, tea or coffee'], ['new phones that are popular please', 'new phones popular'], ['Dr. Dre', 'Dr. Dre']]) assert.equal(query(a!), b);
  assert.ok(twoThings('cats and send it to Maya')); assert.ok(twoThings('cats. Open Safari')); for (const t of ['cats and dogs', 'rock, pop and jazz', 'cut and paste', 'Romeo and Juliet']) assert.ok(!twoThings(t), t);
  assert.equal(lead('play cats and send it to Maya', 'youtube'), null);
});
test('one of the results that are already there', () => {
  for (const t of ['Play any one of the song', 'play any one', 'play any song', 'play one of them', 'can you play the first one', 'open the first video', 'play a song from the list', 'play the top result', 'play song number 1', 'click on the first link']) assert.equal(pick(t, 'youtube'), 0, t);
  assert.equal(pick('play the second one please', 'youtube'), 1); assert.equal(pick('open the 3rd video from here', 'youtube'), 2); assert.equal(pick('play video four', 'youtube'), 3);
  for (const t of ['play', 'play a', 'play it', 'play any song by Adele', 'play One Love', 'play First Class', 'open the second tab', 'open the first channel', 'play the next one', 'play the last video', 'pause the first one', 'play the first one and like it']) assert.equal(pick(t, 'youtube'), null, t);
  assert.equal(pick('play any one', null), null); assert.equal(lead('play any one of the song', 'youtube'), null); assert.equal(lead('play any song by Adele', 'youtube')?.what, 'any song by Adele');
});
test('the results on a page, from the top and without ads', () => {
  const link = (id: number, y: number, name: string, x = 400, h = 40, role = 'link') => ({ id, role, name, rect: [x, y, 500, h] as [number, number, number, number] });
  const page = [link(1, 80, 'Home', 0), link(9, 700, 'Village Drums by Nova Music 3 weeks ago 5 minutes, 2 seconds'), link(2, 120, 'Buy a phone 30 seconds'), link(3, 165, 'Sponsored', 400, 20, 'text'), link(4, 300, 'River Song 1,204,331 views 3 weeks ago 4 minutes, 12 seconds'), link(5, 300, '4 minutes, 12 seconds', 20, 200), link(6, 345, '1.2M views 3 weeks ago'), link(7, 380, 'Nova Music'), link(8, 500, 'Tiny clip, 2 million views - play Short')];
  assert.deepEqual(results('youtube', page).map((e) => e.id), [4, 9]); assert.equal(titleOf(page[4]!.name), 'River Song'); assert.deepEqual(results('amazon', page), []); assert.deepEqual(results('youtube', [link(1, 80, 'River Song')]), []);
  assert.deepEqual(results('web', [link(1, 90, 'Images'), link(2, 200, 'Lamps Example https://example.com › lamps'), link(3, 300, 'More lamps https://example.org')]).map((e) => e.id), [2, 3]);
});
test('a page that is still loading goes by its address', () => { assert.equal(at('youtube.com/results?search_query=Latest Telugu songs - Brave'), 'youtube'); assert.equal(at('example.com/youtube.com/ - Brave'), null); assert.equal(at('youtube.com/results?x=1', 'Notes'), null); });
test('the most viewed one is found by its views', () => {
  assert.equal(mostViewed('Play the most viewed Ramayanam Telugu song', null), 'Ramayanam Telugu song'); assert.equal(mostViewed('play the cricket video with the most views on YouTube', null), 'cricket video'); assert.equal(mostViewed('Play Ramayanam highest grossed song', null), 'Ramayanam song'); assert.equal(mostViewed('play the most viewed one', 'youtube'), ''); assert.equal(mostViewed('play the most viewed one', null), null); assert.equal(mostViewed('play Shape of You', null), null); assert.equal(mostViewed('play the most popular song and message it to mom', null), null);
  assert.equal(views('10M views'), 1e7); assert.equal(views('1.2 lakh views'), 120000); assert.equal(views('17,204 views'), 17204); assert.equal(views('review'), 0);
  const link = (id: number, y: number, name: string) => ({ id, role: 'link', name, rect: [556, y, 396, 52] as [number, number, number, number] }), text = (id: number, y: number, name: string) => ({ id, role: 'text', name, rect: [556, y, 90, 16] as [number, number, number, number] });
  const page = [link(1, 100, 'Ramayana: Rangulu Ranguley Song 2 minutes, 39 seconds'), text(2, 160, '7.6M views'), link(3, 300, 'Srivalli Full Video Song 4 minutes'), text(4, 360, '136M views'), link(5, 500, 'Ramayana: Jai Jai Rama Telugu 2 minutes, 8 seconds'), text(6, 560, '10M views')];
  const top = topViewed('Ramayanam Telugu song', page)!; assert.equal(top.it.id, 5); assert.equal(top.seen, '10M views'); assert.equal(topViewed('', page)!.it.id, 3); assert.equal(topViewed('x', [link(1, 1, 'A song 3 minutes')]), null);
  const list = watched(page), fit = fitting('FIT: 1, 3', list); assert.ok(fit && 'play' in fit && fit.play.it.id === 5);
  assert.deepEqual(fitting('SEARCH: Ramayana Ranbir Telugu songs', list), { search: 'Ramayana Ranbir Telugu songs' }); assert.equal(fitting('I am not sure', list), null); assert.equal(fitting('FIT: 9', list), null);
});
