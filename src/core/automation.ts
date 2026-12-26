/** Tasks that run by themselves at a set time. Times are the clock on this computer. */
export interface Automation { id: string; task: string; time: string; /** 0 is Sunday. */ days: number[]; /** Only on this day, as 2026-12-24. */ once?: string; /** Instead of a time: again after this many minutes. */ every?: number; on: boolean; /** When it was made or last handled, so nothing runs twice. */ last: number }
export type When = Pick<Automation, 'time' | 'days' | 'once' | 'every'>;

const names = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], all = [0, 1, 2, 3, 4, 5, 6];
/** Words a task begins with. "At 3 people joined the call" and "daily routine for a nurse" begin with something else. */
const orders = /^(?:(?:please|then|also) )*(?:remind|tell|ask|open|close|play|pause|stop|start|launch|run|check|read|show|give|send|write|text|message|email|call|search|find|look|go|take|turn|set|make|create|clean|clear|empty|delete|download|upload|save|back ?up|copy|move|print|post|share|update|refresh|summari[sz]e|translate|order|book|buy|pay|log|sign|join|wake|say|put|add|mute|unmute|lock|restart|shut|quit|get|do|let|review|sort|record|draft|reply|fill|submit|renew|export|scan|sync|organi[sz]e|list|switch|install|see|water|drink|feed|plan|prepare|practi[sc]e|study|walk|exercise|stretch|compare|collect|count|track|watch)\b/i;
/** Something that is told, not asked for. */
const statement = /^(?:remind me )?(?:i|i'm|im|i'll|ill|we|we're|he|she|they|it|there|people|nobody|everyone) \w/i;
/** A time that was changed in the same breath: "at 5, no, 6". */
const changed = /\b(at|for|in|by) (\d{1,2}(?::\d\d)?(?: ?[ap]\.?m\.?)?)[, ]+(?:(?:no|wait|sorry|actually|i mean|i meant|make (?:it|that)|or rather)[, ]+)+(?:at )?(?=\d{1,2}(?::\d\d)?\b)/gi;
const two = (n: number) => String(n).padStart(2, '0');
export const dateOf = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
/** Late by up to this much still counts, for a computer that was asleep. After that it waits for the next time. */
const grace = 30 * 60_000;

export function validTime(t: unknown): t is string { return typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t); }

export function readAutomations(raw: unknown): Automation[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((a) => a && typeof a.id === 'string' && typeof a.task === 'string' && a.task.trim() && validTime(a.time)).slice(-50).map((a) => ({
    id: a.id, task: a.task.slice(0, 1000), time: a.time, on: a.on !== false, last: Number(a.last) || 0,
    days: Array.isArray(a.days) ? all.filter((d) => a.days.includes(d)) : all, ...(/^\d{4}-\d\d-\d\d$/.test(a.once ?? '') ? { once: a.once } : {}), ...(Number(a.every) >= 5 && Number(a.every) <= 1440 ? { every: Math.round(Number(a.every)) } : {}),
  }));
}

const at = (a: When, day: Date) => { const [h, m] = a.time.split(':').map(Number); return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m); };
const runsOn = (a: When, day: Date) => (a.once ? dateOf(day) === a.once : a.days.includes(day.getDay()));

/** The ones to start now. */
export function due(list: Automation[], now: Date): Automation[] {
  return list.filter((a) => {
    if (!a.on) return false;
    if (a.every) return now.getTime() - a.last >= a.every * 60_000;
    // Yesterday counts too, for something set to just before midnight.
    return [0, -1].some((back) => { const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + back), t = at(a, day).getTime(); return runsOn(a, day) && t > a.last && t <= now.getTime() && now.getTime() - t < grace; });
  });
}
export function nextRun(a: Automation, now: Date): Date | null {
  if (a.every) return new Date(Math.max(now.getTime(), a.last + a.every * 60_000));
  for (let i = 0; i < 8; i++) { const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), t = at(a, day); if (runsOn(a, day) && t > now) return t; }
  return a.once && at(a, new Date(`${a.once}T00:00`)) > now ? at(a, new Date(`${a.once}T00:00`)) : null;
}

