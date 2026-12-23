import assert from 'node:assert/strict';
import { test } from 'node:test';
import { core, wantsDoing } from '../../src/core/everyday.ts';
import { instant, type Known } from '../../src/core/instant.ts';

const apps = ['Brave Browser', 'Safari', 'Google Chrome', 'Notes', 'System Settings', 'Finder'];
const mac: Known = { mac: true, apps }, brave: Known = { ...mac, app: 'Brave Browser', site: null }, tube: Known = { ...brave, site: 'youtube' }, safari: Known = { ...mac, app: 'Safari', site: 'youtube' }, win: Known = { mac: false, apps, app: 'Google Chrome', site: null };
/** Keys in order, a row of the same key as "key x3", an app by its name. */
const does = (t: string, k: Known) => { const out: string[] = []; for (const q of instant(t, k) ?? []) { const s = q.do === 'keys' ? q.keys : q.do === 'app' ? q.name : q.do === 'type' ? `"${q.text}"` : q.do === 'scroll' ? `scroll ${q.dy}` : q.do, last = out.at(-1), n = last?.split(' x'); if (n && n[0] === s) out[out.length - 1] = `${s} x${Number(n[1] ?? 1) + 1}`; else out.push(s); } return out.join(' > ') || null; };
const all = (k: Known, rows: [string, string][]) => { for (const [t, want] of rows) assert.equal(does(t, k), want, t); };

