import assert from 'node:assert/strict';
import { advice, useLocal } from '../../src/core/models.ts';
import { test } from 'node:test';
import { isHeavy } from '../../src/core/state.ts';
import { maybeApp, instant, settingsPage, sum } from '../../src/core/instant.ts';

const k = { mac: true, apps: ['Adobe Photoshop 2027', 'Adobe After Effects 2027', 'Safari', 'Notes', 'Google Chrome', 'Calculator', 'System Settings', 'Visual Studio Code', 'WhatsApp', 'Calendar', 'Notion Calendar', 'Mail'] };
const does = (t: string) => instant(t, k)?.map((x) => Object.values(x).filter((v) => v !== '').join(' ')).join(' > ') ?? null;

test('opens what was named, at once', () => {
  assert.equal(does('Open Photoshop.'), 'app Adobe Photoshop 2027'); assert.equal(does('can you open chrome please'), 'app Google Chrome'); assert.equal(does('launch vs code'), 'app Visual Studio Code');
  assert.equal(does('open my downloads folder'), 'folder downloads'); assert.equal(does('open settings'), 'app System Settings'); assert.equal(does('open whatsapp'), 'app WhatsApp'); assert.equal(does('open calendar'), 'app Calendar');
  assert.equal(does('go to youtube'), 'url https://www.youtube.com YouTube'); assert.equal(does('open rentuku.com'), 'url https://rentuku.com rentuku.com');
});
test('searches, scrolls, uses keys and does sums', () => {
  assert.equal(does('Search for Lofi Music on YouTube'), 'url https://www.youtube.com/results?search_query=Lofi%20Music YouTube'); assert.equal(does('google flights to Delhi'), 'url https://www.google.com/search?q=flights%20to%20Delhi the web');
  assert.equal(does('scroll down a bit'), 'scroll 5'); assert.equal(does('new tab'), 'keys cmd+t New tab'); assert.equal(does('what is 48 times 17?'), 'say 48 times 17 = 816');
  assert.equal(does('open safari and go to gmail'), 'app Safari > url https://mail.google.com Gmail'); assert.equal(does('open calculator and work out 1,250 divided by 8'), 'app Calculator > keys esc > type 1250/8 true > say 1,250 divided by 8 = 156.25');
});
test('leaves everything that needs thought to the model', () => {
  for (const t of ['open the email from Maya', 'open photoshop and design an animated poster', 'open the second tab', 'play something nice for dinner', 'search for my passport in finder', 'open it', 'delete the file', 'what is the time in Springfield', 'open adobe', 'send it', 'open notes and write milk', 'show me how to crop', 'start the timer', 'write 5 times I love you', 'call 555-1234', 'open 24-7 store']) assert.equal(does(t), null, t);
});
test('sums', () => { assert.equal(sum('(3+4)*2'), 14); assert.equal(sum('12.5% of 80'), 10); assert.equal(sum('2 minus 5'), -3); assert.equal(sum('7'), null); assert.equal(sum('1/0'), null); assert.equal(sum('process.exit()'), null); });
test('heavy work is told from light', () => { for (const t of ['design a poster', 'reply to Maya that I will come', 'sort my downloads by type']) assert.ok(isHeavy(t), t); for (const t of ['tick remind me', 'open the second tab', 'press save']) assert.ok(!isHeavy(t), t); });
test('settings, and what people really said', () => {
  assert.equal(does('So where is the settings icon'), 'settings'); assert.equal(does('open Asku settings'), 'settings'); assert.equal(does('search for YouTube'), 'url https://www.youtube.com YouTube'); assert.equal(does('Can you open safari'), 'app Safari');
});
test('a search right after a browser', () => {
  assert.equal(does('open safari and search for YouTube'), 'app Safari > url https://www.youtube.com YouTube');
  assert.equal(does('Open chrome and search for best shoes'), 'app Google Chrome > url https://www.google.com/search?q=best%20shoes the web');
  assert.equal(does('open youtube and search for Telugu songs'), 'url https://www.youtube.com/results?search_query=Telugu%20songs YouTube');
  for (const t of ['search for 2026 music', 'open safari and search for my passport in finder', 'open notes and search for milk']) assert.equal(instant(t, { apps: ['Safari', 'Notes'], mac: true }), null, t);
});
test('a search in YouTube leaves out the word for', () => {
  assert.equal(does('Search for best Hindi music in YouTube'), 'url https://www.youtube.com/results?search_query=best%20Hindi%20music YouTube');
});
test('an app name that was cut off or heard slightly wrong', () => {
  const at = { apps: ['Brave Browser', 'Safari', 'Google Chrome', 'Adobe Photoshop 2027', 'Notes'], mac: true }, of = (t: string) => (instant(t, at)?.[0] as any)?.name;
  assert.equal(of('open bra'), 'Brave Browser'); assert.equal(of('open safarri'), 'Safari'); assert.equal(of('open photoshp'), 'Adobe Photoshop 2027'); assert.equal(of('open chrom'), 'Google Chrome'); assert.equal(of('open no'), undefined); assert.equal(of('open word'), undefined);
  assert.deepEqual(instant('Can you open bra and open YouTube', at)?.map((x: any) => x.name), ['Brave Browser', 'YouTube']);
});
test('the weather is one search', () => {
  assert.equal(does('find me the weather in Hartford tomorrow'), 'url https://www.google.com/search?q=weather%20in%20Hartford%20tomorrow the weather'); assert.equal(does("What's the weather?"), 'url https://www.google.com/search?q=weather the weather'); assert.equal(does('weather widget on my desktop'), null);
});
test('every part of a request is done, or the model gets all of it', () => {
  const at = { apps: ['Brave Browser', 'Safari', 'Notes', 'Spotify'], mac: true }, of = (t: string, site: any = null) => instant(t, { ...at, site })?.map((x: any) => (x.url ? decodeURIComponent(x.url) : x.name)) ?? null, found = 'https://www.youtube.com/results?search_query=';
  for (const site of [null, 'youtube', 'amazon']) assert.deepEqual(of('Open brave and search for YouTube and search for Latest Telugu songs right now which is trending', site), ['Brave Browser', `${found}Latest Telugu songs trending`]);
  assert.deepEqual(of('Open Brave. Search for YouTube, then search for cats'), ['Brave Browser', `${found}cats`]); assert.deepEqual(of('open youtube and search for cats and dogs'), [`${found}cats and dogs`]);
  assert.deepEqual(of('search for youtube and then open wikipedia'), ['https://www.youtube.com', 'https://www.wikipedia.org']);
  for (const t of ['google cats and send it to Maya', 'weather in Hartford and text it to Maya', 'directions to Dallas and call Maya', 'open brave and search for cats and open the first one', 'open youtube and search for cats and play the second one', 'search for lamps on amazon and buy one', 'open safari, search for lamps on amazon and add one to my cart', 'open brave and search for youtube and make me laugh', 'google cats. Then write a poem']) for (const site of [null, 'youtube', 'web']) assert.equal(of(t, site), null, t);
});
test('a name that was cut short, or that the recognizer never gets right', () => {
  const apps = ['Brave Browser', 'Calculator', 'Calendar', 'Bartender 5', 'Terminal', 'Preview', 'WhatsApp', 'Adobe Illustrator 2027', 'Install Helper', 'LinkedIn Tool', 'Notes'], of = (t: string) => (instant(t, { apps, mac: true })?.[0] as any)?.name;
  for (const [t, name] of [['open bra', 'Brave Browser'], ['open rave', 'Brave Browser'], ['open calcul', 'Calculator'], ['open calculator', 'Calculator'], ['can you open termin', 'Terminal'], ['open prev', 'Preview'], ['open whats up', 'WhatsApp'], ['open illus', 'Adobe Illustrator 2027']]) assert.equal(of(t!), name, t);
  for (const t of ['open bar', 'open the bar', 'open cal', 'open pr', 'open insta', 'open the link', 'open my note', 'open mail from Maya', 'open it', 'start ter', 'open brown']) assert.equal(of(t), undefined, t);
});
test('pages of the computer’s own settings', () => {
  assert.equal(does('open the bluetooth settings'), 'url settings:bluetooth Bluetooth settings'); assert.equal(does('Wi-Fi settings'), 'url settings:wifi Wi-Fi settings'); assert.equal(does('go to settings for sound'), 'url settings:sound Sound settings');
  assert.equal(settingsPage('bluetooth', true), 'x-apple.systempreferences:com.apple.BluetoothSettings'); assert.equal(settingsPage('updates', false), 'ms-settings:windowsupdate'); assert.equal(does('open youtube settings'), null); assert.equal(does('change the display settings to dark'), null);
});
test('an app that is not on the list is looked for by its name', () => {
  assert.deepEqual(maybeApp('open Blender'), { name: 'Blender', sure: false }); assert.deepEqual(maybeApp('Please launch the Wacom Tablet app.'), { name: 'Wacom Tablet', sure: true });
  for (const no of ['open the first video', 'open it', 'open a new tab', 'open Blender and make a cube', 'start playing music', 'open the link from Maya', 'what is open', 'run the app', 'open box', 'open code', 'start work']) assert.equal(maybeApp(no), null, no);
});
test('two amounts are compared without a model', () => {
  const say = (w: string) => { const q = instant(w, { apps: [], mac: true }); return q?.[0]?.do === 'say' ? q[0].text : null; };
  assert.match(say('which is heavier, 3 pounds or 1 kilo?')!, /^\*\*3 pounds is heavier\.\*\* 3 pounds is about 1\.36 kilograms\.$/); assert.match(say('Which is longer 5 km or 3 miles')!, /^\*\*5 km is longer/); assert.match(say('what is lighter, a kilo or 2 pounds')!, /^\*\*2 pounds is lighter/); assert.match(say('which is longer, 60 minutes or an hour')!, /same/); assert.equal(say('which is bigger, 3 pounds or 5 miles'), null); assert.equal(say('which is better, 3 apples or 4 pears'), null);
});
test('small jobs in the computer\'s own apps need no model', () => {
  const k = { apps: ['Calculator', 'Maps', 'Calendar'], mac: true };
  assert.deepEqual(instant('use the calculator to work out 48 times 27', k), [{ do: 'app', name: 'Calculator' }, { do: 'keys', keys: 'esc', say: '' }, { do: 'type', text: '48*27', enter: true }, { do: 'say', text: '48 times 27 = 1,296' }]);
  assert.deepEqual(instant('show my Downloads folder in Finder', k), [{ do: 'folder', name: 'downloads' }]); assert.deepEqual(instant('open Maps and search for coffee in Hartford', k), [{ do: 'url', url: 'maps://?q=coffee%20in%20Hartford', name: 'Maps' }]);
  assert.match((instant('open google maps and search for coffee', k)![0] as { url: string }).url, /google/); assert.equal(instant('open Calendar and go to next month', k)!.length, 4);
});

