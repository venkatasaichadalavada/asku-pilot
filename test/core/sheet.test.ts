import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bookOf, missing, newEntry, rowPlan } from '../../src/core/sheet.ts';

const cell = (name: string, value: string) => ({ role: 'cell' as const, name, value });
const sheet = [cell('A1', 'Name'), cell('B1', 'Phone'), cell('A2', 'Maya Ravi'), cell('B2', '555 0101')];
const plan = (t: string, s = sheet, before = '') => rowPlan(t, s, before)?.steps.flatMap((x) => { const m = /([A-Z]+)(\d+)/.exec(x.name!)!; return x.text!.split('\n').map((v, i) => `${m[1]}${Number(m[2]) + i}=${v}`); }).join(' ') ?? null;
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
test('nothing is written over cells that are out of sight', () => {
  const down = [cell('A40', 'Leo'), cell('A41', '')], heads = 'add headers name, phone';
  assert.equal(plan(heads, []), null); assert.equal(plan(heads, down), null); assert.equal(plan('move Leo to row 1', down), null); 
  const full = [cell('B1', ''), cell('A1', 'Name'), ...Array.from({ length: 11 }, (_, i) => cell(`A${i + 2}`, i ? 'Leo' : 'Ravi'))];
  assert.equal(newEntry(full), ''); assert.equal(plan('move Ravi to row 40', full), null); assert.match(newEntry([...full, cell('A13', '')]), /row 13/);
});
test('what was written is looked for where it was written', () => {
  const rows = [['Maya', '5'], ['Ravi', '6']];
  assert.equal(missing('A2', rows, [cell('A2', 'Maya'), cell('A3', 'Ravi')]), null); assert.equal(missing('A2', rows, [cell('A2', ''), cell('F9', 'Maya')]), 'Maya'); assert.equal(missing('Z2', [['1', 'Leo']], [cell('AA2', 'Leo')]), null);
  assert.equal(missing('A1', rows, []), null); assert.equal(missing('A1', [['12.5']], [cell('A1', '')]), null); assert.equal(missing('A1', rows, [cell('C9', 'x')]), 'Maya');
  // Far down or on a crowded page, the first ones are out of sight, and that is no mistake.
  assert.equal(missing('A1', [['Name'], ...Array.from({ length: 60 }, (_, i) => [String(i)])], [cell('A50', '49')]), null); assert.equal(missing('A1', rows, Array.from({ length: 220 }, (_, i) => cell(`C${i + 1}`, 'x'))), null);
});
test('a book keeps its name while it is edited and saved', () => {
  for (const w of ['Budget.xlsx', 'Budget — Edited', 'Budget.xlsx - Saved - Excel', ' Budget  -  Excel']) assert.equal(bookOf(w), 'budget', w); assert.notEqual(bookOf('Go To'), bookOf('Budget'));
});
test('rows are counted the way they were a moment ago', () => {
  const now = [cell('A1', 'Name'), cell('A2', 'Maya'), cell('A3', 'Ravi')]; assert.equal(plan('no, Ravi in row 4', now, 'add Maya in row 1 and Ravi in row 2'), 'A3= A5=Ravi'); assert.equal(plan('no, Ravi in row 4', now), 'A3= A4=Ravi');
});

test('people with their numbers, corrections and headers need no model', () => {
  const cell = (name: string, value: string) => ({ role: 'cell' as const, name, value }), heads = [cell('A1', 'Name'), cell('B1', 'Phone')], two = [...heads, cell('A2', 'Maya'), cell('B2', '0400123456'), cell('A3', 'Ravi'), cell('B3', '0400654321')];
  const p = (t: string, e: ReturnType<typeof cell>[], fresh = false) => { const s = rowPlan(t, e, '', fresh)?.steps[0] as { name: string; text: string } | undefined; return s ? `${s.name}|${s.text}` : null; };
  assert.equal(p('make headers name and phone', [], true), 'A1|Name\tPhone');
  assert.equal(p('put Maya 0400123456 and Ravi 0400654321 in two rows', heads), 'A2|Maya\t0400123456\nRavi\t0400654321');
  assert.equal(p('add Leo Chen phone 0400123499 email leo@example.com', [...two, cell('C1', 'Email')]), 'A4|Leo Chen\t0400123499\tleo@example.com');
  assert.equal(p('add names Ana Ruiz 0400111222', two), 'A4|Ana Ruiz\t0400111222'); assert.equal(p('write Maya 0400123456 and Ravi 0400654321', [], true), 'A1|Maya\t0400123456\nRavi\t0400654321');
  assert.equal(p('no, change the phone number of Ravi to 0400999999', two), 'B3|0400999999'); assert.equal(p("change Maya's phone to 0400111111", two), 'B2|0400111111');
  // A header row that is not the first one, as a model may have left it.
  assert.equal(p('no, change the phone number of Ravi to 0400999999', [cell('A2', 'name'), cell('B2', 'phone'), cell('A3', 'Ravi'), cell('B3', '0400654321')]), 'B3|0400999999');
  for (const t of ['add 0400123456', 'put the total in row 4', 'change the phone number of Zoe to 0400999999', 'delete Ravi', 'add Maya with email', 'what is the phone number of Ravi', 'change the design of the table to blue']) assert.equal(p(t, two), null, t);
});