test('tabs and windows', () => {
  all(mac, [
    ['Open another tab', 'cmd+t'], ['Can you please open a new tab', 'cmd+t'], ['I want you to open one more tab', 'cmd+t'], ['open a tab', 'cmd+t'], ['Now, could you just open a new tab for me?', 'cmd+t'], ['Do one thing, open new tab', 'cmd+t'], ['Kindly create a new tab', 'cmd+t'], ['give me a fresh tab', 'cmd+t'],
    ['Open another breakout tab', 'Brave Browser > cmd+t'], ['open a new tab in chrome', 'Google Chrome > cmd+t'], ['open a new window', 'cmd+n'], ['open incognito window in chrome', 'Google Chrome > cmd+shift+n'],
    ['I can close this tab', 'cmd+w'], ['can u close the tab', 'cmd+w'], ['reopen the closed tab', 'cmd+shift+t'], ['open the last closed tab', 'cmd+shift+t'], ['bring back the tab I just closed', 'cmd+shift+t'], ['can you bring that tab back', 'cmd+shift+t'],
    ['go to the next tab', 'ctrl+tab'], ['switch to the previous tab', 'ctrl+shift+tab'], ['go back to the previous tab', 'ctrl+shift+tab'], ['switch to another tab', 'ctrl+tab'],
  ]);
  all(brave, [['Open another breakout tab', 'cmd+t'], ['open a private window', 'cmd+shift+n'], ['new incognito tab', 'cmd+shift+n'], ['go to tab 3', 'cmd+3'], ['open the second tab', 'cmd+2'], ['switch to tab number four', 'cmd+4']]);
  all({ ...brave, app: 'Firefox' }, [['open a private window', 'cmd+shift+p']]);
  all(safari, [['Close all the tabs except the YouTube', 'alt+cmd+w'], ['close all other tabs', 'alt+cmd+w'], ['close the other tabs please', 'alt+cmd+w'], ['close all tabs except this one', 'alt+cmd+w']]);
});
test('a second part belongs to the app the first one opened', () => { assert.equal(does('open chrome and close the other tabs', safari), null); assert.equal(does('open chrome and go to tab 2', mac), 'Google Chrome > cmd+2'); });
test('the page', () => {
  all(mac, [
    ['can you go back', 'cmd+['], ['take me back', 'cmd+['], ['go back to the previous page', 'cmd+['], ['go forward', 'cmd+]'], ['could you please refresh this page', 'cmd+r'], ['reload the website', 'cmd+r'], ['refresh it again', 'cmd+r'],
    ['take me to the top of the page', 'cmd+up'], ['scroll all the way down', 'cmd+down'], ['go to the bottom of this page', 'cmd+down'], ['can I scroll down a little', 'scroll 5'],
    ['zoom in a little', 'cmd+='], ['zoom out a bit more', 'cmd+-'], ['reset the zoom', 'cmd+0'], ['zoom to 100%', 'cmd+0'], ['find refund policy on this page', 'cmd+f > "refund policy"'], ['Search for Hartford in this article', 'cmd+f > "Hartford"'],
  ]);
});
test('videos on YouTube use its own keys, and only there', () => {
  const rows: [string, string][] = [
    ['Can you go to the middle of the trailer', '5'], ['Go to the centre of the video', '5'], ['skip to the middle', '5'], ['go to 30 percent of the video', '3'], ['start the video from the beginning', '0'], ['play it again', '0'], ['restart the video', '0'], ['go to the start of the trailer', '0'],
    ['go forward 10 seconds', 'l'], ['skip 30 seconds', 'l x3'], ['forward the video', 'l'], ['fast forward', 'l'], ['rewind', 'j'], ['go back ten seconds', 'j'], ['rewind the video by 20 seconds', 'j x2'],
    ['play it faster', 'shift+.'], ['slow down the video', 'shift+,'], ['turn on the captions', 'c'], ['subtitles off', 'c'], ['mute the trailer', 'm'], ['Continue', 'k'], ['resume the video', 'k'],
  ];
  all(tube, rows);
  for (const [t] of rows) { for (const q of instant(t, tube)!) assert.ok(q.do === 'keys' && q.page, t); if (!/resume/.test(t)) assert.ok(!instant(t, mac)?.some((q) => q.do === 'keys' && q.page), t); }
});
test('music, sound, light and the computer', () => {
  all(brave, [
    ['please pause the music', 'playpause'], ['stop the video', 'playpause'], ['pause the trailer', 'playpause'], ['can you play the next song', 'nexttrack'], ['go to the previous song', 'prevtrack'],
    ['increase the volume a little bit', 'volumeup x2'], ['make it louder', 'volumeup x2'], ['turn it down a bit', 'volumedown x2'], ['reduce the sound a lot', 'volumedown x6'], ['the volume is too loud', 'volumedown x2'], ['mute the video', 'mute'], ['turn the sound back on', 'volumeup'],
    ['set the volume to 50 percent', 'volumedown x16 > volumeup x8'], ['volume to 25%', 'volumedown x16 > volumeup x4'], ['full volume', 'volumeup x16'],
    ['make the screen brighter', 'brightnessup x3'], ['reduce the brightness', 'brightnessdown x3'],
    ['take a screenshot of this', 'cmd+shift+3'], ['can I take a screen shot', 'cmd+shift+3'], ['copy the selected text', 'cmd+c'], ['paste it here', 'cmd+v'], ['undo the last thing', 'cmd+z'], ['select all the text', 'cmd+a'], ['take a printout of this', 'cmd+p'], ['save the document', 'cmd+s'], ['lock my macbook', 'ctrl+cmd+q'],
  ]);
});
test('the keys of Windows', () => {
  all(win, [['open another tab', 'ctrl+t'], ['close this tab', 'ctrl+w'], ['go back', 'alt+left'], ['go to the top of the page', 'ctrl+home'], ['open a private window', 'ctrl+shift+n'], ['go to tab 2', 'ctrl+2'], ['redo that', 'ctrl+y'], ['take a screenshot', 'win+printscreen'], ['lock the computer', 'lock'], ['show the desktop', 'win+d'], ['switch to the last app', 'alt+tab']]);
  for (const t of ['make the screen brighter', 'set the volume to 50 percent', 'close the other tabs']) assert.equal(does(t, win), null, t);
});
test('questions and anything with more in it are left to the model', () => {
  const no = [
    'can I minimise my taxes', 'how do I close a tab', 'how can I take a screenshot', 'should I close this tab', 'what is a private window', 'why did the tab close', 'when should I refresh the page', 'is it safe to save this', "don't close the tab", 'do not refresh the page',
    'close the tab with my ticket', 'close all tabs', 'close all the tabs except the YouTube', 'close two tabs', 'open the tab with the invoice', 'open a new tab and find me a good hotel', 'can I open a new bank account', 'open a new account', 'open a new document', 'go to the last tab',
    'go back to the email from Maya', 'go back to work', 'go to the middle of the page', 'go to the middle of the letter', 'forward the email to Sam', 'forward this to Maya', 'skip breakfast tomorrow', 'refresh my memory about the meeting', 'print two copies in colour', 'print my boarding pass',
    'save this for later in my notes', 'save me a seat', 'copy the second paragraph', 'paste it into the email', 'copy my address into the form', 'undo the changes Maya made', 'select all the emails from Sam', 'play something nice', 'play the trailer', 'play the second song', 'play this song on repeat',
    'continue', 'next page', 'find it on this page', 'reduce the volume by 10 percent', 'reduce the size of this image', 'increase the price to 50 percent', 'increase my salary', 'mute Maya in the group', 'mute this conversation', 'turn on the lights', 'make the text brighter', 'make the logo a bit bigger', 'lock the document with a password', 'take a screenshot of the chart and send it to Maya', 'zoom meeting at five', 'Bhavita Telugu one', 'show desktop icons', 'put the computer to sleep',
  ];
  for (const t of no) assert.equal(does(t, brave), null, t);
  assert.ok(no.length >= 40);
  for (const t of ['go back five minutes', 'skip 7 seconds', 'go to the middle of the page', 'forward the video to Maya', 'play the trailer in the middle row', 'write a comment that says faster', 'turn on captions in Telugu', 'how do I turn on captions', 'go to the end of the video']) assert.equal(does(t, tube), null, t);
});
test('what is left of a sentence, and whether it asks for something', () => {
  assert.equal(core('Hey Asku, can you please just minimise the screen now?'), 'minimize the screen'); assert.equal(core('I ask you full'), 'full'); assert.equal(core('Can I'), 'can i');
  for (const t of ['Can I minimise the screen', 'I can open the trailer in full screen', 'open another brave tab', 'could you mute the video?', 'please delete this row']) assert.ok(wantsDoing(t), t);
  for (const t of ['can I open an account online?', 'how do I close a tab', 'what is open', 'why is it muted', 'can I play this video offline', 'tell me a joke', 'hello', 'who is on the screen', 'can I minimise my taxes']) assert.ok(!wantsDoing(t), t);
});
