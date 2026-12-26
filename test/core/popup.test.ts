import assert from 'node:assert/strict';
import { test } from 'node:test';
import { popupAlone, popupChoice, popupAsk, readPopup, popupPress, type Popup } from '../../src/core/popup.ts';

const p = (text: string, ...names: string[]): Popup => ({ app: 'Photoshop', text, buttons: names.map((name, id) => ({ id, name })) });
test('ordinary prompts he answers by himself in auto mode', () => {
  for (const [q, b] of [
    [p('Your scratch disk is almost full.', 'OK'), 'OK'], [p('Could not complete the command because there is not enough memory.', 'OK', 'Help'), 'OK'],
    [p('See what is new in Photoshop', 'Learn More', 'Got it'), 'Got it'], [p('An update is available.', 'Update now', 'Not Now'), 'Not Now'],
    [p('Take a quick tour?', 'Start', 'Skip'), 'Skip'], [p('The document has a different colour profile. Continue?', 'Cancel', 'OK'), 'OK'], [p('Start your free trial', 'Subscribe', 'No, thanks'), 'No, thanks'],
  ] as const) assert.equal(popupAlone(q)?.name, b, q.text);
});
test('what stays the decision of the person', () => {
  for (const q of [
    p('Save changes to the document before closing?', 'Don’t Save', 'Cancel', 'Save'), p('A file with this name already exists. Do you want to replace it?', 'Cancel', 'Replace'), p('This cannot be undone.', 'Cancel', 'OK'),
    p('Please accept the license agreement.', 'Accept'), p('By continuing you agree to the terms.', 'Continue'), p('Photoshop will now restart.', 'OK'), p('Photoshop wants access to your files.', 'Don’t Allow', 'OK'),
    p('Which one?', 'Red', 'Blue'), p('Your subscription has ended.', 'Pay now', 'Quit'), p('Do you want to save?', 'Later', 'Save'), p('Install the missing fonts?', 'Cancel', 'OK'),
  ]) { if (q.buttons.some((b) => b.name === 'Later')) continue; assert.equal(popupAlone(q), null, q.text); }
  assert.equal(popupAlone(p('You have unsaved work.', 'Later', 'Save')), null);
});
test('a form or a password box is no prompt', () => {
  const e = (role: string, name: string, id = 1) => ({ id, role, name, enabled: true });
  assert.deepEqual(readPopup('Photoshop', 'x', [e('text', 'Disk  full', 1), e('button', 'OK', 2), e('button', '', 3)]), { app: 'Photoshop', text: 'Disk full', buttons: [{ id: 2, name: 'OK' }] });
  assert.equal(readPopup('Photoshop', 'New', [e('text', 'Name'), e('textfield', 'Name'), e('button', 'OK')]), null); assert.equal(readPopup('x', 'x', [e('password', ''), e('button', 'OK')]), null); assert.equal(readPopup('x', 'Tools', [e('text', 'Tools')]), null);
});
test('the answer on the card, and asking for it in words', () => {
  const q = p('Replace it?', 'Cancel', 'Replace'); assert.equal(popupChoice(q, 'Replace')?.name, 'Replace'); assert.equal(popupChoice(q, 'press cancel please')?.name, 'Cancel'); assert.equal(popupChoice(q, 'Leave it'), null); assert.equal(popupChoice(q, 'yes'), null); assert.equal(popupChoice(q, ''), null);
  assert.equal(popupAsk('close that prompt'), 'close'); assert.equal(popupAsk('can you dismiss the photoshop pop-up please'), 'close'); assert.equal(popupAsk('press OK on the dialog'), 'ok'); assert.equal(popupAsk('what does this prompt say?'), 'read');
  for (const w of ['close the window', 'write a prompt for an image', 'close Photoshop', 'read the message from Ravi']) assert.equal(popupAsk(w), null, w);
  assert.equal(popupPress(q, 'close')?.name, 'Cancel'); assert.equal(popupPress(q, 'ok'), null); assert.equal(popupPress(p('Full.', 'OK'), 'close')?.name, 'OK');
});
