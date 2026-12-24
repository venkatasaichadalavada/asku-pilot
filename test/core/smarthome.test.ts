import test from 'node:test';
import assert from 'node:assert/strict';
import { addressProblem, askSays, commandProblem, computerSays, findCommand, findShortcut, firstRunCard, homeAsk, homeKey, homeNote, parseShortcuts, readHomeCommands, remembers, shortcutSays, webSays, type HomeAsk, type HomeCommand } from '../../src/core/smarthome.ts';

const ask = (said: string) => homeAsk(said) as HomeAsk | null;
const want = (d: HomeAsk['do'], thing: string, more: Partial<HomeAsk> = {}): HomeAsk => ({ thing, room: '', all: false, do: d, ...more });

test('on and off', () => {
  const cases: [string, HomeAsk][] = [
    ['Turn off my lights', want('off', 'light')], ['turn on the lights', want('on', 'light')], ['turn the lights off', want('off', 'light')], ['lights off', want('off', 'light')], ['lights on', want('on', 'light')],
    ['turn on the bedroom lamp', want('on', 'lamp', { room: 'bedroom' })], ['switch off the kitchen lights', want('off', 'light', { room: 'kitchen' })], ['turn off the lights in the living room', want('off', 'light', { room: 'living room' })],
    ['turn off all the lights', want('off', 'light', { all: true })], ['turn off everything', want('off', 'everything', { all: true })], ['turn everything off', want('off', 'everything', { all: true })], ['everything off', want('off', 'everything', { all: true })],
    ['turn on the fan', want('on', 'fan')], ['turn on the ceiling fan', want('on', 'ceiling fan')], ['switch on the heater', want('on', 'heater')], ['turn off the AC', want('off', 'ac')], ['turn on the air conditioner', want('on', 'ac')],
    ['turn on the air conditioning in the bedroom', want('on', 'ac', { room: 'bedroom' })], ['turn off the TV', want('off', 'tv')], ['turn off the television', want('off', 'tv')], ['turn on my desk lamp', want('on', 'desk lamp')],
    ['bedroom lamp on', want('on', 'lamp', { room: 'bedroom' })], ['kitchen lights off', want('off', 'light', { room: 'kitchen' })], ['turn off the porch light', want('off', 'light', { room: 'porch' })], ['kill the lights', want('off', 'light')],
    ['Hey Asku, can you turn off my lights please', want('off', 'light')], ['turn on the plug', want('on', 'plug')], ['switch the heating on', want('on', 'heating')], ['turn off the sprinklers', want('off', 'sprinkler')],
    ['turn the living room lights on', want('on', 'light', { room: 'living room' })], ['lights out', want('off', 'light')], ['turn off all the lights in the kitchen', want('off', 'light', { room: 'kitchen', all: true })], ['toggle the lamp', want('toggle', 'lamp')],
    ['turn off the lounge lights', want('off', 'light', { room: 'living room' })], ['turn on the upstairs lights', want('on', 'light', { room: 'upstairs' })], ['power off the tv', want('off', 'tv')], ['turn off the coffee maker', want('off', 'coffee maker')],
    ['turn on the robot vacuum', want('on', 'robot vacuum')], ['switch off both lamps', want('off', 'lamp')], ['turn on the water heater', want('on', 'water heater')], ['turn off my bedroom fan', want('off', 'fan', { room: 'bedroom' })],
  ];
  for (const [said, a] of cases) assert.deepEqual(ask(said), a, said);
});
test('values, doors and questions', () => {
  const cases: [string, HomeAsk][] = [
    ['set the thermostat to 70', want('set', 'thermostat', { value: 70, unit: 'degrees' })], ['set the thermostat to 21 degrees', want('set', 'thermostat', { value: 21, unit: 'degrees' })], ['set the temperature to 72', want('set', 'thermostat', { value: 72, unit: 'degrees' })],
    ['set the temperature in the bedroom to 68', want('set', 'thermostat', { room: 'bedroom', value: 68, unit: 'degrees' })], ['dim the lights to 30 percent', want('set', 'light', { value: 30, unit: 'percent' })], ['set the bedroom lamp to 50%', want('set', 'lamp', { room: 'bedroom', value: 50, unit: 'percent' })],
    ['lights at 20', want('set', 'light', { value: 20, unit: 'percent' })], ['turn the heating up to 22', want('set', 'heating', { value: 22, unit: 'degrees' })], ['set the ac to 24 degrees', want('set', 'ac', { value: 24, unit: 'degrees' })], ['brighten the kitchen lights to 100', want('set', 'light', { room: 'kitchen', value: 100, unit: 'percent' })],
    ['dim the lights', want('dim', 'light')], ['brighten the bedroom lamp', want('brighten', 'lamp', { room: 'bedroom' })], ['set the fan to 3', want('set', 'fan', { value: 3, unit: 'percent' })],
    ['lock the front door', want('lock', 'front door')], ['unlock the back door', want('unlock', 'back door')], ['open the garage', want('open', 'garage door')], ['close the garage door', want('close', 'garage door')], ['close the blinds', want('close', 'blinds')],
    ['open the bedroom curtains', want('open', 'curtains', { room: 'bedroom' })], ['lower the blinds', want('close', 'blinds')], ['raise the shades', want('open', 'shades')], ['shut the garage door', want('close', 'garage door')], ['open the gate', want('open', 'gate')],
    ['is the front door locked', want('ask', 'front door', { about: 'locked' })], ['are the lights on', want('ask', 'light', { about: 'on' })], ['is the garage open', want('ask', 'garage door', { about: 'open' })], ['is the garage door closed', want('ask', 'garage door', { about: 'closed' })],
    ['are the kitchen lights still on', want('ask', 'light', { room: 'kitchen', about: 'on' })], ['is the heater off', want('ask', 'heater', { about: 'off' })], ['what is the thermostat set to', want('ask', 'thermostat', { about: 'value' })], ['did I leave the lights on', want('ask', 'light', { about: 'on' })],
    ['is the back door unlocked', want('ask', 'back door', { about: 'unlocked' })], ['did I leave the garage open', want('ask', 'garage door', { about: 'open' })],
    ['run my good night scene', want('scene', 'good night')], ['turn on the movie time scene', want('scene', 'movie time')], ['activate the bedtime routine', want('scene', 'bedtime')], ['start my leaving home scene', want('scene', 'leaving home')],
  ];
  for (const [said, a] of cases) assert.deepEqual(ask(said), a, said);
});
test('turning on the computer has one honest answer', () => {
  for (const said of ['turn on the computer', 'turn on my computer', 'Asku, turn on the computer', 'switch on my laptop', 'turn my pc on', 'wake up my mac', 'boot up the computer', 'start my computer']) assert.equal(homeAsk(said), 'computer', said);
  assert.match(computerSays, /I run on it/); assert.doesNotMatch(computerSays, /[—–]| - /);
  for (const said of ['turn off the computer', 'restart my computer', 'turn on the computer vision demo', 'lock my computer']) assert.notEqual(homeAsk(said), 'computer', said);
});
test('what is about the computer or about something else', () => {
  for (const said of [
    'turn off wifi', 'turn on bluetooth', 'turn off the volume', 'turn on dark mode', 'turn on night shift', 'turn off the screen', 'turn off the monitor', 'turn on do not disturb', 'turn off notifications', 'turn on the flashlight',
    'turn on the keyboard backlight', 'turn off my mic', 'turn on the camera app', 'turn off the music', 'lock the screen', 'lock my computer', 'open the door to door delivery page', 'open the file', 'close the window', 'close the tab',
    'open the garage band app', 'open lightroom', 'close everything', 'open the lock screen settings', 'is the wifi on', 'is bluetooth on', 'is the meeting on', 'is it on', 'are we on', 'what is on',
    'set the volume to 50', 'set the brightness to 70', 'set the timer to 10', 'set the zoom to 150 percent', 'dim the screen', 'brighten the display', 'turn it off', 'turn off', 'switch on', 'lights',
    'the lights are too bright in this photo', 'buy a lamp', 'search for smart lights', 'how do I turn off my lights with Alexa', 'what is a thermostat', 'write a poem about the lights going off', 'play lights out by the band', 'turn the page on',
    'turn on subtitles', 'turn off autoplay', 'turn on airplane mode', 'turn on low power mode', 'toggle the sidebar', 'extend my display', 'mirror my screen', 'send this to my phone', 'what’s on my calendar today', 'remind me to turn off the lights at 5',
    'is the front door of the car locked in the photo', 'unlock my phone', 'open the fridge door of the app', 'turn on the lights and then open youtube and play music for the party tonight at my place', 'lower the price', 'raise the door price', 'go to the car chase scene', 'take me to the fight scene', 'find the explosion scene', 'start the fight scene', 'play the opening scene', 'movie time scene',
  ]) assert.equal(homeAsk(said), null, said);
});

