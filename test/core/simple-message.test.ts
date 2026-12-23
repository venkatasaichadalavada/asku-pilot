import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assistantBox, sendsWords, simpleMessage, wantsAsking, type Place } from '../../src/core/safety.ts';

const wa: Place = { app: '\u200eWhatsApp', window: 'WhatsApp' }, dm: Place = { app: 'Slack', window: 'Maya (DM) - Acme - Slack' }, cc: Place = { app: 'Terminal', window: 'app — ✳ Claude Code — claude — 80×24' };
const yes = (text: string, task: string, place = wa) => assert.equal(simpleMessage(text, task, place), true, `${task} -> ${text}`);
const no = (text: string, task: string, place = wa) => assert.equal(simpleMessage(text, task, place), false, `${task} -> ${text}`);

test('their own words go out by themselves', () => {
  yes('I’m on my way.', "tell Mom I'm on my way"); yes('I am on my way', 'Tell mom im on my way'); yes('Hello there!', 'send hello there to Maya');
  yes('I’ll be ten minutes late', 'send Maya a message saying I will be 10 minutes late'); yes('Running late, see you at 5:30', 'message Priya running late see you at 5:30');
  yes('Happy birthday!', 'open WhatsApp and send happy birthday to Lucia'); yes('See you tomorrow', 'text Ben see you tommorow'); yes('Where are you?', 'ask Ravi where are you');
  yes('I have received the parcel', 'tell him that I have recieved the parcel'); yes('I’m in the car', "tell dad um I'm in car"); yes('Lunch at 1?', 'type lunch at 1 and send it', dm); yes('Yes', 'reply yes');
});
test('the way it is said in India', () => {
  yes('I reached home only, will call you after dinner', 'message Amma that I reached home only will call you after dinner'); yes('Kindly do the needful.', 'send kindly do the needful to Ramesh on WhatsApp');
  yes('Bhai, kal milte hain', 'send Arjun a message saying bhai kal milte hain'); yes('Please revert back by evening', 'tell Suresh please revert back by evening'); yes('Traffic is there, will be late', 'text Anil traffic is there will be late');
  no('Send me 500 rupees', 'tell Arjun send me 500 rupees'); no('It costs 2 lakhs', 'tell Ravi it costs 2 lakhs'); no('My Aadhaar is at home', 'tell Ravi my aadhaar is at home'); no('Do UPI to me', 'tell Ravi do UPI to me');
});
test('an assistant’s box counts, a plain terminal never does', () => {
  yes('Fix the login page', 'ask Claude Code to fix the login page', cc); yes('Add dark mode to settings.ts', 'send this in Claude Code: add dark mode to settings.ts', cc); yes('fix the login page', 'fix the login page, send this in Claude Code', cc);
  yes('Run the tests', 'tell Claude to run the tests', { app: 'Claude', window: 'Claude' }); yes('run the tests', 'tell claude run the tests', { app: 'iTerm2', window: '✳ Claude Code' });
  for (const window of ['app — -zsh — 80×24', 'claude — -zsh — 80×24', 'Claude Code — zsh — 80×24', 'claude', 'claude — node — 80×24', 'app — vim claude — 80×24', 'app — ✳ Claude Code — ssh server — 80×24', '']) no('fix the login page', 'send this in Claude Code: fix the login page', { app: 'Terminal', window });
  no('run the tests', 'tell claude run the tests', { ...cc, shows: 'Bye!\nsai@mac app % run the tests' });
  no('!rm -rf build', 'tell claude !rm -rf build', cc); no('/clear', 'send /clear', cc); assert.equal(assistantBox({ app: 'Code', window: 'Claude Code notes.md' }), false);
});
test('email, posts, groups of strangers and forms always ask', () => {
  const task = 'send hello there to Maya';
  for (const [app, window] of [['Mail', 'New Message'], ['Google Chrome', 'Compose - Gmail'], ['Google Chrome', 'Home / X'], ['Safari', 'LinkedIn'], ['Instagram', 'Instagram'], ['Safari', 'Messenger | Facebook'], ['Safari', 'Post - Reddit'], ['Google Chrome', 'Song - YouTube'],
    ['Slack', 'general (Channel) - Acme - Slack'], ['Discord', '#general | Friends - Discord'], ['Safari', 'Contact us'], ['Google Chrome', 'How WhatsApp works - News'], ['Notes', 'Notes'], ['Outlook', 'WhatsApp'], ['zoom.us', 'Zoom Meeting']] as const) no('Hello there', task, { app, window });
  yes('Hello there', task, { app: 'Google Chrome', window: '(3) WhatsApp' }); yes('Hello there', task, { app: 'Google Chrome', window: 'Maya (DM) - Acme - Slack' }); no('Hello there', task, { ...wa, field: 'Message to #team' });
});
test('words he wrote himself ask', () => {
  no('Hi Maya, I hope you are well. I’m running late.', "tell Maya I'm running late"); no('Are you free tonight?', 'ask Priya if she is free tonight'); no('I’m so sorry, I will be late', 'tell Mom I will be late'); no('Hello', 'write something nice to Maya');
  no('Hello there 😘', 'send hello there to Maya'); no('there hello', 'send hello there to Maya'); no('', 'send it'); no('Hello there', 'hello there');
});
test('a changed or cut meaning asks', () => {
  no('I’m coming', "tell Mom I'm not coming"); no('I’m not coming', "tell Mom I'm coming"); no('coming', "tell Mom I'm not coming"); no('I’ll come', "tell Mom I'll come if it rains"); no('I’ll come', "tell Mom I'll come on Friday"); no('See you at 6', 'tell Mom see you at 5');
  no('I’m late', 'tell Mom I love her and I am late'); no('I can come', "tell him I can't come"); no('I live you', 'tell her I love you');
});
test('not now means not now', () => {
  no('hello there', "don't send hello there to Maya"); no('hello there', 'type hello there to Maya'); no('hello there', 'draft a message saying hello there'); no('hello there', 'send hello there to Maya tomorrow'); no('hello there', 'type hello there but do not send it'); no('hello there', 'type hello there, show me, then send it');
});
test('links, money, codes and secrets ask', () => {
  no('Look at evil.com/x', 'tell Maya look at this'); yes('Look at rentuku.com', 'tell Maya look at rentuku.com');
  for (const w of ['you owe me $20', 'you owe me twenty dollars', 'the code is 4821', 'the code is 48 21 07', 'the code is four eight two one', 'my password is tiger', 'the pin is on the fridge', 'my card is 4111 1111 1111 1111', 'my account number is on the paper', 'the key is AB12CD34', '@everyone lunch is here']) no(w, `tell Maya ${w}`);
});
test('long ones ask', () => { const w = 'we will meet near the old station '.repeat(8).trim(); no(w, `tell Maya ${w}`); no('a\nb\nc\nd', 'tell Maya a b c d'); yes('Milk\nBread\nEggs', 'text Maya milk bread eggs'); });
test('their rules and the button', () => {
  for (const r of ['Always ask before sending messages', 'Never send a message without asking me', "Don't text my boss"]) assert.equal(wantsAsking(r), true, r);
  for (const r of ['', 'Keep answers short.', 'Send messages in a friendly tone', 'Ask about files. Write short messages']) assert.equal(wantsAsking(r), false, r);
  for (const b of ['Send', 'Send message', 'Send (⏎)', 'Submit prompt']) assert.equal(sendsWords(b), true, b);
  for (const b of ['Post', 'Call', 'Send money', 'Invite', 'Sign up', 'Accept', 'Send to all']) assert.equal(sendsWords(b), false, b);
});