export const clock = (time: string) => { const [h, m] = time.split(':').map(Number) as [number, number]; return `${h % 12 || 12}:${two(m)} ${h < 12 ? 'AM' : 'PM'}`; };
export function describeWhen(a: When): string {
  const cap = (d: number) => names[d]![0]!.toUpperCase() + names[d]!.slice(1), d = a.days;
  if (a.every) return a.every % 60 ? `Every ${a.every} minutes` : a.every === 60 ? 'Every hour' : `Every ${a.every / 60} hours`;
  if (a.once) return `${new Date(`${a.once}T12:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })} at ${clock(a.time)}`;
  const days = d.length === 7 ? 'Every day' : d.join() === '1,2,3,4,5' ? 'Every weekday' : d.join() === '0,6' ? 'Every weekend' : `Every ${d.length > 1 ? `${d.slice(0, -1).map(cap).join(', ')} and ${cap(d.at(-1)!)}` : cap(d[0]!)}`;
  return `${days} at ${clock(a.time)}`;
}

const part: Record<string, number> = { morning: 8, afternoon: 14, evening: 18, night: 21 };
const day = '(?:sun|mon|tues|wednes|thurs|fri|satur)days?';
const often = new RegExp(`\\b(?:every ?day|each day|daily|every single day|(?:on |every |each )?(weekdays?|weekends?)|(?:every|each) (morning|afternoon|evening|night)|(?:every|each|on) (${day}(?:(?:, and |, | and )(?:every )?${day})*))\\b(?: (?:in the )?(morning|afternoon|evening|night))?`, 'i');
const hour = /\b(?:at|by|around)\s+(?:(noon|midnight)|(\d{1,2})(?:(?:[:.]| (?=[0-5]\d ?(?:[ap]\.?m\b|$)|[0-5][05] (?!(?:people|persons?|min(?:ute)?s?|percent|dollars|rupees|pounds|euros|times|of|more|and|to|or|kids|guests|years?|days?|hours?)\b)[a-z]))(\d{2}))?\s*(?:o.?clock)?\s*(a\.?m\b\.?|p\.?m\b\.?)?)(?:\s*in the (morning|afternoon|evening)|\s*(tonight))?|\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\b\.?|p\.?m\b\.?)(?: in the (?:morning|afternoon|evening))?/i;

function readTime(t: string, hint: string | undefined): { time: string; text: string } | null {
  const m = hour.exec(t); if (!m) return null;
  if (m[1]) return { time: m[1].toLowerCase() === 'noon' ? '12:00' : '00:00', text: m[0] };
  let h = Number(m[2] ?? m[7]); const min = Number(m[3] ?? m[8] ?? 0), half = (m[4] ?? m[9] ?? '').toLowerCase()[0], sort = (m[5] ?? (m[6] ? 'night' : hint) ?? '').toLowerCase();
  if (h > 23 || min > 59) return null;
  if (half === 'p' && h < 12) h += 12; else if (half === 'a' && h === 12) h = 0;
  // With no AM or PM, a small number means the afternoon, unless they said morning.
  else if (!half && h < 12 && (/afternoon|evening|night/.test(sort) || (!sort && h > 0 && h < 7))) h += 12;
  return { time: `${two(h)}:${two(min)}`, text: m[0] };
}

const many: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30, 'forty five': 45, 'half an': 0.5 };
/** "Set a timer for 10 minutes" and "set an alarm for 7 AM" are reminders. Seconds, and an alarm "for 7" that could be morning or evening, are not read here. */
function timerOrAlarm(text: string, now: Date): (When & { task: string }) | null {
  const n = `(\\d{1,3}|${Object.keys(many).sort((a, b) => b.length - a.length).join('|')})`, long = `(?:${n}[ -](hours?|hrs?)(?:(?: and)? ${n} (?:minutes?|mins?))?|${n}[ -](?:minutes?|mins?))`, go = '^(?:(?:set|start|put|make|create|begin|give me)(?: up)?(?: me)? )?(?:an? |the |my )?', what = '((?: for (?:the |my )?[a-z][a-z ]{1,30})?)';
  const s = text.toLowerCase().replace(/\b(?:an|one) hour and a half\b/, '1 hour 30 minutes'), m = new RegExp(`${go}${long} timer${what}$`).exec(s) ?? new RegExp(`${go}timer (?:on )?(?:for|of) ${long}${what}$`).exec(s), named = m ? null : new RegExp(`${go}timer for (?:the |my )?([a-z][a-z ]{1,30}?),? (?:for )?${long}$`).exec(s);
  const p = m ? [m[1], m[2], m[3], m[4]] : named ? [named[2], named[3], named[4], named[5]] : null;
  if (p) {
    const count = (w: string | undefined) => (w ? many[w] ?? Number(w) : 0), hours = count(p[0]), mins = count(p[2] ?? p[3]), all = hours * 60 + mins; if (!(all >= 1 && all <= 1440)) return null;
    // The clock here counts whole minutes. A timer may be a little late, never early.
    const t = new Date(Math.ceil((now.getTime() + all * 60_000) / 60_000) * 60_000), said = [hours === 0.5 ? '30 minutes' : hours ? `${hours} hour${hours === 1 ? '' : 's'}` : '', mins ? `${mins} minute${mins === 1 ? '' : 's'}` : ''].filter(Boolean).join(' '), thing = m ? m[5] : ` for ${named![1]}`;
    return { time: `${two(t.getHours())}:${two(t.getMinutes())}`, days: [], once: dateOf(t), task: `Remind me that the timer${thing} is done: ${said}` };
  }
  const a = /^(?:(?:set|put|make|create|add)(?: up)?(?: me)? )?(?:an? |the |my )?alarm (?:for |at )?(.+)$/.exec(s); if (!a) return null;
  const rest = a[1]!.replace(/\b(today|tomorrow) (morning|afternoon|evening)\b/, 'in the $2 $1').replace(/\b(\d{1,2}) ([0-5]\d)\b/, '$1:$2'), time = readTime(`at ${rest}`, undefined); if (!time || !/[ap]\.?m\b|noon|midnight|morning|evening|afternoon|tonight/.test(rest)) return null;
  const left = `at ${rest}`.replace(time.text, ' ').replace(/\b(?:today|tomorrow|tonight|morning|on|for|at|in the)\b/g, ' ').trim(); if (left) return null;
  const d = new Date(now); if (/\btomorrow\b/.test(rest)) d.setDate(d.getDate() + 1); else if (at({ time: time.time, days: [] }, d) <= now) { if (/today|tonight/.test(rest)) return null; d.setDate(d.getDate() + 1); }
  return { time: time.time, days: [], once: dateOf(d), task: Number(time.time.slice(0, 2)) < 12 ? 'Wake me up' : `Remind me that it is ${clock(time.time)}` };
}

/**
 * "Every weekday at 9 open my email", read without a model. Null when it is not clearly a task to repeat: "add a
 * meeting every Monday" is about a calendar, and stays an ordinary task.
 */
/** "Six thirty tomorrow morning", "at nine pm": times are said in words, and read here in numbers. */
const hours: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 }, past: Record<string, number> = { fifteen: 15, thirty: 30, 'forty five': 45, 'forty-five': 45 };
const spoken = new RegExp(`\\b(at|by|around|alarm for) (${Object.keys(hours).join('|')})(?: (${Object.keys(past).join('|')}))?(?= ?(?:[ap]\\.?m\\b|o.?clock|in the |tomorrow|tonight|today|to |every |$))`, 'gi');
/** In "every morning at nine read me my calendar" the time ends where an order begins. */
const thenDo = new RegExp(`\\b(at|by|around) (${Object.keys(hours).join('|')})(?: (${Object.keys(past).join('|')}))?(?= (?:please )?(?:read|open|tell|show|check|play|send|write|remind|give|start|turn|close|search|find|make|call|text|message|summari[sz]e|look|go|put|set|run|say|email|update|download|launch|i want|i need)\\b)`, 'gi');
const halfPast = new RegExp(`\\b(at|by|around) (half|quarter) past (${Object.keys(hours).join('|')}|\\d{1,2})\\b`, 'gi');
const inNumbers = (said: string) => { let s = said.replace(halfPast, (_all, at: string, part: string, h: string) => `${at} ${hours[h.toLowerCase()] ?? h}:${/half/i.test(part) ? 30 : 15}`); if (/\b(?:every|each|daily|weekdays?)\b/i.test(s)) s = s.replace(thenDo, (_all, at: string, h: string, m?: string) => `${at} ${hours[h.toLowerCase()]}${m ? `:${past[m.toLowerCase()]}` : ''}`); return words(s); };
const words = (s: string) => s.replace(spoken, (_all, at: string, h: string, m?: string) => `${at} ${hours[h.toLowerCase()]}${m ? `:${past[m.toLowerCase()]}` : ''}`);
export function readRequest(words: string, now: Date): (When & { task: string }) | 'time?' | null {
  const text = inNumbers(words.trim().replace(/[.!?]+$/, '')).replace(/[.!?]+$/, '').replace(/^(?:hey |hi |ok(?:ay)? )?(?:asku[, ]+)?(?:please |can you |could you |i want you to )*/i, '').replace(/,? (?:please|thanks|thank you)$/i, '').replace(changed, '$1 ');
  if (/^(?:what|who|when|why|how|which|is|are|do|does|did|tell me (?:what|why|how))\b/i.test(text)) return null;
  const set = timerOrAlarm(text, now); if (set) return set;
  if (/\b(meeting|event|appointment|alarm|calendar|class|shift)\b/i.test(text) && !/^(?:every|each|daily|remind)/i.test(text)) return null;
  if (/\bautomations?\b/i.test(text)) return null;
  const gap = /\b(?:every|each) (?:(\d{1,3}|an?|one|two|three|four|five|six|ten|fifteen|twenty|thirty|half an?|other) )?(minutes?|mins?|hours?|hrs?)\b/i.exec(text);
  if (gap && !hour.test(text)) {
    const words: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, other: 2, three: 3, four: 4, five: 5, six: 6, ten: 10, fifteen: 15, twenty: 20, thirty: 30, 'half a': 0.5, 'half an': 0.5 }, n = gap[1] ? words[gap[1].toLowerCase()] ?? Number(gap[1]) : 1, every = Math.round(n * (/^h/i.test(gap[2]!) ? 60 : 1));
    const task = text.replace(gap[0], ' ').replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '').replace(/^(?:please |then |to |and |just )+/i, '').replace(/^remind me(?: to)? to /i, 'remind me to ');
    return every >= 5 && every <= 1440 && task.length > 3 ? { time: '00:00', days: all, every, task: task[0]!.toUpperCase() + task.slice(1) } : null;
  }
  const rep = often.exec(text);
  if (rep) {
    // The time belongs at the start or the end. "Tell Sam that standup is every weekday at 9" only mentions one.
    const before = text.slice(0, rep.index).trim(), after = text.slice(rep.index + rep[0].length).replace(hour, '').replace(/[\s,]/g, ''), timeFirst = !before.replace(hour, '').trim();
    // "Remind me every day at 9 to stretch" has it in the middle.
    if ((before && !timeFirst && after && !(/^remind me$/i.test(before) && /^(?:to|about|that)/i.test(after))) || /\b(is|are|was|were|be|starts?|happens?)$/i.test(before) || /^(?:delete|cancel|remove|change|tell .* that)\b/i.test(text)) return null;
  }
  let when: When | null = null, cut = [''];
  if (rep) {
    const said = (rep[3] ?? '').toLowerCase(), hint = rep[2] ?? rep[4], time = readTime(text, hint);
    const rest = text.replace(rep[0], ' ').trim().replace(/^[\s,]+/, '');
    if (!time && !hint && !orders.test(rest)) return null;
    if (!time && !hint) return /^(?:every|each|daily|on)\b|\b(?:every ?day|daily)$/i.test(text) ? 'time?' : null;
    // A plain "on Monday" is one day, not every week.
    if (/^on /i.test(rep[0]) && !/days\b/i.test(said)) {
      const which = names.findIndex((n) => said.includes(n)); if (rep.index && !/^remind me\b/i.test(text) || !time || which < 0) return null;
      const d = new Date(now); d.setDate(d.getDate() + ((which - d.getDay() + 7) % 7)); if (at({ time: time.time, days: [] }, d) <= now) d.setDate(d.getDate() + 7);
      const task = text.replace(rep[0], ' ').replace(time.text, ' ').replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '');
      return task.split(' ').length >= 2 && orders.test(task) ? { time: time.time, days: [], once: dateOf(d), task: task[0]!.toUpperCase() + task.slice(1) } : null;
    }
    const days = said ? all.filter((d) => said.includes(names[d]!)) : /weekday/i.test(rep[1] ?? '') ? [1, 2, 3, 4, 5] : /weekend/i.test(rep[1] ?? '') ? [0, 6] : all;
    // A time that was said but not read is no reason to pick another one.
    if (!time && /\bat (?:about |around )?(?:half|quarter|\d|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i.test(text)) return null;
    when = { time: time?.time ?? `${two(part[hint!.toLowerCase()]!)}:00`, days }; cut = [rep[0], time?.text ?? ''];
  } else {
    // Once: only when the time comes first, or for a reminder. "Book a table tomorrow at 7" is a task for right now.
    const soon = /\bin (\d{1,3}|an?|half an) (minutes?|mins?|hours?)\b/i.exec(text), m = /\b(today|tonight|tomorrow)\b/i.exec(text), time = readTime(text, m?.[1]?.toLowerCase() === 'tonight' ? 'night' : /^wake me\b/i.test(text) ? 'morning' : undefined), first = /^(?:remind me|wake me(?: up)? (?=at|in|tomorrow|today)|today|tonight|tomorrow|at \d|in (?:\d|an?|half))/i.test(text);
    if (!first) return null;
    if (soon) {
      const n = /half/i.test(soon[1]!) ? 0.5 : /^a/i.test(soon[1]!) ? 1 : Number(soon[1]), t = new Date(now.getTime() + n * (/hour/i.test(soon[2]!) ? 3_600_000 : 60_000));
      when = { time: `${two(t.getHours())}:${two(t.getMinutes())}`, days: [], once: dateOf(t) }; cut = [soon[0]];
    } else if (time) {
      const d = new Date(now); if (m?.[1]?.toLowerCase() === 'tomorrow') d.setDate(d.getDate() + 1);
      else if (at({ time: time.time, days: [] }, d) <= now) { if (m) return null; d.setDate(d.getDate() + 1); }
      when = { time: time.time, days: [], once: dateOf(d) }; cut = [m?.[0] ?? '', time.text];
    } else return null;
  }
  let task = text; for (const c of cut) if (c) task = task.replace(c, ' ');
  task = task.replace(/\s+/g, ' ').replace(/\s+,/g, ',').replace(/^[\s,]+|[\s,]+$/g, '').replace(/^(?:please |then |to |can you |and |just )+/i, '').replace(/\s+(?:and|at|on)$/i, '').replace(/^remind me(?: to)? to /i, 'remind me to ').trim();
  if (statement.test(task) || when.once && !orders.test(task)) return null;
  return task.split(/\s+/).length >= 2 || /^[a-z]{4,}/i.test(task) ? { ...when, task: task[0]!.toUpperCase() + task.slice(1) } : null;
}
/** "Remind me to drink water" needs no model when its time comes: the words are the reminder. */
export const reminder = (task: string) => { if (/^wake me(?: up)?$/i.test(task.trim())) return 'Good morning! Time to get up'; const m = /^remind me (?:to|that|about) (.+)$/i.exec(task.trim()); return m ? m[1]![0]!.toUpperCase() + m[1]!.slice(1) : null; };