test('one key for the same request, however it is said', () => {
  const same = (a: string, b: string) => assert.equal(homeKey(ask(a)!), homeKey(ask(b)!), `${a} / ${b}`);
  same('turn off my lights', 'lights off'); same('turn the lights off', 'switch off the lights'); same('turn off all the lights', 'my lights off'); same('turn on the bedroom lamp', 'bedroom lamp on'); same('turn off the lights in the kitchen', 'kitchen lights off');
  same('set the thermostat to 70', 'thermostat to 70 degrees'); same('open the garage', 'open the garage door');
  for (const [a, b] of [['lights off', 'lights on'], ['lights off', 'lamp off'], ['bedroom lights off', 'kitchen lights off'], ['thermostat to 70', 'thermostat to 72'], ['is the front door locked', 'lock the front door'], ['is the front door locked', 'is the front door unlocked']] as const) assert.notEqual(homeKey(ask(a)!), homeKey(ask(b)!), `${a} / ${b}`);
});

const cmd = (phrase: string, kind: HomeCommand['kind'], target: string, more: Partial<HomeCommand> = {}): HomeCommand => ({ id: phrase, phrase, kind, target, method: 'GET', tried: false, ...more });
test('a saved command is found whatever the order of the words', () => {
  const list = [cmd('my lights off', 'shortcut', 'Lights Off'), cmd('lights on', 'web', 'http://192.168.1.20/on'), cmd('movie time', 'route', 'Movie time'), cmd('bedroom lamp on', 'shortcut', 'Lamp'), cmd('thermostat to 70', 'web', 'https://hub.local/t?v=70'), cmd('is the front door locked', 'shortcut', 'Door state')];
  const found = (said: string) => findCommand(list, said)?.phrase ?? null;
  assert.equal(found('Turn off my lights'), 'my lights off'); assert.equal(found('lights off please'), 'my lights off'); assert.equal(found('turn the lights off'), 'my lights off'); assert.equal(found('switch on the lights'), 'lights on');
  assert.equal(found('movie time'), 'movie time'); assert.equal(found('Movie time!'), 'movie time'); assert.equal(found('run movie time'), 'movie time'); assert.equal(found('movie time scene'), 'movie time'); assert.equal(found('turn on the bedroom lamp'), 'bedroom lamp on');
  assert.equal(found('set the thermostat to 70'), 'thermostat to 70'); assert.equal(found('set the thermostat to 72'), null); assert.equal(found('is the front door locked?'), 'is the front door locked'); assert.equal(found('lock the front door'), null);
  assert.equal(found('turn off the kitchen lights'), null, 'another room is another command'); assert.equal(found('turn on the lamp'), null); assert.equal(found('what time is the movie'), null); assert.equal(found('open youtube'), null);
});
test('saved commands are checked when they are read', () => {
  const raw = [cmd('my lights off', 'shortcut', 'Lights Off'), { id: 'x', phrase: 'bad', kind: 'script', target: 'rm' }, cmd('lights on', 'web', 'file:///etc/passwd'), cmd('fan on', 'web', 'javascript:alert(1)'), cmd('heater on', 'web', 'http://user:pass@192.168.1.5/on'), cmd('plug on', 'web', 'http://192.168.1.20/relay/0?turn=on', { method: 'POST', tried: true }), cmd('My lights off', 'route', 'Other'), cmd('x', 'route', 'r'), cmd('tv off', 'route', ''), null, 'text', { ...cmd('door', 'shortcut', 'Door'), method: 'DELETE', tried: 'yes' }];
  assert.deepEqual(readHomeCommands(raw), [cmd('my lights off', 'shortcut', 'Lights Off'), cmd('plug on', 'web', 'http://192.168.1.20/relay/0?turn=on', { method: 'POST', tried: true }), cmd('door', 'shortcut', 'Door')]);
  assert.deepEqual(readHomeCommands('no'), []); assert.deepEqual(readHomeCommands(undefined), []);
  assert.equal(addressProblem('http://192.168.1.20/on'), ''); assert.equal(addressProblem('https://maker.ifttt.com/trigger/lights_off/with/key/abc'), ''); assert.equal(addressProblem('http://homeassistant.local:8123/api/webhook/x'), '');
  assert.match(addressProblem('ftp://x'), /http/); assert.match(addressProblem('lights'), /not a web address/); assert.match(addressProblem('https://me:secret@hub.example'), /name and password/); assert.match(addressProblem(`https://a.example/${'x'.repeat(700)}`), /too long/);
  assert.match(commandProblem({ phrase: '', kind: 'shortcut', target: 'A' }), /what you will say/); assert.match(commandProblem({ phrase: 'lights off', kind: 'shortcut', target: ' ' }), /name of the Shortcut/); assert.match(commandProblem({ phrase: 'lights off', kind: 'route', target: '' }), /route/); assert.equal(commandProblem({ phrase: 'lights off', kind: 'web', target: 'http://10.0.0.2/off' }), '');
});

