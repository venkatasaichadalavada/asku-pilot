import assert from 'node:assert/strict';
import { test } from 'node:test';
import { due, describeWhen, readRequest, reminder } from '../../src/core/automation.ts';
import { asksToSend, invented, misfit, untangle } from '../../src/core/agent.ts';
import { instant } from '../../src/core/instant.ts';

const apps = ['Brave Browser', 'Safari', 'WhatsApp', 'Adobe Photoshop 2026', 'Calculator', 'Finder'], k = { apps, mac: true };
const short = (t: string, known = k) => (instant(t, known) ?? []).map((s) => ('url' in s ? decodeURIComponent(s.url) : 'keys' in s ? s.keys : 'text' in s ? s.text : 'name' in s ? `${s.do} ${s.name}` : s.do)).join(' + ');

test('everyday requests need no model', () => {
  assert.equal(short('open whatsapp and photoshop'), 'app WhatsApp + app Adobe Photoshop 2026'); assert.equal(short('close brave'), 'quit Brave Browser'); assert.equal(short('close brave', { apps, mac: false }), 'quit Brave Browser');
  assert.equal(short('increase the volume'), 'volumeup + volumeup'); assert.equal(short('turn the volume down a lot').split(' + ').length, 6); assert.equal(short('unmute'), 'volumeup'); assert.equal(short('pause the music'), 'playpause'); assert.equal(short('next song'), 'nexttrack');
  assert.match(short('can you help me'), /^\*\*Of course/); assert.equal((instant('open youtube', k) as any)[0].name, 'YouTube'); assert.equal((instant('open facebook', k) as any)[0].name, 'Facebook');
  assert.equal(short('next tab'), 'ctrl+tab'); assert.equal(short('go to the top'), 'cmd+up'); assert.equal(short('lock my mac'), 'ctrl+cmd+q'); assert.equal(short('take a screenshot'), 'cmd+shift+3');
  assert.equal(short('find pizza near me'), 'https://www.google.com/maps/search/pizza'); assert.match(short('directions to Dallas airport'), /destination=Dallas airport$/); assert.equal(short('open facebook marketplace'), 'https://www.facebook.com/marketplace');
  assert.match(short('open amazon and look for running shoes under 100 dollars'), /amazon\.com\/s\?k=running shoes under 100 dollars$/); assert.equal(instant('open amazon and find a lamp and add it to my cart', k), null);
  assert.match(short('18% gst on 4500'), /810\. Together that is \*\*5,310\*\*/); assert.match(short('20% off 80'), /You pay \*\*64\*\*/); assert.match(short('what time is it?'), /^It’s \d/); assert.equal(short('thanks asku'), 'You’re welcome.');
});
test('what needs thought still goes to the model', () => {
  for (const t of ['open whatsapp and send maya a message', 'close the deal with Sam', 'show me how to change my wallpaper', 'shut down', 'play the video about cats and pause at the end', 'close all my tabs', 'write a leave email to my manager', 'mute the noisy group in whatsapp']) assert.equal(instant(t, k), null, t);
});
test('again after some time, and one day by its name', () => {
  const now = new Date('2026-12-23T10:00:00'), r = readRequest('remind me to drink water every 2 hours', now) as any; assert.equal(r.every, 120); assert.equal(r.task, 'Remind me to drink water'); assert.equal(describeWhen(r), 'Every 2 hours');
  const a = { ...r, id: 'a', on: true, last: now.getTime() }; assert.equal(due([a], new Date(now.getTime() + 119 * 60000)).length, 0); assert.equal(due([a], new Date(now.getTime() + 120 * 60000)).length, 1);
  assert.equal((readRequest('every 30 minutes remind me to stretch', now) as any).every, 30); assert.equal(readRequest('every 2 minutes click it', now), null);
  assert.deepEqual(readRequest('on monday at 10 open zoom', now), { time: '10:00', days: [], once: '2026-12-28', task: 'Open zoom' }); assert.equal(readRequest('tell Sam the party is on monday at 10', now), null);
  assert.equal(reminder('Wake me up'), 'Good morning! Time to get up');
});
test('words that do not belong in a field are sent back to a small model', () => {
  assert.match(misfit('Date of birth', 'India', 'fill the form')!, /takes a date/); assert.equal(misfit('Date of birth', 'April 9, 1998', ''), null); assert.match(misfit('Email', 'Maya Chen', '')!, /email address/); assert.equal(misfit('Email subject', 'Lunch', ''), null);
  assert.match(misfit('Search', 'I will come at 6', 'tell Ravi I will come at 6')!, /message box/); assert.equal(misfit('Search', 'Ravi Kumar', 'tell Ravi I will come at 6'), null); assert.equal(misfit('Search', 'running shoes under 100 dollars', 'search for running shoes under 100 dollars'), null);
});
test('a muddled menu choice is read the way it was meant', () => {
  const e = (id: number, role: string, name: string) => ({ id, role, name, value: '', rect: [0, 0, 1, 1] as [number, number, number, number], focused: false, enabled: true }), list = [e(1, 'textfield', 'Full name'), e(3, 'popup', 'Country'), e(5, 'textfield', 'Date of birth')];
  assert.deepEqual(untangle([{ do: 'fill', id: 1, text: 'Maya' }, { do: 'click', id: 3 }, { do: 'click', id: 3 }, { do: 'fill', id: 5, text: 'India' }], list, 'fill it').map((s) => [s.do, s.id, s.text]), [['fill', 1, 'Maya'], ['fill', 3, 'India']]);
  assert.equal(untangle([{ do: 'click', id: 3 }, { do: 'fill', id: 5, text: '1998-04-09' }], list, '').length, 2);
});
test('a form is not sent because it mentions an email', () => {
  assert.equal(asksToSend('fill this form for me, my email is maya@gmail.com', 'Create account'), false); assert.equal(asksToSend('fill the form and submit it', 'Submit'), true); assert.equal(asksToSend('sign me up with maya@gmail.com', 'Sign up'), true); assert.equal(asksToSend('email Maya that I am late', 'Send'), true);
});
test('details nobody gave are not made up', () => {
  assert.match(invented('Date of birth', '1990-01-01', 'name is Maya Chen')!, /did not give/); assert.equal(invented('Date of birth', '1998-04-09', 'born April 9 1998'), null); assert.match(invented('Email', 'maya@gmail.com', 'name is Ravi')!, /Leave it empty/); assert.equal(invented('Email', 'mayachen25@gmail.com', 'maya chen 25 at gmail'), null); assert.match(invented('Phone', '555 123 4567', 'fill it')!, /did not give/); assert.equal(invented('Phone', '(555) 123-4567', 'my number is 555 123 4567'), null);
});
