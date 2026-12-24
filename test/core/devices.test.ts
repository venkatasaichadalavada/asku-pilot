import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noticesAsk, deviceAsk, deviceNames, deviceRow, networkRow, isOn, mainSwitch, outputRow, connected, lineButton, winAsksKey, winButton, winDeviceNames, winDeviceRow, winDevices, winLineButton, winMore, winNetworkRow, winOnPage, winOutputBox, winOutputOpener, winOutputPick, winOutputs, winSwitch } from '../../src/core/devices.ts';
import type { ScreenElement } from '../../src/core/types.ts';

let n = 0;
const el = (role: string, text: string, x: number, y: number, value = ''): ScreenElement => ({ id: ++n, role, name: role === 'text' ? '' : text, value: role === 'text' ? text : value, rect: [x, y, 200, 18], focused: false, enabled: true });
// The Bluetooth page as System Settings gives it: a list of pages on the left, the switch, then name and state per device.
const blue = [el('button', 'Wi-Fi', 17, 161), el('button', 'Bluetooth', 17, 193), el('text', 'Bluetooth', 290, 80), el('checkbox', '', 660, 82, '1'),
  el('text', 'Maya’s AirPods Pro', 300, 250), el('text', 'Connected - 76%', 300, 270), el('text', 'Arctis GameBuds X', 300, 306), el('text', 'Not Connected', 300, 326),
  el('text', 'Magic Mouse', 300, 362), el('text', 'Not Connected', 300, 382), el('text', 'Maya’s AirPods Max', 300, 418), el('text', 'Not Connected', 300, 438), el('text', 'JBL Charge 5', 300, 474), el('text', 'Not Connected', 300, 494)];
const sound = [el('text', 'MacBook Pro Speakers', 300, 400), el('text', 'Built-in', 560, 400), el('text', 'Maya’s AirPods Pro', 300, 430), el('text', 'Bluetooth', 560, 430), el('text', 'Living room TV', 300, 460), el('text', 'AirPlay', 560, 460)];