test('a Shortcut whose name says the same', () => {
  const names = parseShortcuts('Lights Off\nTurn on the lights\nBedroom lamp on\nGood night\nOpen Mail\nThermostat to 70\n\n  Movie time scene  \nMake PDF\n');
  assert.deepEqual(names.slice(0, 3), ['Lights Off', 'Turn on the lights', 'Bedroom lamp on']); assert.equal(names.length, 8);
  const found = (said: string) => { const a = ask(said); return a ? findShortcut(names, a) : null; };
  assert.equal(found('turn off my lights'), 'Lights Off'); assert.equal(found('lights on'), 'Turn on the lights'); assert.equal(found('turn on the bedroom lamp'), 'Bedroom lamp on'); assert.equal(found('set the thermostat to 70'), 'Thermostat to 70');
  assert.equal(found('run my good night scene'), 'Good night'); assert.equal(found('activate the movie time scene'), 'Movie time scene'); assert.equal(found('turn off the kitchen lights'), null); assert.equal(found('set the thermostat to 68'), null); assert.equal(found('lock the front door'), null);
  assert.equal(findShortcut(['Lights off', 'Turn off the lights'], ask('lights off')!), null, 'two that say the same: he does not guess'); assert.equal(findShortcut(['Lights off', 'Lights Off'], ask('lights off')!), 'Lights off', 'the same name twice is one');
  assert.equal(findShortcut(['Open Mail', 'Make PDF'], ask('lights off')!), null); assert.deepEqual(parseShortcuts(''), []);
});

