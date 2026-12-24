import test from 'node:test';
import assert from 'node:assert/strict';
import { arrangeName, displayAsk, displayTile, doneButton, mirrored, nightName, nightSwitch, otherMonitor, pageButton, resolutionRow, resolutions, switchOn, useAs, useAsChoice, usedAs, winKeep, winMainBox, winModeBox, winNight, winResolutionBox, winResolutionNow, winTile, type Monitor } from '../../src/core/displays.ts';
import type { ScreenElement } from '../../src/core/types.ts';

const el = (id: number, role: string, name: string, value = '', x = 500, y = id * 40, w = 200): ScreenElement => ({ id, role, name, value, rect: [x, y, w, 24], focused: false, enabled: true });

test('each its own picture', () => {
  for (const said of [
    'Extend my display', 'extend the screen', 'extend my screen to the second monitor', 'extend my desktop', 'extend my display to the TV', 'extend the displays', 'use the second screen as extended', 'use my monitor as an extended display',
    'use the external monitor as an extended display', 'set the display to extend', 'set my display to extended mode', 'adjust my screen to the extended display', 'connect the second screen as extended', 'stop mirroring', 'turn off mirroring',
    'turn off screen mirroring', 'stop mirroring my display', 'use the TV as a second screen', 'use my iPad as a second display', 'extended display', 'extend display mode', 'Hey Asku, can you extend my display please', 'change the display to extend',
    'put the screens in extend mode', 'extend my laptop to the monitor', 'make the second monitor an extended display', 'set up the external monitor as extended', 'extend my screen across both monitors', 'disable mirroring', 'switch my screen to extended',
    'extend my mac to the external display', 'use the other screen as an extension', 'extend this display', 'extend my monitors', 'set the screens to extended', 'extend the screen onto the projector', 'extend my desktop to the other monitor', 'adjust my display to extend',
    'use the projector as a separate screen', 'do one thing, extend my display', 'extend my display accordingly',
  ]) assert.deepEqual(displayAsk(said), { do: 'extend' }, said);
});
test('the same picture on both', () => {
  for (const said of [
    'Mirror my screen', 'mirror my display', 'mirror the display', 'duplicate my screen', 'duplicate the displays', 'clone my display', 'mirror my screen to the TV', 'mirror my laptop to the projector', 'mirror to the tv', 'mirror it on the projector',
    'turn on mirroring', 'turn on screen mirroring', 'start mirroring', 'show the same thing on both screens', 'show the same picture on both displays', 'set the display to mirror', 'set my screen to duplicate mode', 'use the second monitor as a mirror',
    'mirror my mac', 'mirror both screens', 'enable mirroring', 'put the display in mirroring mode', 'mirror my desktop', 'duplicate this display', 'mirror my screen on the external monitor', 'can you mirror my display', 'please mirror my screen now',
    'clone the screens', 'mirror this screen', 'copy my screen to the tv', 'use the tv as a mirrored display', 'switch my display to mirror', 'mirror my monitor', 'mirror my computer to the second screen', 'mirror the screen onto the big screen',
    'display the same thing on both screens', 'have the same picture on both monitors', 'change my screen to mirrored', 'duplicate my screen to the projector', 'mirror my pc',
  ]) assert.deepEqual(displayAsk(said), { do: 'mirror' }, said);
});
test('one only, which is the main one, and where they stand', () => {
  const cases: [string, object][] = [
    ['use only the external monitor', { do: 'only', which: 'external' }], ['second screen only', { do: 'only', which: 'external' }], ['PC screen only', { do: 'only', which: 'internal' }], ['use only my laptop screen', { do: 'only', which: 'internal' }],
    ['show only on the TV', { do: 'only', which: 'external' }], ['use just the built-in display', { do: 'only', which: 'internal' }], ['external monitor only', { do: 'only', which: 'external' }], ['display only on the projector', { do: 'only', which: 'external' }],
    ['make the external monitor the main display', { do: 'main', which: 'external' }], ['set the second screen as primary', { do: 'main', which: 'external' }], ['make my laptop the main display', { do: 'main', which: 'internal' }], ['use the monitor as my main display', { do: 'main', which: 'external' }],
    ['make the built-in display the primary screen', { do: 'main', which: 'internal' }], ['set the main display to the external monitor', { do: 'main', which: 'external' }], ['make the big screen my main screen', { do: 'main', which: 'external' }], ['change the primary display to my macbook', { do: 'main', which: 'internal' }],
    ['make the TV the main display', { do: 'main', which: 'external' }], ['set my laptop screen as the main display', { do: 'main', which: 'internal' }],
    ['arrange my screens side by side', { do: 'arrange', side: 'right' }], ['arrange my displays', { do: 'arrange' }], ['arrange the monitors next to each other', { do: 'arrange', side: 'right' }], ['arrange my screens vertically', { do: 'arrange', side: 'above' }],
    ['put the second screen on the left', { do: 'arrange', side: 'left' }], ['the monitor is on the right of my laptop', { do: 'arrange', side: 'right' }], ['move the external display to the left of my laptop', { do: 'arrange', side: 'left' }], ['put the monitor above my laptop screen', { do: 'arrange', side: 'above' }],
    ['rearrange my two monitors', { do: 'arrange' }], ['the external monitor is on the left', { do: 'arrange', side: 'left' }], ['place the tv on the right side', { do: 'arrange', side: 'right' }], ['set the second display below the laptop', { do: 'arrange', side: 'below' }],
  ];
  for (const [said, want] of cases) assert.deepEqual(displayAsk(said), want, said);
});
test('how sharp, and the warm light at night', () => {
  const cases: [string, object][] = [
    ['change the resolution to 1080p', { do: 'resolution', w: 1920, h: 1080, said: '1080p' }], ['set the resolution to 1920 by 1080', { do: 'resolution', w: 1920, h: 1080, said: '1920 × 1080' }], ['set display resolution to 4k', { do: 'resolution', w: 3840, h: 2160, said: '4k' }],
    ['change resolution to 2560x1440', { do: 'resolution', w: 2560, h: 1440, said: '2560 × 1440' }], ['make the resolution 1440p', { do: 'resolution', w: 2560, h: 1440, said: '1440p' }], ['set my screen resolution to 720p', { do: 'resolution', w: 1280, h: 720, said: '720p' }],
    ['switch the resolution to full hd', { do: 'resolution', w: 1920, h: 1080, said: 'full hd' }], ['change the resolution of the external monitor to 1080p', { do: 'resolution', w: 1920, h: 1080, said: '1080p' }], ['set resolution 1280 x 720', { do: 'resolution', w: 1280, h: 720, said: '1280 × 720' }],
    ['lower the resolution to 1080p', { do: 'resolution', w: 1920, h: 1080, said: '1080p' }], ['set the display to 1080p', { do: 'resolution', w: 1920, h: 1080, said: '1080p' }],
    ['turn on night shift', { do: 'night', on: true }], ['turn off night shift', { do: 'night', on: false }], ['turn on night light', { do: 'night', on: true }], ['night shift on', { do: 'night', on: true }], ['turn night shift off', { do: 'night', on: false }],
    ['enable night light', { do: 'night', on: true }], ['disable night shift', { do: 'night', on: false }], ['switch on the night light', { do: 'night', on: true }], ['turn on nightshift', { do: 'night', on: true }], ['night light off', { do: 'night', on: false }], ['turn the night light on', { do: 'night', on: true }],
  ];
  for (const [said, want] of cases) assert.deepEqual(displayAsk(said), want, said);
});
test('what is about something else', () => {
  for (const said of [
    'extend my trial', 'extend the deadline', 'extend the meeting by 30 minutes', 'mirror the image horizontally', 'mirror this photo', 'duplicate this file', 'duplicate the tab', 'clone the repo', 'clone this layer', 'copy my screen',
    'take a screenshot', 'share my screen', 'record my screen', 'lock the screen', 'turn off the screen', 'turn off the monitor', 'make the screen brighter', 'open display settings', 'what is my resolution', 'change the resolution of this photo to 1080p',
    'export the video in 4k', 'play it in 1080p', 'set youtube to 1080p', 'what is night shift', 'work the night shift', 'buy a night light', 'turn on the lights', 'turn on dark mode', 'arrange my desktop icons', 'arrange my files by date',
    'arrange a meeting with Sam', 'put the window on the left', 'move this window to the other screen', 'make the text the main heading', 'make Maya the main contact', 'use only the first page', 'second page only', 'connect my earphones', 'extend',
    'mirror', 'set the display brightness to 50', 'change my resolution for the new year', 'new year resolutions', 'make the main display', 'the monitor is broken', 'the tv is on', 'screen mirroring is not working', 'why is my display mirrored',
    'how do I extend my display', 'stop sharing my screen', 'set the timer to 1080 seconds', 'turn on night mode', 'send this to my phone', 'what’s on my calendar today',
  ]) assert.equal(displayAsk(said), null, said);
});

