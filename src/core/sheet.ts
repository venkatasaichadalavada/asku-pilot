import type { ScreenElement, Step } from './types.ts';

/** What small models get wrong in a sheet, worked out here instead: who goes in which row, and which row is free. */
type Cell = Pick<ScreenElement, 'role' | 'name' | 'value'>;
export const inSheet = (app: string, window: string) => /\bexcel\b|google sheets/i.test(`${app} ${window}`);
const at = (list: Cell[]) => list.filter((e) => e.role === 'cell' && e.value?.trim()).flatMap((e) => { const m = /^\$?([A-Z]{1,2})\$?(\d{1,6})$/.exec(e.name.trim()); return m ? [{ column: m[1]!, row: Number(m[2]), value: e.value.trim() }] : []; });
const header = (v: string) => /^(?:(?:full |first |last )?names?|phone(?: numbers?)?|mobile|e-?mail(?: address(?:es)?)?|address|dates?|item|price|amount|total|city|age|no\.?|id|qty|quantity)$/i.test(v);
const count = ['zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];

/** "Keep Maya in row 1 and Ravi in row 2", as cells to write. Null when it is not clearly that. */
export function rowPlan(task: string, elements: Cell[]): { steps: Step[]; reply: string } | null {
  const cells = at(elements); if (!cells.length) return null;
  const row = '(?:(?:the )?row (?:number )?(\\d{1,3}|one|two|three|four|five)|the (\\w+?)(?:st|nd|rd|th)? row)', digits = ['zero', 'one', 'two', 'three', 'four', 'five'];
  const asks: { who: string; row: number }[] = [];
  for (const m of task.matchAll(new RegExp(`\\b(\\p{Lu}[\\p{L}'’-]+|it|him|her|them)\\b (?:from (?:there|here|it|that)(?: and|,)? (?:and )?(?:keep|put|move|place) (?:it|him|her) )?(?:goes |should be |must be |is )?(?:in|on|to|into|at) ${row}`, 'gu'))) {
    const w = (m[2] ?? m[3] ?? '').toLowerCase(), n = Number(w) || digits.indexOf(w) > 0 && digits.indexOf(w) || count.findIndex((c) => c === w || c === `${w}th` || c === `${w}st` || c === `${w}nd` || c === `${w}rd`);
    if (!n || n < 1) return null;
    let who = m[1]!;
    // "Remove Ravi from there and put it in the third row"
    if (/^(?:it|him|her|them)$/i.test(who)) { const names = (task.slice(0, m.index).match(/\p{Lu}[\p{L}'’-]+/gu) ?? []).filter((x) => cells.some((c) => c.value.split(/\s+/).includes(x))); if (names.length !== 1) return null; who = names[0]!; }
    asks.push({ who, row: n });
  }
  if (!asks.length || new Set(asks.map((a) => a.row)).size < asks.length || /\b(?:phone|mobile|email|e-mail|column|add|new|price|\d{5,})\b/i.test(task)) return null;
  const from = asks.map((a) => cells.find((c) => c.value.split(/\s+/).includes(a.who))), column = from.find(Boolean)?.column; if (!column || from.some((c) => c && c.column !== column)) return null;
  // Under headers, their "row 1" is the first row below.
  const top = cells.find((c) => c.column === column && c.row === 1), down = top && header(top.value) && asks.some((a) => a.row === 1) ? 1 : 0, put = new Map<number, string>();
  for (const c of new Set(from.filter((c) => !!c))) put.set(c.row, c.value.split(/\s+/).filter((w) => !asks.some((a) => a.who === w)).join(' '));
  for (const a of asks) { const r = a.row + down; if (r === 1 && top && header(top.value)) return null; const there = cells.find((c) => c.column === column && c.row === r); if (there && !from.includes(there)) return null; put.set(r, [put.get(r), a.who].filter(Boolean).join(' ')); }
  const name = asks.map((a) => `${a.who} in row ${a.row}`);
  return { steps: [...put].map(([r, text]) => ({ do: 'cells' as const, name: `${column}${r}`, text })), reply: `**${name.length > 1 ? `${name.slice(0, -1).join(', ')} and ${name.at(-1)}` : name[0]}${down ? ', under the headers' : ''}.**` };
}
/** Where a new entry goes: the first free row, and which column holds what. */
export function newEntry(elements: Cell[]): string {
  const cells = at(elements), row = Math.max(0, ...cells.map((c) => c.row)) + 1, heads = cells.filter((c) => c.row === 1);
  return row < 2 ? '' : ` A new entry goes in row ${row}${heads.length > 1 ? ` as one line with \\t between the values: ${heads.map((h) => `${h.column}${row} is the ${h.value.toLowerCase()}`).join(', ')}` : ''}.`;
}