test('what he shows and says', () => {
  assert.equal(askSays(ask('turn off all the lights in the kitchen')!), 'all the kitchen lights off'); assert.equal(askSays(ask('set the thermostat to 70')!), 'thermostat to 70 degrees'); assert.equal(askSays(ask('dim the lights to 30 percent')!), 'light to 30%');
  assert.equal(askSays(ask('is the front door locked')!), 'whether front door is locked'); assert.equal(askSays(ask('lock the front door')!), 'lock front door'); assert.equal(askSays(ask('run my good night scene')!), 'the scene “good night”'); assert.equal(askSays(ask('turn everything off')!), 'everything off');
  const web = firstRunCard(cmd('plug on', 'web', 'http://192.168.1.20/relay/0?turn=on', { method: 'POST' }));
  assert.equal(web.title, 'Run this home command?'); assert.equal(web.detail, 'For “plug on”'); assert.match(web.preview, /Call this address \(POST\), with nothing added:\nhttp:\/\/192\.168\.1\.20\/relay\/0\?turn=on\n/, 'the address in full');
  assert.match(firstRunCard(cmd('lights off', 'shortcut', 'Lights Off')).preview, /^Run the Shortcut “Lights Off”\nI ask only this first time\.$/); assert.match(firstRunCard(cmd('movie time', 'route', 'Movie time')).preview, /^Run your route “Movie time”/);
  assert.equal(shortcutSays('Lights Off', true, ''), '**I ran your Shortcut “Lights Off”.**'); assert.equal(shortcutSays('Door state', true, 'Locked\n'), '**I ran your Shortcut “Door state”.** It answered: Locked'); assert.match(shortcutSays('X', false, ''), /didn’t finish/);
  assert.doesNotMatch(shortcutSays('Lights Off', true, ''), /lights are off/i, 'he never claims what he cannot see');
  assert.equal(webSays('plug on', 200), '**I called the address for “plug on”, and it answered OK.**'); assert.match(webSays('plug on', 500), /error \(500\)/); assert.match(webSays('plug on', 0, 'It took too long.'), /didn’t answer\.\*\* It took too long\./);
  assert.match(homeNote(ask('turn off my lights')!, true), /Home app is opening/); assert.match(homeNote(ask('turn off my lights')!, false), /Alexa site/); assert.match(homeNote(ask('turn off my lights')!, true), /Never change any other device/);
});
test('"remember that"', () => {
  for (const said of ['remember that', 'Remember that.', 'yes, remember it', 'yes', 'yes please', 'save it as a home command', 'remember this as a home command', 'ok remember that', 'keep that']) assert.equal(remembers(said), true, said);
  for (const said of ['no', 'no thanks', 'remember that I like tea', 'turn off my lights', 'remember to call Maya', 'what did you remember', 'forget that']) assert.equal(remembers(said), false, said);
});
test('the two settings: on by default, and only well-formed commands are kept', async () => {
  const { readSettings, defaults } = await import('../../src/core/state.ts');
  assert.equal(defaults.alsoRemind, true); assert.deepEqual(defaults.homeCommands, []); assert.equal(readSettings({}).alsoRemind, true); assert.equal(readSettings({ alsoRemind: false }).alsoRemind, false); assert.equal(readSettings({ alsoRemind: 'no' }).alsoRemind, true);
  const s = readSettings({ homeCommands: [cmd('my lights off', 'shortcut', 'Lights Off'), cmd('fan on', 'web', 'file:///x'), { phrase: 'no id' }] });
  assert.deepEqual(s.homeCommands, [cmd('my lights off', 'shortcut', 'Lights Off')]); assert.deepEqual(readSettings({ homeCommands: 'x' }).homeCommands, []);
});
