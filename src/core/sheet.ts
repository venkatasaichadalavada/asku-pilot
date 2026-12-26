import type { ScreenElement, Step } from './types.ts';

/** What small models get wrong in a sheet, worked out here instead: who goes in which row, and which row is free. */
type Cell = Pick<ScreenElement, 'role' | 'name' | 'value'>;
export const inSheet = (app: string, window: string) => /\bexcel\b|google sheets/i.test(`${app} ${window}`);
const at = (list: Cell[]) => list.filter((e) => e.role === 'cell' && e.value?.trim()).flatMap((e) => { const m = /^\$?([A-Z]{1,2})\$?(\d{1,6})$/.exec(e.name.trim()); return m ? [{ column: m[1]!, row: Number(m[2]), value: e.value.trim() }] : []; });
const place = (name: string) => { const m = /^\$?([A-Z]{1,3})\$?(\d{1,7})$/.exec(name.trim()); return m ? { column: m[1]!, row: Number(m[2]) } : null; };
/** The cells on the screen, also empty ones where the program names those. */
const named = (list: Cell[]) => list.flatMap((e) => { const p = e.role === 'cell' ? place(e.name) : null; return p ? [{ ...p, blank: !e.value?.trim() }] : []; });
/** Scrolled down, the first row is out of sight and may well hold something. */
const topHidden = (list: Cell[]) => { const all = named(list); return all.length > 0 && !all.some((c) => c.row === 1); };
/** The last row on the screen when the list goes on to the bottom of it, so the rows below may be full too. Only known where empty cells are named. */
const goesOn = (list: Cell[]) => { const all = named(list), last = Math.max(0, ...all.map((c) => c.row)); return last > 8 && all.some((c) => c.blank) && all.some((c) => c.row === last && !c.blank) ? last : Infinity; };
/** The book's own name, without "Edited", "Saved" or "Excel" after it. */
export const bookOf = (window: string) => window.trim().split(/\s+[-–—•]\s+/)[0]!.replace(/\.xl\w+$/i, '').toLowerCase();
/** A written word the sheet does not show, or null when it is there or can't be told: far down, or on a page too full to read whole. */
export function missing(first: string, rows: string[][], seen: Cell[]): string | null {
  const from = place(first.split(':')[0]!.toUpperCase()), cells = seen.filter((e) => e.role === 'cell'); if (!from || !cells.length) return null;
  const number = (c: string) => [...c].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0), spot = (c: string, r: number) => `${number(c)}:${r}`;
  const at = new Map(cells.flatMap((e) => { const p = place(e.name); return p ? [[spot(p.column, p.row), e] as const] : []; })), has = (e: Cell, v: string) => !!e.value?.toLowerCase().includes(v.toLowerCase().slice(0, 60));
  const words = rows.flatMap((r, y) => r.flatMap((v, x) => (/^[\p{L} ]{2,}$/u.test(v.trim()) ? [{ v: v.trim(), y, cell: at.get(`${number(from.column) + x}:${from.row + y}`) }] : []))); if (!words.length) return null;
  if (words.some((w) => w.cell ? has(w.cell, w.v) : cells.some((e) => has(e, w.v)))) return null;
  return words.find((w) => w.cell)?.v ?? (seen.length < 200 && rows.length - words.at(-1)!.y < 10 ? words[0]!.v : null);
}
const header = (v: string) => /^(?:(?:full |first |last )?names?|phone(?: numbers?)?|mobile|e-?mail(?: address(?:es)?)?|address|dates?|item|price|amount|total|city|age|no\.?|id|qty|quantity)$/i.test(v);
const count = ['zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];

type Plan = { steps: Step[]; reply: string };
const kindOf = (h: string) => (/phone|mobile|contact|number/i.test(h) ? 'phone' : /mail/i.test(h) ? 'email' : /name/i.test(h) ? 'name' : h.toLowerCase());
/** The row with the headers, and which column holds what. */
function headsOf(cells: ReturnType<typeof at>) { for (const r of [1, 2, 3]) { const all = cells.filter((c) => c.row === r && header(c.value)); if (all.length > 1) return { row: r, of: new Map(all.map((c) => [kindOf(c.value), c.column])) }; } return null; }
/** "Put Maya 0400123456 and Ravi 0400654321 in two rows": people with their numbers, each on a row of their own. */
function people(task: string, elements: Cell[], cells: ReturnType<typeof at>, fresh: boolean): Plan | null {
  if (!/^\W*(?:(?:please|can you|could you|now|also|ok|and|no|wrong|then|just)[, ]+)*(?:put|add|write|enter|type|insert|keep|fill in|name)\b/i.test(task) || /\b(?:row (?:number )?\d|column|cell|change|replace|instead)\b/i.test(task)) return null;
  const word = "[\\p{L}][\\p{L}'’.-]*", found = [...task.replace(/\b(?:put|add|write|enter|type|insert|keep|fill in|names?|please|now|also|contacts?|people|persons?|and|then|no|wrong|just|can you|could you)\b|,/gi, ' ; ').matchAll(new RegExp(`(${word}(?: ${word}){0,2}?)[ ;]+(?:(?:(?:with|has|his|her|their|is|phone|mobile|number|the)[ ;]+)*(\\+?\\d[\\d -]{5,}\\d)(?:[ ;]+(?:(?:with|his|her|e-?mail|id|address|is)[ ;]+)*([\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+))?|(?:(?:with|his|her|e-?mail|id|address|is)[ ;]+)*([\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+))`, 'giu'))].map((m) => [m[0], m[1]!, m[2], m[3] ?? m[4]] as const);
  const numbers = task.match(/\+?\d[\d -]{5,}\d/g) ?? [], addresses = task.match(/\S+@\S+/g) ?? [];
  // Everything they gave has to have found its person.
  if (!found.length || found.filter((m) => m[2]).length !== numbers.length || found.filter((m) => m[3]).length !== addresses.length) return null;
  const rest = (task.match(/\p{Lu}[\p{L}'’-]+/gu) ?? []).filter((w) => !found.some((m) => m[1]!.includes(w)) && !/^(?:Put|Add|Write|Enter|Type|Insert|Keep|Fill|Name|Excel|Can|Could|Please|Now|Also|No|Phone|Email|And|Then)$/.test(w)); if (rest.length) return null;
  const heads = headsOf(cells), of = heads?.of ?? (cells.length || !fresh && !elements.some((e) => e.role === 'cell') ? null : new Map([['name', 'A'], ['phone', 'B'], ['email', 'C']])); if (!of) return null;
  const need = ['name', ...(numbers.length ? ['phone'] : []), ...(addresses.length ? ['email'] : [])]; if (need.some((n) => !of.has(n))) return null;
  const first = Math.max(heads?.row ?? 0, ...cells.map((c) => c.row)) + 1; if (first + found.length - 1 > goesOn(elements)) return null;
  // One block from the first of these columns to the last. A column in between that is not theirs would be cleared, so then the model does it.
  const cols = need.map((n) => of.get(n)!.charCodeAt(0)), a = Math.min(...cols), z = Math.max(...cols); if (need.some((n) => of.get(n)!.length > 1)) return null;
  const lines = found.map((m) => Array.from({ length: z - a + 1 }, (_, i) => { const n = need[cols.indexOf(a + i)]; return n === 'name' ? m[1]!.trim() : n === 'phone' ? (m[2] ?? '').trim() : n === 'email' ? m[3] ?? '' : ''; }).join('\t'));
  return { steps: [{ do: 'cells', name: `${String.fromCharCode(a)}${first}`, text: lines.join('\n') }], reply: `**Added ${found.map((m) => m[1]!.trim()).join(' and ')}**, ${found.length > 1 ? `rows ${first} to ${first + found.length - 1}` : `row ${first}`}.` };
}
/** "Add Leo Chen 0400123456 Sydney" under Name, Phone, City: a name, a number and one thing more fall into place by themselves. */
function entry(task: string, elements: Cell[], cells: ReturnType<typeof at>): Plan | null {
  const heads = headsOf(cells), m = /^\W*(?:(?:please|can you|could you|now|also|ok|okay|and|then|just)[, ]+)*(?:(?:(?:put|add|write|enter|type|insert)(?: in)?|(?:and )?(?:one more|another one|next)(?: is)?)[:, ]+)(?:(?:one more|another|a new row|a row)[:, ]+)?(.+?)[.!]*$/i.exec(task.trim()); if (!heads || !m) return null;
  if (/\b(?:row|column|cell|change|replace|instead|below|above|formula|sum|total of)\b|\n/i.test(m[1]!)) return null;
  const all = cells.filter((c) => c.row === heads.row && c.value.trim()), wants = all.map((c) => ({ column: c.column, kind: kindOf(c.value) })); if (wants.length !== heads.of.size || wants.length < 2 || wants.some((w) => w.column.length > 1) || wants[0]!.kind !== 'name') return null;
  let rest = ` ${m[1]!.replace(/,/g, ' ')} `; const put = new Map<string, string>(), take = (kind: string, re: RegExp) => { const f = wants.some((w) => w.kind === kind) ? re.exec(rest) : null; if (f) { put.set(kind, f[1]!.trim()); rest = `${rest.slice(0, f.index)} | ${rest.slice(f.index + f[0].length)}`; } };
  take('email', /(?: (?:with|and|e-?mail|address|is))* (\S+@\S+\.\w+)(?= )/i); take('phone', /(?: (?:with|and|his|her|the|phone|mobile|number|is))* (\+?\d[\d -]{5,}\d)(?= )/i); take('age', /(?: (?:who is|who's|aged?|is))* (\d{1,3})(?: years old| years)?(?= )/i);
  // What is left before the first value is the name, and after it one place for one more column.
  const left = rest.split('|').map((x) => x.replace(/\b(?:from|in|lives in|living in|who|city|name|is|and|with)\b/gi, ' ').replace(/\s+/g, ' ').trim()), open = wants.filter((w) => w.kind !== 'name' && !put.has(w.kind)), more = left.slice(1).filter(Boolean);
  if (!put.size || !left[0] || !/^[\p{L}'’. -]{2,40}$/u.test(left[0]) || left[0].split(' ').length > 3 || more.length !== open.length || more.length > 1 || more.some((x) => !/^[\p{L}'’. -]{2,40}$/u.test(x))) return null;
  put.set('name', left[0]); if (more.length) put.set(open[0]!.kind, more[0]!);
  const row = Math.max(heads.row, ...cells.map((c) => c.row)) + 1, codes = wants.map((w) => w.column.charCodeAt(0)); if (row > goesOn(elements) || Math.max(...codes) - Math.min(...codes) !== codes.length - 1) return null;
  return { steps: [{ do: 'cells', name: `${wants[0]!.column}${row}`, text: wants.map((w) => put.get(w.kind) ?? '').join('\t') }], reply: `**Added ${left[0]}**, row ${row}.` };
}
/** "Add milk 60 2", "and bread 45 1" under Item, Price, Quantity: one name, then a number for each of the other columns, in their order. */
function line(task: string, elements: Cell[], cells: ReturnType<typeof at>): Plan | null {
  const heads = headsOf(cells), m = /^\W*(?:(?:please|can you|could you|now|ok|okay|just)[, ]+)*(?:(?:and|also|then|next)[, ]+(?:(?:add|put|write|enter|type|insert) )?|(?:add|put|write|enter|type|insert) )(?:(?:one more|another|a new row|a row)[:, ]+)?(\p{L}[\p{L}'’ -]{1,40}?)[, ]+((?:(?:for|at|and|of)? ?[$₹€£]?\d+(?:[.,]\d+)?(?: (?:rupees|dollars|euros|pounds|rs))?[, ]*)+)[.!]*$/iu.exec(task.trim()); if (!heads || !m) return null;
  const wants = cells.filter((c) => c.row === heads.row && c.value.trim()), numbers = m[2]!.match(/\d+(?:[.,]\d+)?/g)!; if (wants.length !== heads.of.size || wants.length !== numbers.length + 1 || wants.length < 2 || wants.some((w, i) => w.column.length > 1 || (i > 0 && !/price|amount|total|cost|quantity|qty|age|no\.?$/i.test(w.value)))) return null;
  if (/\b(?:row|column|cell|to|in|by|with|line|from|below|above)\b/i.test(m[1]!) || wants.at(-1)!.column.charCodeAt(0) - wants[0]!.column.charCodeAt(0) !== wants.length - 1) return null;
  const row = Math.max(heads.row, ...cells.map((c) => c.row)) + 1, name = m[1]!.trim().replace(/^\p{L}/u, (c) => c.toUpperCase()); if (row > goesOn(elements)) return null;
  return { steps: [{ do: 'cells', name: `${wants[0]!.column}${row}`, text: [name, ...numbers].join('\t') }], reply: `**Added ${name}**, row ${row}.` };
}
/** A sheet copied as text, as cells from A1 on. */
export const copiedCells = (text: string): Cell[] => text.replace(/\r/g, '').split('\n').slice(0, 2000).flatMap((r, y) => r.split('\t').slice(0, 26).flatMap((v, x) => (v.trim() ? [{ role: 'cell' as const, name: `${String.fromCharCode(65 + x)}${y + 1}`, value: v.trim() }] : [])));
/** Words that need to know what is in the sheet: a new entry, or a question. */
export const addsRow = (task: string) => /^\W*(?:(?:please|can you|could you|now|also|ok|okay|and|then|just|next)[, ]+)*(?:add|put|write|enter|type|insert|one more|another)\b/i.test(task) || /^\W*(?:and|also|next)\b.*\d/i.test(task);
/** "Change the phone number of Ravi to 0400999999": the cell where his row meets that column. */
function change(task: string, cells: ReturnType<typeof at>): Plan | null {
  const m = /\b(?:change|update|correct|set|make|fix|replace|edit) (?:the )?(.+?) (?:of|for) (.+?) (?:to|as|with|into) (.+?)[.!]*$/i.exec(task.trim()) ?? /\b(?:change|update|correct|set|make|fix|edit) ()(.+?)(?:['’]s) (.+?) (?:to|as|into) (.+?)[.!]*$/i.exec(task.trim()); if (!m) return null;
  const [what, who, value] = m.length === 5 ? [m[3]!, m[2]!, m[4]!] : [m[1]!, m[2]!, m[3]!], heads = headsOf(cells); if (!heads || /\b(?:and|then)\b/i.test(value)) return null;
  const column = heads.of.get(kindOf(what)) , rows = cells.filter((c) => c.row > heads.row && c.value.toLowerCase().split(/\s+/).join(' ').includes(who.toLowerCase().trim())), row = new Set(rows.map((c) => c.row)); if (!column || row.size !== 1) return null;
  const r = [...row][0]!; return { steps: [{ do: 'cells', name: `${column}${r}`, text: value.trim() }], reply: `**${who.trim()}’s ${what.trim().toLowerCase()} is now ${value.trim()}**, in ${column}${r}.` };
}
/** "Keep Maya in row 1 and Ravi in row 2", as cells to write. Null when it is not clearly that. `fresh`: a new book that nobody named yet. */
export function rowPlan(task: string, elements: Cell[], before = '', fresh = false): Plan | null {
  if (fresh && !elements.some((e) => e.role === 'cell')) return headPlan(task, []) ?? people(task, elements, [], true);
  // Headers in the second row, because the first was left empty, are headers too.
  const top3 = at(elements); if (headsOf(top3)) { const it = change(task, top3) ?? people(task, elements, top3, fresh) ?? entry(task, elements, top3) ?? line(task, elements, top3); if (it) return it; }
  // Where no cell can be read, as in Google Sheets, or the top is out of sight, a plan could write over something.
  if (!elements.some((e) => e.role === 'cell') || topHidden(elements)) return null;
  const cells = at(elements), quick = headPlan(task, cells) ?? change(task, cells) ?? people(task, elements, cells, fresh); if (quick) return quick;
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
  if (!asks.length || new Set(asks.map((a) => a.row)).size < asks.length || /\b(?:phone|mobile|email|e-mail|column|price|\d{5,})\b/i.test(task)) return null;
  const from = asks.map((a) => cells.find((c) => c.value.split(/\s+/).includes(a.who)));
  // Nobody of them is there yet: they go under the header for names, or in the first column.
  const column = from.find(Boolean)?.column ?? (cells.every((c) => c.row === 1) && /\b(?:add|put|keep|write|enter|type|insert)\b/i.test(task) ? cells.find((c) => c.row === 1 && /\bnames?$/i.test(c.value))?.column ?? (cells.some((c) => c.row === 1 && header(c.value)) ? undefined : 'A') : undefined); if (!column || from.some((c) => c && c.column !== column)) return null;
  // Under headers, their "row 1" is the first row below.
  const top = cells.find((c) => c.column === column && c.row === 1), down = top && header(top.value) && (asks.some((a) => a.row === 1) || /\b(?:row (?:number )?(?:1|one)|first row)\b/i.test(before)) ? 1 : 0, put = new Map<number, string>();
  for (const c of new Set(from.filter((c) => !!c))) put.set(c.row, c.value.split(/\s+/).filter((w) => !asks.some((a) => a.who === w)).join(' '));
  for (const a of asks) { const r = a.row + down; if (r === 1 && top && header(top.value)) return null; const there = cells.find((c) => c.column === column && c.row === r); if (there && !from.includes(there)) return null; put.set(r, [put.get(r), a.who].filter(Boolean).join(' ')); }
  if ([...put.keys()].some((r) => r > goesOn(elements))) return null;
  const name = asks.map((a) => `${a.who} in row ${a.row}`);
  // Rows that follow each other are written in one go.
  const blocks: { from: number; lines: string[] }[] = [];
  for (const [r, text] of [...put].sort((a, b) => a[0] - b[0])) { const last = blocks.at(-1); if (last && last.from + last.lines.length === r) last.lines.push(text); else blocks.push({ from: r, lines: [text] }); }
  return { steps: blocks.map((b) => ({ do: 'cells' as const, name: `${column}${b.from}`, text: b.lines.join('\n') + (b.lines.length > 1 && !b.lines.at(-1) ? '\n' : '') })), reply: `**${name.length > 1 ? `${name.slice(0, -1).join(', ')} and ${name.at(-1)}` : name[0]}${down ? ', under the headers' : ''}.**` };
}
const headWord = /(?:full|first|last|company|user) ?names?|names?|(?:phone|mobile|contact|account|roll|order|invoice|serial|id) (?:numbers?|no\.?)|phone|mobile|e-?mail(?: (?:address(?:es)?|ids?))?|(?:home |street |postal )?address|(?:start |end |due |birth )?dates?(?: of birth)?|items?|products?|unit price|prices?|costs?|amounts?|quantity|qty|totals?|city|state|country|zip(?: code)?|pin ?code|age|gender|status|notes?|remarks|department|salary|category|description|company|title|marks|grade|subject|time|id/;
/** "Keep headers like name phone number email address": each one in its own column, though nobody says the commas. */
function headPlan(task: string, cells: ReturnType<typeof at>): { steps: Step[]; reply: string } | null {
  // "Write name, phone and city in the first row"
  const across = /^\W*(?:(?:please|can you|could you|now|also|ok|okay|and) )*(?:keep|add|put|make|write|create|set|type|enter|insert) (.+?) (?:in|on|into|at|across|as|along) (?:the )?(?:(?:very )?(?:first|top) row|row (?:number )?(?:1|one)|top|(?:column )?head(?:er|ing)s?(?: row)?)[.!]*$/i.exec(task.trim())?.[1];
  const said = across ?? /\b(?:headers?|headings?|column (?:names|titles|headers))(?: row)?(?: (?:like|as|called|named|for|with|to be|such as|are|is|should be)|:|,)* (.+?)[.!]*$/i.exec(task.trim())?.[1]; if (!said || !/^\W*(?:(?:please|can you|could you|now|also|ok|and) )*(?:keep|add|put|make|write|create|set|type|enter|give|insert|use)\b/i.test(task)) return null;
  const parts = said.split(/\s*(?:,|;| and | & )\s*(?:and )?/i).filter(Boolean), names: string[] = [];
  for (const p of parts) {
    let rest = p.trim(); const from = names.length;
    while (rest) { const m = new RegExp(`^(?:${headWord.source})(?= |$)`, 'i').exec(rest); if (!m) break; names.push(m[0]); rest = rest.slice(m[0].length).trim(); }
    // One they made up themselves is fine between commas. In one run of words nobody knows where it ends.
    if (rest) { if (parts.length < 2 || names.length > from || rest.split(' ').length > 3) return null; names.push(rest); }
  }
  if (names.length < 2 || names.length > 26 || cells.some((c) => c.row === 1)) return null;
  const nice = names.map((n) => n.charAt(0).toUpperCase() + n.slice(1));
  return { steps: [{ do: 'cells', name: 'A1', text: nice.join('\t') }], reply: `**${nice.length} headers in row 1.** ${nice.join(', ')}.` };
}
/** Where a new entry goes: the first free row, and which column holds what. */
export function newEntry(elements: Cell[]): string {
  const cells = at(elements), row = Math.max(0, ...cells.map((c) => c.row)) + 1, heads = cells.filter((c) => c.row === 1);
  return row < 2 || row > goesOn(elements) ? '' : ` A new entry goes in row ${row}${heads.length > 1 ? ` as one line with \\t between the values: ${heads.map((h) => `${h.column}${row} is the ${h.value.toLowerCase()}`).join(', ')}` : ''}.`;
}

/** What Asku wrote in one sheet. Some versions of Excel show no cells at all, only how far the sheet is filled. */
export interface Kept { book: string; sheet: string; cells: Map<string, string> }
const letters = (c: string) => [...c].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0);
const lettered = (n: number): string => (n > 26 ? lettered(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + (n - 1) % 26);
/** The sheet in front and its last filled cell, as Excel's own sheet button says it: "Selected, Sheet1, , Used range: A1 to C4". */
export function filledTo(elements: Cell[]): { sheet: string; column: number; row: number } | null {
  for (const e of elements) { const m = e.role === 'button' ? /^Selected, (.+?),.*\bUsed range: \$?[A-Z]{1,3}\$?\d+(?: to \$?([A-Z]{1,3})\$?(\d+))?/i.exec(e.name) : null; if (m) return { sheet: m[1]!, column: m[2] ? letters(m[2].toUpperCase()) : 1, row: Number(m[3] ?? 1) }; }
  return null;
}
/** The cells he wrote himself, when no cell can be read and the sheet is filled exactly as far as he filled it. Otherwise nothing: someone else wrote there too. */
export function recall(kept: Kept | null, window: string, elements: Cell[]): Cell[] {
  const now = kept && !elements.some((e) => e.role === 'cell') ? filledTo(elements) : null; if (!kept || !now || now.sheet !== kept.sheet || bookOf(window) !== kept.book) return [];
  const all = [...kept.cells].map(([name, value]) => ({ role: 'cell' as const, name, value })), spots = all.map((c) => place(c.name)!);
  return spots.length && Math.max(...spots.map((p) => p.row)) === now.row && Math.max(...spots.map((p) => letters(p.column))) === now.column ? all : [];
}
/** What he knows of the sheet after writing these rows from this cell on. */
export function keep(before: Cell[], window: string, sheet: string, first: string, rows: string[][]): Kept | null {
  const from = place(first.split(':')[0]!.toUpperCase()); if (!from) return null; const cells = new Map(before.map((c) => [c.name, c.value ?? '']));
  for (const [y, r] of rows.entries()) for (const [x, v] of r.entries()) { const name = `${lettered(letters(from.column) + x)}${from.row + y}`; if (v.trim()) cells.set(name, v.trim()); else cells.delete(name); }
  return { book: bookOf(window), sheet, cells };
}
/** A new entry under the headers he wrote himself. Nothing else is done from memory: the person may have sorted or changed the rows since. */
export function addPlan(task: string, kept: Cell[]): Plan | null { const cells = at(kept); return cells.length && headsOf(cells) ? people(task, kept, cells, false) ?? entry(task, kept, cells) ?? line(task, kept, cells) : null; }

const amountHead = /^(?:amounts?|prices?|costs?|totals?|expenses?|salary|value|spent|marks|score)$/i, totalRow = /^(?:grand )?total\b/i, money = (v: string) => { const n = Number(v.replace(/[$₹€£,\s]/g, '')); return v.trim() && Number.isFinite(n) ? n : null; };
/** "Make a monthly budget with rent 1200, groceries 400 and petrol 150": a list of things, each with its number, in an empty sheet. */
export function listPlan(task: string): Plan | null {
  const m = /^\W*(?:(?:please|can you|could you|now|ok|okay|i want|i need)[, ]+)*(?:make|create|build|prepare|start|set up|write|do)?(?: me)? ?(?:an? |my |the )?((?:[\p{L}]+ ){0,3}?(?:budget|expenses?(?: (?:list|sheet|table|tracker))?|price list|shopping list|cost sheet|bill|list|table|invoice|salary sheet))(?: (?:for|of) [\p{L} ]{2,30}?)?(?: with|:| like| containing| having|,)+ (.+?)[.!]*$/iu.exec(task.trim()); if (!m) return null;
  const parts = m[2]!.replace(/(\d),(?=\d{3}\b)/g, '$1').split(/\s*(?:,|;| and | & )\s*(?:and )?/i).filter(Boolean), rows = parts.map((p) => /^(\p{L}[\p{L}'’ -]{1,40}?)(?: (?:for|at|of|is|costs?|=|:))* ?[$₹€£]?(\d+(?:\.\d+)?)(?: ?(?:dollars|rupees|euros|pounds|rs))?$/iu.exec(p.trim())); if (rows.length < 2 || rows.some((r) => !r)) return null;
  const nice = (x: string) => x.trim().replace(/^\p{L}/u, (c) => c.toUpperCase()), lines = ['Item\tAmount', ...rows.map((r) => `${nice(r![1]!)}\t${r![2]}`)];
  return { steps: [{ do: 'cells', name: 'A1', text: lines.join('\n') }], reply: `**Your ${m[1]!.trim().toLowerCase()} is in the sheet**, ${rows.length} rows. Say “add up the amounts” for the total.` };
}
/** The column with the numbers, and what stands in it row by row. */
function amounts(task: string, kept: Cell[]) {
  const cells = at(kept), heads = headsOf(cells); if (!heads) return null;
  const all = cells.filter((c) => c.row === heads.row), said = all.filter((c) => c.value.length > 2 && new RegExp(`\\b${c.value.replace(/[^\p{L}\p{N} ]/gu, '.')}s?\\b`, 'iu').test(task)), numeric = all.filter((h) => { const v = cells.filter((c) => c.column === h.column && c.row > heads.row); return v.length > 0 && v.every((c) => money(c.value) !== null || /^=/.test(c.value)) && !/phone|mobile|id|no\.?$|zip|pin/i.test(h.value); });
  const pick = numeric.filter((h) => said.includes(h)), col = pick.length === 1 ? pick[0]! : numeric.filter((h) => amountHead.test(h.value)).length === 1 ? numeric.find((h) => amountHead.test(h.value))! : numeric.length === 1 ? numeric[0]! : null, names = all[0]; if (!col || !names || names.column === col.column) return null;
  const rows = cells.filter((c) => c.column === col.column && c.row > heads.row).map((c) => ({ row: c.row, n: money(c.value), name: cells.find((x) => x.column === names.column && x.row === c.row)?.value ?? '' }));
  const own = rows.filter((r) => !totalRow.test(r.name)); if (own.length < 2 || own.some((r) => r.n === null || !r.name)) return null;
  return { col, names, own: own as { row: number; n: number; name: string }[], done: rows.length > own.length, last: Math.max(...cells.map((c) => c.row)), first: heads.row + 1 };
}
const plain = (n: number) => (Math.round(n * 100) / 100).toLocaleString('en-US');
/** "Add up all the expenses" writes the total under the list, "which one is the biggest" only answers. */
export function sumPlan(task: string, kept: Cell[]): Plan | null {
  const t = task.trim().replace(/[.?!]+$/, ''); if (/\b(?:row|column|cell|above \d|below \d|over \d|under \d|only|except|without)\b/i.test(t)) return null;
  const most = /\b(?:which|what|who)\b.*\b(biggest|largest|highest|most expensive|costliest|costs? (?:the )?most|smallest|lowest|cheapest|least)\b/i.exec(t), mean = /\b(?:what(?:['’]?s| is)|calculate|find|tell me)\b.*\b(?:average|mean)\b/i.test(t);
  const add = /^\W*(?:(?:please|can you|could you|now|also|and|then|ok|okay|just)[, ]+)*(?:add (?:them |it |these |those |everything |all )?(?:all )?up|sum(?: up)?|total(?: up)?|calculate (?:the )?(?:total|sum)|(?:add|put|write|show|give me|find|get) (?:me )?(?:the |a )?(?:grand )?(?:total|sum))\b/i.test(t), ask = /\b(?:what(?:['’]?s| is)|how much (?:is|are|do|does|did))\b.*\b(?:total|sum|altogether|in all|all together|come to)\b/i.test(t);
  if (!most && !mean && !add && !ask) return null; const a = amounts(t, kept); if (!a) return null;
  if (most) { const low = /smallest|lowest|cheapest|least/i.test(most[1]!), n = (low ? Math.min : Math.max)(...a.own.map((r) => r.n)), who = a.own.filter((r) => r.n === n).map((r) => r.name); return { steps: [], reply: `**${who.join(' and ')}**, with ${plain(n)}.` }; }
  const sum = a.own.reduce((x, r) => x + r.n, 0); if (mean) return { steps: [], reply: `The average is **${plain(sum / a.own.length)}**, over ${a.own.length} rows.` };
  if (ask || a.done) return { steps: [], reply: `The total is **${plain(sum)}**.` };
  const from = a.names.column.charCodeAt(0), to = a.col.column.charCodeAt(0); if (a.col.column.length > 1 || a.names.column.length > 1 || to < from) return null;
  // The rows follow each other, so one formula covers them, and it stays right when they change a number.
  if (a.own.some((r, i) => r.row !== a.first + i)) return null; const end = a.own.at(-1)!.row; if (a.last > end) return null;
  return { steps: [{ do: 'cells', name: `${a.names.column}${end + 1}`, text: ['Total', ...Array.from({ length: to - from - 1 }, () => ''), `=SUM(${a.col.column}${a.first}:${a.col.column}${end})`].join('\t') }], reply: `**The total is ${plain(sum)}**, in ${a.col.column}${end + 1}.` };
}
