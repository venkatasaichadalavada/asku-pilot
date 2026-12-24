// Days, times and lengths as people say them: "tomorrow at 1", "on Friday", "the 5th", "half past three", "for an hour
// and a half". Shared by the calendar and the reminders that have no time. Nothing here touches the computer.

const two = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes());

const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const dayWord = '(?:sun|mon|tues?|wed(?:nes)?|thur?s?|fri|sat(?:ur)?)(?:day)?';
const dayLong = '(?:sun|mon|tues|wednes|thurs|fri|satur)day';
const monthWord = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const numbers: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const numberWord = Object.keys(numbers).join('|');

export interface DaySaid { /** Midnight at the start of that day. */ day: Date; /** The words that said it, to take out of the rest. */ text: string; /** "Tonight", "this evening": a hint for a time with no AM or PM. */ part?: 'morning' | 'afternoon' | 'evening' | 'night' }

/** The day that is meant, or null when none is said. A weekday is the next one, today included only with "this". */
export function readDay(text: string, now: Date): DaySaid | null {
  const s = text.toLowerCase(), today = startOf(now); let m: RegExpExecArray | null;
  if ((m = /\b(?:the )?day after tomorrow\b/.exec(s))) return { day: addDays(today, 2), text: m[0] };
  if ((m = /\b(?:for |on )?tomorrow(?: (morning|afternoon|evening|night))?\b/.exec(s))) return { day: addDays(today, 1), text: m[0], ...(m[1] ? { part: m[1] as 'morning' } : {}) };
  if ((m = /\b(?:for |on )?(?:today|this (morning|afternoon|evening)|(tonight))\b/.exec(s))) return { day: today, text: m[0], ...(m[1] ? { part: m[1] as 'morning' } : m[2] ? { part: 'night' } : {}) };
  // A short name needs a word before it: "the sun is out" names no day.
  if ((m = new RegExp(`\\b(?:(?:on|for|by|this|coming) )?(next )?(${dayLong})(?: (morning|afternoon|evening|night))?\\b`).exec(s)) || (m = new RegExp(`\\b(?:(?:on|for|by|this|coming) (next )?|(next ))(${dayWord})(?: (morning|afternoon|evening|night))?\\b`).exec(s)) && (m = [m![0], m![1] ?? m![2], m![3], m![4]] as unknown as RegExpExecArray)) {
    const which = days.findIndex((d) => d.startsWith(m![2]!.slice(0, 3))); if (which < 0) return null;
    let ahead = (which - today.getDay() + 7) % 7; if (ahead === 0 && !/^this /.test(m[0])) ahead = 7;
    // "Next Friday" said on a Monday is the Friday of the week after.
    if (m[1] && ahead < 7 - ((today.getDay() + 6) % 7)) ahead += 7;
    return { day: addDays(today, ahead), text: m[0], ...(m[3] ? { part: m[3] as 'morning' } : {}) };
  }
  const year = (mo: number, d: number, y?: string) => { let it = new Date(y ? Number(y) : today.getFullYear(), mo, d); if (!y && it < today) it = new Date(today.getFullYear() + 1, mo, d); return it.getMonth() === mo && it.getDate() === d ? it : null; };
  if ((m = new RegExp(`\\b(?:on |for |by )?(?:the )?(${monthWord})\\.? (\\d{1,2})(?:st|nd|rd|th)?(?:,? (20\\d\\d))?\\b`).exec(s)) || (m = new RegExp(`\\b(?:on |for |by )?(?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?: of)? (${monthWord})\\.?(?:,? (20\\d\\d))?\\b`).exec(s))) {
    const first = /^\d/.test(m[1]!), mo = months.findIndex((x) => x.startsWith((first ? m![2]! : m![1]!).slice(0, 3))), it = year(mo, Number(first ? m[1] : m[2]), m[3]);
    return it ? { day: it, text: m[0] } : null;
  }
  if ((m = /\b(?:on |for |by )the (\d{1,2})(?:st|nd|rd|th)\b/.exec(s))) {
    const d = Number(m[1]); let it = new Date(today.getFullYear(), today.getMonth(), d); if (it < today) it = new Date(today.getFullYear(), today.getMonth() + 1, d);
    return it.getDate() === d ? { day: it, text: m[0] } : null;
  }
  if ((m = /\b(?:on |for )?next week\b/.exec(s))) return { day: addDays(today, 7), text: m[0] };
  return null;
}

