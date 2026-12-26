import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aside, chatter, hearName, named } from '../../src/core/speech.ts';
import { hearRoute, routeSaid } from '../../src/core/routes.ts';
import { teachAsk, teachDrop, teachEnd } from '../../src/core/teach.ts';
import { byName, forAsku, forOthers, letThrough, missed, soonOnly } from './heard-lists.ts';

const soon = 3_000, later = 20_000, long = 5 * 60_000;
const has = (list: readonly string[], t: string) => list.includes(t);

test('what is said to him is never taken for talk in the room', () => {
  assert.ok(forAsku.length >= 400);
  for (const t of forAsku) {
    assert.equal(chatter(t, soon), false, `${t} (a moment after)`);
    if (!has(missed, t)) assert.equal(chatter(t, later), false, `${t} (20 seconds after)`);
    if (!has(missed, t) && !has(soonOnly, t)) assert.equal(chatter(t, long), false, `${t} (5 minutes after)`);
  }
  for (const t of [...missed, ...soonOnly]) assert.ok(has(forAsku, t), t);
});
test('what is said to other people is not a request', () => {
  assert.ok(forOthers.length >= 400);
  for (const t of forOthers) if (!has(letThrough, t)) for (const ms of [later, long]) assert.equal(chatter(t, ms), true, `${t} (${ms / 1000} s)`);
  for (const t of letThrough) assert.ok(has(forOthers, t), t);
});
test('in a call only what names him is for him, whenever it is said', () => {
  for (const t of [...forAsku, ...forOthers]) for (const ms of [soon, later, long]) assert.equal(chatter(t, ms, false, true), true, t);
  for (const t of byName) for (const ms of [soon, later, long]) for (const call of [false, true]) { assert.ok(named(t), t); assert.equal(chatter(t, ms, false, call), false, `${t} (${ms / 1000} s${call ? ', in a call' : ''})`); }
});
test('an answer to his question is heard, whatever it is', () => {
  for (const t of ['yeah', 'no', 'Maya Rao', 'the second one', 'I think so', "I'll do it later", 'we can do Friday', 'he is the one in Dallas', 'tell him yes', 'you can send it to them', 'maybe later']) assert.equal(chatter(t, soon, true), false, t);
});
test('a request after a remark is still a request', () => {
  for (const t of ['I am hungry, order a pizza', "I'm late, text Maya", 'he is waiting, send the file to Ravi now', 'we are late, message Sam', 'I will be late, tell Ravi']) assert.equal(aside(t), false, t);
  for (const t of ['he said he would come, call him later', "I'm good, how about you", 'no, I was at home', 'I will be late, tell him']) assert.equal(aside(t), true, t);
});
test('being stuck, a complaint and a check on his work are for him', () => {
  for (const t of ["I can't find my resume", "I don't know how to merge these cells", "I'm looking for my passport photo", 'I am not able to open this PDF', "I'm getting an error", 'I have a question', 'I just want the summary', 'we need a poster for Saturday',
    "it's too loud", "it's not working", "it's the wrong one", "that's not right", 'you can close it now', 'you should open the second one', 'call him on WhatsApp', 'did you send the email', 'has it finished downloading', 'did it work']) for (const ms of [later, long]) assert.equal(chatter(t, ms), false, t);
  for (const t of ['I can come on Saturday', "I don't think so", "I'm on my way", 'listen I have to go', 'I gotta go', "it's so hot today", "it's not that simple", 'You can open and call me direct', 'you can call me directly', 'you should talk to him', 'call him later', 'did he call you', 'has he eaten', 'is he coming', 'does she know'])
    for (const ms of [later, long]) assert.equal(chatter(t, ms), true, t);
});
test('a correction or a question about what he just did is heard for a while, not forever', () => {
  for (const t of ['I said Hyderabad', 'no I said open Notes', 'I meant the other file', 'I mean the other one', 'I did not ask for that', 'did you find it', 'were you able to find it', 'I think you opened the wrong one']) { assert.equal(chatter(t, later), false, t); }
  for (const t of ['I said Hyderabad', 'I mean the other one', 'I think you opened the wrong one']) assert.equal(chatter(t, long), true, t);
  for (const t of ['I said the same thing to her', 'I mean it was fine', 'I think he is right', 'did you talk to him']) assert.equal(chatter(t, later), true, t);
});
test('one or two words that ask for something are heard long after', () => {
  for (const t of ['next song', 'volume up', 'unmute', 'new tab', 'select all', 'dark mode', 'downloads', 'settings', 'next', 'back', 'louder', 'bigger', 'continue', 'cancel that', 'try again', 'facetime Sam', 'minimize this', 'Hindi news']) assert.equal(chatter(t, long), false, t);
  for (const t of ['Maya', 'yeah right', 'okay', 'that one', 'so tired', 'Ravi Teja']) assert.equal(chatter(t, long), true, t);
});

