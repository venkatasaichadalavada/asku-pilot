import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ear, careful, clear, confirmation, fires, gap, isYes, readTriggers, rest, soundNames, triggerAsk, tryLine, withTrigger, type Pattern, type Sound, type SoundKind, type Trigger } from '../../src/core/triggers.ts';

const s = (kind: SoundKind, at: number, strength = 0.7, playing = false): Sound => ({ kind, at, strength, playing });
/** Feeds sounds and settles the way the app does: a moment after each one, and once more when all is quiet. */
function groups(sounds: Sound[], ear = new Ear()) {
  const out = [];
  for (const x of sounds) { const g = ear.settle(x.at - 1); if (g) out.push(g); ear.hear(x); }
  const g = ear.settle((sounds.at(-1)?.at ?? 0) + clear.after + 1); if (g) out.push(g);
  return out;
}
const one = (sounds: Sound[]) => { const g = groups(sounds); assert.equal(g.length, 1, JSON.stringify(g)); return g[0]!; };
const t = (sound: Pattern, task: string, on = true): Trigger => ({ id: sound, sound, task, on });

test('two claps, three claps, two snaps and a whistle are patterns', () => {
  assert.equal(one([s('clap', 5000), s('clap', 5400)]).pattern, 'clap2');
  assert.equal(one([s('clap', 5000), s('clap', 5350), s('clap', 5700)]).pattern, 'clap3');
  assert.equal(one([s('snap', 5000), s('snap', 5450)]).pattern, 'snap2');
  assert.equal(one([s('whistle', 5000)]).pattern, 'whistle');
  assert.equal(one([s('clap', 5000), s('clap', 5000 + gap.least)]).pattern, 'clap2'); assert.equal(one([s('clap', 5000), s('clap', 5000 + gap.most)]).pattern, 'clap2');
  assert.equal(one([s('clap', 5000), s('clap', 5400)]).label, 'two claps'); assert.equal(one([s('whistle', 5000)]).label, 'a whistle');
});

test('anything less clean is no pattern, and says why', () => {
  const why = (sounds: Sound[]) => { const g = one(sounds); assert.equal(g.pattern, null, g.label); return g.why; };
  assert.equal(why([s('clap', 5000)]), 'one alone starts nothing');
  assert.equal(why([s('clap', 5000), s('clap', 5100)]), 'too close together');
  assert.equal(why([s('clap', 5000), s('clap', 5350), s('clap', 5700), s('clap', 6050)]), 'too many in a row');
  assert.equal(why([s('clap', 5000), s('knock', 5400)]), 'different sounds together');
  assert.equal(why([s('knock', 5000), s('knock', 5400)]), 'knocks start nothing');
  assert.equal(why([s('snap', 5000), s('snap', 5300), s('snap', 5600)]), 'three snaps start nothing');
  assert.equal(why([s('clap', 5000, 0.1), s('clap', 5400)]), 'too quiet');
  assert.equal(why([s('whistle', 5000), s('whistle', 5600)]), 'more than one whistle');
  assert.equal(why([s('clap', 5000), s('whistle', 5400)]), 'different sounds together');
  // Slower than a pair: two single claps, and neither starts anything.
  const far = groups([s('clap', 5000), s('clap', 5000 + clear.after + 50)]); assert.equal(far.length, 2); assert.ok(far.every((g) => g.pattern === null));
  // In between: still one group, and too far apart.
  assert.equal(why([s('clap', 5000), s('clap', 5000 + gap.most + 50)]), 'too far apart');
});

test('a sound just before spoils the pair', () => {
  const g = groups([s('snap', 3000), s('clap', 3000 + clear.after + 100), s('clap', 3000 + clear.after + 500)]);
  assert.equal(g.length, 2); assert.equal(g[1]!.pattern, null); assert.equal(g[1]!.why, 'there was another sound just before');
  // A second of quiet is enough.
  assert.equal(groups([s('snap', 3000), s('clap', 3000 + clear.before + 900), s('clap', 3000 + clear.before + 1300)])[1]!.pattern, 'clap2');
});

