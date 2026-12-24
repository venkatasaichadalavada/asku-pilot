import { test } from 'node:test';
import assert from 'node:assert/strict';
import { count, money, readUsage, spent, type Usage } from '../../src/core/usage.ts';

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime(), e = (when: number, model: string, cost: number | null, input = 1000, output = 100) => ({ at: when, model, input, output, cost });
test('tasks add up by day and model, and the sums follow the calendar', () => {
  let u: Usage = {};
  for (const x of [e(at(2026, 12, 24), 'claude-haiku-5-5', 0.002), e(at(2026, 12, 24), 'claude-haiku-5-5', 0.003), e(at(2026, 12, 24), 'qwen3-vl-4b', 0), e(at(2026, 12, 20), 'claude-sonnet-5-6', 0.25), e(at(2026, 12, 2), 'claude-sonnet-5-6', 0.5), e(at(2026, 11, 30), 'claude-haiku-5-5', 0.01), e(at(2026, 12, 24), 'my-own-model', null), e(at(2026, 12, 24), 'no model needed', 0, 0, 0)]) u = count(u, x);
  const s = spent(u, new Date(2026, 11, 24, 18)), near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
  assert.equal(s.today.tasks, 5); near(s.today.cost, 0.005); assert.equal(s.today.unpriced, 1);
  near(s.week.cost, 0.255); near(s.month.cost, 0.755); near(s.last.cost, 0.01); assert.equal(s.all.tasks, 8);
  assert.equal(s.models[0]![0], 'claude-sonnet-5-6'); assert.equal(s.days.length, 14); assert.equal(s.days.at(-1)![0], '2026-12-24');
  near(s.pace, (0.755 / 24) * 31);
  assert.equal(s.byDay.length, 14); assert.deepEqual(s.byDay.at(-1)!.models.map(([m]) => m).sort(), ['claude-haiku-5-5', 'my-own-model', 'no model needed', 'qwen3-vl-4b']); assert.deepEqual(s.work, { input: 6000, output: 600 });
  assert.deepEqual(readUsage(JSON.parse(JSON.stringify(u))), u);
});
test('a broken file reads as nothing, and old days fall off', () => {
  assert.deepEqual(readUsage('x'), {}); assert.deepEqual(readUsage({ nonsense: 1, '2026-12-24': { m: { tasks: 'a', cost: -4 } } }), { '2026-12-24': { m: { tasks: 0, input: 0, output: 0, cost: 0, unpriced: 0 } } });
  let u: Usage = {}; for (let i = 0; i < 420; i++) u = count(u, e(at(2025, 1, 1) + i * 86_400_000, 'm', 0.01)); assert.equal(Object.keys(u).length, 400);
});
test('money reads as an estimate', () => { assert.deepEqual([0, 0.004, 0.043, 1.2, 250.4].map(money), ['$0', 'less than 1¢', 'about 4¢', 'about $1.20', 'about $250']); });
