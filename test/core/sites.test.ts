import assert from 'node:assert/strict';
import { test } from 'node:test';
import { instant } from '../../src/core/instant.ts';
import { lead, listed, sameTab, searchHere, siteInFront } from '../../src/core/sites.ts';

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
