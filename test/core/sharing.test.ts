import test from 'node:test';
import assert from 'node:assert/strict';
import { airdropOpen, airdropScript, airdropTargets, chooseShared, finderSelectionScript, pickTarget, receiveBox, receiveChoice, receiveIs, receiveSays, sendState, sentSays, shareAsk, shareCard, type FileSaid } from '../../src/core/sharing.ts';
import type { ScreenElement } from '../../src/core/types.ts';

const el = (id: number, role: string, name: string, x = 100, y = 100, w = 80, value = ''): ScreenElement => ({ id, role, name, value, rect: [x, y, w, 20], focused: false, enabled: true });
const self: FileSaid = { this: true };

test('sending a file to a device', () => {
  const cases: [string, FileSaid, string, boolean][] = [
    ['Turn on AirDrop and send this file to my iPhone 16 Pro Max', self, 'my iphone 16 pro max', true], ['AirDrop this to my phone', self, 'my phone', true], ['airdrop this file to my iphone', self, 'my iphone', true],
    ['send this to my phone', self, 'my phone', false], ['transfer this file to my phone', self, 'my phone', false], ['share this photo to Maya’s iPad', self, "maya's ipad", false], ['send this photo to my iPhone', self, 'my iphone', false],
    ['send it to my ipad', self, 'my ipad', false], ['airdrop it to Maya', self, 'maya', true], ['air drop this to Ravi’s MacBook', self, "ravi's macbook", true], ['send this pdf to my phone', self, 'my phone', false],
    ['send the open document to my iPhone', self, 'my iphone', false], ['share this with my phone via airdrop', self, 'my phone', true], ['send this file to my iPhone using AirDrop', self, 'my iphone', true],
    ['transfer this to my phone', self, 'my phone', false], ['Hey Asku, can you airdrop this to my phone please', self, 'my phone', true], ['send the selected file to my mac mini', self, 'my mac mini', false],
    ['send the PDF on my desktop to my iPhone', { this: false, named: '', ends: ['pdf'], where: 'desktop', newest: true }, 'my iphone', false],
    ['airdrop my latest screenshot to my phone', { this: false, named: 'screenshot', ends: ['png', 'jpg', 'jpeg'], where: 'desktop', newest: true }, 'my phone', true],
    ['send my latest download to my ipad', { this: false, named: '', ends: [], where: 'downloads', newest: true }, 'my ipad', false],
    ['send the file called budget to my phone', { this: false, named: 'budget', ends: [], newest: false }, 'my phone', false],
    ['airdrop the budget spreadsheet to Sam’s iPhone', { this: false, named: 'budget', ends: ['xlsx', 'xls', 'csv', 'numbers', 'ods'], newest: false }, "sam's iphone", true],
    ['send my resume to my phone', { this: false, named: 'resume', ends: ['pdf', 'docx', 'doc', 'pages'], newest: true }, 'my phone', false],
    ['send the newest photo in my downloads to my iphone', { this: false, named: '', ends: ['jpg', 'jpeg', 'png', 'heic', 'gif', 'webp', 'tif', 'tiff'], where: 'downloads', newest: true }, 'my iphone', false],
    ['transfer the video on my desktop to my iPad', { this: false, named: '', ends: ['mp4', 'mov', 'm4v'], where: 'desktop', newest: true }, 'my ipad', false],
    ['airdrop the tax return pdf to my macbook', { this: false, named: 'tax return', ends: ['pdf'], newest: false }, 'my macbook', true],
    ['send the pdf named invoice 42 in my documents to my phone', { this: false, named: 'invoice 42', ends: ['pdf'], where: 'documents', newest: false }, 'my phone', false],
    ['turn on airdrop, then send this to my phone', self, 'my phone', true], ['open airdrop and send this picture to my iphone', self, 'my iphone', true], ['send this over to my phone', self, 'my phone', false],
    ['share that file with my iPad', self, 'my ipad', false], ['beam this to my phone', self, 'my phone', false], ['send this document to my Pixel', self, 'my pixel', false], ['send these to my iphone', self, 'my iphone', false],
    ['airdrop this screenshot to the iPhone 16 Pro Max', self, 'iphone 16 pro max', true], ['send the last screenshot to my phone', { this: false, named: 'screenshot', ends: ['png', 'jpg', 'jpeg'], where: 'desktop', newest: true }, 'my phone', false],
    ['send the presentation on my desktop to Ravi’s iPad', { this: false, named: '', ends: ['pptx', 'ppt', 'key', 'odp'], where: 'desktop', newest: true }, "ravi's ipad", false],
    ['airdrop the holiday photo to my phone', { this: false, named: 'holiday', ends: ['jpg', 'jpeg', 'png', 'heic', 'gif', 'webp', 'tif', 'tiff'], newest: false }, 'my phone', true],
    ['move this file to my iphone', self, 'my iphone', false], ['copy this to my phone', self, 'my phone', false], ['send this to my android', self, 'my android', false], ['send this to my other laptop', self, 'my other laptop', false],
  ];
  for (const [said, file, to, airdrop] of cases) assert.deepEqual(shareAsk(said), { do: 'send', file, to, airdrop }, said);
});
test('who may send to this computer', () => {
  const cases: [string, 'contacts' | 'everyone' | 'off'][] = [
    ['turn on airdrop', 'contacts'], ['Turn on AirDrop', 'contacts'], ['turn airdrop on', 'contacts'], ['enable airdrop', 'contacts'], ['turn on air drop', 'contacts'], ['turn on airdrop for everyone', 'everyone'], ['turn airdrop on for everyone for 10 minutes', 'everyone'],
    ['set airdrop to contacts only', 'contacts'], ['set airdrop to everyone', 'everyone'], ['turn off airdrop', 'off'], ['turn airdrop off', 'off'], ['disable airdrop', 'off'], ['set airdrop to no one', 'off'], ['airdrop everyone', 'everyone'],
    ['change airdrop to contacts', 'contacts'], ['make me discoverable on airdrop', 'contacts'], ['switch on airdrop for everybody', 'everyone'], ['turn on airdrop for contacts only', 'contacts'], ['put airdrop on everyone for 10 minutes', 'everyone'], ['set airdrop to receiving off', 'off'],
  ];
  for (const [said, who] of cases) assert.deepEqual(shareAsk(said), { do: 'receive', who }, said);
});
test('what is not a file for a device', () => {
  for (const said of [
    'send this to Maya', 'send this to Ravi on WhatsApp', 'share this with the team', 'send this file to Sam by email', 'email this to my phone', 'send a message to my phone', 'send hello to my phone', 'send this to the printer',
    'move this file to Documents', 'copy this to my desktop', 'move this to the trash', 'put this on my desktop', 'share my screen', 'share my location with Maya', 'send the report to my boss', 'transfer money to Sam',
    'transfer 50 dollars to my phone bill', 'what is airdrop', 'how do I airdrop a file', 'airdrop', 'open airdrop', 'is airdrop on', 'send it', 'send this', 'call my phone', 'find my phone', 'ring my iphone', 'text my phone number to Ravi',
    'connect my phone', 'back up my iphone', 'send this to my slack channel', 'share this photo to the family group', 'upload this to google drive', 'send this to my phone and then delete it', 'send a poem about my phone to Maya',
    'send this to my whatsapp', 'share this on my tv', 'move the window to my other screen', 'copy the text to my clipboard', 'turn on wifi', 'turn off my lights', 'extend my display', 'mirror my phone to the tv', 'send the meeting notes to everyone',
    'get the charger for my phone', 'put the dishes on my desk', 'drop the bass to my phone', 'remind me to send this to my phone at 5',
  ]) assert.equal(shareAsk(said), null, said);
});

