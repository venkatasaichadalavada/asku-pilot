// "What's on my calendar today", "add lunch with Ravi tomorrow at 1", "move my 3 o'clock to 4", "clear my afternoon",
// "keep notes of the important things": what was asked, the scripts that ask the Mac's Calendar, and what he says.
// Nothing here touches the computer.
import { addDays, clockText, dayText, readClock, readDay, readLength, readSpan, startOf } from './when.ts';
import { scriptDate } from './reminders.ts';
import type { ScreenElement } from './types.ts';

export interface CalEvent { id: string; title: string; start: Date; end: Date; allDay: boolean; place: string; /** How many others are invited. */ people: number; calendar: string }
/** Which event is meant: by when it starts, by its name, or both. */
export interface Pick { day: Date; /** Minutes after midnight. */ at?: number; /** AM or PM was said. */ sure?: boolean; title?: string }
export type CalendarAsk =
  | { do: 'read'; from: Date; to: Date; label: string }
  | { do: 'add'; title: string; start: Date; end: Date; allDay: boolean; place: string }
  | { do: 'move'; which: Pick; day?: Date; at?: number; sure?: boolean; /** "Back an hour": minutes later, or earlier when below zero. */ by?: number }
  | { do: 'clear'; from: Date; to: Date; label: string }
  | { do: 'delete'; which: Pick }
  | { do: 'notes' };

