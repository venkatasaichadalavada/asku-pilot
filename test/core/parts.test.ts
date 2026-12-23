import assert from 'node:assert/strict';
import { test } from 'node:test';
import { context, gather, inOrder, parts, summary, verdict } from '../../src/core/parts.ts';
import { instant } from '../../src/core/instant.ts';

const is = (words: string, ...want: string[]) => assert.deepEqual(parts(words), want, words);
const whole = (words: string) => assert.deepEqual(parts(words), [words], words);

test('what the owner really said', () => {
  is('Now increase the screen and put Avengers Doomsday trailer latest film', 'increase the screen', 'put Avengers Doomsday trailer latest film');
  is('Can you open Brave and search for YouTube and open Avengers Endgame Telugu trailer', 'open Brave', 'search for YouTube', 'open Avengers Endgame Telugu trailer');
  is('Can you open YouTube and search for Avengers Doomsday Telugu trailer', 'open YouTube', 'search for Avengers Doomsday Telugu trailer');
  is('Open Word and write a leave letter for two days and make it full screen', 'Open Word and write a leave letter for two days', 'make it full screen');
  is('Open Excel, put Venkat in row 1 and Triveni in row 2', 'Open Excel', 'put Venkat in row 1 and Triveni in row 2');
  is('Open YouTube and search for Avengers Doomsday and play it', 'Open YouTube', 'search for Avengers Doomsday', 'play Avengers Doomsday');
  is('Open YouTube and search for Avengers Doomsday and put it on', 'Open YouTube', 'search for Avengers Doomsday', 'play Avengers Doomsday');
  is('Open YouTube and search for Avengers Doomsday and keep it full screen', 'Open YouTube', 'search for Avengers Doomsday', 'play Avengers Doomsday', 'keep it full screen');
  is('Open YouTube and search for Avengers Doomsday and play it and keep it full screen', 'Open YouTube', 'search for Avengers Doomsday', 'play Avengers Doomsday', 'keep it full screen');
  whole('Open Notes and write my shopping list milk eggs bread');
});
test('commands one after the other, in order', () => {
  is('open Brave go to YouTube and play Kesariya song', 'open Brave', 'go to YouTube', 'play Kesariya song');
  is('open YouTube search for Arijit Singh songs and play the first one', 'open YouTube', 'search for Arijit Singh songs', 'play the first one');
  is('go to YouTube then search for cooking videos then open the second one then make it full screen', 'go to YouTube', 'search for cooking videos', 'open the second one', 'make it full screen');
  is('mute the sound and open Netflix', 'mute the sound', 'open Netflix');
  is('close the tab and open Gmail', 'close the tab', 'open Gmail');
  is('take a screenshot and open Downloads', 'take a screenshot', 'open Downloads');
  is('open Chrome and go to Amazon and search for running shoes and open the first one', 'open Chrome', 'go to Amazon', 'search for running shoes', 'open the first one');
  is('minimize this window and open Safari', 'minimize this window', 'open Safari');
  is('do one thing open Brave and then search for train tickets to Pune', 'open Brave', 'search for train tickets to Pune');
  is('pause the video and go back', 'pause the video', 'go back');
  is('scroll down and click on sign in', 'scroll down', 'click on sign in');
  is('open YouTube and play the Avengers trailer', 'open YouTube', 'play the Avengers trailer');
  is('open YouTube, search for yoga videos, play the first one', 'open YouTube', 'search for yoga videos', 'play the first one');
  is('please open Safari and then open Reddit', 'open Safari', 'open Reddit');
  is('increase the volume and play the next song', 'increase the volume', 'play the next song');
  is('close this tab and refresh the page', 'close this tab', 'refresh the page');
  is('open Downloads and open the last file', 'open Downloads', 'open the last file');
  is('make it full screen and increase the volume', 'make it full screen', 'increase the volume');
  is('can you maximise the window and play the video', 'maximise the window', 'play the video');
  is('open Brave. Go to YouTube. Play Naatu Naatu song.', 'open Brave', 'Go to YouTube', 'Play Naatu Naatu song');
  is('go back and click the second link', 'go back', 'click the second link');
  is('open YouTube and after that search for bhajans and play the first one', 'open YouTube', 'search for bhajans', 'play the first one');
  is('kindly open Chrome and also open Gmail', 'open Chrome', 'open Gmail');
  is('open Safari and in that search for the weather in Delhi', 'open Safari', 'search for the weather in Delhi');
  is('zoom in and scroll down', 'zoom in', 'scroll down');
  is('new tab and search for cricket score', 'new tab', 'search for cricket score');
  is('play Telugu songs and make it full screen', 'play Telugu songs', 'make it full screen');
  is('open the report and print it', 'open the report', 'print it');
  is('select all and copy it', 'select all', 'copy it');
  is('turn down the volume then open Slack', 'turn down the volume', 'open Slack');
});
test('writing is one part with its app, and only clear housework comes after it', () => {
  is('open Word and make a new document and write a letter to my landlord and save it', 'open Word and make a new document and write a letter to my landlord', 'save it');
  is('write a packing list for Goa and make it full screen', 'write a packing list for Goa', 'make it full screen');
  is('minimize this and open Notes and write a poem about rain', 'minimize this', 'open Notes and write a poem about rain');
  is('write an essay on Gandhi then open YouTube', 'write an essay on Gandhi', 'open YouTube');
  is('close the tab and open WhatsApp and tell Maya I am late', 'close the tab', 'open WhatsApp and tell Maya I am late');
});
test('it, that and there point to the part before', () => {
  is('search for lofi music and play it', 'search for lofi music', 'play the first one');
  is('open Excel and put Maya in row 1 and put Ravi in row 2', 'open Excel', 'put Maya in row 1 and put Ravi in row 2');
  is('open Brave and from there go to Gmail', 'open Brave', 'go to Gmail');
});
test('words to write, send or search for stay together', () => {
  for (const s of ['write a note saying milk and eggs', 'write a note saying call the bank and open an account', 'search for salt and pepper', 'tell Maya I’m late and will call', 'tell Maya I’m late and open the door', 'search for copy and paste shortcuts', 'search for how to open and close a bank account', 'type hello and press enter', 'open WhatsApp and send hi to Maya',
    'open WhatsApp and tell Maya I’m late and open YouTube', 'write a letter and send it to Maya', 'write a poem about the sea and open windows', 'open Word and write a story about a boy and play on words', 'search for hide and play toys', 'search for bread and make it at home', 'message Ravi happy birthday and enjoy the day', 'send an email to Lucia saying the report is ready and send me the numbers',
    'ask Priya to open the file and save it', 'create a folder called open and close', 'write a letter to the bank and close my account', 'google drag and drop']) whole(s);
});
test('one meaning stays one part', () => {
  for (const s of ['find the cheapest one and tell me why', 'find the best phone under 20000 and open it', 'open Word and Excel', 'close Brave and Safari', 'play Tom and Jerry', 'play Rock and Roll songs', 'put Safari on the left and Word on the right', 'open Calendar and go to next week', 'if it rains open the weather and close the tab', 'open Photoshop and design a poster and make it blue',
    'open Spotify and play some Telugu songs', 'open YouTube when I am back and play music', 'how do I open Word and write a letter', 'every day open Gmail and read my mail', 'open Gmail', 'copy and paste this', 'don’t open YouTube and close the tab', 'take a photo and share it with Maya', 'read this page and summarize it', '', 'what is open and close']) whole(s);
});
test('parts that need no model are done in one go', () => {
  const known = (w: string) => !!instant(w, { apps: ['Brave Browser', 'Microsoft Word', 'Safari'], mac: true });
  assert.deepEqual(gather(parts('Can you open Brave and search for YouTube and open Avengers Endgame Telugu trailer'), known), ['open Brave and search for YouTube', 'open Avengers Endgame Telugu trailer']);
  assert.deepEqual(gather(['a', 'b'], () => false), ['a', 'b']);
});
test('a model hears what is done, and a sheet only its own words', () => {
  const c = context('open X and do Y', ['open X'], 'do Y'); assert.match(c, /Already done, don’t do it again: open X\./); assert.match(c, /“open X and do Y”/); assert.match(c, /only this part of it now: do Y\)$/);
  assert.equal(context('w', ['open Excel'], 'put Venkat in row 1 and Triveni in row 2'), '');
});
test('a part is done only when nothing speaks against it', () => {
  const e = (reply: string, outcome: 'done' | 'failed' | 'stopped' = 'done', step = '') => [{ outcome, reply, steps: step ? [{ text: step, ms: 1 }] : [] }];
  for (const r of ['Opened Brave.', 'Playing “I Can’t Stop”.', '', '**Your letter is on the page.** It isn’t saved yet.', '**Sent.**']) assert.equal(verdict(e(r), '', false).how, 'done', r);
  for (const r of ['**I can’t find a channel called X on YouTube.**', '**It’s written, but not sent.** It’s still in the box.', '**Only part of the letter is there.**', '**It’s filled in.** I haven’t pressed “Send”.', '**I stopped writing to Maya.**']) assert.equal(verdict(e(r), '', false).how, 'failed', r);
  assert.equal(verdict(e('Fine', 'done', 'You said no'), '', false).how, 'failed'); assert.equal(verdict(e('x', 'failed'), '', false).how, 'failed');
  assert.deepEqual(verdict([], '**I left that alone.**', false), { how: 'failed', reply: '**I left that alone.**' }); assert.equal(verdict([], '', false).how, 'failed');
  assert.equal(verdict(e('Opened Brave.'), '', true).how, 'stopped'); assert.equal(verdict([], 'Stopped.', false).how, 'stopped');
});
test('it stops at the first part that is not done, and says which', async () => {
  const seen: string[] = [], run = (bad: string, how: 'failed' | 'stopped' = 'failed') => { seen.length = 0; return inOrder(['one', 'two', 'three'], async (p) => { seen.push(p); return p === bad ? { how, reply: how === 'failed' ? 'It is not there' : '' } : { how: 'done', reply: `Did ${p}` }; }); };
  assert.equal(summary(await run('')), 'Did one. Did two. Did three.'); assert.deepEqual(seen, ['one', 'two', 'three']);
  assert.equal(summary(await run('two')), '**I couldn’t finish this part: “two”.** It is not there. Done before that: “one”. Not started: “three”.'); assert.deepEqual(seen, ['one', 'two']);
  assert.equal(summary(await run('two', 'stopped')), 'Stopped. Done before that: “one”. Not done: “two”, “three”.');
  assert.equal(summary(await run('one')), '**I couldn’t finish this part: “one”.** It is not there. Not started: “two”, “three”.');
});

test('a search and the scenes of it are parts of their own', () => {
  assert.deepEqual(parts('Open YouTube and search for Avengers And show me the Thor fighting scene and Captain America fighting scene').map((p) => p.toLowerCase()), ['open youtube', 'search for avengers', 'show me the thor fighting scene', 'show me the captain america fighting scene']);
  assert.equal(parts('search for avengers and show me the thor fighting scene').length, 2);
  for (const t of ['search for salt and pepper scene decorations', 'write a scene about Thor and Captain America', 'search for how to edit a video and show me the settings']) assert.equal(parts(t).length, 1, t);
});
