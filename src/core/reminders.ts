// Reminders that also land in the system: Apple Reminders on a Mac, Microsoft To Do or the calendar on Windows. Asku
// keeps every reminder himself as before (automation.ts). This file reads the ways of asking that have a day and no
// time, and writes what the system is given. Nothing here touches the computer.
import { reminder, type When } from './automation.ts';
import { dayKey, readClock, readDay, timeKey } from './when.ts';
import type { ScreenElement } from './types.ts';

const opener = /^(?:(?:hey|hi|ok|okay)[, ]+)?(?:asku[, ]+)?(?:(?:can|could|would|will) you |please |i want you to |i need you to )*(?:(?:set|add|create|make|put|schedule|save)(?: up)?(?: me)? (?:a |an |another |one )?(?:new )?reminder(?: for me)?[:,]?|remind me(?: again)?)(?= |$)/i;
const partHour: Record<string, number> = { morning: 9, afternoon: 14, evening: 18, night: 21 };
/** What a reminder with a day and no time falls on. */
export const defaultHour = 9;

/**
 * "Set a reminder for Friday to renew my passport", "remind me on the 5th to pay rent", "add a reminder to call Maya
 * tomorrow at 5". The ways `readRequest` leaves alone: a day with no time, a date, "set a reminder". Null when no day
 * and no time is said, or when the time has passed.
 */
export function reminderAsk(words: string, now: Date): (When & { task: string }) | null {
  const text = words.trim().replace(/[.!?]+$/, '').replace(/,? (?:please|thanks|thank you)$/i, ''), o = opener.exec(text); if (!o) return null;
  let rest = text.slice(o[0].length).trim(); if (!rest || /^(?:s\b|list|app)/i.test(rest)) return null;
  // Every day and every week are automations, read elsewhere.
  if (/\b(?:every|each|daily|weekly|monthly|weekdays?|weekends?|yesterday|last (?:week|night|month|year)|ago)\b/i.test(rest)) return null;
  const day = readDay(rest, now); if (day) rest = cut(rest, day.text);
  const clock = readClock(rest, day?.part); if (clock) rest = cut(rest, clock.text);
  if (!day && !clock) return null;
  const thing = rest.replace(/\s+/g, ' ').replace(/^[\s,:]+|[\s,:]+$/g, '').replace(/^(?:(?:and|then|for|on|at|in the|is)\s+)+/i, '').replace(/\s+(?:and|at|on|for|by|in the)$/i, '').trim();
  const what = /^(?:to|that|about) /i.test(thing) ? thing : thing ? `to ${thing}` : ''; if (what.split(' ').length < 2) return null;
  const at = clock ? clock.at : (partHour[day?.part ?? ''] ?? defaultHour) * 60, when = new Date((day?.day ?? now).getFullYear(), (day?.day ?? now).getMonth(), (day?.day ?? now).getDate(), Math.floor(at / 60), at % 60);
  if (when <= now) { if (day) return null; when.setDate(when.getDate() + 1); }
  return { time: timeKey(at), days: [], once: dayKey(when), task: `Remind me ${what.replace(/^to to /i, 'to ')}` };
}
const cut = (t: string, part: string) => { const i = t.toLowerCase().indexOf(part.toLowerCase()); return i < 0 ? t : `${t.slice(0, i)} ${t.slice(i + part.length)}`; };

export interface SystemReminder { title: string; at: Date }
/** What goes into the system's own list: one time only, and words of its own. Timers and things that repeat stay with Asku. */
export function systemReminder(when: When, task: string): SystemReminder | null {
  if (!when.once || when.every || /^remind me that the timer\b/i.test(task) || /^wake me/i.test(task)) return null;
  const title = reminder(task); if (!title) return null;
  const [y, mo, d] = when.once.split('-').map(Number) as [number, number, number], [h, mi] = when.time.split(':').map(Number) as [number, number];
  return { title: title.slice(0, 200), at: new Date(y, mo - 1, d, h, mi) };
}

/**
 * A date built inside AppleScript from numbers, so that it means the same on a Mac set to any language or date order.
 * The day is set to 1 first: changing the month of the 31st to a month with 30 days would roll over.
 */
