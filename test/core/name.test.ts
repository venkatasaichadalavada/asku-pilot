import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asAsku, cleanName, hintsWith, readNaming, whyNot } from '../../src/core/name.ts';
import { named } from '../../src/core/speech.ts';
import { readSettings } from '../../src/core/state.ts';

const set = (t: string, name = '') => { const r = readNaming(t, name, ['Photoshop', 'Google Chrome', 'Notes']); return r && 'set' in r ? r.set : r && 'clear' in r ? 'CLEAR' : r && 'refuse' in r ? 'REFUSE' : r && 'tell' in r ? 'TELL' : null; };

test('giving him a name, the ways people say it', () => {
  const all: [string, string][] = [
    ['From now on I\'ll call you Jarvis', 'Jarvis'], ['from now on I will call you Jarvis.', 'Jarvis'], ['I\'ll call you Max', 'Max'], ['I will call you Nova', 'Nova'], ['Your name is Max now', 'Max'], ['your name is Max', 'Max'],
    ['Hey, I\'ll call you Jarvis', 'Jarvis'], ['Asku, from now on I\'ll call you Nova', 'Nova'], ['hey Asku I\'ll call you Max from now on', 'Max'], ['Now onwards I\'ll call you Jarvis', 'Jarvis'], ['now on I will call you Nova', 'Nova'],
    ['I\u2019ll call you Jarvis from now on', 'Jarvis'], ['I am going to call you Max', 'Max'], ['I\'m gonna call you Nova', 'Nova'], ['I want to call you Jarvis', 'Jarvis'], ['I\'d like to call you Max', 'Max'], ['Can I call you Nova?', 'Nova'],
    ['can I call you Jarvis from now on', 'Jarvis'], ['Let me call you Max', 'Max'], ['Let\'s call you Nova', 'Nova'], ['we\'ll call you Jarvis', 'Jarvis'], ['I name you Max', 'Max'], ['I\'m naming you Nova', 'Nova'], ['I\'m calling you Jarvis from today', 'Jarvis'],
    ['Change your name to Max', 'Max'], ['can you change your name to Nova', 'Nova'], ['set your name to Jarvis please', 'Jarvis'], ['Rename yourself to Max', 'Max'], ['call yourself Nova', 'Nova'], ['Your new name is Jarvis', 'Jarvis'],
    ['your name will be Max', 'Max'], ['From today your name is Nova', 'Nova'], ['your name is now Jarvis', 'Jarvis'], ['Jarvis is your name now', 'Jarvis'], ['Max is your new name', 'Max'], ['You are called Nova from now on', 'Nova'],
    ['you\'ll be called Jarvis', 'Jarvis'], ['Answer to the name Max', 'Max'], ['you can respond to the name Nova', 'Nova'], ['When I say Jarvis, you respond', 'Jarvis'], ['when I say Max that\'s you', 'Max'], ['whenever I say Nova, it\'s you', 'Nova'],
    ['I\'ll call you jarvis', 'Jarvis'], ['i will call you max, okay', 'Max'], ['I\'ll call you "Nova"', 'Nova'], ['I will call you Mister Max', 'Mister Max'], ['okay so from now on I\'ll call you Jarvis', 'Jarvis'], ['I think I\'ll call you Nova', 'Nova'],
    ['I\'ll just call you Max', 'Max'], ['I will call you Jarvis instead', 'Jarvis'], ['I\'ll call you Buddy', 'Buddy'], ['Henceforth I shall call you Nova', 'Nova'],
  ];
  for (const [t, is] of all) assert.equal(set(t), is, t);
  assert.equal(readNaming('From now on I\'ll call you Jarvis')!.reply, 'Okay, call me Jarvis and I’ll answer.');
});

test('what is no naming at all', () => {
  for (const t of ['I\'ll call you later', 'I will call you back', 'I\'ll call you tomorrow', 'I\'ll call you when I\'m home', 'I will call you in five minutes', 'Can I call you tonight?', 'I\'ll call you an Uber', 'I\'ll call you from the office', 'let me call you back',
    'your name is cute', 'your name is nice', 'your name is so long', 'what is your name', 'What\'s your name?', 'reply to Maya', 'respond to Ravi', 'listen to music', 'stop listening to music', 'call Maya', 'call Max', 'open Chrome', 'send Sam the file',
    'my name is Sam', 'her name is Maya', 'the file name is report', 'change the name to Max', 'rename the file to Nova', 'I\'ll call Maya later', 'I call you every day', 'I called you yesterday', 'I\'ll call you after the meeting and tell you', 'forget that name',
    'I\'ll call you at 5', 'I will call you once I land', 'we\'ll call you if anything changes', 'what should I call you', 'you can reply to Sam now', 'you should listen to Maya', 'your name is not on the list', 'I\'ll call you 2 times', 'play Jarvis', 'who is Max',
    'when I say go, you start typing fast and then stop', 'I\'ll call you something else', 'change your name', 'what do I call this']) assert.equal(set(t), null, t);
});

