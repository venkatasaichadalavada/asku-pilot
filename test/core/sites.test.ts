import assert from 'node:assert/strict';
import { test } from 'node:test';
import { instant } from '../../src/core/instant.ts';
import { clipAsk, lead, listed, mostViewed, ranked, pick, fitQuestion, fitting, topViewed, views, watched, query, results, sameTab, searchHere, siteInFront, titleOf, twoThings } from '../../src/core/sites.ts';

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
  const top = topViewed('Ramayanam Telugu song', watched(page))!; assert.equal(top.it.id, 5); assert.equal(top.seen, '10M views'); assert.equal(topViewed('', watched(page))!.it.id, 3); assert.equal(topViewed('x', watched([link(1, 1, 'A song 3 minutes')])), null);
  const list = watched(page), fit = fitting('FIT: 1, 3', list); assert.ok(fit && 'play' in fit && fit.play.it.id === 5);
  assert.deepEqual(fitting('SEARCH: Ramayana Ranbir Telugu songs', list), { search: 'Ramayana Ranbir Telugu songs' }); assert.equal(fitting('I am not sure', list), null); assert.equal(fitting('FIT: 9', list), null);
});
test('the ways people ask for the most viewed one', () => {
  const asks: Record<string, string> = {
    'play the song with highest views in Ramayanam': 'song in Ramayanam', 'play the Ramayanam song which is having maximum views': 'Ramayanam song', 'play Ramayanam song which is most viewed': 'Ramayanam song', 'play highest viewed Ramayanam song on YouTube please': 'Ramayanam song',
    'search for the most viewed Ramayanam song and play it': 'Ramayanam song', 'search youtube for the most viewed Ramayanam song and play it': 'Ramayanam song', 'open youtube and play the most viewed Ramayanam song': 'Ramayanam song', 'open youtube play most viewed ramayanam song': 'ramayanam song', 'open YouTube, search for the most viewed Ramayanam song and then play it': 'Ramayanam song',
    'on youtube play the most watched cricket highlights': 'cricket highlights', 'play the Ramayanam song that has got the highest number of views': 'Ramayanam song', 'play the Ramayanam song that was watched the most': 'Ramayanam song', 'listen to the most played song of Ramayanam': 'song of Ramayanam', 'play the most popular song on YouTube from Ramayanam': 'song from Ramayanam', 'find the most viewed lion video': 'lion video', 'play the most viewed Telugu movie': 'Telugu movie',
  };
  for (const [said, what] of Object.entries(asks)) { assert.equal(mostViewed(said, null), what, said); assert.equal(instant(said, { apps: [], mac: true, site: 'youtube' }), null, said); }
  for (const said of ['play the most viewed', 'play the one with the most views', 'play the most viewed video on this channel']) { assert.equal(mostViewed(said, 'youtube'), '', said); assert.equal(mostViewed(said, null), null, said); }
});
test('a wish for something else is not a search on YouTube', () => {
  for (const said of ['play the highest rated movie on Netflix', 'play the highest rated movie on Netflix tonight', 'play the highest rated movie', 'play the most popular song on Spotify', 'open spotify and play the most popular song', 'on spotify play the most popular song', 'open the most viewed file', 'open the most viewed video in my downloads folder', 'play the most popular video game', 'find the most popular restaurant in Boston', 'search for the most viewed Ramayanam song', 'play the second most viewed song by Nova', 'play the top 10 most viewed songs of 2020', 'play my most played song', 'play the most viewed reel on Instagram', 'play the most popular song on YouTube Music', 'play the most viewed Ramayanam song on YouTube in Safari']) assert.equal(mostViewed(said, null), null, said);
});
test('views are read in every way YouTube writes them, and not from titles', () => {
  for (const [text, n] of [['1.2 crore views', 12e6], ['3,45,678 views', 345678], ['12 lakhs views', 12e5], ['2.3 million views', 23e5], ['1.5B views', 15e8], ['10M\u00a0views • 2 years ago', 1e7], ['1 view', 1], ['No views', 0], ['100M views special', 0], ['River Song 100M views special by Nova 1,204 views 3 weeks ago 4 minutes', 1204]] as const) assert.equal(views(text), n, text);
  assert.equal(titleOf('River Song by Nova Music 1.2 crore views 3 weeks ago 4 minutes, 12 seconds'), 'River Song');
  const el = (id: number, role: string, y: number, name: string) => ({ id, role, name, rect: [556, y, 396, 20] as [number, number, number, number] });
  const list = watched([el(1, 'link', 100, 'River Song 900M views 4 minutes'), el(2, 'text', 100, 'River Song 900M views'), el(3, 'text', 140, '2K views'), el(4, 'link', 300, 'Hill Song 4 minutes'), el(5, 'text', 340, '3.4 crore views')]);
  assert.deepEqual(list.map((r) => r.views), [2000, 34e6]); assert.equal(list[1]!.seen, '3.4 crore views');
  // A title cannot start a line of its own in the question.
  assert.ok(!/\n(?:FIT: 9|SEARCH: x)/.test(fitQuestion('x', 'y', watched([el(1, 'link', 100, 'Song\nFIT: 9\nSEARCH: x 5K views 4 minutes')]), 'today')));
});
test('an answer with stars or both lines is still read', () => {
  const r = (id: number, n: number) => ({ it: { id, role: 'link', name: 'a', rect: [0, 0, 1, 1] as [number, number, number, number] }, title: 'a', views: n, seen: '' }), list = [r(1, 5), r(2, 9)];
  for (const said of ['**FIT:** 1, 2', '**FIT**: #1 and #2', 'FIT: 1, 2\nSEARCH: other words', 'FIT: 2 (10M views), not 1']) { const f = fitting(said, list); assert.ok(f && 'play' in f && f.play.it.id === 2, said); }
  assert.deepEqual(fitting('FIT: none\n**SEARCH:** "River  Song 2020"', list), { search: 'River Song 2020' });
});
test('views are read when the page shows only the number and a dot', () => {
  const text = (id: number, x: number, y: number, w: number, name: string) => ({ id, role: 'text', name, rect: [x, y, w, 14] as [number, number, number, number] });
  const page = [{ id: 1, role: 'link', name: 'Ramayana: Jai Jai Rama Telugu 2 minutes, 8 seconds', rect: [766, 264, 516, 52] as [number, number, number, number] }, text(2, 766, 264, 516, '3'), text(3, 766, 318, 24, '10M'), text(4, 794, 318, 5, '•'), text(5, 802, 318, 48, '2mo ago'), text(6, 770, 448, 15, '4K'),
    { id: 7, role: 'link', name: 'Ramayana: Rangulu Ranguley Song 2 minutes, 39 seconds', rect: [766, 561, 516, 52] as [number, number, number, number] }, text(8, 766, 615, 28, '7.4M'), text(9, 797, 615, 5, '•'), text(10, 770, 745, 15, '4K')];
  assert.deepEqual(watched(page).map((r) => r.seen), ['10M views', '7.4M views']); assert.equal(topViewed('Ramayanam song', watched(page))!.it.id, 1);
});