export function scriptDate(name: string, at: Date): string[] {
  return [`set ${name} to current date`, `set day of ${name} to 1`, `set year of ${name} to ${at.getFullYear()}`, `set month of ${name} to ${at.getMonth() + 1}`, `set day of ${name} to ${at.getDate()}`, `set time of ${name} to ${at.getHours() * 3600 + at.getMinutes() * 60}`];
}
/** For `osascript`, with the title as its one argument so that no words of the person are ever part of the script. */
export function remindersScript(at: Date): string {
  return ['on run argv', ...scriptDate('d', at).map((l) => `  ${l}`), '  tell application "Reminders"', '    set r to make new reminder with properties {name:(item 1 of argv), remind me date:d}', '    return id of r', '  end tell', 'end run'].join('\n');
}

export type ScriptProblem = 'denied' | 'missing' | 'slow' | 'other';
/** Why a script that talks to another app did not work, from what `osascript` printed. */
export function scriptProblem(output: string, timedOut = false): ScriptProblem {
  if (/-1743|not authori[sz]ed to send apple events|not allowed to send apple events/i.test(output)) return 'denied';
  if (/-1728|-10814|-43\b|can.t get application|application isn.t running|where is |unable to find application/i.test(output)) return 'missing';
  return timedOut || /-1712|timed out/i.test(output) ? 'slow' : 'other';
}
/** One sentence about it, with the place where it is allowed. */
export function scriptSays(app: string, problem: ScriptProblem): string {
  if (problem === 'denied') return `macOS has not let me use ${app} yet. Turn on ${app} for Asku Pilot in System Settings, under Privacy & Security, Automation.`;
  if (problem === 'missing') return `I couldn’t find ${app} on this Mac.`;
  if (problem === 'slow') return `${app} didn’t answer. If macOS is asking whether Asku Pilot may use ${app}, press Allow and ask me again.`;
  return `${app} didn’t take it.`;
}

/** Where a reminder went besides Asku's own list, as the end of his answer. */
export type Went = { to: 'reminders' } | { to: 'todo' } | { to: 'calendar'; open: boolean } | { to: 'none'; why: string };
export function wentSays(w: Went): string {
  if (w.to === 'reminders') return 'It’s in Reminders too.';
  if (w.to === 'todo') return 'I typed it into Microsoft To Do too.';
  if (w.to === 'calendar') return w.open ? 'I also opened it in your calendar. Press Save there to keep it.' : 'It’s in your calendar too.';
  return w.why;
}

const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const escapeText = (t: string) => t.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
export interface IcsEvent { title: string; start: Date; end?: Date; place?: string; /** Minutes before, for an alert. */ alert?: number; id: string }
/** A calendar file any calendar app opens. Times are the clock of this computer, with no zone written, which is what "floating" means. */
export function ics(e: IcsEvent): string {
  const end = e.end ?? new Date(e.start.getTime() + 15 * 60_000);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Asku Pilot//EN', 'BEGIN:VEVENT', `UID:${e.id}@asku-pilot`, `DTSTAMP:${stamp(e.start)}`, `DTSTART:${stamp(e.start)}`, `DTEND:${stamp(end)}`, `SUMMARY:${escapeText(e.title)}`, ...(e.place ? [`LOCATION:${escapeText(e.place)}`] : []),
    ...(e.alert !== undefined ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(e.title)}`, `TRIGGER:-PT${Math.max(0, Math.round(e.alert))}M`, 'END:VALARM'] : []), 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}

const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** The line typed into Microsoft To Do, which reads a day and a time at the end of a task by itself. */
export function todoLine(r: SystemReminder, now: Date): string {
  const gap = Math.round((new Date(r.at.getFullYear(), r.at.getMonth(), r.at.getDate()).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86_400_000);
  const day = gap === 0 ? 'today' : gap === 1 ? 'tomorrow' : `on ${monthNames[r.at.getMonth()]} ${r.at.getDate()}`, h = r.at.getHours();
  return `${r.title} ${day} at ${h % 12 || 12}:${pad(r.at.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
}
/** The box in Microsoft To Do where a new task is typed. */
export function todoBox(elements: ScreenElement[]): ScreenElement | undefined {
  return elements.find((e) => /^(?:textfield|textarea|combobox)$/.test(e.role) && /\badd a task\b/i.test(`${e.name} ${e.value}`)) ?? elements.find((e) => /^(?:textfield|textarea)$/.test(e.role) && /\b(?:new task|add task|try typing)\b/i.test(`${e.name} ${e.value}`));
}
/** Whether the task shows in the list after it was typed. */
export const todoHas = (elements: ScreenElement[], title: string): boolean => { const want = title.toLowerCase().slice(0, 40); return elements.some((e) => !/^(?:textfield|textarea|combobox)$/.test(e.role) && `${e.name} ${e.value}`.toLowerCase().includes(want)); };