test('monitors as the app sees them', () => {
  const own: Monitor = { label: 'Built-in Retina Display', internal: true, bounds: { x: 0, y: 0, width: 1512, height: 982 } }, out: Monitor = { label: 'DELL U2720Q', internal: false, bounds: { x: 1512, y: 0, width: 2560, height: 1440 } };
  assert.equal(mirrored([own, out]), false); assert.equal(mirrored([own, { ...out, bounds: { ...out.bounds, x: 0 } }]), true); assert.equal(mirrored([own]), false);
  assert.equal(otherMonitor([own, out])?.label, 'DELL U2720Q'); assert.equal(otherMonitor([own]), null); assert.equal(otherMonitor([own, out, { ...out, label: 'LG' }]), null, 'two outside ones: he cannot know which');
});

// The Displays page of System Settings with a second display chosen, as its controls would be named.
const mac = (use: string): ScreenElement[] => [
  el(1, 'text', 'Displays', '', 420, 20), el(2, 'button', 'Built-in Retina Display', '', 520, 80, 120), el(3, 'button', 'DELL U2720Q', '', 660, 80, 120), el(4, 'button', 'Arrange…', '', 900, 150, 90),
  el(5, 'text', 'Use as', '', 440, 220, 80), el(6, 'popup', '', use, 760, 218, 220), el(7, 'text', 'Resolution', '', 440, 270, 80), el(8, 'popup', '', 'Default', 760, 268), el(9, 'text', 'Refresh rate', '', 440, 320), el(10, 'popup', '', '60 Hertz', 760, 318),
  el(11, 'button', 'Advanced…', '', 700, 420, 100), el(12, 'button', 'Night Shift…', '', 820, 420, 110), el(13, 'text', 'Wi-Fi', '', 40, 80, 100), el(14, 'text', 'Bluetooth', '', 40, 110, 100),
];
test('macOS: the "Use as" box and its list', () => {
  const page = mac('Extended display'); assert.equal(useAs(page)?.id, 6); assert.equal(usedAs(useAs(page)!), 'extend');
  assert.equal(usedAs(useAs(mac('Mirror for Built-in Retina Display'))!), 'mirror'); assert.equal(usedAs(useAs(mac('Main display'))!), 'main'); assert.equal(usedAs(el(1, 'popup', 'Use as', '')), '');
  // Named by itself, with no text beside it.
  assert.equal(useAs([el(1, 'popup', 'Use as:', 'Main display'), el(2, 'popup', 'Resolution', 'Default')])?.id, 1);
  // Found by what it says when nothing names it.
  assert.equal(useAs([el(1, 'popup', '', 'Default'), el(2, 'popup', '', 'Mirror for Built-in Retina Display')])?.id, 2);
  // One display: there is no such box, and the resolution box is never taken for it.
  assert.equal(useAs([el(1, 'text', 'Displays'), el(7, 'text', 'Resolution', '', 440, 270), el(8, 'popup', '', 'Default', 760, 268), el(12, 'button', 'Night Shift…')]), undefined);
  const open = [...page, el(20, 'menuitem', 'Main display', '', 760, 200), el(21, 'menuitem', 'Extended display', '', 760, 224), el(22, 'menuitem', 'Mirror for Built-in Retina Display', '', 760, 248)];
  assert.equal(useAsChoice(open, 'main')?.id, 20); assert.equal(useAsChoice(open, 'extend')?.id, 21); assert.equal(useAsChoice(open, 'mirror')?.id, 22); assert.equal(useAsChoice(page, 'mirror'), undefined, 'the closed box is not a line of its list');
  assert.equal(useAsChoice([...open.slice(0, -1), { ...open.at(-1)!, enabled: false }], 'mirror'), undefined);
});
test('macOS: a display by its name, and the buttons of the page', () => {
  const page = mac('Extended display');
  assert.equal(displayTile(page, 'DELL U2720Q')?.id, 3); assert.equal(displayTile(page, 'dell u2720q')?.id, 3); assert.equal(displayTile(page, 'Built-in Retina Display')?.id, 2); assert.equal(displayTile(page, 'LG HDR 4K'), undefined); assert.equal(displayTile(page, ''), undefined);
  assert.equal(displayTile([...page, el(30, 'button', 'DELL U2720Q (2)', '', 800, 80)], 'DELL U2720Q')?.id, 3, 'the exact name first');
  assert.equal(pageButton(page, arrangeName)?.id, 4); assert.equal(pageButton(page, nightName)?.id, 12); assert.equal(pageButton([el(1, 'button', 'Arrange...')], arrangeName)?.id, 1); assert.equal(pageButton([el(1, 'text', 'Arrange…')], arrangeName), undefined);
  assert.equal(pageButton([el(1, 'button', 'Night Shift is great')], nightName), undefined);
});
test('macOS: the Night Shift sheet', () => {
  const sheet = [el(1, 'text', 'Schedule', '', 440, 100), el(2, 'popup', '', 'Off', 760, 98), el(3, 'text', 'Turn on until tomorrow', '', 440, 150), el(4, 'checkbox', '', '0', 900, 148, 40), el(5, 'text', 'Color temperature', '', 440, 200), el(6, 'slider', '', '0.5', 700, 198), el(7, 'button', 'Done', '', 900, 300, 60)];
  assert.equal(nightSwitch(sheet)?.id, 4); assert.equal(switchOn(nightSwitch(sheet)!), false); assert.equal(doneButton(sheet)?.id, 7);
  assert.equal(nightSwitch([el(1, 'checkbox', 'Turn on until sunrise', '1')])?.id, 1); assert.equal(switchOn(el(1, 'checkbox', '', 'on')), true); assert.equal(nightSwitch([el(1, 'checkbox', 'Automatically adjust brightness', '1')]), undefined);
});