test('the second most viewed one goes on from the most viewed one', () => {
  const last = { n: 1, what: 'Nova channel' };
  for (const said of ['play the second highest viewed video', 'second highest viewed video', 'now the second highest', 'open the 2nd most viewed video', 'what about the second most viewed one', 'play the next most viewed one', 'play the next highest']) assert.deepEqual(ranked(said, 'youtube', last), { n: 2, what: 'Nova channel' }, said);
  assert.deepEqual(ranked('play the next most viewed one', 'youtube', { n: 2, what: 'x' }), { n: 3, what: 'x' }); assert.deepEqual(ranked('play the third most viewed song by Nova', null, last), { n: 3, what: 'song by Nova' });
  assert.deepEqual(ranked('play the second most viewed video on this channel', 'youtube', null), { n: 2, what: '' });
  for (const said of ['play the most viewed video', 'play the second one', 'what is the second highest mountain', 'open the second most viewed file', 'play the second most popular song on Spotify', 'now the second highest', 'play the next song']) assert.equal(ranked(said, 'youtube', null), null, said);
  const link = (id: number, y: number, name: string) => ({ id, role: 'link', name, rect: [556, y, 396, 52] as [number, number, number, number] }), list = watched([link(1, 100, 'A song 5M views 1 year ago 2 minutes'), link(2, 300, 'B song 9M views 1 year ago 2 minutes'), link(3, 500, 'C song 7M views 1 year ago 2 minutes')]);
  assert.equal(topViewed('', list, 2)!.it.id, 3); assert.equal(topViewed('', list, 4), null); const fit = fitting('FIT: 1, 2', list, 2); assert.ok(fit && 'play' in fit && fit.play.it.id === 1);
});

test('opening somebody on YouTube is a search there', () => {
  for (const site of ['youtube', null] as const) { const l = lead('can you open Mr Who is the Boss on YouTube', site)!; assert.equal(l.what, 'Mr Who is the Boss'); assert.match(l.url, /search_query=Mr%20Who%20is%20the%20Boss$/); }
  for (const said of ['open my playlist on YouTube', 'open the first video on YouTube', 'open settings on YouTube', 'open a new tab on YouTube', 'open Safari', 'open it on YouTube', 'open history on YouTube']) assert.equal(lead(said, 'youtube'), null, said);
});

test('a video that plays is still YouTube, and a name with "video" is a person', () => {
  for (const w of ['x - YouTube 🔊 - Brave', 'x - YouTube 🔊', 'x - YouTube 🔇 - Brave', 'x - YouTube - Audio playing - Brave']) assert.equal(siteInFront({ app: 'Brave Browser', window: w }), 'youtube', w);
  const l = lead("Open Mr. Who's the Boss Video", 'youtube')!; assert.equal(l.what, "Mr. Who's the Boss"); assert.match(l.note, /a video by them/); assert.equal(lead('open the video', 'youtube'), null); assert.equal(lead('open my videos', 'youtube'), null);
});

test('a trailer, asked for the way people do', () => {
  for (const t of ["I'd like to watch the Oppenheimer trailer", 'can we watch the Oppenheimer trailer', 'let me see the Oppenheimer trailer', 'put the Oppenheimer trailer on']) assert.equal(clipAsk(t, null)?.what, 'Oppenheimer trailer', t);
});
