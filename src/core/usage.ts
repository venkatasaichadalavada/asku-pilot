/**
 * What the models were used for, added up by day and by model, so Settings can say roughly what a key has cost.
 * The logbook keeps only the last tasks. This tally keeps a line per day for a year, with numbers only and no words.
 */
import type { LogEntry } from './types.ts';

export interface Tally { tasks: number; input: number; output: number; /** Dollars. */ cost: number; /** Tasks whose model has no known price. */ unpriced: number; }
/** Day, as 2026-12-24 in their own time, then model. */
export type Usage = Record<string, Record<string, Tally>>;
type Entry = Pick<LogEntry, 'at' | 'model' | 'input' | 'output' | 'cost'>;

const day = (at: number) => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const none = (): Tally => ({ tasks: 0, input: 0, output: 0, cost: 0, unpriced: 0 });
const add = (t: Tally, o: Tally) => { t.tasks += o.tasks; t.input += o.input; t.output += o.output; t.cost += o.cost; t.unpriced += o.unpriced; return t; };
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);

/** One finished task goes onto its day. Days older than about a year fall off. */
export function count(usage: Usage, e: Entry): Usage {
  const k = day(e.at), model = (e.model || 'unknown').slice(0, 80), on = { ...(usage[k] ?? {}) };
  on[model] = add({ ...(on[model] ?? none()) }, { tasks: 1, input: num(e.input), output: num(e.output), cost: num(e.cost), unpriced: e.cost === null && model !== 'no model needed' ? 1 : 0 });
  const next: Usage = { ...usage, [k]: on }, days = Object.keys(next).sort();
  for (const old of days.slice(0, Math.max(0, days.length - 400))) delete next[old];
  return next;
}
/** A file read from disk, with anything that is not a number dropped. */
export function readUsage(raw: unknown): Usage {
  const u: Usage = {}; if (!raw || typeof raw !== 'object') return u;
  for (const [k, models] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !models || typeof models !== 'object') continue;
    for (const [m, t] of Object.entries(models as Record<string, any>)) if (t && typeof t === 'object') (u[k] ??= {})[m.slice(0, 80)] = { tasks: num(t.tasks), input: num(t.input), output: num(t.output), cost: num(t.cost), unpriced: num(t.unpriced) };
  }
  return u;
}

export interface Spent { today: Tally; week: Tally; month: Tally; last: Tally; all: Tally; /** This month, by model, most expensive first. */ models: [string, Tally][]; /** The last 14 days, oldest first. */ days: [string, number][]; /** This month at the pace so far. */ pace: number; /** The last 14 days, oldest first, each split by model. */ byDay: { day: string; models: [string, Tally][] }[]; /** Tokens that went through any model this month, for comparing prices. */ work: { input: number; output: number }; }
/** The sums the page shows. A week is the last 7 days, today included. */
export function spent(usage: Usage, now = new Date()): Spent {
  const today = day(now.getTime()), month = today.slice(0, 7), lastMonth = day(new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime()).slice(0, 7);
  const back = (n: number) => day(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n).getTime()), week = new Set(Array.from({ length: 7 }, (_, i) => back(i)));
  const s: Spent = { today: none(), week: none(), month: none(), last: none(), all: none(), models: [], days: [], pace: 0, byDay: [], work: { input: 0, output: 0 } }, by = new Map<string, Tally>();
  for (const [k, models] of Object.entries(usage)) for (const [m, t] of Object.entries(models)) {
    add(s.all, t); if (k === today) add(s.today, t); if (week.has(k)) add(s.week, t); if (k.startsWith(lastMonth)) add(s.last, t);
    if (k.startsWith(month)) { add(s.month, t); by.set(m, add(by.get(m) ?? none(), t)); }
  }
  s.models = [...by].sort((a, b) => b[1].cost - a[1].cost || b[1].tasks - a[1].tasks);
  s.days = Array.from({ length: 14 }, (_, i) => back(13 - i)).map((k) => [k, Object.values(usage[k] ?? {}).reduce((n, t) => n + t.cost, 0)]);
  s.byDay = Array.from({ length: 14 }, (_, i) => back(13 - i)).map((k) => ({ day: k, models: Object.entries(usage[k] ?? {}) }));
  for (const [, t] of s.models) { s.work.input += t.input; s.work.output += t.output; }
  const length = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(); s.pace = now.getDate() >= 3 ? (s.month.cost / now.getDate()) * length : 0;
  return s;
}
/** Money as people read it: "$0", "less than 1¢", "about 4¢", "about $1.20". */
export function money(dollars: number): string {
  if (dollars <= 0) return '$0'; if (dollars < 0.01) return 'less than 1¢'; if (dollars < 1) return `about ${Math.round(dollars * 100)}¢`;
  return `about $${dollars < 100 ? dollars.toFixed(2) : Math.round(dollars).toLocaleString('en-US')}`;
}