test('his name is heard at the start in the many ways it gets written', () => {
  for (const [said, meant] of [["Ask you what's the time in Hyderabad right now?", "Asku, what's the time in Hyderabad right now?"], ['Hey ask you, open YouTube', 'Hey Asku, open YouTube'], ['Ask u close this', 'Asku, close this'], ['Askoo open the mail', 'Asku, open the mail'],
    ['Oscue, open Safari', 'Asku, open Safari'], ['Hey a school, open YouTube', 'Hey Asku, open YouTube'], ['Ask who, open YouTube', 'Asku, open YouTube'], ['As coo open Notes', 'Asku, open Notes'], ['Asco play music', 'Asku, play music'], ['Ask Q open the browser', 'Asku, open the browser'],
    ['ASCII open YouTube', 'Asku, open YouTube'], ['Ask your open the settings', 'Asku, open the settings'], ['Ask your, play the next song', 'Asku, play the next song'], ['Okay ask you what is two plus two', 'Okay Asku, what is two plus two'], ['Ask you are you there', 'Asku, are you there'],
    ['Ask you, did you send it', 'Asku, did you send it'], ['Yeah ask you open Safari', 'Yeah Asku, open Safari'], ['Ask you I need the weather', 'Asku, I need the weather'], ['Ask you can you hear me', 'Asku, can you hear me'], ['Askew turn the volume up', 'Asku, turn the volume up'], ['A sku open Mail', 'Asku, open Mail']] as const) { assert.equal(hearName(said), meant, said); assert.ok(named(said), said); }
});
test('his name is heard at the end of a sentence too', () => {
  for (const [said, meant] of [["what's the time, ask you", "what's the time, Asku"], ['what is the time ask you', 'what is the time, Asku'], ['open YouTube, askoo', 'open YouTube, Asku'], ['open Notes ask you please', 'open Notes, Asku please'], ['close it askoo', 'close it Asku'], ['Play the next one, ask you.', 'Play the next one, Asku.']] as const) { assert.equal(hearName(said), meant, said); assert.ok(named(said), said); }
});
test('words that only sound like his name stay as they are', () => {
  for (const t of ['I will ask you later', 'can I ask you something', 'ask Maya for the report', 'ask chatgpt what is two plus two', 'ask you', 'Ask you later', 'ask you something', 'ask u later', 'let me ask you a question', 'I wanted to ask you', 'why did she ask you', 'what did Maya ask you', 'Did Maya ask you',
    'who will ask you', 'they might ask you', "I'll ask you", 'he wants to ask you', 'nobody will ask you', 'Ask your mother', 'ask your dad for the keys', 'ask your manager first', 'Ask who is coming', 'ask who sent it', 'ASCII table', 'ascii art of a cat', 'what is ASCII', 'ASCII code for A',
    'A school in Hartford', 'a school, a hospital and a park', 'a school is closed today', 'A SKU is a stock keeping unit', 'add a sku number to the sheet', 'search for Asko dishwashers', 'Asco valves price', 'the picture is askew', 'Askew Road in London', 'ask Q and A session',
    'ask you to be quiet', 'Ask you if you are free', 'ask you about the report', 'did anyone ask you', 'so I will ask you', 'and then ask you', 'I did not ask you', "don't ask you", 'tell Ravi I will ask you', 'she said she would ask you', 'open YouTube', 'what is the time']) { assert.equal(hearName(t), t, t); assert.equal(named(t), false, t); }
  for (const t of ['Asku, open Notes', 'what is the time, Asku', 'Asku']) { assert.equal(hearName(t), t, t); assert.ok(named(t), t); }
});