test('typing, a drum and a rattling door start nothing', () => {
  // Keys right at the microphone are heard as snaps at uneven times.
  let at = 1000; const keys: Sound[] = []; for (const d of [0, 120, 310, 90, 260, 180, 420, 150, 95, 300, 210]) { at += d; keys.push(s('snap', at, 0.6)); }
  for (const g of groups(keys)) assert.equal(g.pattern, null, g.label);
  // Eight even hits.
  for (const g of groups(Array.from({ length: 8 }, (_, i) => s('snap', 1000 + i * 450)))) assert.equal(g.pattern, null, g.label);
  // A beat with gaps: pairs do appear, each one too soon after the last.
  const beat = groups([0, 400, 1300, 1700, 2600, 3000].map((d) => s('clap', 5000 + d)));
  assert.equal(beat.filter((g) => g.pattern).length, 1, 'only the first pair, before anything else was heard');
  for (const g of groups([s('knock', 1000), s('snap', 1200), s('clap', 1500), s('knock', 1650)])) assert.equal(g.pattern, null);
});

test('while the computer plays sound, only a loud pair counts', () => {
  assert.equal(one([s('clap', 5000, 0.4, true), s('clap', 5400, 0.4, true)]).why, 'too quiet while the computer is playing sound');
  assert.equal(one([s('clap', 5000, 0.8, true), s('clap', 5400, 0.8, true)]).pattern, 'clap2');
  assert.equal(one([s('clap', 5000, 0.4), s('clap', 5400, 0.4)]).pattern, 'clap2');
});

test('after a trigger ran, three seconds of nothing', () => {
  const ear = new Ear(); ear.hear(s('clap', 5000)); ear.hear(s('clap', 5400)); assert.equal(ear.settle(5400 + clear.after)?.pattern, 'clap2'); ear.fired(6200);
  ear.hear(s('clap', 7000)); ear.hear(s('clap', 7400)); assert.equal(ear.waiting, false); assert.equal(ear.settle(9000), null);
  // Then it listens again, and the click of the lamp does not count as a sound before the pair.
  ear.hear(s('clap', 6200 + rest + 10)); ear.hear(s('clap', 6200 + rest + 400)); assert.equal(ear.settle(6200 + rest + 400 + clear.after)?.pattern, 'clap2');
});

test('a group is given once, and only when it is over', () => {
  const ear = new Ear(); ear.hear(s('clap', 5000)); assert.equal(ear.settle(5300), null); ear.hear(s('clap', 5400)); assert.equal(ear.settle(5400 + clear.after - 1), null);
  assert.equal(ear.settle(5400 + clear.after)?.pattern, 'clap2'); assert.equal(ear.settle(9000), null);
});

test('a pair that could be claps or snaps', () => {
  const g = one([s('clap', 5000), s('snap', 5400)]); assert.equal(g.mixed, true); assert.equal(g.label, 'two claps or snaps');
  assert.equal(fires(g, [t('clap2', 'pause the music')])?.task, 'pause the music'); assert.equal(fires(g, [t('snap2', 'next song')])?.task, 'next song');
  assert.equal(fires(g, [t('clap2', 'pause the music'), t('snap2', 'next song')]), null, 'with both in use it is not clear which');
  assert.equal(fires(g, [t('clap2', 'pause the music'), t('snap2', 'next song', false)])?.task, 'pause the music');
  assert.match(tryLine(g, [t('clap2', 'a'), t('snap2', 'b')], true), /couldn’t tell which/);
});