test('going back to Asku, and asking what he is called', () => {
  for (const t of ['call you Asku again', 'I\'ll call you Asku again', 'I will call you Asku', 'your name is Asku', 'forget that name', 'Forget the name.', 'forget your new name', 'drop that name', 'go back to Asku', 'be Asku again', 'change your name to Asku',
    'I\'ll go back to calling you Asku', 'stop answering to Jarvis', 'don\'t respond to that name', 'stop responding to the name Jarvis', 'Jarvis, forget that name', 'go back to your old name', 'change your name back to Asku', 'remove that name', 'you are Asku again']) assert.equal(set(asAsku(t, 'Jarvis'), 'Jarvis'), 'CLEAR', t);
  assert.equal(readNaming('forget that name', 'Jarvis')!.reply, 'Okay, I’m Asku again.');
  assert.equal(set('I\'ll call you Asku again'), 'CLEAR'); assert.equal(set('stop listening to music', 'Jarvis'), null); assert.equal(set('stop responding to Maya', 'Jarvis'), null);
  for (const t of ['what is your name', 'What\'s your name now?', 'what do I call you', 'what should I call you?', 'what are you called']) { assert.equal(set(t, 'Jarvis'), 'TELL', t); assert.equal(set(t), null, t); }
  assert.equal(readNaming('what is your name', 'Jarvis')!.reply, 'You call me Jarvis. Asku works too.');
});

test('names he cannot take, with the reason in one sentence', () => {
  for (const t of ['I\'ll call you Open', 'your name is Stop', 'I will call you Yes', 'call yourself No', 'I\'ll call you Okay', 'your name is Hey now', 'I\'ll call you Chrome', 'change your name to Photoshop', 'I\'ll call you Siri', 'your name is Alexa',
    'I\'ll call you Google', 'I\'ll call you Notes', 'I will call you Play', 'your name is Search', 'I\'ll call you X', 'I\'ll call you Supercalifragilisticexpialidocious', 'I\'ll call you Computer', 'your name is YouTube']) {
    const r = readNaming(t, '', ['Photoshop', 'Google Chrome', 'Notes']); assert.ok(r && 'refuse' in r, t); assert.equal(r.reply.split(/(?<=[.!?])\s+/).length, 1, r.reply); assert.ok(!/[—–]/.test(r.reply));
  }
  assert.match(whyNot('Open')!, /tell me what to do/); assert.match(whyNot('Siri')!, /Siri would answer/); assert.match(whyNot('Chrome')!, /app/); assert.match(whyNot('Sketchbook', ['Sketchbook'])!, /app/); assert.equal(whyNot('Jarvis'), null); assert.equal(whyNot('Mister Max'), null);
});

test('what is kept in settings', () => {
  assert.equal(cleanName('jarvis'), 'Jarvis'); assert.equal(cleanName(' Max. '), 'Max'); assert.equal(cleanName('Mister Max'), 'Mister Max'); assert.equal(cleanName('McKay'), 'McKay'); assert.equal(cleanName('O\'Neil'), 'O\'Neil');
  for (const bad of ['', 'X', 'a b c', 'Jarvis2', 'open', 'Stop', 'asku', 'Asku', 'this name is far too long for him', 12, null, 'yes', 'Siri', 'chrome']) assert.equal(cleanName(bad), '', String(bad));
  assert.equal(readSettings({}).name, ''); assert.equal(readSettings({ name: 'nova' }).name, 'Nova'); assert.equal(readSettings({ name: 'open' }).name, ''); assert.equal(readSettings({ name: 7 }).name, '');
});

