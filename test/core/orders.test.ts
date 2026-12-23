import assert from 'node:assert/strict';
import { test } from 'node:test';
import { against, siteName, touches } from '../../src/core/orders.ts';

test('what they said never to open stays closed', () => {
  const my = 'Keep emails short.\nNever open Facebook, Instagram or TikTok. Please don’t use Safari, use Brave. Do not touch my Photos app\nDon’t send without asking. never play Spotify when I am in a meeting';
  for (const n of ['Facebook', 'Instagram', 'tiktok', 'Safari', 'Photos']) assert.ok(against(my, n), n);
  for (const n of ['Brave Browser', 'Mail', 'YouTube', 'Spotify', 'Messages', '']) assert.equal(against(my, n), null, n);
  assert.equal(against('never open google chrome', 'Google Chrome'), 'never open google chrome'); assert.ok(against('Don’t use Photoshop', 'Adobe Photoshop 2027')); assert.ok(against('Never go to youtube', siteName('https://www.youtube.com/results?search_query=a'))); assert.ok(against('dont open google', 'google'));
  assert.equal(against('Use Chrome for work', 'Google Chrome'), null); assert.equal(against('Never write long emails in Outlook', 'Microsoft Outlook'), null); assert.equal(siteName('https://mail.google.com/mail'), 'gmail');
});
test('a wish about browsers is read before a page opens', () => {
  const url = [{ do: 'url' as const, url: 'https://www.youtube.com', name: 'YouTube' }];
  assert.ok(touches('Use Safari for websites', url)); assert.ok(!touches('Keep emails short', url)); assert.ok(!touches('', url)); assert.ok(touches('Open Notes on the left screen', [{ do: 'app', name: 'Notes' }]));
});