test('which trigger a group starts', () => {
  const list = [t('clap2', 'turn off my lights'), t('clap3', 'lock the screen', false), t('whistle', 'play music')];
  assert.equal(fires(one([s('clap', 5000), s('clap', 5400)]), list)?.task, 'turn off my lights');
  assert.equal(fires(one([s('clap', 5000), s('clap', 5350), s('clap', 5700)]), list), null, 'it is off');
  assert.equal(fires(one([s('snap', 5000), s('snap', 5400)]), list), null); assert.equal(fires(one([s('whistle', 5000)]), list)?.task, 'play music');
  assert.equal(fires(one([s('clap', 5000)]), list), null);
  assert.equal(tryLine(one([s('clap', 5000), s('clap', 5400)]), list, true), 'Two claps. That starts: turn off my lights');
  assert.equal(tryLine(one([s('snap', 5000), s('snap', 5400)]), list, true), 'Two snaps. Nothing is set for that.');
  assert.equal(tryLine(one([s('clap', 5000)]), list, true), 'One clap. Not counted: one alone starts nothing.');
  assert.equal(tryLine(one([s('clap', 5000)]), list, false), 'The microphone is off, so I hear nothing.');
});

const adds: [said: string, sound: Pattern, task: string][] = [
  ['When I clap twice, turn off my lights', 'clap2', 'turn off my lights'],
  ['if I snap twice, pause the music', 'snap2', 'pause the music'],
  ['when I whistle, lock the screen', 'whistle', 'lock the screen'],
  ['When I clap two times, open my email.', 'clap2', 'open my email'],
  ['whenever I clap twice play some jazz on Spotify', 'clap2', 'play some jazz on Spotify'],
  ['every time I clap three times, open my calendar', 'clap3', 'open my calendar'],
  ['Asku, when I clap twice, mute the computer', 'clap2', 'mute the computer'],
  ['hey Asku, if I snap my fingers twice, skip this song', 'snap2', 'skip this song'],
  ['when I clap my hands twice turn the volume down', 'clap2', 'turn the volume down'],
  ['if you hear two claps, turn off my lights', 'clap2', 'turn off my lights'],
  ['when you hear three claps then lock my screen', 'clap3', 'lock my screen'],
  ['when you hear a whistle, open Notes', 'whistle', 'open Notes'],
  ['if I clap 2 times, start my morning tabs', 'clap2', 'start my morning tabs'],
  ['when I clap 3 times, close this window', 'clap3', 'close this window'],
  ['on a double clap, pause the video', 'clap2', 'pause the video'],
  ['on two snaps, take a screenshot', 'snap2', 'take a screenshot'],
  ['on a triple clap, open Safari', 'clap3', 'open Safari'],
  ['turn off my lights when I clap twice', 'clap2', 'turn off my lights'],
  ['pause the music if I snap twice', 'snap2', 'pause the music'],
  ['lock the screen when I whistle', 'whistle', 'lock the screen'],
  ['open my email whenever I clap three times', 'clap3', 'open my email'],
  ['play the next song every time I snap my fingers twice', 'snap2', 'play the next song'],
  ['please turn on do not disturb when I clap twice', 'clap2', 'turn on do not disturb'],
  ['can you pause the music when I snap twice', 'snap2', 'pause the music'],
  ['make two claps turn off the lights', 'clap2', 'turn off the lights'],
  ['two claps should pause the music', 'clap2', 'pause the music'],
  ['a whistle should lock the screen', 'whistle', 'lock the screen'],
  ['clap twice to lock the screen', 'clap2', 'lock the screen'],
  ['two snaps means next song please', 'snap2', 'next song please'],
  ['when I clap twice: open the weather', 'clap2', 'open the weather'],
  ['When I whistle, please play my focus playlist.', 'whistle', 'play my focus playlist'],
  ['if I clap twice then you should dim the screen', 'clap2', 'dim the screen'],
  ['when I clap twice, I want you to open Slack', 'clap2', 'open Slack'],
  ['each time I snap twice, go to the next slide', 'snap2', 'go to the next slide'],
  ['any time I clap twice, show my calendar for today', 'clap2', 'show my calendar for today'],
  ['as soon as I whistle, start the timer for ten minutes', 'whistle', 'start the timer for ten minutes'],
  ['when I clap twice quickly, turn off the bedroom lamp', 'clap2', 'turn off the bedroom lamp'],
  ['if I clap twice in a row, open YouTube', 'clap2', 'open YouTube'],
  ['when I snap two times, mute', 'snap2', 'mute'],
  ['when I clap twice, pause', 'clap2', 'pause'],
  ['from now on, when I clap three times, close all my tabs', 'clap3', 'close all my tabs'],
  ['I want two claps to turn off my lights', 'clap2', 'turn off my lights'],
  ['when there are two claps, turn off my lights', 'clap2', 'turn off my lights'],
  ['When I clap twice, text Maya that I am on my way', 'clap2', 'text Maya that I am on my way'],
];
test('a trigger said out loud', () => {
  assert.ok(adds.length >= 40);
  for (const [said, sound, task] of adds) assert.deepEqual(triggerAsk(said), { do: 'add', sound, task, assumed: false }, said);
});
test('no number means two, and he says so', () => {
  assert.deepEqual(triggerAsk('when I clap, turn off my lights'), { do: 'add', sound: 'clap2', task: 'turn off my lights', assumed: true });
  assert.deepEqual(triggerAsk('if I snap my fingers, pause the music'), { do: 'add', sound: 'snap2', task: 'pause the music', assumed: true });
  assert.match(confirmation({ sound: 'clap2', task: 'turn off my lights', assumed: true }, { micOn: true, first: false, replaced: null }), /two claps.*I took that as two/s);
});