export interface ClockSaid { /** Minutes after midnight. */ at: number; text: string; /** AM or PM was said, or a word such as noon. */ sure: boolean }
const hourOf = (h: number, half: string | undefined, part: string | undefined): { h: number; sure: boolean } | null => {
  if (h > 23) return null;
  if (half === 'p') return { h: h < 12 ? h + 12 : h, sure: true };
  if (half === 'a') return { h: h === 12 ? 0 : h, sure: true };
  if (h > 12 || h === 0) return { h, sure: true };
  if (part === 'morning') return { h: h === 12 ? 0 : h, sure: true };
  if (part) return { h: h < 12 && !(part === 'afternoon' && h === 12) ? h + 12 : h, sure: true };
  // With no AM or PM a small number is the afternoon: nobody has lunch at 1 at night.
  return { h: h >= 1 && h <= 7 ? h + 12 : h, sure: false };
};
const num = `(\\d{1,2}|${numberWord})`, toN = (w: string) => numbers[w] ?? Number(w);
const half = '(a\\.?m\\b\\.?|p\\.?m\\b\\.?)';
/** A time of day anywhere in the words. `part` is what the day said: "tonight at 8". */
export function readClock(text: string, part?: string): ClockSaid | null {
  const s = text.toLowerCase(); let m: RegExpExecArray | null;
  const tail = '(?: in the (morning|afternoon|evening)| at (night)| (tonight))?';
  if ((m = /\b(?:at |by |around |for )?(noon|midday|midnight)\b/.exec(s))) return { at: m[1] === 'midnight' ? 0 : 720, text: m[0], sure: true };
  if ((m = new RegExp(`\\b(?:at |by |around )?(half|quarter) (past|to) ${num}(?: ?${half})?${tail}`).exec(s))) {
    const p = m[5] ?? m[6] ?? m[7] ?? part, h = hourOf(toN(m[3]!), m[4]?.[0], p ? (p === 'tonight' ? 'night' : p) : undefined); if (!h) return null;
    const add = m[1] === 'half' ? 30 : 15, at = m[2] === 'past' ? h.h * 60 + add : h.h * 60 - add;
    return { at: (at + 1440) % 1440, text: m[0], sure: h.sure };
  }
  // "At 5", "at 5:30", "at 5 30 pm", "around 3 o'clock", "at five".
  if ((m = new RegExp(`\\b(?:at|by|around|for) ${num}(?:[:.]([0-5]\\d)| ([0-5]\\d)(?= ?[ap]\\.?m\\b))?(?: ?o.?clock)?(?: ?${half})?${tail}(?![\\d:]|(?:st|nd|rd|th)\\b| ?(?:people|persons?|min(?:ute)?s?|hours?|days?|weeks?|percent|degrees|dollars|rupees|%))`).exec(s))) {
    const p = m[5] ?? m[6] ?? m[7] ?? part, h = hourOf(toN(m[1]!), m[4]?.[0], p ? (p === 'tonight' ? 'night' : p) : undefined); if (!h) return null;
    return { at: h.h * 60 + Number(m[2] ?? m[3] ?? 0), text: m[0], sure: h.sure };
  }
  // "5pm", "5:30 pm", "3 o'clock", "17:30" with no "at".
  if ((m = new RegExp(`\\b${num}(?:[:.]([0-5]\\d))? ?${half}${tail}`).exec(s))) { const h = hourOf(toN(m[1]!), m[3]![0], undefined); return h ? { at: h.h * 60 + Number(m[2] ?? 0), text: m[0], sure: true } : null; }
  if ((m = new RegExp(`\\b${num} ?o.?clock${tail}`).exec(s))) { const p = m[2] ?? m[3] ?? m[4] ?? part, h = hourOf(toN(m[1]!), undefined, p ? (p === 'tonight' ? 'night' : p) : undefined); return h ? { at: h.h * 60, text: m[0], sure: h.sure } : null; }
  if ((m = /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(s))) { const h = hourOf(Number(m[1]), undefined, part); return h ? { at: h.h * 60 + Number(m[2]), text: m[0], sure: h.sure } : null; }
  return null;
}