const hello = /^(?:(?:hey|hi|ok|okay)[, ]+)?(?:asku[, ]+)?(?:(?:can|could|would|will) you |please |i want (?:you )?to |i need (?:you )?to |i'd like (?:you )?to |go ahead and )*(?:please )?/i;
const tail = /(?:[, ]+(?:please|now|for me|right now|thanks|thank you))+$/i;
const kinds = 'meeting|meetings|call|calls|appointment|appointments|event|events|lunch|dinner|breakfast|brunch|coffee|standup|stand-up|interview|class|session|review|sync|catch[- ]?up|one on one|1:1|check-?in|demo|workshop|webinar|flight|birthday|party|reservation|booking|dentist|doctor|haircut|gym|training|lecture|exam|deadline';
const kind = new RegExp(`\\b(?:${kinds})\\b`, 'i');
const parts: Record<string, [number, number]> = { morning: [0, 12], afternoon: [12, 17], evening: [17, 24], night: [17, 24], day: [0, 24] };
const cut = (t: string, part: string) => { const i = t.toLowerCase().indexOf(part.toLowerCase()); return i < 0 ? t : `${t.slice(0, i)} ${t.slice(i + part.length)}`; };
const tidy = (t: string) => t.replace(/\s+/g, ' ').replace(/\s+,/g, ',').replace(/^[\s,:]+|[\s,:.]+$/g, '').trim();
const at = (day: Date, minutes: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(minutes / 60), minutes % 60);

/** A part of a day as a stretch of time: "tomorrow afternoon", "today", "this week". */
function stretch(s: string, now: Date): { from: Date; to: Date; label: string } {
  const day = readDay(s, now), base = day?.day ?? startOf(now), part = day?.part ?? /\b(morning|afternoon|evening|night)\b/.exec(s)?.[1];
  if (/\b(?:this|my|the(?: whole| entire)?|all) week\b/.test(s)) return { from: startOf(now), to: addDays(startOf(now), 7), label: 'this week' };
  if (/\bnext week\b/.test(s)) { const mon = addDays(startOf(now), ((8 - now.getDay()) % 7) || 7); return { from: mon, to: addDays(mon, 7), label: 'next week' }; }
  if (/\b(?:the )?weekend\b/.test(s)) { const sat = addDays(startOf(now), (6 - now.getDay() + 7) % 7); return { from: sat, to: addDays(sat, 2), label: 'this weekend' }; }
  const [a, b] = parts[part ?? 'day']!, name = dayText(base, now);
  return { from: at(base, a * 60), to: b === 24 ? addDays(base, 1) : at(base, b * 60), label: part && part !== 'day' ? (name === 'today' ? (part === 'night' ? 'tonight' : `this ${part}`) : `${name} ${part}`) : name };
}

/** "My 3 o'clock", "the 2:30 meeting", "lunch with Ravi", "tomorrow's standup". */
function pick(said: string, now: Date): Pick | null {
  let s = said.replace(/\b(tomorrow|today|tonight|(?:sun|mon|tues|wednes|thurs|fri|satur)day)'s\b/i, '$1'); const day = readDay(s, now); if (day) s = cut(s, day.text);
  const clock = readClock(`at ${s.replace(/^(?:my|the|our) /i, '')}`, day?.part) ?? readClock(s, day?.part);
  if (clock) s = cut(`at ${s.replace(/^(?:my|the|our) /i, '')}`, clock.text);
  const title = tidy(s.replace(/\b(?:my|the|our|that|this|a|an|from (?:my |the )?calendar|on (?:my |the )?calendar|in (?:my |the )?calendar)\b/gi, ' '));
  // "My 3 o'clock meeting": the word says what it is, not what it is called.
  const name = clock ? tidy(title.replace(new RegExp(`^(?:${kinds})$`, 'i'), '')) : title;
  if (!clock && (!name || name.split(' ').length > 8)) return null;
  return { day: day?.day ?? startOf(now), ...(clock ? { at: clock.at, sure: clock.sure } : {}), ...(name && !/^(?:one|thing|it)$/i.test(name) ? { title: name } : {}) };
}

export function calendarAsk(words: string, now: Date): CalendarAsk | null {
  const text = words.trim().replace(/[’‘]/g, "'").replace(/[.!?]+$/, '').replace(hello, '').replace(tail, '').trim(), s = text.toLowerCase(); let m: RegExpExecArray | null;
  if (!s || s.length > 200) return null;

  // Notes of what matters.
  if (/\b(?:notes?|note down|write down|jot down|list)\b/.test(s) && /\bimportant\b/.test(s) && (/\b(?:calendar|schedule|agenda|meetings?|events?|appointments?)\b/.test(s) || /\bimportant (?:things|stuff|ones)\b.*\b(?:today|tomorrow|this week)\b/.test(s))) return { do: 'notes' };

  // What is on it. Two things in one breath, or a search for a free hour, go on as an ordinary task.
  const plainAsk = !/\b(?:and then|then|and (?!tomorrow\b|the day after\b))\b/.test(s) && !/\bfree (?:slots?|time|hours?|spots?)\b|\bhours? free\b|\bfind (?:a )?time\b/.test(s);
  const mine = "(?:my|the|our)";
  if (/^(?:what(?:'s| is| do i have| have i got| am i doing|'s happening|'s going on)|what'?s|show(?: me)?|read(?: me)?|tell me|list|check|open|pull up|give me|how does|how'?s)\b/.test(s) && new RegExp(`\\b(?:(?:on|in|for|about) ${mine} (?:calendar|schedule|agenda|diary)|(?:${mine} (?:calendar|schedule|agenda)|(?:my|our) (?:day|week|meetings|appointments|events))\\b|what'?s next\\b)`).test(s) && !/\b(?:app|settings?|color|colour|share|sharing|sync|invite)\b/.test(s) && plainAsk) {
    if (/^open (?:my |the )?calendar$/.test(s)) return null;
    return { do: 'read', ...stretch(s, now) };
  }
  if ((m = /^(?:what (?:do|did) i have|what have i got|what(?:'s| is) (?:on|happening|planned|scheduled|coming up|up)|what am i doing|do i have (?:anything|something|any (?:meetings?|events?|appointments?|calls?|plans))|have i got (?:anything|any (?:meetings?|plans))|am i (?:free|busy|available)|any(?:thing)? (?:meetings?|events?|appointments?)|what (?:meetings?|events?|appointments?|calls?) (?:do i have|have i got|are there)|what does my (?:day|week|afternoon|morning|evening|calendar|schedule) look like|how(?:'s| is| does) my (?:day|week|afternoon|morning|evening|calendar|schedule)(?: look(?:ing)?)?)\b(.*)$/.exec(s)) && plainAsk) {
    const rest = m[1]!.trim();
    if (/^what(?:'s| is) (?:on|up)\b/.test(s) && !/\b(?:today|tonight|tomorrow|calendar|schedule|agenda|week|weekend|morning|afternoon|evening|(?:sun|mon|tues|wednes|thurs|fri|satur)day)\b/.test(rest)) return null;
    if (!rest || /^(?:on|for|in the (?:morning|afternoon|evening)|this|next|today|tonight|tomorrow|scheduled|planned|coming|like|the day|\w+day)\b/.test(rest) && !/\b(?:tv|netflix|sale|menu|news|mind|screen|page|list|fridge|website|internet|youtube)\b/.test(rest)) return { do: 'read', ...stretch(s, now) };
    return null;
  }

  // A stretch of the day made empty.
  if ((m = /^(?:clear|cancel|free up|free|empty|wipe|delete|remove)(?: out| up)? (?:everything|all(?: (?:of )?(?:my|the))?(?: (?:meetings|events|appointments|calls|plans))?|my (?:whole |entire )?(?:calendar|schedule|day|morning|afternoon|evening|meetings|events|appointments|week)|the (?:whole |entire |rest of (?:the |my ))?(?:day|morning|afternoon|evening|calendar))\b(.*)$/.exec(s))) {
    const rest = m[1]!.trim();
    if (!/\b(?:calendar|schedule|day|morning|afternoon|evening|night|meetings?|events?|appointments?|today|tonight|tomorrow|week|(?:sun|mon|tues|wednes|thurs|fri|satur)day)\b/.test(s) || /\b(?:notifications?|downloads?|desktop|cache|history|cookies|trash|bin|inbox|emails?|cart|tabs|screen|clipboard|chat|messages)\b/.test(s)) return null;
    if (rest && !/^(?:on|for|in|from|today|tonight|tomorrow|this|next|after|(?:on )?\w+day)\b/.test(rest)) return null;
    return { do: 'clear', ...stretch(s, now) };
  }

  // One event moved.
  if ((m = /^(?:move|reschedule|push|shift|bump|change|postpone|delay|bring)(?: back| forward| up)? (.+?)(?: (?:to|till|until|for) (.+)|(?: (back|forward|later|earlier|up))?(?: by)? ((?:\d{1,3}|an?|one|two|three|half an?) ?(?:hours?|hrs?|minutes?|mins?)(?: and a half)?)(?: (later|earlier|back|forward))?)$/.exec(s))) {
    const which = pick(m[1]!, now), named = kind.test(m[1]!) || /\bo'?clock\b|\d ?(?:[ap]\.?m)\b|^(?:my|the) \d{1,2}(?::\d\d)?$/.test(m[1]!);
    if (!which || !named || /\b(?:file|folder|window|tab|app|photo|picture|email|message|cursor|mouse|slide|column|row|cell|layer|icon|text|paragraph|money|funds|\$)\b/.test(m[1]!)) return null;
    if (m[2]) {
      const day = readDay(m[2], now), clock = readClock(/^\d|^(?:half|quarter|noon|midnight)/.test(m[2].replace(day?.text ?? '\u0000', '').trim()) ? `at ${m[2].replace(day?.text ?? '\u0000', '').trim()}` : m[2], day?.part);
      if (!day && !clock) return null;
      const left = tidy(cut(cut(/^\d|^(?:half|quarter|noon|midnight)/.test(m[2]) && !day ? `at ${m[2]}` : m[2], day?.text ?? '\u0000'), clock?.text ?? '\u0000').replace(/\b(?:at|on|instead|the same time|same time)\b/g, ' ')); if (left) return null;
      return { do: 'move', which, ...(day ? { day: day.day } : {}), ...(clock ? { at: clock.at, sure: clock.sure } : day?.part ? { at: ({ morning: 9, afternoon: 14, evening: 18, night: 20 })[day.part] * 60, sure: true } : {}) };
    }
    const len = readLength(`for ${m[4]}`); if (!len) return null;
    const dir = `${m[3] ?? ''} ${m[5] ?? ''} ${s.split(' ')[0]}`, earlier = /\b(?:earlier|forward|up|bring)\b/.test(dir) && !/\b(?:back|later|push|postpone|delay)\b/.test(dir);
    return { do: 'move', which, by: earlier ? -len.minutes : len.minutes };
  }

  // One event taken off.
  if ((m = /^(?:cancel|delete|remove|drop|get rid of|take) (.+?)(?: (?:from|off|out of) (?:my |the )?(?:calendar|schedule|agenda|diary))?$/.exec(s)) && !/^take\b/.test(s) || (m = /^take (.+?) (?:off|out of) (?:my |the )?(?:calendar|schedule)$/.exec(s))) {
    const onCal = /\b(?:from|off|out of) (?:my |the )?(?:calendar|schedule|agenda|diary)$/.test(s), which = pick(m[1]!, now);
    const named = onCal || kind.test(m[1]!) && /^(?:my|the|our|tomorrow|today|tonight)\b/.test(m[1]!) || /\bo'?clock\b|^(?:my|the) \d{1,2}(?::\d\d)? ?(?:[ap]\.?m\.?)?(?: (?:today|tomorrow|tonight|on \w+day))?$/.test(m[1]!);
    if (!which || !named || /\b(?:order|subscription|membership|file|folder|download|email|message|app|account|alarm|timer|reminder|automation|route|ticket|trip|plan|payment|transfer|upload|print|photo|tab|note)\b/.test(m[1]!)) return null;
    if (/\b(?:everything|all)\b/.test(m[1]!)) return null;
    return { do: 'delete', which };
  }

  // Something new.
  const made = /^(add|schedule|put|create|make|set up|book|block|pencil in|plan|new)\b/.exec(s); if (!made) return null;
  // Something that repeats needs more than he can set from here: that goes on as an ordinary task.
  if (/\b(?:every|each|daily|weekly|monthly|yearly|recurring|repeating|weekdays)\b/.test(s)) return null;
  const verb = made[1]!, onCal = /\b(?:to|on|in|into) (?:my |the |our )?(?:calendar|schedule|diary|agenda)\b/.test(s);
  if (/\b(?:to|on|in|into) (?:my |the |our )?(?:shopping |to-?do |todo |grocery |reading |watch |wish )?(?:list|cart|basket|notes?|playlist|queue|slides?|doc(?:ument)?|sheet|spreadsheet|page|bookmarks|favou?rites|contacts|dock|desktop)\b/.test(s)) return null;
  if (/\b(?:email|e-mail|message|text|post|tweet|send|reminder|alarm|timer|automation|route|table for|uber|taxi|cab|hotel|ticket|tickets)\b/.test(s) && !onCal) return null;
  if (/^(?:make|create|new|plan|book|set up|block)$/.test(verb) && !onCal && !kind.test(s) && !/^block\b.*\b(?:time|hour|slot|afternoon|morning)\b/.test(s)) return null;
  if (/^(?:put|pencil in)$/.test(verb) && !onCal && !kind.test(s)) return null;
  let rest = text.slice(verb.length).trim().replace(/\b(?:to|on|in|into) (?:my |the |our )?(?:calendar|schedule|diary|agenda)\b/i, ' ');
  const day = readDay(rest, now); if (day) rest = cut(rest, day.text);
  const span = readSpan(rest, day?.part); if (span) rest = cut(rest, span.text);
  const clock = span ? null : readClock(rest, day?.part); if (clock) rest = cut(rest, clock.text);
  const len = readLength(rest); if (len) rest = cut(rest, len.text);
  if (!day && !clock && !span) return null;
  // "Add a slide at 3" is about something else: with no day said, it has to be a kind of event.
  if (!onCal && !kind.test(s) && (!day || /\b(?:slide|row|column|cell|page|tab|item|task|comment|filter|bookmark|photo|song|track|layer|line|paragraph|section|file|folder)s?\b/.test(s))) return null;
  const allDay = !clock && !span && !day?.part; if (allDay && !onCal && !/\b(?:birthday|holiday|anniversary|day off|vacation|trip|event|deadline|exam)\b/.test(s)) return null;
  // Where: what follows a last "at" or "in" that begins with a capital, in their own letters.
  let place = ''; const where = /\s(?:at|in) ((?:the |my )?[A-Z0-9][^,]{1,60})$/.exec(tidy(rest)); if (where && !/^(?:the |my )?(?:morning|afternoon|evening|office hours)$/i.test(where[1]!)) { place = where[1]!.trim(); rest = tidy(rest).slice(0, where.index); }
  const title = tidy(rest.replace(/^(?:me |us )?(?:an? |the |another |one )?(?:new )?(?:(?:calendar )?(?:event|entry|appointment)(?: (?:called|named|titled|for|to))?\s+)?/i, '').replace(/^(?:an? |the )?(?:meeting|call|session) (?:called|named|titled) /i, '').replace(/^(?:called|named|titled)\s+/i, '').replace(/\s+(?:at|on|for|from|in|by|and)$/i, '').replace(/^(?:for|to|about)\s+(?=\S+ing\b|the\b)/i, ''));
  const name = tidy(title.replace(/^(?:an? |the )(?=(?:meeting|call|appointment|lunch|dinner|breakfast|coffee|session|interview)\b)/i, '').replace(/^time (?:for|to) /i, ''));
  if (!name || name.split(' ').length > 14 || /^(?:it|this|that|one|something|event|a|an|the)$/i.test(name)) return null;
  const base = day?.day ?? startOf(now), minutes = len?.minutes ?? (/\b(?:call|standup|stand-up|check-?in|sync|catch[- ]?up)\b/i.test(name) ? 30 : 60);
  if (allDay) return { do: 'add', title: cap(name), start: base, end: addDays(base, 1), allDay: true, place };
  const from = span ? span.from : clock ? clock.at : ({ morning: 9, afternoon: 14, evening: 18, night: 20 })[day!.part!] * 60;
  let start = at(base, from); if (!day && start <= now) start = addDays(start, 1);
  if (day && start <= now && dayText(base, now) === 'today' && !clock?.sure && !span) return null;
  return { do: 'add', title: cap(name), start, end: span ? at(startOf(start), span.to) : new Date(start.getTime() + minutes * 60_000), allDay: false, place };
}
const cap = (t: string) => t[0]!.toUpperCase() + t.slice(1);

// ---- What matters

const weighty = /\b(?:interview|exam|flight|doctor|deadline)s?\b/i;
/** Worth a note: other people are in it, it is somewhere, it is one of a few words, or it takes more than an hour. A whole day counts by the first three only. */
export function important(e: CalEvent): boolean {
  return e.people > 0 || !!e.place.trim() || weighty.test(e.title) || !e.allDay && e.end.getTime() - e.start.getTime() > 60 * 60_000;
}
const byStart = (a: CalEvent, b: CalEvent) => Number(b.allDay) - Number(a.allDay) || a.start.getTime() - b.start.getTime();
export const timesOf = (e: CalEvent) => (e.allDay ? 'All day' : `${clockText(e.start.getHours() * 60 + e.start.getMinutes())} to ${clockText(e.end.getHours() * 60 + e.end.getMinutes())}`);
const lineOf = (e: CalEvent) => `${timesOf(e)}: ${e.title}${e.place.trim() ? `, ${e.place.trim().split('\n')[0]}` : ''}${e.people ? `, with ${e.people} ${e.people === 1 ? 'other' : 'others'}` : ''}`;
export interface Note { title: string; /** Plain lines, an empty one between the days. */ lines: string[]; count: number; flagged: number }
/** The note for today and tomorrow: per day the important ones first, each with its times. */
export function importantNote(events: CalEvent[], now: Date): Note {
  const lines: string[] = []; let count = 0, flagged = 0;
  for (const [i, name] of ['Today', 'Tomorrow'].entries()) {
    const day = addDays(startOf(now), i), mine = events.filter((e) => startOf(e.start).getTime() === day.getTime()).sort(byStart), first = mine.filter(important), rest = mine.filter((e) => !important(e));
    if (lines.length) lines.push('');
    lines.push(`${name}, ${day.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}`);
    if (!mine.length) lines.push('Nothing on the calendar.');
    for (const e of first) lines.push(`Important. ${lineOf(e)}`);
    for (const e of rest) lines.push(lineOf(e));
    count += mine.length; flagged += first.length;
  }
  return { title: `Important on my calendar, ${now.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`, lines, count, flagged };
}
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** The note as Notes on a Mac takes it. */
export const noteHtml = (n: Note) => `<div><h1>${esc(n.title)}</h1></div>${n.lines.map((l) => (l ? `<div>${/^Important\. /.test(l) ? `<b>${esc(l)}</b>` : esc(l)}</div>` : '<div><br></div>')).join('')}`;
/** And as a text file. */
export const noteText = (n: Note) => `${n.title}\r\n\r\n${n.lines.join('\r\n')}\r\n`;

// ---- Which event

/** The event that is meant. Several when he has to ask, none when nothing fits. A time said with no AM or PM fits either half of the day. */
export function findEvents(events: CalEvent[], p: Pick): CalEvent[] {
  const day = events.filter((e) => !e.allDay && startOf(e.start).getTime() === startOf(p.day).getTime()), mins = (e: CalEvent) => e.start.getHours() * 60 + e.start.getMinutes();
  const words = (p.title ?? '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !/^(?:with|the|and|for|my|meeting|call|appointment|event)$/.test(w));
  const named = (e: CalEvent) => !words.length || words.every((w) => e.title.toLowerCase().includes(w));
  let hit = day.filter((e) => (p.at === undefined || mins(e) === p.at) && named(e));
  if (!hit.length && p.at !== undefined && !p.sure) hit = day.filter((e) => mins(e) === (p.at! + 720) % 1440 && named(e));
  if (!hit.length && p.at === undefined && words.length) hit = events.filter((e) => e.allDay && startOf(e.start).getTime() === startOf(p.day).getTime() && named(e));
  return hit.sort(byStart);
}
/** Everything that starts in a stretch, without whole-day entries: a birthday is not cleared with the afternoon. */
export const within = (events: CalEvent[], from: Date, to: Date): CalEvent[] => events.filter((e) => !e.allDay && e.start >= from && e.start < to).sort(byStart);
/** Where an event goes: the new start and end, as long as it was. */
export function moved(e: CalEvent, a: { day?: Date; at?: number; sure?: boolean; by?: number }): { start: Date; end: Date } {
  const long = e.end.getTime() - e.start.getTime(); let start: Date;
  if (a.by !== undefined) start = new Date(e.start.getTime() + a.by * 60_000);
  else {
    const day = a.day ?? startOf(e.start); let mins = a.at ?? e.start.getHours() * 60 + e.start.getMinutes();
    // "Move my 3 o'clock to 4" stays in the same half of the day as it was.
    if (a.at !== undefined && !a.sure && e.start.getHours() >= 12 !== mins >= 720 && mins % 720 !== 0) mins = (mins + 720) % 1440;
    start = at(day, mins);
  }
  return { start, end: new Date(start.getTime() + long) };
}

// ---- What he says

const whenOf = (start: Date, end: Date, now: Date) => `${clockText(start.getHours() * 60 + start.getMinutes())} to ${clockText(end.getHours() * 60 + end.getMinutes())} ${dayText(start, now)}`;
export function agenda(events: CalEvent[], label: string, from: Date, to: Date, now: Date): string {
  const mine = events.filter((e) => e.start >= from && e.start < to || e.allDay && e.start < to && e.end > from).sort((a, b) => startOf(a.start).getTime() - startOf(b.start).getTime() || byStart(a, b));
  const on = /^(?:today|tomorrow|tonight|this|next)/.test(label) ? label : `on ${label}`;
  if (!mine.length) return `**Nothing on your calendar ${on}.**`;
  const many = to.getTime() - from.getTime() > 86_400_000 + 3_600_000;
  return `**${mine.length === 1 ? 'One thing' : `${mine.length} things`} on your calendar ${on}.**\n${mine.slice(0, 12).map((e) => `${many ? `${dayText(e.start, now).replace(/^t/, (c) => c.toUpperCase())}, ` : ''}${lineOf(e)}`).join('\n')}${mine.length > 12 ? `\nAnd ${mine.length - 12} more.` : ''}`;
}
export interface Card { yes: string; title: string; detail: string; preview: string }
export const moveCard = (e: CalEvent, to: { start: Date; end: Date }, now: Date): Card => ({ yes: 'Yes, move it', title: 'Move this event?', detail: `“${e.title}”${e.people ? `, with ${e.people} ${e.people === 1 ? 'other' : 'others'} invited` : ''}`, preview: `From ${whenOf(e.start, e.end, now)}\nTo ${whenOf(to.start, to.end, now)}` });
export const deleteCard = (list: CalEvent[], now: Date): Card => ({ yes: list.length === 1 ? 'Yes, delete it' : `Yes, delete all ${list.length}`, title: list.length === 1 ? 'Delete this event?' : `Delete these ${list.length} events?`, detail: list.length === 1 ? `“${list[0]!.title}”` : 'From your calendar', preview: list.slice(0, 8).map((e) => `${e.title}: ${whenOf(e.start, e.end, now)}`).join('\n') + (list.length > 8 ? `\nAnd ${list.length - 8} more` : '') });
export const addedSays = (a: { title: string; start: Date; end: Date; allDay: boolean; place: string }, now: Date) => `**“${a.title}” is on your calendar ${a.allDay ? `${/^to/.test(dayText(a.start, now)) ? '' : 'on '}${dayText(a.start, now)}` : `${dayText(a.start, now)}, ${clockText(a.start.getHours() * 60 + a.start.getMinutes())} to ${clockText(a.end.getHours() * 60 + a.end.getMinutes())}`}${a.place ? `, at ${a.place}` : ''}.**`;

// ---- The Mac's Calendar and Notes, asked through osascript. Dates go in and come out as numbers.

const sep = '\u001f';
const helper = ['on t(x)', '  try', '    if x is missing value then return ""', '    return x as text', '  on error', '    return ""', '  end try', 'end t'];
const dateOut = (v: string) => `my t(year of ${v}) & us & my t((month of ${v}) as integer) & us & my t(day of ${v}) & us & my t(time of ${v})`;
/** Every event that starts in the stretch, one per line. Repeats are only found on the day they were first made: Calendar's scripting gives no more. */
export function readScript(from: Date, to: Date): string {
  return [...helper, 'on run argv', ...scriptDate('a', from).map((l) => `  ${l}`), ...scriptDate('b', to).map((l) => `  ${l}`), '  set us to ASCII character 31', '  set out to {}', '  tell application "Calendar"', '    repeat with c in calendars', '      set cn to my t(name of c)',
    '      repeat with e in (every event of c whose start date >= a and start date < b)', '        set s to start date of e', '        set f to end date of e', '        set n to 0', '        try', '          set n to count of attendees of e', '        end try',
    `        set end of out to my t(uid of e) & us & my t(summary of e) & us & ${dateOut('s')} & us & ${dateOut('f')} & us & my t(allday event of e) & us & my t(location of e) & us & my t(n) & us & cn`,
    '      end repeat', '    end repeat', '  end tell', '  set AppleScript\'s text item delimiters to linefeed', '  return out as text', 'end run'].join('\n');
}
/** What `readScript` printed, as events. Lines that are not whole are left out. */
export function parseEvents(out: string): CalEvent[] {
  const list: CalEvent[] = [];
  for (const line of out.split(/\r?\n/)) {
    const f = line.split(sep); if (f.length < 14 || !f[0]) continue;
    const n = f.slice(2, 10).map(Number); if (n.some((x) => !Number.isFinite(x))) continue;
    const d = (i: number) => new Date(n[i]!, n[i + 1]! - 1, n[i + 2]!, 0, 0, n[i + 3]!);
    list.push({ id: f[0], title: f[1]!.trim() || 'No title', start: d(0), end: d(4), allDay: f[10] === 'true', place: f[11]!.trim(), people: Number(f[12]) || 0, calendar: f[13]!.trim() });
  }
  return list;
}
/** A new event. Arguments: title, place, and the calendar's name or nothing for the first one that can be written to. Prints its id. */
export function addScript(start: Date, end: Date, allDay: boolean): string {
  return ['on run argv', ...scriptDate('a', start).map((l) => `  ${l}`), ...scriptDate('b', end).map((l) => `  ${l}`), '  tell application "Calendar"', '    if (item 3 of argv) is "" then', '      set c to first calendar whose writable is true', '    else', '      set c to calendar (item 3 of argv)', '    end if',
    `    set e to make new event at end of events of c with properties {summary:(item 1 of argv), start date:a, end date:b, allday event:${allDay}}`, '    if (item 2 of argv) is not "" then set location of e to (item 2 of argv)', '    return uid of e', '  end tell', 'end run'].join('\n');
}
/** One event at a new time. Arguments: its id and its calendar's name. The end is set first when it moves later, so that it never ends before it starts. */
export function moveScript(start: Date, end: Date): string {
  return ['on run argv', ...scriptDate('a', start).map((l) => `  ${l}`), ...scriptDate('b', end).map((l) => `  ${l}`), '  tell application "Calendar"', '    set e to first event of calendar (item 2 of argv) whose uid is (item 1 of argv)', '    if b > (end date of e) then', '      set end date of e to b', '      set start date of e to a', '    else', '      set start date of e to a', '      set end date of e to b', '    end if', '    return uid of e', '  end tell', 'end run'].join('\n');
}
/** One event taken off. Arguments: its id and its calendar's name. */
export const deleteScript = (): string => ['on run argv', '  tell application "Calendar"', '    delete (first event of calendar (item 2 of argv) whose uid is (item 1 of argv))', '  end tell', '  return "ok"', 'end run'].join('\n');
/** A new note. Arguments: its title and its text as HTML. */
export const noteScript = (): string => ['on run argv', '  tell application "Notes"', '    make new note with properties {name:(item 1 of argv), body:(item 2 of argv)}', '  end tell', '  return "ok"', 'end run'].join('\n');

// ---- Windows. There is no way in without a window, so the calendar app is opened and read as it shows itself.

/** The calendar app that is there: the Outlook that comes with Windows 11, or the older Calendar. */
export const winCalendar = 'outlookcal:';
const span12 = /(\d{1,2})(?::(\d\d))? ?([ap])\.?m\.? ?(?:to|-|–|until) ?(\d{1,2})(?::(\d\d))? ?([ap])\.?m\.?/i;
/** Events as the calendar app names them for a screen reader: "Lunch with Ravi, 1:00 PM to 2:00 PM, Thursday, December 24, 2026, Cafe Uno". Only those on `day`, when a line says its day. */
export function winEvents(elements: ScreenElement[], day: Date): CalEvent[] {
  const list: CalEvent[] = [], seen = new Set<string>(), h = (n: string, half: string) => (Number(n) % 12) + (half.toLowerCase() === 'p' ? 12 : 0);
  for (const e of elements) {
    const t = (e.name || e.value || '').trim(); if (!t || t.length > 300 || /^(?:textfield|textarea|tab|menuitem|menu|slider)$/.test(e.role)) continue;
    const m = span12.exec(t), whole = /\ball[- ]day\b/i.test(t); if (!m && !whole) continue;
    const date = /\b(january|february|march|april|may|june|july|august|september|october|november|december) (\d{1,2})(?:, (20\d\d))?/i.exec(t);
    if (date && (new Date(`${date[1]} 1, 2000`).getMonth() !== day.getMonth() || Number(date[2]) !== day.getDate())) continue;
    const title = t.split(/, | \u2022 |\n/)[0]!.replace(span12, '').replace(/^(?:event|meeting|appointment)[:,]? /i, '').trim(); if (!title || /^(?:all[- ]day|\d)/i.test(title) || seen.has(`${title}|${m?.[0] ?? ''}`)) continue;
    seen.add(`${title}|${m?.[0] ?? ''}`);
    const rest = t.split(', ').slice(1).filter((p) => !span12.test(p) && !/^(?:(?:sun|mon|tues|wednes|thurs|fri|satur)day|january|february|march|april|may|june|july|august|september|october|november|december|20\d\d|busy|free|tentative|out of office|working elsewhere|all[- ]day|recurring|organizer|no location)\b/i.test(p.trim()) && !/^\d{4}$/.test(p.trim()));
    const start = m ? at(day, h(m[1]!, m[3]!) * 60 + Number(m[2] ?? 0)) : startOf(day), end = m ? at(day, h(m[4]!, m[6]!) * 60 + Number(m[5] ?? 0)) : addDays(startOf(day), 1);
    list.push({ id: String(e.id), title, start, end, allDay: !m, place: (rest[0] ?? '').trim(), people: /\b(?:attendees?|invited|organizer)\b/i.test(t) ? 1 : 0, calendar: '' });
  }
  return list.sort(byStart);
}