test('what was asked', () => {
  assert.deepEqual(deviceAsk('Can you connect my earphones let the audio from my earphones'), { do: 'connect', name: 'earphones' });
  assert.deepEqual(deviceAsk('connect my AirPods Max'), { do: 'connect', name: 'airpods max' });
  assert.deepEqual(deviceAsk('turn off wifi'), { do: 'switch', what: 'wifi', on: false });
  assert.deepEqual(deviceAsk('Please turn the Bluetooth on'), { do: 'switch', what: 'bluetooth', on: true });
  assert.deepEqual(deviceAsk('disable bluetooth'), { do: 'switch', what: 'bluetooth', on: false });
  assert.deepEqual(deviceAsk('play the sound through the speakers'), { do: 'output', name: 'speakers' });
  assert.deepEqual(deviceAsk('switch audio to my headphones'), { do: 'output', name: 'headphones' });
  assert.deepEqual(deviceAsk('disconnect my airpods'), { do: 'disconnect', name: 'airpods' });
  assert.deepEqual(deviceAsk('Can you open Bluetooth settings and connect to Maya size magic mouse'), { do: 'connect', name: 'maya size magic mouse' });
  assert.deepEqual(deviceAsk('Can you open Bluetooth and connect'), { do: 'connect', name: '' });
  assert.deepEqual(deviceAsk('connect my magic keyboard'), { do: 'connect', name: 'magic keyboard' });
  assert.deepEqual(deviceAsk('connect to the Home wifi'), { do: 'network', name: 'home' });
  assert.deepEqual(deviceAsk('join the wifi network called Cafe Blue'), { do: 'network', name: 'cafe blue' });
  assert.deepEqual(deviceAsk('switch wifi to Office 5G'), { do: 'network', name: 'office 5g' });
  for (const t of ['connect to a different network', 'connect my phone', 'turn on the lights', 'open bluetooth settings', 'what is bluetooth', 'connect me with Maya', 'play some music', 'use the calculator']) assert.equal(deviceAsk(t), null, t);
});
test('the switch at the top of the page, not one in the list of pages', () => { const s = mainSwitch(blue)!; assert.equal(s.value, '1'); assert.equal(s.rect[0], 660); assert.ok(isOn(s)); assert.ok(isOn({ ...s, value: 'on' })); assert.ok(!isOn({ ...s, value: 'off' })); assert.equal(mainSwitch(blue.map((e) => (e.role === 'checkbox' ? { ...e, value: 'off' } : e)))!.value, 'off'); });
test('the device that is meant', () => {
  assert.match(deviceRow(blue, 'earphones')!.name.value, /AirPods Pro/);
  assert.ok(connected(deviceRow(blue, 'earphones')!));
  assert.match(deviceRow(blue, 'airpods max')!.name.value, /AirPods Max/);
  assert.match(deviceRow(blue, 'gamebuds')!.name.value, /GameBuds/);
  assert.match(deviceRow(blue, 'jbl speaker')!.name.value, /JBL/);
  assert.equal(deviceRow(blue, 'sony headphones'), null);
  assert.equal(deviceRow(blue, 'keyboard'), null);
  assert.match(deviceRow(blue, 'maya size magic mouse')!.name.value, /Magic Mouse/);
  assert.match(deviceRow(blue, 'magic mouse')!.name.value, /Magic Mouse/);
  assert.equal(deviceRow(blue, ''), null);
  assert.equal(deviceRow(blue, 'airpods'), null, 'two AirPods: he asks which');
  assert.equal(deviceNames(blue).length, 5);
});
test('the button on a line', () => { const r = deviceRow(blue, 'airpods max')!, b = el('button', 'Connect', 620, 424); assert.equal(lineButton([...blue, b], r, 'connect'), b); assert.equal(lineButton([...blue, el('button', 'Connect', 620, 300)], r, 'connect'), undefined); });
test('where the sound goes', () => {
  assert.match(outputRow(sound, 'earphones')!.value, /AirPods Pro/);
  assert.match(outputRow(sound, 'speakers')!.value, /MacBook Pro Speakers/);
  assert.match(outputRow(sound, 'the mac')!.value, /MacBook Pro Speakers/);
  assert.equal(outputRow(sound, 'sony headphones'), null);
});
test('a network by its name', () => { const wifi = [el('text', 'Home 5G', 300, 200), el('text', 'Cafe Blue Guest', 300, 240), el('text', 'Other Networks', 300, 170)]; assert.equal(networkRow(wifi, 'cafe blue')!.value, 'Cafe Blue Guest'); assert.equal(networkRow(wifi, 'office'), null); });
test('clearing notifications', () => { for (const t of ['clear all my notifications', 'Can you clear the notifications', 'dismiss all notifications please', 'clear notifications']) assert.ok(noticesAsk(t), t); for (const t of ['turn off notifications', 'open notification settings', 'clear my downloads', 'show my notifications']) assert.ok(!noticesAsk(t), t); });

// ---- Windows. There the words of a control are its name, a switch is a button that is "on" or "off", and a line in a list is a row.
const w = (role: string, name: string, x: number, y: number, value = '', wide = 200, high = 20): ScreenElement => ({ id: ++n, role, name, value, rect: [x, y, wide, high], focused: false, enabled: true });
// Windows 11, Bluetooth & devices > Devices: the pages on the left, a heading, the switch, then name above state with "More options" at the end of each line.
const eleven = [w('row', 'System', 10, 120), w('row', 'Bluetooth & devices', 10, 160), w('row', 'Network & internet', 10, 200), w('text', 'Bluetooth & devices', 340, 60), w('text', 'Devices', 560, 60),
  w('text', 'Bluetooth', 400, 130), w('text', 'Discoverable as “MAYA-PC”', 400, 150), w('button', 'Bluetooth', 1100, 132, 'on', 44),
  w('text', 'Audio', 340, 200), w('text', 'Maya’s Buds Pro', 400, 240), w('text', 'Connected voice, music', 400, 262), w('button', 'More options', 1110, 246, '', 32, 32),
  w('text', 'Arctis GameBuds X', 400, 310), w('text', 'Paired', 400, 332), w('button', 'Connect', 1010, 314, '', 80, 30), w('button', 'More options', 1110, 316, '', 32, 32),
  w('text', 'Input', 340, 390), w('text', 'Ravi’s Mouse', 400, 430), w('text', 'Not connected', 400, 452), w('button', 'More options', 1110, 436, '', 32, 32),
  w('text', 'JBL Charge 5', 400, 500), w('text', 'Paired', 400, 522), w('button', 'More options', 1110, 506, '', 32, 32), w('button', 'Show notifications to connect using Swift Pair', 1100, 600, 'on', 44)];