const others = [
  'turn off my lights', 'pause the music', 'lock the screen', 'when I get home, turn off my lights', 'if it rains tomorrow, remind me to take an umbrella', 'every weekday at 9, open my email',
  'what happens when I clap twice?', 'why does nothing happen when I clap twice', 'when I clap twice nothing happens', 'when I clap twice it doesn’t work', 'when I snap twice the music doesn’t stop',
  'does the music pause if I snap twice?', 'how do I make a sound trigger', 'can you hear me clap', 'did you hear that clap', 'clap twice', 'clap', 'when I clap twice', 'if I whistle', 'I clapped twice',
  'play the song clap your hands', 'search for how to snap your fingers', 'open Snapchat', 'take a snapshot of this window', 'snap this window to the left', 'write an email about the clapping at the concert',
  'find the video where they clap twice', 'play whistle by Flo Rida', 'buy a whistle on Amazon', 'when I say go, start the timer', 'if Maya writes, tell me', 'when the download ends, open the folder',
  'who knocked', 'knock knock', 'tell me a knock knock joke', 'add clap emoji to the message', 'message Ravi that everyone clapped twice', 'remind me to clap for Sam at 5', 'the audience will clap two times, so pause there',
  'when I open my laptop, play music', 'set a timer for two minutes', 'snap twice', 'whistle', 'is clapping twice enough', 'open the clapper app', 'when I clap twice, it', 'why did the lights go off when I clapped',
];
test('everything else is not a trigger', () => {
  assert.ok(others.length >= 40);
  for (const said of others) assert.equal(triggerAsk(said), null, said);
});

test('what he refuses, and why', () => {
  const why = (said: string) => { const a = triggerAsk(said); assert.equal(a?.do, 'refuse', said); return a?.do === 'refuse' ? a.why : ''; };
  assert.match(why('when I clap once, turn off my lights'), /One clap happens by accident/);
  assert.match(why('when I knock twice, open the door camera'), /knock sounds too much like a door/);
  assert.match(why('when I clap five times, shut down the computer'), /two claps, three claps, two finger snaps or a whistle/);
  assert.match(why('when I snap three times, open my email'), /two claps, three claps/);
  assert.match(why('when I whistle twice, open my email'), /one whistle/);
  // A sound is never a yes.
  for (const said of ['when I clap twice, say yes', 'when I clap twice, approve it', 'if I snap twice, send it', 'when I whistle, click send', 'when I clap twice, press enter', 'when I clap twice, go ahead', 'when I clap twice, confirm', 'when I clap twice, press the send button']) assert.match(why(said), /can’t say yes for you/, said);
  for (const task of ['yes', 'Yes.', 'ok', 'send it', 'Send it now', 'approve', 'go ahead', 'click yes', 'press return', 'say yes to everything', 'always say yes to deleting', 'pay now', 'delete it', 'continue', 'do it anyway']) assert.ok(isYes(task), task);
  for (const task of ['turn off my lights', 'pause the music', 'send Maya the report', 'play yes or no on YouTube', 'open my email', 'delete the file called draft from my desktop', 'pay the electricity bill', 'continue the video', 'approve the pull request from Ravi']) assert.ok(!isYes(task), task);
});

