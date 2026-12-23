import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newEntry, rowPlan } from '../../src/core/sheet.ts';

const cell = (name: string, value: string) => ({ role: 'cell' as const, name, value });
const sheet = [cell('A1', 'Name'), cell('B1', 'Phone'), cell('A2', 'Maya Ravi'), cell('B2', '555 0101')];
const plan = (t: string, s = sheet) => rowPlan(t, s)?.steps.map((x) => `${x.name}=${x.text}`).join(' ') ?? null;
test('each person in the row they were given', () => {
  assert.equal(plan('keep Maya in row 1 and Ravi in row 2'), 'A2=Maya A3=Ravi'); assert.equal(plan('No, I told you Maya in row one and Ravi in row two'), 'A2=Maya A3=Ravi'); assert.equal(plan('clear Maya Ravi from there, keep Maya in row 1 and Ravi in row 2'), 'A2=Maya A3=Ravi');
  assert.equal(plan('no, remove Ravi from there and put it in the third row'), 'A2=Maya A3=Ravi'); assert.equal(plan('No remove Ravi from there keep it in the third row'), 'A2=Maya A3=Ravi'); assert.equal(plan('move Ravi to row 5'), 'A2=Maya A5=Ravi'); assert.equal(plan('Ravi goes in the 4th row'), 'A2=Maya A4=Ravi');
  assert.equal(plan('keep Maya in row 1 and Ravi in row 2', [cell('A1', 'Maya Ravi')]), 'A1=Maya A2=Ravi'); assert.match(newEntry(sheet), /row 3 .*A3 is the name, B3 is the phone/); assert.equal(newEntry([]), '');
});
test('anything less clear is left to the model', () => {
  for (const t of ['add Leo in row 3', 'put Leo in row 3', 'keep Ravi phone 555 in row 3', 'make row 1 bold', 'put it in row 3', 'sort by name']) assert.equal(plan(t), null, t);
  assert.equal(plan('move Ravi to row 3', [...sheet, cell('A3', 'Leo')]), null); assert.equal(rowPlan('move Ravi to row 3', []), null);
});