test('“root” and “rout” are heard as “route” in more of the ways a route is asked for', () => {
  for (const [said, meant] of [['do the root', 'do the route'], ['Do that root again', 'Do that route again'], ['run the root for Maya', 'run the route for Maya'], ['can you do the root', 'can you do the route'], ['please run my roots', 'please run my routes'], ['record a root called weekly report', 'record a route called weekly report'],
    ['record root', 'record route'], ['start root', 'start route'], ['new root', 'new route'], ['a new root', 'a new route'], ['run root', 'run route'], ['do root again', 'do route again'], ['show me my roots', 'show me my routes'], ['list all my roots', 'list all my routes'], ['my roots', 'my routes'],
    ['turn this into a root', 'turn this into a route'], ['remember this as a root', 'remember this as a route'], ['do the saved root', 'do the saved route'], ['do the root, but for Ravi', 'do the route, but for Ravi'], ['Asku, do the root', 'Asku, do the route'], ['do the rout', 'do the route'], ['record a rout', 'record a route'],
    ['run the root on this sheet', 'run the route on this sheet'], ['do the root in Excel', 'do the route in Excel'], ['do the root and then close it', 'do the route and then close it'], ['how many roots do I have', 'how many routes do I have'], ['do I have any roots', 'do I have any routes'], ['use the root', 'use the route'], ['try the root again', 'try the route again'],
    ['do the route', 'do the route'], ['Record a route', 'Record a route']] as const) assert.equal(hearRoute(said), meant, said);
  for (const said of ['what is the cube root of 27', 'show the root directory', 'save the roots of the plant', 'do the root canal', 'list the roots of the equation', 'show me the roots of this polynomial', 'find the roots', 'what are the roots of x squared minus 4', 'run as root', 'start the root shell', 'add the root user', 'keep the root password safe',
    'create a root account', 'remove the root certificate', 'show the root cause', 'list the root causes', 'play Roots by Imagine Dragons', 'play the Roots album', 'repeat the roots song', 'show my roots in the family tree', 'my roots are in Hyderabad', 'store the root key', 'save the root to the desktop', 'add the root to the tree', 'keep the roots in water', 'remove the roots and stems', 'the rebels were put to rout', 'new root vegetables recipe', 'run root cause analysis'])
    assert.equal(hearRoute(said), said, said);
});
test('routes are listed and recorded when asked the short way', () => {
  const one = { id: 'a', name: 'New contact', description: '', steps: [] } as never;
  for (const said of ['how many routes do I have', 'how many roots do I have', 'do I have any roots', 'are there any routes', 'list routes', 'show roots', 'my roots']) assert.deepEqual(routeSaid([one], hearRoute(said)), { do: 'list', names: ['New contact'] }, said);
  for (const said of ['record root', 'new root', 'a new root', 'record a rout']) assert.deepEqual(routeSaid([], hearRoute(said)), { do: 'record', name: '', kept: false }, said);
  for (const said of ['run root', 'do the saved root', 'do root again', 'run the root on this sheet']) assert.equal(routeSaid([one], hearRoute(said))?.do, 'run', said);
});

