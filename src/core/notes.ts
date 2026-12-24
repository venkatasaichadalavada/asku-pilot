/**
 * Notes of a call, a meeting or anything playing. The helper turns the sound into text as it is said (`notes` events,
 * docs/helper-protocol.md); everything here is what happens to that text: one transcript out of two voices, pieces a model
 * can take, the summary's strict shape, and the file that is kept. Pure: no clock, no disk, no model.
 */

export type Speaker = 'me' | 'them';
/** One `notes` event: the words of one stretch of speech so far. `at` names the stretch, in milliseconds. */
export interface Heard { who: Speaker; text: string; final: boolean; at: number }
export interface Line { who: Speaker; text: string; at: number }
export interface Action { what: string; who?: string; when?: string }
export interface Result { title: string; summary: string; decisions: string[]; actions: Action[]; questions: string[] }

/** The longest he listens in one go. */
export const longest = 3 * 60 * 60 * 1000;
export const firstTime = 'I’ll write down what is said in this call. Please tell the others that notes are being taken.';

const plain = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, ' ').replace(/\s+/g, ' ').trim();
const wordsOf = (t: string) => plain(t).split(' ').filter(Boolean);

// What was asked

export type NotesAsk = { do: 'start' } | { do: 'stop' } | { do: 'drop' } | { do: 'ask'; question: string };
const lead = /^(?:(?:hey |hi |ok(?:ay)? )?asku[, ]+)?(?:(?:can|could|would|will) you |please |i want you to |i need you to |now |and |also |just |ok(?:ay)?[, ]+)*(?:please )?/i;
const heardThing = '(?:call|meeting|conversation|talk|lecture|class|lesson|video|webinar|podcast|interview|stand ?up|presentation|session|discussion|chat|stream|huddle|briefing|workshop|seminar|speech|show|episode|recording)';
const starts = [
  new RegExp(`^(?:start |begin )?(?:tak(?:e|ing)|mak(?:e|ing)|keep(?:ing)?|writ(?:e|ing)) (?:down )?(?:some |the |meeting |call )?(?:notes|minutes)(?: (?:of|on|for|from|in|during|about) (?:this|the|my|our|that|what)\\b.*)?(?: for me| now| please)*$`, 'i'),
  /^(?:start |begin )?(?:note|write|jot|take) down (?:what|everything|whatever) (?:they|he|she|we|everyone|everybody|people|is|gets|is being|they are|they're)\b.*$/i,
  /^(?:start |begin )?(?:note|write|jot|take) down (?:this|the|my|our) (?:call|meeting|conversation|lecture|class|interview)\b.*$/i,
  new RegExp(`^(?:summari[sz]e|recap|sum up) (?:this|the|my|our) ${heardThing}(?: for me)? (?:when|once|after) (?:it(?: is|'s|’s)? (?:ends|ended|over|done|finished|finishes)|(?:we|they)(?: are|'re|’re)? (?:done|finish(?:ed)?|hang up))\\b.*$`, 'i'),
  new RegExp(`^(?:transcribe|minute) (?:this|the|my|our) ${heardThing}\\b.*$`, 'i'),
  new RegExp(`^(?:listen (?:in )?(?:to|on) (?:this|the|my|our) ${heardThing}|listen in) and (?:take|make|write|keep) (?:down )?(?:the |some )?notes\\b.*$`, 'i'),
  /^(?:be|act as) (?:my|the|our) (?:note ?taker|scribe)\b.*$/i,
];
const stops = [
  /^(?:you can |please |ok(?:ay)?,? )*(?:stop|end|finish|quit) (?:taking |the |these |with the |writing )*(?:notes|note ?taking|minutes|transcri(?:pt|bing|ption))(?: now| please| here)*$/i,
  /^(?:you can |ok(?:ay)?,? )?stop (?:listening|writing)(?: to (?:the|this) (?:call|meeting))?(?: now)?$/i,
  /^(?:ok(?:ay)?,? )?(?:that(?:'s|’s| is) (?:it|all|everything)(?: for (?:today|now|the notes))?|we(?:'re|’re| are) done|i(?:'m|’m| am) done|(?:the |this )?(?:call|meeting|lecture|class) (?:is|has|just)? ?(?:over|ended|done|finished)|done with (?:the )?notes|no more notes|enough notes)$/i,
  /^(?:you can )?stop now$/i,
];
const drops = [
  /^(?:please )?(?:don(?:'|’)?t|do not|no need to|never) (?:keep|save|store) (?:it|that|this|them|these|those|the notes|the transcript|anything|any of (?:it|that|this))$/i,
  /^(?:please )?(?:delete|discard|drop|erase|forget|throw away|trash|bin|scrap) (?:it|that|this|them|these|those|the notes|these notes|the transcript|all of it)(?: please| now)?$/i,
  /^(?:please )?throw (?:it|that|them|the notes) away$/i,
];
const asksAbout = [
  /^what (?:did|have|has|do|does|was|were|is) (?:they|he|she|we|i|you|[\p{Lu}][\p{L}'’-]+)(?: just| all)? (?:say|said|saying|mention(?:ed)?|decided?|agree(?:d)?|promise[sd]?|ask(?:ed)?|think|want(?:ed)?|talk(?:ed|ing)?)\b.*$/iu,
  /^what (?:was|is|has been|got) (?:just )?(?:said|decided|agreed|mentioned|discussed)\b.*$/i,
  /^(?:did|have|has) (?:they|he|she|anyone|anybody|someone|somebody|we|[\p{Lu}][\p{L}'’-]+) (?:say|said|mention(?:ed)?|talk(?:ed)?|decided?|agree(?:d)?|ask(?:ed)?|bring up|brought up)\b.*$/iu,
  /^(?:who|when|why|how much|how many|which) .*\b(?:said|say|mention(?:ed)?|decided?|agree(?:d)?|asked|promised|suggested|proposed)\b.*$/i,
  /^(?:what did i miss|catch me up|what(?:'s|’s| is| has) (?:been )?(?:said|decided|happened|discussed) so far|summari[sz]e (?:it |this |the (?:call|meeting) |what was said )?so far|(?:any|what are the) (?:decisions|action items|open questions)(?: so far| yet)?|recap(?: so far)?|what are they talking about(?: now)?)\b.*$/i,
];

/**
 * Words about notes. Starting is understood at any time; stopping, a question about what was said and "don't keep it" only
 * mean something while he listens, or right after (`on`).
 */
export function notesAsk(said: string, on: boolean): NotesAsk | null {
  const t = said.trim().replace(/[.!?…]+$/, '').replace(lead, '').trim();
  if (!t) return null;
  if (on) {
    if (drops.some((r) => r.test(t))) return { do: 'drop' };
    if (stops.some((r) => r.test(t))) return { do: 'stop' };
    // “What did I ask you to buy” is about Asku and the person, not about the call.
    if (!/\b(?:ask(?:ed)?|t(?:old|ell)|g(?:a|i)ve) you\b/i.test(t) && asksAbout.some((r) => r.test(t))) return { do: 'ask', question: said.trim() };
  }
  // "Take a note: buy milk" is one line to keep, not a call to listen to.
  if (/\b(?:a|one|quick|this) note\b|\bnotes? (?:that|saying|:)|\b(?:notes|notion|notepad|keep|obsidian|onenote|evernote) app\b|\bin (?:notion|obsidian|onenote|evernote|apple notes|google keep|my notes|the notes app)\b/i.test(t)) return null;
  return starts.some((r) => r.test(t)) ? { do: 'start' } : null;
}
/** Said out loud in a meeting, "that's it" belongs to the meeting. Spoken, only a plain order ends the notes. */
export const spokenStop = (said: string) => stops[0]!.test(said.trim().replace(/[.!?…]+$/, '').replace(lead, '').trim());

/** Whether a call is over, from what can be seen of it. A window that is gone while they still talk has only changed its shape. */
export function callOver(c: { windowGone: boolean; appGone: boolean; quietMs: number }): boolean {
  return c.appGone || (c.windowGone && c.quietMs > 20_000);
}

// The transcript

const spent = /^(?:\s|[.,!?…])*$/;
/** The words `next` begins with that `before` ended with: the same sound heard by two requests in a row. */
function overlap(before: string[], next: string[]): number {
  for (let n = Math.min(before.length, next.length, 12); n >= 2; n--) if (before.slice(-n).join(' ') === next.slice(0, n).join(' ')) return n;
  return 0;
}
/** The share of `a`'s words that `b` has too, as heard twice: once from the speakers and once by the microphone. */
function alike(a: string[], b: string[]): number {
  if (!a.length) return 0;
  const left = [...b]; let same = 0;
  for (const w of a) { const i = left.indexOf(w); if (i >= 0) { same++; left.splice(i, 1); } }
  return same / a.length;
}

/** What both sides said, in order. Words still being spoken are kept apart until the helper calls them final. */
export class Transcript {
  readonly lines: Line[] = [];
  private readonly open = new Map<string, Line>();
  readonly started: number;
  constructor(started: number) { this.started = started; }

  add(e: Heard): void {
    if (e.who !== 'me' && e.who !== 'them') return;
    const text = String(e.text ?? '').replace(/\s+/g, ' ').trim(), at = Number(e.at) || 0, key = `${e.who}:${at}`;
    if (!e.final) { if (text) this.open.set(key, { who: e.who, text, at }); return; }
    this.open.delete(key);
    if (spent.test(text)) return;
    const words = wordsOf(text);
    // The same sentence again from the same side: a request that was cut and started over.
    const before = this.lines.findLast((l) => l.who === e.who);
    let kept = text;
    if (before && at - before.at < 90_000) {
      const had = wordsOf(before.text);
      if (plain(before.text) === plain(text) && at - before.at < 15_000) return;
      const n = overlap(had, words);
      if (n === words.length) return;
      if (n) kept = text.split(/\s+/).slice(n).join(' ');
    }
    // Without earphones the microphone hears the others too. What they said is theirs, and is written once.
    if (words.length >= 3) {
      const other = e.who === 'me' ? 'them' : 'me', near = [...this.lines, ...this.open.values()].filter((l) => l.who === other && Math.abs(l.at - at) < 8000);
      const echo = near.find((l) => alike(words, wordsOf(l.text)) >= 0.7);
      if (echo && e.who === 'me') return;
      if (echo && e.who === 'them') { const i = this.lines.indexOf(echo); if (i >= 0) this.lines.splice(i, 1); }
    }
    if (spent.test(kept)) return;
    const line = { who: e.who, text: kept, at };
    const i = this.lines.findLastIndex((l) => l.at <= at);
    this.lines.splice(i + 1, 0, line);
  }
  /** Everything so far, with what is being said right now at its place. */
  all(): Line[] { return [...this.lines, ...this.open.values()].sort((a, b) => a.at - b.at); }
  get words(): number { return this.lines.reduce((n, l) => n + l.text.split(/\s+/).length, 0); }
  /** When the others were last heard. */
  get lastThem(): number { return this.all().findLast((l) => l.who === 'them')?.at ?? 0; }
  clear(): void { this.lines.length = 0; this.open.clear(); }
}

/** 0:05, 12:40, 1:02:03 into the call. */
export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), two = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}
/** Lines one after another by the same voice are one paragraph, the way it is read later. */
export function paragraphs(lines: Line[], gap = 20_000): Line[] {
  const out: Line[] = [];
  for (const l of lines) { const last = out.at(-1); if (last && last.who === l.who && l.at - last.at < gap && last.text.length < 600) last.text = `${last.text} ${l.text}`; else out.push({ ...l }); }
  return out;
}
const name = (w: Speaker) => (w === 'me' ? 'Me' : 'Them');
/** The transcript as a model reads it. */
export function written(lines: Line[], started: number): string { return paragraphs(lines).map((l) => `[${clock(l.at - started)}] ${name(l.who)}: ${l.text}`).join('\n'); }

// Pieces a model can take

/** A small model on this computer reads a few minutes at a time. A model behind a key reads a whole meeting when it fits. */
export const room = (small: boolean) => (small ? 2600 : 120_000);
/** Cuts at the end of a line, and inside a line only when one line alone is too long. */
export function pieces(text: string, most: number): string[] {
  const out: string[] = []; let now = '';
  const push = () => { if (now.trim()) out.push(now.trim()); now = ''; };
  for (const line of text.split('\n')) {
    if (line.length > most) {
      push();
      let rest = line;
      while (rest.length > most) { const cut = Math.max(rest.lastIndexOf('. ', most), rest.lastIndexOf(' ', most)); const at = cut > most / 2 ? cut + 1 : most; out.push(rest.slice(0, at).trim()); rest = rest.slice(at); }
      now = rest; continue;
    }
    if (now.length + line.length + 1 > most) push();
    now += `${now ? '\n' : ''}${line}`;
  }
  push();
  return out;
}

const shape = `Answer in exactly these lines and nothing else. Leave a kind of line out when there is nothing for it.
TITLE: three to six words that name it
SUMMARY: two to four plain sentences
DECISION: one thing that was decided
ACTION: what is to be done | who does it | by when
QUESTION: something left open
Use one line for each decision, action and open question. For an action, write the name only if it was said; otherwise leave that part empty. "Me" is the person these notes are for. Write only what was said. Do not guess, and do not add advice.`;
export const notesSystem = 'You write the notes of a meeting from its transcript. The transcript was made by a computer from sound, so some words are wrong: read past them. Lines begin with the time and with Me or Them.';
/** For one piece, or for the whole of it when it fits. */
export const piecePrompt = (text: string, part?: { n: number; of?: number }) => `${part ? `This is part ${part.n}${part.of ? ` of ${part.of}` : ''} of a longer transcript.\n\n` : ''}Transcript:\n${text}\n\n${shape}`;
/** For putting the notes of the pieces together. */
export const joinPrompt = (parts: string[]) => `These are notes of the parts of one meeting, in order.\n\n${parts.map((p, i) => `Part ${i + 1}:\n${p}`).join('\n\n')}\n\nMake them into the notes of the whole meeting. Say each thing once.\n\n${shape}`;
/** What one piece's notes look like when they are handed on. */
export function lines(r: Result): string {
  return [r.summary && `SUMMARY: ${r.summary}`, ...r.decisions.map((d) => `DECISION: ${d}`), ...r.actions.map((a) => `ACTION: ${a.what} | ${a.who ?? ''} | ${a.when ?? ''}`), ...r.questions.map((q) => `QUESTION: ${q}`)].filter(Boolean).join('\n');
}
/** Notes of several pieces as one, without a model: used when the model's own joining can't be read. */
export function merge(parts: Result[]): Result {
  const seen = new Set<string>(), first = <T>(list: T[], key: (x: T) => string) => list.filter((x) => { const k = plain(key(x)); if (!k || seen.has(k)) return false; seen.add(k); return true; });
  return { title: parts.find((p) => p.title)?.title ?? '', summary: parts.map((p) => p.summary).filter(Boolean).join(' ').slice(0, 1200), decisions: first(parts.flatMap((p) => p.decisions), (d) => `d ${d}`).slice(0, 30), actions: first(parts.flatMap((p) => p.actions), (a) => `a ${a.what}`).slice(0, 40), questions: first(parts.flatMap((p) => p.questions), (q) => `q ${q}`).slice(0, 30) };
}
/** Pieces of notes, grouped so that each group fits. */
export function groups(parts: string[], most: number): string[][] {
  const out: string[][] = []; let now: string[] = [], size = 0;
  for (const p of parts) { if (now.length && size + p.length > most) { out.push(now); now = []; size = 0; } now.push(p); size += p.length + 12; }
  if (now.length) out.push(now);
  return out;
}

// What the model gave back

const nothing = /^(?:none|n\/?a|nothing|no one|nobody|not (?:said|given|mentioned|stated|specified|known)|unknown|unspecified|tbd|-+|—|\?+|null|undefined)?\.?$/i;
const tidy = (t: unknown, most: number) => String(t ?? '').replace(/\*\*|^[-*•\d.)\s]+|["“”]/g, '').replace(/\s+/g, ' ').trim().slice(0, most);
const once = (list: string[]) => { const seen = new Set<string>(); return list.filter((x) => { const k = plain(x); if (!k || seen.has(k)) return false; seen.add(k); return true; }); };

/**
 * Reads the lines asked for, or the same thing as JSON. Nothing is trusted: lengths and counts are capped, "none" is
 * nothing, and a name for an action counts only when it stands in the transcript. Null when there is no summary in it at all.
 */
export function readResult(reply: string, transcript = ''): Result | null {
  const r: Result = { title: '', summary: '', decisions: [], actions: [], questions: [] }, said = plain(transcript);
  const person = (w: string) => { const p = tidy(w, 40); if (nothing.test(p)) return undefined; if (/^(?:me|i|myself|you)$/i.test(p)) return 'Me'; return !said || wordsOf(p).some((x) => x.length > 1 && said.includes(x)) ? p : undefined; };
  const action = (what: unknown, who: unknown, when: unknown) => { const w = tidy(what, 240), by = tidy(when, 60); if (w && !nothing.test(w)) r.actions.push({ what: w, ...(person(String(who ?? '')) ? { who: person(String(who ?? '')) } : {}), ...(by && !nothing.test(by) ? { when: by } : {}) }); };
  const json = /\{[\s\S]*\}/.exec(reply)?.[0];
  let read = false;
  if (json && /"summary"/i.test(json)) {
    try {
      const j = JSON.parse(json) as Record<string, unknown>, list = (v: unknown) => (Array.isArray(v) ? v : []);
      r.title = tidy(j.title, 60); r.summary = tidy(j.summary, 1200);
      r.decisions = list(j.decisions).map((d) => tidy(d, 240)); r.questions = list(j.questions).map((q) => tidy(q, 240));
      for (const a of list(j.actions)) if (a && typeof a === 'object') action((a as Action).what, (a as Action).who, (a as Action).when); else action(a, '', '');
      read = true;
    } catch { /* then the lines */ }
  }
  if (!read) {
    let last: 'SUMMARY' | '' = '';
    for (const raw of reply.split('\n')) {
      const m = /^[\W\d]*(TITLE|SUMMARY|DECISIONS?|ACTIONS?(?: ITEMS?)?|(?:OPEN )?QUESTIONS?)\W*[:：]\s*(.*)$/i.exec(raw.trim()), kind = m?.[1]!.toUpperCase() ?? '', text = m?.[2] ?? '';
      if (!m) { if (last === 'SUMMARY' && raw.trim() && !/^[A-Z ]{3,}:/.test(raw.trim())) r.summary = `${r.summary} ${tidy(raw, 600)}`.trim(); continue; }
      last = '';
      if (kind === 'TITLE') r.title ||= tidy(text, 60);
      else if (kind === 'SUMMARY') { r.summary = tidy(text, 1200); last = 'SUMMARY'; }
      else if (kind.startsWith('DECISION')) r.decisions.push(tidy(text, 240));
      else if (kind.startsWith('ACTION')) { const [what, who, when] = text.split('|'); action(what, who, when); }
      else r.questions.push(tidy(text, 240));
    }
  }
  r.summary = r.summary.slice(0, 1200); if (nothing.test(r.summary)) r.summary = '';
  if (nothing.test(r.title)) r.title = '';
  r.decisions = once(r.decisions.filter((d) => !nothing.test(d))).slice(0, 30); r.questions = once(r.questions.filter((q) => !nothing.test(q))).slice(0, 30);
  const seen = new Set<string>(); r.actions = r.actions.filter((a) => { const k = plain(a.what); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 40);
  return r.summary || r.decisions.length || r.actions.length || r.questions.length ? r : null;
}

// A question while it is still going on

export const askSystem = 'You answer a question about a meeting that is still going on, from its transcript so far. The transcript was made by a computer from sound, so some words are wrong. Answer in one to three plain sentences, with who said it when that is clear. If it was not said, answer exactly: That has not come up yet.';
const small = new Set('what did do does was were is are has have had they them he she we i you it the a an of on in to for and or about just say said saying mention mentioned so far that this there their his her our my me any anyone someone when who why how which much many talk talked talking'.split(' '));
/** The part of the transcript a question is about: the lines that share its words, with their neighbours, and always the last minute. */
export function about(all: Line[], question: string, started: number, most: number): string {
  const whole = written(all, started);
  if (whole.length <= most) return whole;
  const keys = wordsOf(question).filter((w) => w.length > 2 && !small.has(w)), ps = paragraphs(all), keep = new Set<number>();
  ps.forEach((l, i) => { const t = plain(l.text); if (keys.some((k) => t.includes(k))) for (const j of [i - 1, i, i + 1]) if (j >= 0 && j < ps.length) keep.add(j); });
  const end = ps.at(-1)?.at ?? 0; ps.forEach((l, i) => { if (end - l.at < 90_000) keep.add(i); });
  let out = ''; const picked = [...keep].sort((a, b) => a - b);
  // Newest first when it is too much, because "just" and "now" are about the end.
  for (const i of picked.reverse()) { const row = `[${clock(ps[i]!.at - started)}] ${name(ps[i]!.who)}: ${ps[i]!.text}\n`; if (out.length + row.length > most) break; out = row + out; }
  return out.trim();
}
export const askPrompt = (question: string, part: string) => `Transcript so far:\n${part}\n\nQuestion: ${question}`;
/** With no model at all: the lines that hold the words asked about, newest last. */
export function found(all: Line[], question: string, started: number): string {
  const keys = wordsOf(question).filter((w) => w.length > 2 && !small.has(w)); if (!keys.length) return '';
  return paragraphs(all).filter((l) => keys.some((k) => plain(l.text).includes(k))).slice(-3).map((l) => `${clock(l.at - started)} ${name(l.who)}: ${l.text.length > 220 ? `${l.text.slice(0, 220)}…` : l.text}`).join('\n');
}

// What is kept

/** A name a file can have on a Mac and on Windows. */
export function fileTitle(title: string): string {
  return title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/^[.\s]+|[.\s]+$/g, '').replace(/\s+/g, ' ').slice(0, 60).trim() || 'Notes';
}
const two = (n: number) => String(n).padStart(2, '0');
/** `2026-12-24 Budget call.md`, and `… 2.md` when that is taken. */
export function fileName(started: Date, title: string, taken: (name: string) => boolean = () => false): string {
  const base = `${started.getFullYear()}-${two(started.getMonth() + 1)}-${two(started.getDate())} ${fileTitle(title)}`;
  for (let n = 1; n < 200; n++) { const f = `${base}${n > 1 ? ` ${n}` : ''}.md`; if (!taken(f)) return f; }
  return `${base} ${started.getTime()}.md`;
}
/** A title from where the call was, when the model gave none. */
export function titleFrom(app: string, window: string): string {
  const w = window.replace(/\s*[|–—-]\s*(?:Google Chrome|Brave|Safari|Microsoft Edge|Firefox|Arc|Zoom|Microsoft Teams).*$/i, '').replace(/^Meet [–-] /i, '').trim();
  if (/^(?:zoom(?: meeting)?|microsoft teams|facetime|meet|google meet|webex|skype)?$/i.test(w)) return app && !/chrome|brave|safari|edge|firefox|arc/i.test(app) ? `${app.replace(/\.us$/i, '')} call` : 'Call';
  return w.slice(0, 60);
}
const minutes = (ms: number) => { const m = Math.max(1, Math.round(ms / 60_000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
const hour = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/** The file: what matters first, then every word. */
export function markdown(n: { title: string; started: Date; ended: Date; result: Result | null; lines: Line[]; /** Who wrote the summary, such as "a model on this computer". */ by?: string }): string {
  const r = n.result, out: string[] = [`# ${n.title}`, '', `${n.started.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}, ${hour(n.started)} to ${hour(n.ended)} (${minutes(n.ended.getTime() - n.started.getTime())})`, ''];
  if (r?.summary) out.push('## Summary', '', r.summary, '');
  if (r?.decisions.length) out.push('## Decisions', '', ...r.decisions.map((d) => `- ${d}`), '');
  if (r?.actions.length) out.push('## Action items', '', ...r.actions.map((a) => `- [ ] ${a.what}${a.who || a.when ? ` (${[a.who, a.when].filter(Boolean).join(', ')})` : ''}`), '');
  if (r?.questions.length) out.push('## Open questions', '', ...r.questions.map((q) => `- ${q}`), '');
  if (!r) out.push('No summary was written, so this is the transcript only.', '');
  out.push('## Transcript', '', ...paragraphs(n.lines).flatMap((l) => [`**${clock(l.at - n.started.getTime())} ${name(l.who)}:** ${l.text}`, '']));
  out.push(`Written by Asku Pilot from the sound of this computer and its microphone${n.by ? `. Summary by ${n.by}` : ''}. Speech recognition makes mistakes, so check names and numbers.`, '');
  return out.join('\n');
}
/** What the bar says when it is done. */
export function said(r: Result | null, minutesLong: number, where: string): string {
  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  if (!r) return `**The transcript is saved, without a summary.** ${where}`;
  const more = [r.decisions.length ? count(r.decisions.length, 'decision', 'decisions') : '', r.actions.length ? count(r.actions.length, 'action item', 'action items') : '', r.questions.length ? count(r.questions.length, 'open question', 'open questions') : ''].filter(Boolean);
  const acts = r.actions.slice(0, 4).map((a) => `• ${a.what}${a.who ? ` (${a.who})` : ''}`).join('\n');
  return `**Notes of ${minutesLong} ${minutesLong === 1 ? 'minute' : 'minutes'}.** ${r.summary}${acts ? `\n${acts}` : ''}\n${more.length ? `${more.join(', ')}. ` : ''}${where}`;
}
/** Told in Settings and on the first card. */
export const keptNote = (goesTo: string | null) => `The transcript is written on this computer and saved in Documents, in Asku Pilot, Notes. ${goesTo ? `For the summary, the text of the transcript goes to ${goesTo}. The sound never does.` : 'The summary is written on this computer too.'} Say “don’t keep it” and nothing is saved.`;
