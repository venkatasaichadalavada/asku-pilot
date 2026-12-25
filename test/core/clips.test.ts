import assert from 'node:assert/strict';
import { test } from 'node:test';
import { anyOf, browserNamed, clipAsk, closest, showsSearch, tubeIn, control, onScreen, tubeTitle, wider } from '../../src/core/sites.ts';

const what = (s: string, site: Parameters<typeof clipAsk>[1] = null) => clipAsk(s, site)?.what ?? null;
const link = (id: number, name: string) => ({ id, role: 'link', name, rect: [500, id * 150, 400, 40] as [number, number, number, number] });
const page = [link(1, 'Avengers Doomsday Trailer REACTION by Fan Hub 2M views 3 days ago 12 minutes'), link(2, 'Avengers: Doomsday | Official Trailer by Marvel 90M views 1 month ago 2 minutes, 30 seconds'), link(3, 'Avengers Doomsday Telugu Trailer by Marvel India 5M views 1 month ago 2 minutes, 30 seconds'), link(4, 'Bhavitha Telugu Latest Song by Aditya 1M views 1 year ago 4 minutes'), link(5, 'Avengers Doomsday Hindi Trailer by Marvel India 9M views 1 month ago 2 minutes')];

test('a trailer, a song or a video without a site is one on YouTube', () => {
  assert.equal(what('put Avengers Doomsday trailer latest film'), 'Avengers Doomsday trailer latest film'); assert.equal(what('open Avengers Endgame Telugu trailer'), 'Avengers Endgame Telugu trailer');
  assert.equal(what('put on the Kesariya song'), 'Kesariya song'); assert.ok(what('can you play some Telugu songs please'));
  for (const s of ['open Avengers', 'open the video editor', 'open my song', 'play Kesariya song on Spotify', 'open the video', 'play some music', 'put the song in the second row', 'start a video call', 'show me how to edit a video', 'open the trailer.mp4', 'play cat videos and like them', 'open the song I played']) assert.equal(what(s), null, s);
});
test('on YouTube a name is a video, a word of the page is not', () => {
  assert.deepEqual(clipAsk('Open Avengers', 'youtube'), { what: 'Avengers', loose: true }); assert.equal(what('put on Avengers Endgame', 'youtube'), 'Avengers Endgame'); assert.equal(what('Bhavita Telugu one', 'youtube'), 'Bhavita Telugu');
  assert.deepEqual(clipAsk('open the Telugu trailer', 'youtube'), { what: 'Telugu trailer', last: true });
  for (const s of ['play the trailer', 'open the trailer']) for (const site of ['youtube', null] as const) assert.deepEqual(clipAsk(s, site), { what: 'trailer', last: true }, s);
  for (const s of ['open history', 'open my subscriptions', 'open the menu', 'open the second one', 'close this one', 'is this a good one', 'click Avengers', 'open the comments']) assert.equal(what(s, 'youtube'), null, s);
  assert.equal(control('Avengers', [...page, { ...link(9, 'Avengers'), role: 'button' }]), true); assert.equal(control('Avengers Doomsday', page), false);
});
test('the title that goes best with the name, by spelling and by sound', () => {
  assert.equal(closest('Avengers Doomsday trailer', page)!.id, 2); assert.equal(closest('Telugu trailer', page)!.id, 3); assert.equal(closest('Avengers Doomsday Hindi trailer', page)!.id, 5);
  assert.equal(closest('Bhavita Telugu', page)!.id, 4); assert.equal(closest('Avenger Dooms day trailer', page)?.id ?? closest('Avenger Dooms day trailer', page, true)!.id, 2);
  assert.equal(closest('Avengers Doomsday reaction', page)!.id, 1); assert.equal(closest('Tamil trailer', page), null); assert.equal(closest('Bhavita trailer', page), null); assert.equal(closest('Batman trailer', page), null);
});
test('what is on the screen by that name comes first, and a loose name goes on from the last search', () => {
  assert.equal(onScreen('Holiday video', [{ id: 1, role: 'row', name: 'Holiday video 2024.mov', rect: [0, 0, 9, 9] }]), true); assert.equal(onScreen('Holiday video', [{ id: 1, role: 'textfield', name: 'Holiday video', rect: [0, 0, 9, 9] }]), false);
  assert.equal(wider('trailer', 'Avengers Doomsday'), 'Avengers Doomsday trailer'); assert.equal(wider('Hindi trailer', 'Avengers Doomsday Telugu trailer'), 'Avengers Doomsday Hindi trailer'); assert.equal(wider('trailer', ''), 'trailer');
  assert.equal(tubeTitle('(3) Avengers Doomsday - YouTube'), 'Avengers Doomsday'); assert.equal(tubeTitle('YouTube'), '');
});