test('which file, when it has a name or a kind', () => {
  const f = (name: string, at: number) => ({ name, path: `/d/${name}`, at });
  const files = [f('Budget 2026.xlsx', 5), f('budget notes.pdf', 9), f('Holiday.jpg', 3), f('Screenshot 2026-12-24 at 10.01.png', 8), f('Screenshot 2026-12-20 at 09.00.png', 2), f('.hidden.pdf', 99), f('movie.mp4.crdownload', 98), f('Resume Maya.pdf', 4), f('cv.docx', 6)];
  const one = (w: Exclude<FileSaid, { this: true }>) => { const r = chooseShared(w, files); return r && 'one' in r ? r.one.name : r && 'many' in r ? r.many.map((x) => x.name) : null; };
  assert.equal(one({ this: false, named: '', ends: ['pdf'], newest: true }), 'budget notes.pdf', 'the newest of its kind, never a hidden one'); assert.equal(one({ this: false, named: 'screenshot', ends: ['png', 'jpg', 'jpeg'], newest: true }), 'Screenshot 2026-12-24 at 10.01.png');
  assert.deepEqual(one({ this: false, named: 'budget', ends: [], newest: false }), ['budget notes.pdf', 'Budget 2026.xlsx'], 'two with that name: he asks'); assert.equal(one({ this: false, named: 'budget', ends: ['xlsx'], newest: false }), 'Budget 2026.xlsx');
  assert.equal(one({ this: false, named: 'holiday', ends: [], newest: false }), 'Holiday.jpg'); assert.equal(one({ this: false, named: 'resume', ends: ['pdf', 'docx'], newest: true }), 'cv.docx', 'a CV is a resume, and the newest is meant');
  assert.equal(one({ this: false, named: 'tax return', ends: ['pdf'], newest: false }), null); assert.equal(one({ this: false, named: '', ends: ['mp4'], newest: true }), null, 'a half-finished download is no file yet'); assert.equal(one({ this: false, named: '', ends: [], newest: true }), 'budget notes.pdf');
});

