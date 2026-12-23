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
test('headers and first names go into an empty sheet without a model', () => {
  const empty = [cell('A1', ''), cell('B1', '')], heads = 'Name\tPhone number\tEmail address';
  assert.equal(plan('keep headers like name phone number email address', empty), `A1=${heads}`); assert.equal(plan('Add headers: name, phone number and email address.', empty), `A1=${heads}`); assert.equal(plan('put headings name, shoe size, city', empty), 'A1=Name\tShoe size\tCity');
  assert.equal(plan('keep headers like name and make it blue please now', empty), null); assert.equal(plan('keep headers like name phone', sheet), null);
  assert.equal(plan('add Maya in row 1 and Ravi in row 2', empty), 'A1=Maya A2=Ravi'); assert.equal(plan('add Maya in row 1 and Ravi in row 2', [cell('A1', 'Name'), cell('B1', 'Phone')]), 'A2=Maya A3=Ravi'); assert.equal(plan('add Maya in row 1', []), null);
});