test('his own settings open at once, also with talk before it and his name inside', () => {
  const k = { apps: ['Safari', 'System Settings'], mac: true };
  for (const t of ['Open your settings', 'Oh, one more thing, Asku. I forgot. Open your settings.', 'Asku, show me your settings please', 'By the way, open your preferences', 'One last thing. Open Asku settings', 'hey asku, go to your settings']) assert.deepEqual(instant(t, k), [{ do: 'settings' }], t);
  for (const t of ['open your eyes', 'what are your settings for', 'change your settings to dark', 'open your settings and turn on auto mode', 'I forgot how to open your settings']) assert.notDeepEqual(instant(t, k), [{ do: 'settings' }], t);
});

test('offline: the model on this computer at once when they say so, and honest advice when there is none', () => {
  assert.equal(useLocal(true, 'openai', 'ministral'), true); assert.equal(useLocal(true, 'openai', null), false); assert.equal(useLocal(false, 'openai', 'ministral'), false); assert.equal(useLocal(true, 'local', 'ministral'), false);
  assert.match(advice({ kind: 'offline' }, 'openai', false).text, /^Check your internet connection, then try again\. A model on this computer works without the internet/);
  assert.equal(advice({ kind: 'offline' }, 'openai', true).text, 'Check your internet connection, then try again.');
  assert.equal(advice({ kind: 'offline' }, 'local').text, 'Try again. If it keeps happening, choose a smaller model.'); assert.equal(advice(undefined, 'openai').page, 'Logbook');
});