test('"Open Brave and play a movie trailer on YouTube": one sentence, the browser they named and the video', () => {
  const t = (w: string) => { const x = tubeIn(w); return x && `${x.browser}: ${x.clip.what}${x.clip.any ? ' (any)' : ''}`; };
  assert.equal(t('Open Brave and play a movie trailer on YouTube.'), 'brave: movie trailer (any)'); assert.equal(t('Hey Asku, open Brave and play a movie trailer on YouTube'), 'brave: movie trailer (any)');
  assert.equal(t('open chrome and play the Orbit Nine trailer on youtube'), 'chrome: Orbit Nine trailer'); assert.equal(t('Open Safari, go to YouTube and play lofi beats'), 'safari: lofi beats');
  assert.equal(t('play a cooking video on youtube in firefox'), 'firefox: cooking video'); assert.equal(t('Launch Brave then play a funny cat video'), 'brave: funny cat video'); assert.equal(t('in chrome play despacito on youtube'), 'chrome: despacito');
  assert.equal(t('Open Edge and watch the keynote highlights'), 'edge: keynote highlights'); assert.equal(tubeIn('open brave and play a trailer')!.clip.sure, true);
  // Something else, more than this, or a thing only a look at the screen can tell.
  for (const w of ['open safari and start a new tab', 'open brave and play it', 'open brave and play my playlist on youtube', 'Open Brave and search for shoes', 'open chrome and play a trailer and then send it to mom', 'open brave and play the most viewed song on youtube', 'open brave and play music on spotify', 'open brave', 'open notes and play a song', 'Open Brave and play a game', 'play a movie trailer on YouTube', 'open brave and play', 'open brave and pay the bill']) assert.equal(tubeIn(w), null, w);
});
test('the browser they said is the app on this computer, or none', () => {
  const apps = ['Brave Browser', 'Google Chrome', 'Safari', 'Microsoft Edge', 'Arc', 'Notes', 'Archive Utility'];
  for (const [said, name] of [['brave', 'Brave Browser'], ['brave browser', 'Brave Browser'], ['chrome', 'Google Chrome'], ['google chrome', 'Google Chrome'], ['edge', 'Microsoft Edge'], ['microsoft edge', 'Microsoft Edge'], ['arc', 'Arc'], ['safari', 'Safari']] as const) assert.equal(browserNamed(said, apps), name, said);
  assert.equal(browserNamed('firefox', apps), null); assert.equal(browserNamed('brave', []), null);
});
test('with no name in it, the first result that is the kind of thing they want', () => {
  const list = [link(1, 'Top 10 trailers of the year compilation 12 minutes'), link(2, 'Trailer reaction: we watched it 8 minutes'), link(3, 'Orbit Nine | Official Trailer 2 minutes, 31 seconds'), link(4, 'Deep Water | Official Trailer 2 minutes'), link(5, 'Making of a film score')];
  assert.equal(anyOf('movie trailer', list)!.id, 3); assert.equal(anyOf('trailers', list)!.id, 3);
  // Only reactions are trailers of a kind: better one of them than nothing. With no kind in the words, the first that is no compilation or reaction.
  assert.equal(anyOf('movie trailer', [list[4]!, list[1]!])!.id, 2); assert.equal(anyOf('movie', list)!.id, 3); assert.equal(anyOf('movie trailer', []), null); assert.equal(anyOf('movie trailer', [list[4]!])!.id, 5);
  assert.equal(showsSearch('movie trailer - YouTube', 'movie trailer'), true); assert.equal(showsSearch('(3) Movie  Trailer - YouTube - Brave', 'movie trailer'), true); assert.equal(showsSearch('YouTube', 'movie trailer'), false); assert.equal(showsSearch('anything', ''), false);
});
