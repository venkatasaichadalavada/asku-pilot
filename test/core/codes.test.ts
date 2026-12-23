import assert from 'node:assert/strict';
import { test } from 'node:test';
import { minutesOld, newestCode, withoutCode } from '../../src/core/codes.ts';

const now = new Date('2026-12-23T10:05:00');
test('finds the newest code and says who sent it', () => {
  assert.deepEqual(newestCode(['Maya, See you at 6, 10:04 AM', '262966, Your Amazon verification code is 481920. Do not share it with anyone., 10:03 AM', '32665, 123456 is your Example code, 9:58 AM'], now), { code: '481920', from: '262966', words: 'Your Amazon verification code is ••••••. Do not share it with anyone.' });
  for (const [t, c] of [['22000, G-583920 is your Google verification code., 10:05 AM', '583920'], ['Example, Your login code: 402-118, 2 minutes', '402118'], ['VM-TEST, OTP for your account login 0412 is 7731, Now', '7731'], ['Example, Use code 2026 to sign in, 10:01 AM', '2026']] as const) assert.equal((newestCode([t], now) as any)?.code, c, t);
});
test('old ones, other numbers and payments are left alone', () => {
  for (const t of ['262966, Your code is 481920, 9:40 AM', '262966, Your code is 481920, Yesterday', '262966, Your code is 481920, 12/20/26', 'Maya, call me at 4155550100, 10:04 AM', 'Shop, Use code SAVE20 for 20% off, 10:04 AM', 'Maya, the meeting is in 2026, 10:04 AM']) assert.equal(newestCode([t], now), null, t);
  for (const t of ['MYBANK, 482910 is the OTP for your transaction of Rs. 4,500, 10:04 AM', 'Bank, Code 112233 to approve your transfer, 10:04 AM', 'Bank, Your code 112233 for $20.00, 10:04 AM']) assert.equal(newestCode([t], now), 'money', t);
  assert.equal(minutesOld('a, 11:30 PM', now), null); assert.equal(minutesOld('a, 09:59', now), 6);
});
test('no model reads the code', () => {
  const s = JSON.stringify(withoutCode([{ role: 'textfield', name: 'Code', value: '481920' }, { role: 'text', name: 'You typed 481920' }, { role: 'textfield', name: 'Digit 1', value: '4' }, { role: 'text', name: '4', value: '4' }], '481920'));
  assert.doesNotMatch(s, /481920/); assert.match(s, /"Digit 1","value":"•"/);
});
