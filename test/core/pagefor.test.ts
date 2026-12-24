import test from 'node:test';
import assert from 'node:assert/strict';
import { pageFor, pointsAtPage } from '../../src/core/proof.ts';

const el = (name: string, value = '') => ({ id: 0, role: 'text', name, value, rect: [0, 0, 10, 10] as [number, number, number, number], enabled: true });
test('a question about the page gets the lines with its words first', () => {
  const filler = Array.from({ length: 400 }, (_, i) => el(`A long line about cricket matches and seasons, number ${i}`));
  const look = { app: 'Browser', window: 'Ravi Varma', elements: [...filler, el('Born', 'Ravi Varma, 24 April 1973'), el('Height', '165 cm')] } as never;
  const text = pageFor('when was he born', look); assert.ok(text.indexOf('24 April 1973') > 0 && text.indexOf('24 April 1973') < 200, text.slice(0, 200));
  assert.ok(pageFor('how tall is he', look).length <= 6100);
});
test('which questions point at the page', () => {
  for (const t of ['when was he born', 'how much is this', 'what does it say about refunds', 'who wrote this article']) assert.ok(pointsAtPage(t), t);
  for (const t of ['what is the capital of Australia', 'translate good night into Telugu', 'what time is it in Hyderabad']) assert.ok(!pointsAtPage(t), t);
});