// Windows 10, Bluetooth & other devices: each device is one line that says its name and its state, and its buttons show under it once it is open.
const ten = [w('row', 'Bluetooth & other devices', 10, 160), w('row', 'Printers & scanners', 10, 200), w('text', 'Bluetooth & other devices', 340, 40), w('button', 'Add Bluetooth or other device', 340, 100, '', 300, 40),
  w('text', 'Bluetooth', 340, 170), w('button', 'Bluetooth', 340, 196, 'off', 44), w('text', 'Now discoverable as “MAYA-PC”', 340, 230),
  w('text', 'Mouse, keyboard, & pen', 340, 280), w('row', 'Ravi’s Mouse Connected', 340, 320, '', 420, 60), w('text', 'Audio', 340, 400),
  w('row', 'Maya’s Buds Pro, Paired', 340, 440, '', 420, 110), w('button', 'Connect', 540, 510, '', 100, 32), w('button', 'Remove device', 650, 510, '', 110, 32),
  w('row', 'Sam’s Soundbar Paired', 340, 560, '', 420, 60)];

test('Windows: the switch that is meant, on 10 and on 11', () => {
  assert.equal(winSwitch(eleven, 'bluetooth')!.rect[1], 132); assert.ok(isOn(winSwitch(eleven, 'bluetooth')!)); assert.ok(!isOn(winSwitch(ten, 'bluetooth')!)); assert.equal(winSwitch(eleven, 'wifi'), undefined);
  const wifi = [w('row', 'Network & internet', 10, 200), w('text', 'Wi-Fi', 340, 60), w('button', 'Use random hardware addresses', 1100, 300, 'on', 44), w('button', 'Wi-Fi', 1100, 130, 'off', 44)];
  assert.equal(winSwitch(wifi, 'wifi')!.value, 'off'); assert.equal(winSwitch(wifi, 'wifi')!.name, 'Wi-Fi');
  // A switch that has no name of its own takes the one on its line.
  assert.equal(winSwitch([w('text', 'WiFi', 340, 130), w('button', '', 1100, 128, 'on', 44), w('button', '', 1100, 300, 'off', 44)], 'wifi')!.value, 'on');
  // An ordinary button called Bluetooth is no switch.
  assert.equal(winSwitch([w('button', 'Bluetooth', 340, 130)], 'bluetooth'), undefined);
});
test('Windows: the page that Settings shows', () => {
  assert.ok(winOnPage(eleven, 'bluetooth')); assert.ok(winOnPage(ten, 'bluetooth')); assert.ok(!winOnPage(eleven, 'wifi')); assert.ok(!winOnPage(eleven, 'sound'));
  // The list of pages names Bluetooth on every page of Settings.
  assert.ok(!winOnPage([w('row', 'Bluetooth & devices', 10, 160), w('text', 'System', 340, 60), w('text', 'Display', 400, 130)], 'bluetooth'));
  assert.ok(winOnPage([w('text', 'System', 340, 60), w('text', 'Sound', 420, 60), w('text', 'Output', 340, 120)], 'sound')); assert.ok(winOnPage([w('text', 'Wi-Fi', 340, 60)], 'wifi'));
});
test('Windows: the devices and what they say', () => {
  assert.deepEqual(winDeviceNames(eleven), ['Maya’s Buds Pro', 'Arctis GameBuds X', 'Ravi’s Mouse', 'JBL Charge 5']);
  assert.deepEqual(winDeviceNames(ten), ['Ravi’s Mouse', 'Maya’s Buds Pro', 'Sam’s Soundbar']);
  assert.ok(connected(winDeviceRow(eleven, 'earphones')!)); assert.match(winDeviceRow(eleven, 'earphones')!.name.name, /Buds Pro/);
  assert.ok(!connected(winDeviceRow(eleven, 'gamebuds')!), 'paired is not connected'); assert.ok(!connected(winDeviceRow(eleven, 'mouse')!)); assert.ok(connected(winDeviceRow(ten, 'ravi mouse')!));
  assert.match(winDeviceRow(ten, 'maya size buds pro')!.name.name, /^Maya’s Buds Pro$/); assert.equal(winDeviceRow(ten, 'maya size buds pro')!.status, 'Paired');
  assert.match(winDeviceRow(ten, 'soundbar')!.name.name, /Soundbar$/); assert.equal(winDeviceRow(eleven, 'sony headphones'), null); assert.match(winDeviceRow(eleven, 'buds')!.name.name, /Buds Pro/, 'no name said: the connected ones first'); assert.equal(winDeviceRow([...eleven, w('text', 'JBL Flip 6', 400, 570), w('text', 'Paired', 400, 592)], 'jbl'), null, 'two JBLs: he asks which');
  // A line and the words inside it are one device, and a sentence is none.
  assert.equal(winDevices([...ten, w('text', 'Maya’s Buds Pro', 350, 450), w('text', 'Paired', 350, 472), w('text', 'Your phone stays connected to this PC', 340, 700)]).length, 3);
  assert.equal(winDevices([w('text', 'Not connected', 340, 100), w('text', 'Connected', 340, 122)]).length, 0);
});
test('Windows: the button of a device', () => {
  const buds = winDeviceRow(eleven, 'gamebuds')!, pro = winDeviceRow(eleven, 'buds pro')!;
  assert.equal(winLineButton(eleven, buds, 'connect')!.rect[1], 314); assert.equal(winLineButton(eleven, pro, 'connect'), undefined); assert.equal(winLineButton(eleven, pro, 'disconnect'), undefined);
  assert.equal(winMore(eleven, pro)!.rect[1], 246); assert.equal(winMore(eleven, winDeviceRow(eleven, 'jbl')!)!.rect[1], 506);
  // The list that More options opened.
  const open = [...eleven, w('menuitem', 'Disconnect', 1000, 280), w('menuitem', 'Remove device', 1000, 310)]; assert.equal(winLineButton(open, pro, 'disconnect')!.role, 'menuitem');
  // Windows 10: the buttons stand under the line that was opened, and belong to no other.
  assert.equal(winLineButton(ten, winDeviceRow(ten, 'buds pro')!, 'connect')!.rect[1], 510); assert.equal(winLineButton(ten, winDeviceRow(ten, 'mouse')!, 'connect'), undefined); assert.equal(winLineButton(ten, winDeviceRow(ten, 'soundbar')!, 'connect'), undefined);
  // Cards side by side, as on the first page of Windows 11: each button under its own card.
  const cards = [w('text', 'Maya’s Buds Pro', 340, 200, '', 180), w('text', 'Paired', 340, 222, '', 180), w('button', 'Connect', 340, 280, '', 180, 32), w('text', 'Ravi’s Mouse', 560, 200, '', 180), w('text', 'Not connected', 560, 222, '', 180), w('button', 'Connect', 560, 280, '', 180, 32)];
  assert.equal(winLineButton(cards, winDeviceRow(cards, 'mouse')!, 'connect')!.rect[0], 560); assert.equal(winLineButton(cards, winDeviceRow(cards, 'buds')!, 'connect')!.rect[0], 340);
});
test('Windows: a network in reach', () => {
  const list = [w('row', 'Home 5G, Secured', 900, 300), w('row', 'Home 5G Guest, Open', 900, 360), w('row', 'Cafe Blue, Secured', 900, 420), w('button', 'Wi-Fi', 900, 200, 'on'), w('text', 'Home 5G', 910, 304)];
  assert.equal(winNetworkRow(list, 'home 5g')!.name, 'Home 5G, Secured'); assert.equal(winNetworkRow(list, 'cafe blue')!.role, 'row'); assert.equal(winNetworkRow(list, 'office'), null); assert.equal(winNetworkRow(list, ''), null);
  assert.equal(winButton(list, 'connect'), undefined); assert.equal(winButton([...list, w('button', 'Connect', 1000, 340)], 'connect')!.rect[1], 340); assert.equal(winButton([w('button', 'Connect automatically', 0, 0)], 'connect'), undefined);
  assert.ok(winAsksKey([w('password', 'Enter the network security key', 900, 300)])); assert.ok(winAsksKey([w('textfield', 'Enter the network security key', 900, 300)])); assert.ok(!winAsksKey(list));
});
test('Windows: where the sound goes', () => {
  // Windows 11: round buttons under Output, and the microphones further down are left alone.
  const s11 = [w('text', 'Sound', 420, 60), w('text', 'Output', 340, 120), w('button', 'Choose where to play sound', 340, 150, '', 700, 60), w('radio', 'Speakers Realtek(R) Audio', 360, 220, 'on'), w('radio', 'Headphones Maya’s Buds Pro', 360, 280, 'off'), w('radio', 'LG TV HDMI', 360, 340, 'off'),
    w('slider', 'Volume', 600, 420, '40'), w('text', 'Input', 340, 500), w('radio', 'Headset Maya’s Buds Pro Hands-Free', 360, 600, 'off'), w('radio', 'Microphone Array', 360, 660, 'on')];
  const out = winOutputs(s11); assert.equal(out.length, 3); assert.ok(winOnPage(s11, 'sound')); assert.equal(winOutputOpener(s11)!.rect[1], 150);
  assert.match(winOutputPick(out, 'headphones')!.name, /Buds Pro/); assert.match(winOutputPick(out, 'earphones')!.name, /Buds Pro/); assert.match(winOutputPick(out, 'speakers')!.name, /^Speakers/); assert.match(winOutputPick(out, 'the laptop speakers')!.name, /^Speakers/);
  assert.match(winOutputPick(out, 'lg tv')!.name, /LG/); assert.match(winOutputPick(out, 'maya buds pro')!.name, /^Headphones/); assert.equal(winOutputPick(out, 'sony headphones'), null); assert.equal(winOutputPick(out, ''), null);
  // Two things for the ears: he does not guess.
  assert.equal(winOutputPick([...out, w('radio', 'Headphones Arctis GameBuds X', 360, 400, 'off')], 'headphones'), null);
  // Windows 10: one box for it, above the one for the microphone. What it offers shows once it is open.
  const s10 = [w('text', 'Sound', 340, 40), w('text', 'Output', 340, 100), w('text', 'Choose your output device', 340, 130), w('popup', 'Choose your output device', 340, 156, 'Speakers (Realtek(R) Audio)', 320, 32), w('slider', 'Master volume', 340, 260, '40'),
    w('text', 'Input', 340, 400), w('popup', 'Choose your input device', 340, 456, 'Microphone Array', 320, 32)];
  assert.equal(winOutputs(s10).length, 0); assert.equal(winOutputBox(s10)!.rect[1], 156); assert.equal(winOutputBox(s11), undefined); assert.ok(winOnPage(s10, 'sound'));
  const offered = [w('row', 'Speakers (Realtek(R) Audio)', 340, 190), w('row', 'Headphones (Maya’s Buds Pro Stereo)', 340, 222), w('row', 'Headset (Maya’s Buds Pro Hands-Free AG Audio)', 340, 254)];
  assert.match(winOutputPick(offered, 'earphones')!.name, /Stereo/); assert.match(winOutputPick(offered, 'buds pro')!.name, /Stereo/); assert.match(winOutputPick(offered, 'the computer')!.name, /^Speakers/);
});