// The AirDrop sheet as its controls would be named: a round picture for each person or device, the name under it.
const sheet = (status = ''): ScreenElement[] => [
  el(1, 'text', 'AirDrop', 300, 20), el(2, 'image', 'Report.pdf', 300, 60), el(3, 'text', 'Report.pdf', 300, 130), el(4, 'button', 'iPhone 16 Pro Max', 100, 200), el(5, 'button', 'Maya', 220, 200), el(6, 'text', 'iPad', 230, 226, 60), el(7, 'button', 'Ravi’s MacBook Pro', 340, 200, 100),
  ...(status ? [el(8, 'text', status, 100, 226)] : []), el(9, 'button', 'Done', 500, 320), el(10, 'text', 'Select a device to share with', 250, 170, 200),
];
test('the devices AirDrop offers', () => {
  const t = airdropTargets(sheet(), 'Report.pdf');
  assert.deepEqual(t.map((x) => [x.name, x.kind, x.status]), [['iPhone 16 Pro Max', 'iphone', ''], ['Maya, iPad', 'ipad', ''], ['Ravi’s MacBook Pro', 'mac', '']]);
  assert.deepEqual(airdropTargets(sheet('Waiting…'), 'Report.pdf')[0], { el: sheet()[3]!, name: 'iPhone 16 Pro Max', kind: 'iphone', status: 'Waiting…' });
  assert.deepEqual(airdropTargets([el(1, 'text', 'AirDrop'), el(2, 'text', 'No People Found. There is no one nearby to share with.'), el(3, 'button', 'Done')]), []);
  // A name as plain words under a picture with no name of its own.
  assert.deepEqual(airdropTargets([el(1, 'image', '', 100, 200, 60), el(2, 'text', 'Sam’s iPhone', 90, 226)]).map((x) => x.name), ['Sam’s iPhone']);
  assert.equal(airdropOpen('osascript', 'AirDrop', []), true); assert.equal(airdropOpen('Finder', 'Documents', [el(1, 'text', 'AirDrop')]), true); assert.equal(airdropOpen('Safari', 'News', [el(1, 'text', 'Hello')]), false);
});
test('which device was meant', () => {
  const t = airdropTargets(sheet(), 'Report.pdf'), name = (said: string, list = t) => { const r = pickTarget(list, said); return r && 'one' in r ? r.one.name : r && 'many' in r ? r.many.map((x) => x.name) : null; };
  assert.equal(name('my phone'), 'iPhone 16 Pro Max'); assert.equal(name('my iphone'), 'iPhone 16 Pro Max'); assert.equal(name('my iPhone 16 Pro Max'), 'iPhone 16 Pro Max'); assert.equal(name('iphone 16 pro max'), 'iPhone 16 Pro Max');
  assert.equal(name('maya’s ipad'), 'Maya, iPad'); assert.equal(name('maya'), 'Maya, iPad'); assert.equal(name('my ipad'), 'Maya, iPad', 'the one iPad there is'); assert.equal(name('ravi’s macbook'), 'Ravi’s MacBook Pro'); assert.equal(name('my mac'), 'Ravi’s MacBook Pro');
  assert.equal(name('sam’s iphone'), 'iPhone 16 Pro Max', 'one iPhone and no Sam: the one iPhone, which the card then shows by its name'); assert.equal(name('sam'), null); assert.equal(name('my pixel'), null);
  const two = [...t, { ...t[0]!, name: 'iPhone 15', el: el(20, 'button', 'iPhone 15') }];
  assert.deepEqual(name('my phone', two), ['iPhone 16 Pro Max', 'iPhone 15'], 'two phones: he asks which'); assert.equal(name('my iphone 16 pro max', two), 'iPhone 16 Pro Max'); assert.equal(name('iphone 15', two), 'iPhone 15'); assert.deepEqual(name('my iphone', two), ['iPhone 16 Pro Max', 'iPhone 15']);
  assert.equal(name('my phone', []), null); assert.equal(name('my phone', [{ el: el(1, 'button', 'Sam'), name: 'Sam', kind: 'other', status: '' }]), 'Sam', 'the only one there, of no kind that shows');
  assert.equal(name('my phone', [{ el: el(1, 'button', 'Sam'), name: 'Sam', kind: 'other', status: '' }, { el: el(2, 'button', 'Maya'), name: 'Maya', kind: 'other', status: '' }]), null);
});
test('what the window says afterwards, and what he says', () => {
  assert.equal(sendState(sheet('Waiting…'), 'iPhone 16 Pro Max', 'Report.pdf'), 'waiting'); assert.equal(sendState(sheet('Sending…'), 'iPhone 16 Pro Max', 'Report.pdf'), 'sending'); assert.equal(sendState(sheet('Sent'), 'iPhone 16 Pro Max', 'Report.pdf'), 'sent');
  assert.equal(sendState(sheet('Declined'), 'iPhone 16 Pro Max', 'Report.pdf'), 'declined'); assert.equal(sendState(sheet('Failed'), 'iPhone 16 Pro Max', 'Report.pdf'), 'failed'); assert.equal(sendState(sheet(), 'iPhone 16 Pro Max', 'Report.pdf'), 'unknown'); assert.equal(sendState([], 'iPhone 16 Pro Max'), 'unknown');
  assert.equal(sentSays('sent', 'Report.pdf', 'iPhone 16 Pro Max'), '**Sent “Report.pdf” to iPhone 16 Pro Max.**'); assert.match(sentSays('waiting', 'Report.pdf', 'iPhone 16 Pro Max'), /It’s waiting for it to accept/); assert.match(sentSays('unknown', 'a.pdf', 'Maya'), /waiting for them to accept/);
  for (const s of ['waiting', 'sending', 'unknown', 'declined', 'failed'] as const) assert.doesNotMatch(sentSays(s, 'a.pdf', 'iPhone'), /\*\*Sent/, `${s} is never said as sent`);
  assert.deepEqual(shareCard('Report.pdf', 'iPhone 16 Pro Max'), { yes: 'Yes, send it', title: 'Send this file with AirDrop?', detail: 'To iPhone 16 Pro Max', preview: 'Report.pdf' });
});
test('AirDrop receiving in System Settings', () => {
  const page = [el(1, 'text', 'AirDrop & Handoff', 420, 20, 200), el(2, 'text', 'Allow Handoff between this Mac and your iCloud devices', 440, 100, 300), el(3, 'checkbox', '', 900, 98, 40, '1'), el(4, 'text', 'AirDrop', 440, 150), el(5, 'popup', '', 780, 148, 160, 'Contacts Only'), el(6, 'popup', 'AirPlay Receiver', 780, 200, 160, 'Current User')];
  assert.equal(receiveBox(page)?.id, 5); assert.equal(receiveIs(receiveBox(page)!, 'contacts'), true); assert.equal(receiveIs(receiveBox(page)!, 'everyone'), false);
  assert.equal(receiveBox([el(1, 'popup', 'AirDrop', 0, 0, 80, 'No One')])?.id, 1); assert.equal(receiveIs(el(1, 'popup', 'AirDrop', 0, 0, 80, 'No One'), 'off'), true); assert.equal(receiveBox([el(6, 'popup', 'AirPlay Receiver', 0, 0, 80, 'Current User')]), undefined);
  const open = [...page, el(10, 'menuitem', 'No One'), el(11, 'menuitem', 'Contacts Only'), el(12, 'menuitem', 'Everyone')];
  assert.equal(receiveChoice(open, 'off')?.id, 10); assert.equal(receiveChoice(open, 'contacts')?.id, 11); assert.equal(receiveChoice(open, 'everyone')?.id, 12); assert.equal(receiveChoice(page, 'everyone'), undefined);
  assert.equal(receiveChoice([el(1, 'menuitem', 'Everyone for 10 Minutes')], 'everyone')?.id, 1);
  for (const w of ['off', 'contacts', 'everyone'] as const) assert.doesNotMatch(receiveSays(w), /[—–]| - /);
});
test('the scripts: the sheet is the system’s own, and no path is ever part of a script', () => {
  assert.match(airdropScript, /NSSharingServiceNameSendViaAirDrop/); assert.match(airdropScript, /fileURLWithPath\(argv\[i\]\)/); assert.match(airdropScript, /canPerformWithItems/); assert.doesNotMatch(airdropScript, /Application\(|System Events|tell application/);
  assert.match(finderSelectionScript, /^tell application "Finder"/); assert.match(finderSelectionScript, /POSIX path of \(f as alias\)/);
});
test('the file in front, and whether Wi-Fi and Bluetooth are on', async () => {
  const { bluetoothIsOn, frontDocumentScript, pathOf, wifiIsOn, wifiPort } = await import('../../src/core/sharing.ts');
  assert.equal(pathOf('file:///Users/sam/Desktop/My%20Report.pdf'), '/Users/sam/Desktop/My Report.pdf'); assert.equal(pathOf('/Users/sam/a.txt\n'), '/Users/sam/a.txt'); assert.equal(pathOf('https://example.com/a.pdf'), ''); assert.equal(pathOf('missing value'), ''); assert.equal(pathOf('file://server/share/a.pdf'), '');
  assert.match(frontDocumentScript, /first process whose unix id is \(\(item 1 of argv\) as integer\)/); assert.match(frontDocumentScript, /attribute "AXDocument" of front window/);
  const ports = 'Hardware Port: Ethernet Adapter (en4)\nDevice: en4\nEthernet Address: aa\n\nHardware Port: Wi-Fi\nDevice: en0\nEthernet Address: bb\n';
  assert.equal(wifiPort(ports), 'en0'); assert.equal(wifiPort('Hardware Port: Thunderbolt Bridge\nDevice: bridge0\n'), '');
  assert.equal(wifiIsOn('Wi-Fi Power (en0): On\n'), true); assert.equal(wifiIsOn('Wi-Fi Power (en0): Off'), false); assert.equal(wifiIsOn('en9 is not a Wi-Fi interface.'), null);
  assert.equal(bluetoothIsOn('{"SPBluetoothDataType":[{"controller_properties":{"controller_state" : "attrib_on"}}]}'), true); assert.equal(bluetoothIsOn('{"controller_state":"attrib_off"}'), false); assert.equal(bluetoothIsOn('{}'), null);
});