test('a lesson is asked for in many ways, and its name holds no filler', () => {
  for (const said of ['watch me', 'Can you watch me', 'can you watch me please', 'watch me do this', 'watch what I do', 'watch me once', 'watch and learn', 'watch me and learn', 'learn from me', 'let me show you', 'let me teach you', 'I will show you how to do it', "I'll show you", 'watch how I do it', 'watch me carefully',
    'just watch me', 'now watch me', 'okay watch me', 'Asku watch me', 'Asku, can you watch me?', 'please watch me', 'watch closely', 'let me show you how it is done', "let me show you how it's done", 'watch me now', 'watch me first', 'could you watch me', 'would you watch me do it', 'watch me, okay', 'so just watch me, okay', 'watch me Asku'])
    assert.deepEqual(teachAsk(said), { name: '' }, said);
  for (const [said, name] of [['hey Asku can you watch me do the invoice', 'The invoice'], ['watch me send the weekly report', 'Send the weekly report'], ['I want to show you how I file expenses', 'File expenses'], ['learn how to send invoices', 'Send invoices'], ['learn how I send invoices', 'Send invoices'], ['I am going to show you how to post', 'Post'], ['watch me post the video on YouTube', 'Post the video on YouTube']] as const)
    assert.deepEqual(teachAsk(said), { name }, said);
  for (const said of ['watch a video', 'watch this video', 'watch this page for changes', 'watch the match', 'watch me on YouTube', 'watch out', 'watch the price of the iPhone', 'learn Spanish', 'learn this song', 'let me show you the photos', 'let me show you my screen', 'let me show you something on YouTube', 'I will show you the report tomorrow',
    'show me how', 'teach me how to cook', 'I can teach you later', 'watch this and tell me what you think', 'let me see', 'watch my stocks', 'let me show you around', "I'll show you the way", 'I want to show you a picture', 'learn from me that the sky is blue', 'learn how']) assert.equal(teachAsk(said), null, said);
});
test('a lesson ends or is thrown away in the words people use', () => {
  for (const said of ['done', 'Done.', "I'm done", 'I am done', 'okay done', 'all done', 'and done', 'done now', 'done, thanks', "that's it", 'thats it', 'that is all', "that's all", 'finished', "I'm finished", 'I have finished', 'I finished', "I'm done now", 'okay I am done', "okay that's it", 'stop', 'stop watching', 'stop recording',
    'you can stop', 'you can stop now', 'okay stop', 'stop now', 'end', 'end it', 'end the lesson', 'save it', 'save this', 'save', 'save the route', 'save that as a route', 'finish', 'finish recording', "that's everything", 'that is it', 'complete', 'completed', "it's done", 'its done', 'we are done', "we're done", 'done done', 'yes done',
    'yeah I am done', 'alright done', "ok that's all for now", 'you can stop watching now', 'stop the recording', 'okay you can stop', "I'm done with it", 'done with that', 'okay finished', 'Okay, Asku, done', 'Asku done', 'done Asku', 'Asku I am done', 'Asku, stop recording', 'Done!', 'done okay']) assert.ok(teachEnd(said), said);
  for (const said of ['done with the first part, now the second', 'stop the music', 'stop the video', 'save the file', 'save it as budget', 'end of the list', 'I am done with the first step', 'finish the sentence', 'send it', 'is it done', 'are you done', 'not done yet', 'I am not done', "I'm not done yet", 'not finished', 'almost done',
    'nearly done', 'done soon', 'when I am done', 'let me know when done', 'stop it Ravi', "don't stop", 'do not stop', 'never stop', "that's it for the first one", 'save this picture', 'end call', 'never mind', 'cancel']) assert.ok(!teachEnd(said), said);
  for (const said of ['never mind', 'nevermind', 'cancel', 'forget it', "don't save it", 'do not save it', 'dont save', 'discard', 'throw it away', 'cancel it', 'cancel that', 'cancel the recording', 'cancel recording', 'forget this', 'scrap it', 'scrap that', 'delete it', 'delete this recording', "don't keep it", 'okay never mind', 'no never mind',
    'never mind Asku', 'Asku cancel', 'oh never mind', 'actually never mind', 'actually cancel', 'forget about it', 'abort', 'discard this', 'discard the recording', 'throw this away', 'do not save', 'please cancel', 'cancel please', 'okay cancel', 'no, cancel', 'Never mind.', 'cancel this']) assert.ok(teachDrop(said), said);
  for (const said of ['done', 'cancel the meeting with Maya', 'forget the last step', 'delete the file', 'delete', 'never mind the noise', "don't save the password", 'discard the email draft', 'leave it open', 'drop it in the folder', 'save it', 'stop', 'cancel my order']) assert.ok(!teachDrop(said), said);
});

test('a voice from a video or a text read out is not for him, a long wish is', () => {
  for (const t of ["Barrero is one of the world's largest hazelnut producers, with large-scale orchards spread across Turkey, Italy", 'California has a reputation for billionaire in Hollywood accumulating the most magazine in 1914, near Paris']) for (const ms of [soon, long]) assert.equal(chatter(t, ms), true, t);
  for (const t of ['second highest viewed video of Mr Whose The Boss on YouTube channel', 'a red poster for the summer sale with big letters', 'the cheapest flight from Dallas to Hyderabad next month, show me that one']) assert.equal(chatter(t, soon), false, t);
});

test('a name called out twice is somebody in the room', () => { assert.equal(chatter('Hema Hema', soon), true); assert.equal(chatter('next next', soon), false); assert.equal(chatter('Maya Rao', soon), false); });