test('taking triggers away, and looking at them', () => {
  assert.deepEqual(triggerAsk('stop listening for claps'), { do: 'remove', sound: null });
  assert.deepEqual(triggerAsk('remove the two clap trigger'), { do: 'remove', sound: 'clap2' });
  assert.deepEqual(triggerAsk('delete the three clap trigger'), { do: 'remove', sound: 'clap3' });
  assert.deepEqual(triggerAsk('remove the snap trigger'), { do: 'remove', sound: 'snap2' });
  assert.deepEqual(triggerAsk('turn off the whistle trigger'), { do: 'remove', sound: 'whistle' });
  assert.deepEqual(triggerAsk('delete all my sound triggers'), { do: 'remove', sound: null });
  assert.deepEqual(triggerAsk('turn off sound triggers'), { do: 'remove', sound: null });
  assert.deepEqual(triggerAsk('don’t do anything when I clap'), { do: 'remove', sound: null });
  assert.deepEqual(triggerAsk('show my sound triggers'), { do: 'show' }); assert.deepEqual(triggerAsk('open sound triggers'), { do: 'show' });
});

test('one task for each sound, and a settings file can’t sneak a yes in', () => {
  const a = withTrigger([t('clap2', 'pause the music')], t('clap2', 'turn off my lights')); assert.equal(a.list.length, 1); assert.equal(a.replaced?.task, 'pause the music'); assert.equal(a.list[0]!.task, 'turn off my lights');
  const b = withTrigger([t('clap2', 'pause the music')], t('whistle', 'lock the screen')); assert.equal(b.list.length, 2); assert.equal(b.replaced, null);
  assert.deepEqual(readTriggers([{ id: 'a', sound: 'clap2', task: '  turn off   my lights ', on: true }, { id: 'b', sound: 'clap2', task: 'again' }, { id: 'c', sound: 'clap9', task: 'x y' }, { id: 'd', sound: 'whistle', task: 'yes' }, { id: 'e', sound: 'snap2', task: 'next song', on: false }, null, 'x', { sound: 'clap3', task: 'no id' }]),
    [{ id: 'a', sound: 'clap2', task: 'turn off my lights', on: true }, { id: 'e', sound: 'snap2', task: 'next song', on: false }]);
  assert.deepEqual(readTriggers('nope'), []); assert.deepEqual(readTriggers(undefined), []);
});

test('what he says back is only what is true', () => {
  const said = confirmation({ sound: 'clap2', task: 'turn off my lights', assumed: false }, { micOn: false, first: true, replaced: 'pause the music' });
  assert.match(said, /^\*\*When I hear two claps, I’ll do this:\*\* turn off my lights\./); assert.match(said, /Before, that sound did this: pause the music\./); assert.match(said, /My microphone is off now/); assert.match(said, /never counts as a yes/);
  const plainOne = confirmation({ sound: 'whistle', task: 'lock the screen', assumed: false }, { micOn: true, first: false, replaced: null }); assert.equal(plainOne, '**When I hear a whistle, I’ll do this:** lock the screen.');
  for (const text of [said, plainOne, ...Object.values(soundNames)]) assert.ok(!/[—–]| - /.test(text), text);
});

test('a task started by a sound asks before everything, whatever the settings say', () => {
  const s = careful({ auto: true, autoSend: true, askFor: { send: false, delete: false, pay: true, system: false, install: false }, other: 1 });
  assert.deepEqual(s, { auto: false, autoSend: false, askFor: { send: true, delete: true, pay: true, system: true, install: true }, other: 1 });
  assert.equal(tryLine(one([s2('clap', 5000), s2('clap', 5400)]), [t('clap2', 'pause the music')], true, true), 'Two claps. That would start: pause the music');
});
const s2 = s;