const count: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10, fifteen: 15, twenty: 20, thirty: 30, 'forty five': 45, ninety: 90, half: 0.5 };
/** How long, in minutes: "for 2 hours", "for an hour and a half", "for 45 minutes", "a 30 minute". */
export function readLength(text: string): { minutes: number; text: string } | null {
  const s = text.toLowerCase(), n = `(\\d{1,3}(?:\\.5)?|${Object.keys(count).sort((a, b) => b.length - a.length).join('|')})`; let m: RegExpExecArray | null;
  const of = (w: string) => count[w] ?? Number(w);
  if ((m = /\bfor (?:an|one|1) hour and a half\b|\bfor (?:an |one |1 )?hour and (?:a )?half\b/.exec(s))) return { minutes: 90, text: m[0] };
  if ((m = /\bfor half an hour\b/.exec(s))) return { minutes: 30, text: m[0] };
  if ((m = new RegExp(`\\bfor ${n}(?: and a half)? ?(?:hours?|hrs?)(?: (?:and )?${n} ?(?:minutes?|mins?))?\\b`).exec(s))) return { minutes: Math.round(of(m[1]!) * 60 + (/and a half/.test(m[0]) ? 30 : 0) + (m[2] ? of(m[2]) : 0)), text: m[0] };
  if ((m = new RegExp(`\\bfor ${n} ?(?:minutes?|mins?)\\b`).exec(s))) return { minutes: Math.round(of(m[1]!)), text: m[0] };
  if ((m = new RegExp(`\\b(?:an? )?${n}[ -](minute|min|hour)\\b`).exec(s))) return { minutes: Math.round(of(m[1]!) * (m[2] === 'hour' ? 60 : 1)), text: m[0] };
  return null;
}

/** "From 1 to 2", "1 to 2:30 pm", "between 3 and 4", "1-2pm": both ends, read together so that one PM serves both. */
export function readSpan(text: string, part?: string): { from: number; to: number; text: string } | null {
  const s = text.toLowerCase(), t = `(\\d{1,2})(?:[:.]([0-5]\\d))?(?: ?${half})?`;
  const m = new RegExp(`\\b(?:from |between |at )?${t} ?(?:to|until|till|and|-|–) ?${t}\\b`).exec(s); if (!m || !/\b(?:from|between)\b|[ap]\.?m|:\d\d|\d ?(?:-|–) ?\d/.test(m[0])) return null;
  if (/\band\b/.test(m[0]) && !/^between/.test(m[0].trim())) return null;
  const end = hourOf(Number(m[4]), m[6]?.[0], part), sameHalf = m[3]?.[0] ?? (m[6] && Number(m[1]) <= Number(m[4]) % 12 + (Number(m[4]) === 12 ? 12 : 0) ? m[6][0] : undefined);
  let start = hourOf(Number(m[1]), sameHalf, part); if (!start || !end) return null;
  // "11 to 1" crosses noon: the start is the morning.
  if (!m[3] && m[6]?.[0] === 'p' && Number(m[1]) > Number(m[4]) && Number(m[1]) < 12) start = { h: Number(m[1]), sure: true };
  const from = start.h * 60 + Number(m[2] ?? 0), to = end.h * 60 + Number(m[5] ?? 0);
  return to > from ? { from, to, text: m[0] } : null;
}

/** 13:05 as people read it. */
export const clockText = (minutes: number) => { const h = Math.floor(minutes / 60) % 24, m = minutes % 60; return `${h % 12 || 12}${m ? `:${two(m)}` : ''} ${h < 12 ? 'AM' : 'PM'}`; };
export const timeKey = (minutes: number) => `${two(Math.floor(minutes / 60) % 24)}:${two(minutes % 60)}`;
/** "Today", "tomorrow", or "Friday, December 26". */
export function dayText(day: Date, now: Date): string {
  const gap = Math.round((startOf(day).getTime() - startOf(now).getTime()) / 86_400_000);
  if (gap === 0) return 'today'; if (gap === 1) return 'tomorrow';
  const name = days[day.getDay()]!, cap = name[0]!.toUpperCase() + name.slice(1), mo = months[day.getMonth()]!;
  return gap > 1 && gap < 7 ? cap : `${cap}, ${mo[0]!.toUpperCase()}${mo.slice(1)} ${day.getDate()}`;
}