test('a resolution in a list, on either system', () => {
  const list = [el(1, 'popup', 'Display resolution', '2560 × 1440 (Recommended)'), el(2, 'menuitem', '2560 × 1440 (Recommended)'), el(3, 'menuitem', '1920 × 1080'), el(4, 'menuitem', '1280 × 720'), el(5, 'text', '1920 × 1080'), el(6, 'menuitem', '1920 × 1200')];
  assert.equal(resolutionRow(list, 1920, 1080)?.id, 3); assert.equal(resolutionRow(list, 2560, 1440)?.id, 2, 'never the closed box'); assert.equal(resolutionRow(list, 3840, 2160), undefined); assert.equal(resolutionRow([el(1, 'row', '1920 x 1080')], 1920, 1080)?.id, 1);
  assert.equal(resolutionRow([el(1, 'row', '11920 × 10800')], 1920, 1080), undefined); assert.deepEqual(resolutions(list), ['2560 × 1440', '1920 × 1080', '1280 × 720', '1920 × 1200']);
});
test('Windows: the Display page and Night light', () => {
  const page = [el(1, 'text', 'Display'), el(2, 'button', '1'), el(3, 'button', '2'), el(4, 'combobox', 'Multiple displays', 'Extend these displays'), el(5, 'checkbox', 'Make this my main display', 'off'), el(6, 'combobox', 'Scale', '150% (Recommended)'), el(7, 'combobox', 'Display resolution', '2560 × 1440 (Recommended)'), el(8, 'button', 'Advanced display')];
  assert.equal(winResolutionBox(page)?.id, 7); assert.equal(winResolutionNow(winResolutionBox(page)!), '2560 × 1440'); assert.equal(winMainBox(page)?.id, 5); assert.equal(winTile(page, 2)?.id, 3); assert.equal(winTile(page, 3), undefined); assert.equal(winModeBox(page)?.id, 4);
  assert.equal(winResolutionBox([el(1, 'button', 'Advanced display resolution')]), undefined); assert.equal(winKeep([el(1, 'button', 'Revert'), el(2, 'button', 'Keep changes')])?.id, 2); assert.equal(winKeep(page), undefined);
  assert.deepEqual(winNight([el(1, 'text', 'Night light'), el(2, 'button', 'Turn on now')]), { button: el(2, 'button', 'Turn on now'), on: false }); assert.equal(winNight([el(2, 'button', 'Turn off now')])?.on, true);
  assert.equal(winNight([el(3, 'button', 'Night light', 'on')])?.on, true); assert.equal(winNight(page), null);
});
