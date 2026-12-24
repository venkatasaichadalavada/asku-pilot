import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deviceAsk, deviceRow, isOn, mainSwitch, outputRow, connected, lineButton } from '../../src/core/devices.ts';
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
  for (const t of ['connect to the wifi', 'connect my phone', 'turn on the lights', 'open bluetooth settings', 'what is bluetooth', 'connect me with Maya', 'play some music', 'use the calculator']) assert.equal(deviceAsk(t), null, t);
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
});
test('the button on a line', () => { const r = deviceRow(blue, 'airpods max')!, b = el('button', 'Connect', 620, 424); assert.equal(lineButton([...blue, b], r, 'connect'), b); assert.equal(lineButton([...blue, el('button', 'Connect', 620, 300)], r, 'connect'), undefined); });
test('where the sound goes', () => {
  assert.match(outputRow(sound, 'earphones')!.value, /AirPods Pro/);
  assert.match(outputRow(sound, 'speakers')!.value, /MacBook Pro Speakers/);
  assert.match(outputRow(sound, 'the mac')!.value, /MacBook Pro Speakers/);
  assert.equal(outputRow(sound, 'sony headphones'), null);
});