test('his own name is heard as his name where one calls him', () => {
  const all: [string, string, string][] = [
    ['Jarvis', 'Jarvis, open Chrome', 'Asku, open Chrome'], ['Jarvis', 'jarvis open chrome', 'Asku, open chrome'], ['Jarvis', 'Hey Jarvis, what\'s the time', 'Hey Asku, what\'s the time'], ['Jarvis', 'hey jarvis what\'s the time', 'hey Asku, what\'s the time'],
    ['Jarvis', 'Jarvis', 'Asku'], ['Jarvis', 'Hey Jarvis', 'Hey Asku'], ['Jarvis', 'Jarvis.', 'Asku.'], ['Jarvis', 'Jarvis?', 'Asku?'], ['Jarvis', 'okay Jarvis play some music', 'okay Asku, play some music'], ['Jarvis', 'Jarvis can you open my email', 'Asku, can you open my email'],
    ['Jarvis', 'Jarvus, open Chrome', 'Asku, open Chrome'], ['Jarvis', 'Jervis open Chrome', 'Asku, open Chrome'], ['Jarvis', 'Jarvi, what is on my calendar', 'Asku, what is on my calendar'], ['Jarvis', 'JARVIS OPEN CHROME', 'Asku, OPEN CHROME'],
    ['Max', 'Max, turn the volume down', 'Asku, turn the volume down'], ['Max', 'max open notes', 'Asku, open notes'], ['Max', 'Max please scroll down', 'Asku, please scroll down'], ['Max', 'hi Max', 'hi Asku'], ['Max', 'Max. Open the calendar', 'Asku, Open the calendar'],
    ['Nova', 'Nova, I need a poster', 'Asku, I need a poster'], ['Nova', 'Nova I\'m looking for my resume', 'Asku, I\'m looking for my resume'], ['Nova', 'Nova how do I print this', 'Asku, how do I print this'], ['Nova', 'so Nova, where is my file', 'so Asku, where is my file'],
    ['Jarvis', 'open Chrome, Jarvis', 'open Chrome, Asku'], ['Jarvis', 'open Chrome Jarvis', 'open Chrome, Asku'], ['Jarvis', 'what\'s the time, Jarvis?', 'what\'s the time, Asku?'], ['Jarvis', 'scroll down Jarvis please', 'scroll down, Asku please'], ['Jarvis', 'turn it off, Jarvus', 'turn it off, Asku'],
    ['Max', 'pause the video Max', 'pause the video, Asku'], ['Max', 'what time is it, Max', 'what time is it, Asku'], ['Nova', 'close this window Nova.', 'close this window, Asku.'], ['Mister Max', 'Mister Max, open Chrome', 'Asku, open Chrome'], ['Mister Max', 'open Chrome, Mister Max', 'open Chrome, Asku'],
    ['Max', 'Max, send Max the file', 'Asku, send Max the file'], ['Jarvis', 'Jarvis: open Chrome', 'Asku, open Chrome'], ['Jarvis', 'Jarvis! Stop', 'Asku, Stop'], ['Nova', 'yes Nova', 'yes Asku'], ['Nova', 'Nova what\'s the weather', 'Asku, what\'s the weather'], ['Max', 'Max would you close this', 'Asku, would you close this'],
    ['Jarvis', 'Asku, open Chrome', 'Asku, open Chrome'], ['Jarvis', 'Jarvis who is Maya', 'Asku, who is Maya'],
  ];
  for (const [name, said, is] of all) { assert.equal(asAsku(said, name), is, said); assert.ok(named(asAsku(said, name)), said); }
});

test('in a sentence about a person it stays that person', () => {
  const all: [string, string][] = [
    ['Max', 'send Max the file'], ['Max', 'send the file to Max'], ['Max', 'call Max'], ['Max', 'tell Max I am late'], ['Max', 'message Max that I\'m on my way'], ['Max', 'who is Max'], ['Max', 'email the report to Max'], ['Max', 'play songs by Max'],
    ['Max', 'search for Max'], ['Max', 'Max is coming tomorrow'], ['Max', 'Max sent me a file'], ['Max', 'Max and I went out'], ['Max', 'Max volume'], ['Max', 'is that Max'], ['Max', 'I met Max'], ['Max', 'reply to Max'], ['Max', 'find Max'], ['Max', 'a meeting with Max'],
    ['Max', 'thanks Max'], ['Max', 'open the photo of Max'], ['Max', 'my friend Max'], ['Max', 'ask Max about the trip, then book it'], ['Max', 'write Max a note'], ['Max', 'Max said he will come'], ['Max', 'Max was there with us'], ['Max', 'invite Sam and Max'],
    ['Jarvis', 'send Jarvis the file'], ['Jarvis', 'play Jarvis'], ['Jarvis', 'who played Jarvis in the movie'], ['Jarvis', 'the name is Jarvis'], ['Jarvis', 'my dog is called Jarvis'], ['Jarvis', 'Jarvis has a new song out'], ['Jarvis', 'Travis sent a message'], ['Jarvis', 'search for jarvis'],
    ['Nova', 'tell Nova I said hi'], ['Nova', 'Nova Launcher settings'], ['Nova', 'the supernova documentary'], ['Nova', 'email Nova'], ['Nova', 'Nova\'s birthday is on Friday'], ['Nova', 'a picture of Maya and Nova'], ['Nova', 'text Nova'], ['Nova', 'look up Nova'],
    ['Mister Max', 'a mail from Mister Max'], ['Mister Max', 'Mister Max is late'], ['Jarvis', 'open Chrome'], ['Jarvis', ''], ['', 'Jarvis, open Chrome'], ['Clove', 'Close the window'], ['Sendy', 'Send, the file'], ['Opena', 'Open Chrome'],
  ];
  for (const [name, said] of all) assert.equal(asAsku(said, name), said, said);
});

test('the speech recognizer is told his name first', () => {
  assert.deepEqual(hintsWith('Jarvis', ['Asku', 'Maya']), ['Jarvis', 'Asku', 'Maya']); assert.deepEqual(hintsWith('', ['Asku']), ['Asku']); assert.equal(hintsWith('Nova', Array.from({ length: 100 }, (_, i) => `w${i}`)).length, 100);
});
