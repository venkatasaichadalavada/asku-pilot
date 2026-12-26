import { app, screen, shell } from 'electron';
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { When } from '../core/automation.ts';
import { addScript, addedSays, agenda, calendarAsk, deleteCard, deleteScript, findEvents, importantNote, moveCard, moveScript, moved, noteHtml, noteScript, noteText, parseEvents, readScript, timesOf, winCalendar, winEvents, within, type CalEvent, type CalendarAsk } from '../core/calendar.ts';
import { isOn, mainSwitch, pane } from '../core/devices.ts';
import { arrangeName, didSay, displayAsk, displayPane, displaySwitch, displayTile, doneButton, mirrored, nightName, nightSwitch, oneScreen, otherMonitor, pageButton, resolutionRow, resolutions, switchOn, useAs, useAsChoice, usedAs, winKeep, winNight, winResolutionBox, type DisplayAsk, type Monitor } from '../core/displays.ts';
import { ics, remindersScript, scriptProblem, scriptSays, systemReminder, todoBox, todoHas, todoLine, wentSays, type Went } from '../core/reminders.ts';
import { airdropOpen, airdropPane, airdropScript, airdropTargets, bluetoothIsOn, chooseShared, finderSelectionScript, frontDocumentScript, pathOf, pickTarget, receiveBox, receiveChoice, receiveIs, receiveSays, sendState, sentSays, shareAsk, shareCard, wifiIsOn, wifiPort, winNearbySays, winPhoneSays, type ShareAsk, type Target } from '../core/sharing.ts';
import { computerSays, findCommand, findShortcut, firstRunCard, homeAsk, homeNote, parseShortcuts, rememberOffer, remembers, shortcutSays, webSays, addressProblem, type HomeAsk, type HomeCommand } from '../core/smarthome.ts';
import { aboutOf, contactsScript, copyName, mailAsk, mailFile, mailPlace, parseContacts, peopleTold, rtfOf, type MailAsk, type MailDesk } from '../core/mailing.ts';
import { against } from '../core/orders.ts';
import { isBlockedApp } from '../core/safety.ts';
import type { Settings } from '../core/state.ts';
import type { Approval, ScreenElement, Snapshot } from '../core/types.ts';
import { addDays, dayText, startOf } from '../core/when.ts';
import { listFolder } from './files.ts';
import type { Helper } from './helper.ts';
import { isMac } from './windows.ts';

/**
 * Reminders that also land in the system, the calendar, displays, home commands and sending a file to a device. All of
 * it is plain code: a script, a command-line tool, or the page in Settings with what a person would press there. The
 * words are read in src/core; this file does what they ask and says honestly how it went.
 */
export interface PlanHost {
  helper: Helper; settings(): Settings; save(change: Partial<Settings>): void;
  /** The bar shows that he is working, with these words. */ status(text: string): void;
  /** Stop was pressed. */ stopped(): boolean;
  /** The answer, kept in the logbook with what he did. */ end(words: string, reply: string, did: string[], ok: boolean, started: number): void;
  /** A card with yes and no. */ approve(card: Approval): Promise<boolean>;
  /** The yes for something that goes out: by itself after two seconds in Auto mode, else a card. */ maySend(text: string, where: string): Promise<boolean>;
  /** A question with a few answers to choose from. */ wonder(question: string, choices: string[]): Promise<string>;
  /** As if the person had said it. */ submit(words: string): void;
  lastTask(): { task: string; hints: string[] };
  /** The text he last wrote onto a page, with the app it is in and the request it came from. */ written(): { app: string; text: string; ask: string; at: number } | null;
  /** The person's own name, when they told him. */ me(): string;
}
/** What stays between two requests. */
export interface PlanState { /** A home request that went to the model, to offer keeping it. */ offer: { words: string; at: number } | null; shortcuts: { names: string[]; at: number } | null; sheet: ChildProcess | null }
export const newPlanState = (): PlanState => ({ offer: null, shortcuts: null, sheet: null });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
interface Ran { ok: boolean; out: string; err: string; slow: boolean }
/** A command-line tool, with what it printed. It never throws. */
const run = (file: string, args: string[], timeout = 20_000): Promise<Ran> => new Promise((done) => {
  try { execFile(file, args, { timeout, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }, (e, out, err) => done({ ok: !e, out: String(out ?? ''), err: String(err ?? '') + (e ? ` ${e.message}` : ''), slow: !!e && (e as { killed?: boolean }).killed === true })); } catch (e) { done({ ok: false, out: '', err: String(e), slow: false }); }
});
/** A script for another app on the Mac. What the person said goes in as arguments, never into the script. */
export const osa = (script: string, args: string[] = [], timeout = 25_000) => run('/usr/bin/osascript', ['-e', script, ...args], timeout);
const failed = (appName: string, r: Ran) => scriptSays(appName, scriptProblem(r.err, r.slow));
/** An app the person told him to stay out of, in Settings under Safety. */
const barred = (host: PlanHost, ...apps: string[]) => apps.find((a) => isBlockedApp(a, host.settings().blockedApps));
const barredSays = (a: string) => `**I left that alone.** ${a} is on your list of apps I stay out of, in Settings under Safety.`;

type Result = true | false | { note: string };
/**
 * What to do for these words, or null at once when they are for something else, so that nothing waits on this.
 * Running it gives true when the words are answered, a note when a model should go on from what was opened, and false when it could not start.
 */
export function plans(words: string, host: PlanHost, state: PlanState): (() => Promise<Result>) | null {
  const saved = findCommand(host.settings().homeCommands, words); if (saved) return () => home(words, null, saved, host, state);
  const cal = calendarAsk(words, new Date()); if (cal) return () => calendar(words, cal, host);
  const show = displayAsk(words); if (show) return () => displays(words, show, host);
  const mail = mailAsk(words); if (mail) return () => mailing(words, mail, host);
  const give = shareAsk(words); if (give) return () => share(words, give, host, state);
  const house = homeAsk(words); if (house === 'computer') return async () => { host.end(words, computerSays, [], true, Date.now()); return true; };
  return house ? () => home(words, house, null, host, state) : null;
}

/** One look at the window in front, without a picture. */
const looker = (h: Helper) => () => h.call<Snapshot>('snapshot', { image: false, elements: true, limit: 400, excludePids: [process.pid] });
const presser = (h: Helper) => (e: ScreenElement, point = false) => (point ? h.call('click', { x: Math.round(e.rect[0] + Math.min(e.rect[2], 120) / 2), y: Math.round(e.rect[1] + e.rect[3] / 2), button: 'left', count: 1, restorePointer: true }) : h.call('click', { element: e.id, button: 'left', count: 1, restorePointer: true }));
/** Opens a page of Settings and waits until it is the window in front. Null when it never showed. */
async function openPage(host: PlanHost, url: string, title: RegExp): Promise<Snapshot | null> {
  const look = looker(host.helper); await shell.openExternal(url);
  for (const until = Date.now() + 7000; Date.now() < until && !host.stopped(); await sleep(160)) { const s = await look(); if (/settings/i.test(s.app) && (title.test(s.window) || s.elements.some((e) => e.role === 'text' && title.test(e.name))) && s.elements.length > 12) { await sleep(300); return look(); } }
  return null;
}
/** Looks again and again until something is there. */
async function until<T>(host: PlanHost, find: (s: Snapshot) => T | undefined | null, ms = 3000): Promise<{ it: T; s: Snapshot } | null> {
  const look = looker(host.helper);
  for (const end = Date.now() + ms; !host.stopped(); await sleep(220)) { const s = await look().catch(() => null), it = s ? find(s) : null; if (s && it) return { it, s }; if (Date.now() > end) return null; }
  return null;
}

// ---- Reminders

/** Puts a reminder into the system's own list as well. The end of his answer says where it went, or why it did not. Empty when there is nothing to add. */
export async function alsoInSystem(when: When, task: string, host: PlanHost): Promise<string> {
  const r = host.settings().alsoRemind ? systemReminder(when, task) : null; if (!r || r.at.getTime() <= Date.now() || barred(host, isMac ? 'Reminders' : 'Microsoft To Do')) return '';
  let went: Went;
  try {
    if (isMac) { const did = await osa(remindersScript(r.at), [r.title]); went = did.ok ? { to: 'reminders' } : { to: 'none', why: `It is not in Reminders: ${failed('Reminders', did)}` }; }
    else went = await windowsReminder(r.title, r.at, host);
  } catch { went = { to: 'none', why: isMac ? 'I couldn’t add it to Reminders.' : 'I couldn’t add it to your Windows apps.' }; }
  return wentSays(went);
}
/** Opens a calendar file in the calendar app. False when Windows has none: opening the file would then only bring up its “pick an app” box, and still count as opened. */
async function openInCalendar(file: string, host: PlanHost): Promise<boolean> {
  const { kind } = await host.helper.call<{ kind: string }>('opens_with', { ending: '.ics' });
  return !!kind && !await shell.openPath(file);
}
/** Windows: Microsoft To Do when it is installed, which reads the day and time from the line itself. Otherwise a calendar file, opened in the calendar app for them to save. */
async function windowsReminder(title: string, at: Date, host: PlanHost): Promise<Went> {
  const has = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '(Get-AppxPackage -Name Microsoft.Todos).Name'], 10_000);
  if (/Microsoft\.Todos/i.test(has.out)) {
    await shell.openExternal('ms-todo:');
    const box = await until(host, (s) => (/to do/i.test(`${s.app} ${s.window}`) ? todoBox(s.elements) : null), 9000);
    if (box) {
      await host.helper.call('type', { text: todoLine({ title, at }, new Date()), element: box.it.id }); await host.helper.call('key', { keys: 'enter' });
      if (await until(host, (s) => todoHas(s.elements, title), 4000)) return { to: 'todo' };
    }
  }
  const file = join(app.getPath('temp'), `asku-reminder-${randomUUID().slice(0, 8)}.ics`);
  await writeFile(file, ics({ id: randomUUID(), title, start: at, alert: 0 }), 'utf8');
  return await openInCalendar(file, host) ? { to: 'calendar', open: true } : { to: 'none', why: 'Windows has no calendar app to put it in, so it is only with me.' };
}

// ---- Calendar

async function calendar(words: string, a: CalendarAsk, host: PlanHost): Promise<Result> {
  const started = Date.now(), did: string[] = [], now = new Date(), end = (reply: string, ok = true): true => { host.end(words, reply, did, ok, started); return true; };
  const no = barred(host, 'Calendar', ...(a.do === 'notes' ? [isMac ? 'Notes' : 'Notepad'] : [])); if (no) return end(barredSays(no), false);
  host.status(a.do === 'read' ? 'Reading your calendar' : 'Opening your calendar');
  if (!isMac) return calendarOnWindows(words, a, host, end, did);
  const read = async (from: Date, to: Date): Promise<CalEvent[] | string> => { const r = await osa(readScript(from, to), [], 45_000); if (!r.ok) return failed('Calendar', r); did.push('Read the calendar'); return parseEvents(r.out); };
  const sorry = (why: string) => end(`**${why}**`, false);
  if (a.do === 'read') { const list = await read(a.from, a.to); return typeof list === 'string' ? sorry(list) : end(agenda(list, a.label, a.from, a.to, now)); }
  if (a.do === 'add') {
    const r = await osa(addScript(a.start, a.end, a.allDay), [a.title, a.place, '']); if (!r.ok) return sorry(failed('Calendar', r));
    did.push(`Added “${a.title}”`); return end(addedSays(a, now));
  }
  if (a.do === 'notes') {
    const list = await read(startOf(now), addDays(startOf(now), 2)); if (typeof list === 'string') return sorry(list);
    const note = importantNote(list, now), r = await osa(noteScript(), [note.title, noteHtml(note)]); if (!r.ok) return sorry(failed('Notes', r));
    did.push('Wrote a note in Notes');
    return end(`**I wrote a note in Notes: “${note.title}”.** ${note.count ? `It lists ${note.count === 1 ? 'one event' : `${note.count} events`} for today and tomorrow${note.flagged ? `, the ${note.flagged === 1 ? 'important one' : `${note.flagged} important ones`} first` : ''}.` : 'Your calendar has nothing for today or tomorrow.'}`);
  }
  if (a.do === 'clear') {
    const list = await read(a.from, a.to); if (typeof list === 'string') return sorry(list);
    const mine = within(list, a.from, a.to); if (!mine.length) return end(`**Nothing to clear: your calendar is empty ${/^(?:today|tomorrow|tonight|this|next)/.test(a.label) ? a.label : `on ${a.label}`}.**`);
    // Deleting always asks, in Auto mode too.
    const card = deleteCard(mine, now); if (!await host.approve({ guard: 'delete', ...card })) return end('**I left your calendar as it is.**');
    let gone = 0; for (const e of mine) { if (host.stopped()) break; const r = await osa(deleteScript(), [e.id, e.calendar]); if (r.ok) { gone++; did.push(`Deleted “${e.title}”`); } else if (!gone) return sorry(failed('Calendar', r)); }
    return gone === mine.length ? end(`**Deleted ${gone === 1 ? `“${mine[0]!.title}”` : `${gone} events`} from your calendar.**`) : end(`**I deleted ${gone} of ${mine.length} events.** Calendar is open to the rest.`, false);
  }
  // One event, moved or taken off.
  const all = await read(startOf(a.which.day), addDays(startOf(a.which.day), 1)); if (typeof all === 'string') return sorry(all);
  let hits = findEvents(all, a.which); const day = dayText(a.which.day, now), on = /^to/.test(day) ? day : `on ${day}`;
  if (!hits.length) return end(`**I don’t see that on your calendar ${on}.** ${all.length ? `There ${all.length === 1 ? 'is' : 'are'}: ${all.slice(0, 6).map((e) => `“${e.title}” (${timesOf(e)})`).join(', ')}.` : 'That day is empty.'}`, false);
  if (hits.length > 1) {
    const names = hits.slice(0, 4).map((e) => `${e.title}, ${timesOf(e)}`), said = (await host.wonder('Which one?', names)).toLowerCase(); if (!said || host.stopped()) return end('**I left your calendar as it is.**');
    hits = hits.filter((e, i) => said === names[i]?.toLowerCase() || said.includes(e.title.toLowerCase())); if (hits.length !== 1) return end('**I’m not sure which one you mean, so I left your calendar as it is.**', false);
  }
  const e = hits[0]!;
  if (a.do === 'delete') {
    if (!await host.approve({ guard: 'delete', ...deleteCard([e], now) })) return end('**I left it on your calendar.**');
    const r = await osa(deleteScript(), [e.id, e.calendar]); if (!r.ok) return sorry(failed('Calendar', r));
    did.push(`Deleted “${e.title}”`); return end(`**Deleted “${e.title}” from your calendar.**`);
  }
  const to = moved(e, a); if (to.start.getTime() === e.start.getTime()) return end(`**“${e.title}” is at that time already.**`);
  // A change asks first, unless they chose Auto mode.
  if (!host.settings().auto && !await host.approve({ guard: 'system', ...moveCard(e, to, now) })) return end('**I left it where it was.**');
  const r = await osa(moveScript(to.start, to.end), [e.id, e.calendar]); if (!r.ok) return sorry(failed('Calendar', r));
  did.push(`Moved “${e.title}”`);
  return end(`**Moved “${e.title}” to ${addedSays({ title: '', start: to.start, end: to.end, allDay: false, place: '' }, now).replace(/^\*\*“” is on your calendar /, '').replace(/\.\*\*$/, '')}.**${e.people ? ' The people invited see the new time once Calendar has sent it.' : ''}`);
}
/** Windows has no way into the calendar without its window. New events go in as a calendar file for them to save, today is read from the calendar app, and the rest goes on with a model from the open app. */
async function calendarOnWindows(_words: string, a: CalendarAsk, host: PlanHost, end: (reply: string, ok?: boolean) => true, did: string[]): Promise<Result> {
  const now = new Date();
  if (a.do === 'add') {
    const file = join(app.getPath('temp'), `asku-event-${randomUUID().slice(0, 8)}.ics`); await writeFile(file, ics({ id: randomUUID(), title: a.title, start: a.start, end: a.end, ...(a.place ? { place: a.place } : {}), alert: 15 }), 'utf8');
    if (!await openInCalendar(file, host)) return end('**I couldn’t open your calendar app.** Windows has none set for calendar files.', false);
    did.push(`Opened “${a.title}” in the calendar app`); return end(`**I opened “${a.title}” in your calendar app, with the day and time filled in.** Press Save there to keep it.`);
  }
  await shell.openExternal(winCalendar); did.push('Opened the calendar app');
  const today = a.do === 'read' && a.from.getTime() >= startOf(now).getTime() && a.to.getTime() <= addDays(startOf(now), 1).getTime() || a.do === 'notes';
  const seen = today ? await until(host, (s) => { const list = winEvents(s.elements, now); return list.length ? list : null; }, 8000) : null;
  if (a.do === 'read' && seen) return end(`${agenda(seen.it, a.label, a.from, a.to, now)}\nThat is what the calendar app shows.`);
  if (a.do === 'notes' && seen) {
    const note = importantNote(seen.it, now), lines = note.lines.slice(0, note.lines.indexOf('')), file = join(app.getPath('documents'), `Important on my calendar ${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}.txt`);
    await writeFile(file, noteText({ ...note, lines: [...lines, '', 'Tomorrow is not in this note: the calendar app showed me today only.'] }), 'utf8'); void shell.openPath(file); did.push('Wrote a note in Documents');
    return end(`**I wrote today’s events into a note in Documents, the important ones first.** Tomorrow is not in it: the calendar app showed me today only.`);
  }
  const what = a.do === 'read' ? `Read what is on their calendar ${a.label} and tell them, with the times` : a.do === 'notes' ? 'Read today’s and tomorrow’s events with their times, then write them as a short note in Notepad, the important ones first (other people, a place, an interview, exam, flight, doctor or deadline, or longer than an hour)'
    : a.do === 'move' ? 'Find the event they mean and change its time as they said. Show them the old and the new time and ask before you save' : 'Find what they mean. Deleting an event always needs their yes first: show which events and when';
  return { note: `\n\n(Their calendar app is opening. ${what}. If the app asks to sign in or shows no calendar, stop and say so.)` };
}

// ---- Displays

const monitors = (): Monitor[] => screen.getAllDisplays().map((d) => ({ label: d.label ?? '', internal: !!d.internal, bounds: d.bounds }));
async function displays(words: string, a: DisplayAsk, host: PlanHost): Promise<Result> {
  const started = Date.now(), did: string[] = [], end = (reply: string, ok = true): true => { host.end(words, reply, did, ok, started); return true; };
  const h = host.helper, press = presser(h), look = looker(h), seen = monitors();
  host.status('Opening Settings');
  try {
    if (!isMac) return await displaysOnWindows(a, host, end, did, seen);
    if (a.do === 'only') return end('**A Mac has no setting for one screen only.** I can mirror your displays, or you can close the lid while the other display, a keyboard and power are connected.', false);
    let s = await openPage(host, displayPane.mac, /displays?/i); if (!s) return false; did.push('Opened Displays in Settings');
    if (a.do === 'night') {
      const b = pageButton(s.elements, nightName); if (!b) return end('**The Displays page is open, but I don’t see Night Shift there.**', false);
      await press(b); const sheet = await until(host, (x) => nightSwitch(x.elements), 3500); if (!sheet) return end('**I opened Night Shift, but I don’t see its switch.** It is open for you.', false);
      if (switchOn(sheet.it) !== a.on) { await press(sheet.it); did.push(`Turned Night Shift ${a.on ? 'on' : 'off'}`); await sleep(500); }
      const after = await look(), sw = nightSwitch(after.elements), done = doneButton(after.elements); if (done) await press(done);
      return sw && switchOn(sw) !== a.on ? end('**I pressed the Night Shift switch, but it didn’t change.**', false) : end(`**Night Shift is ${a.on ? 'on until tomorrow' : 'off'}.**`);
    }
    const two = seen.length > 1 || !!useAs(s.elements);
    if (a.do === 'arrange') {
      if (!two) return end(oneScreen(true), false);
      const b = pageButton(s.elements, arrangeName); if (!b) return end('**The Displays page is open, but I don’t see the Arrange button.**', false);
      await press(b); did.push('Opened Arrange');
      return end(`**The arrangement is open.** Drag ${a.side ? `the other display to the ${a.side === 'above' ? 'top' : a.side === 'below' ? 'bottom' : a.side} of this one` : 'the displays to where they stand on your desk'}, then press Done. Dragging them is yours: I can’t tell which picture is which screen.`);
    }
    // The other display's own settings: its picture at the top of the page.
    const other = otherMonitor(seen), own = seen.find((m) => m.internal), wanted = a.do === 'main' && a.which === 'internal' ? own : other, tile = wanted ? displayTile(s.elements, wanted.label) : undefined;
    if (tile) { await press(tile, true); await sleep(450); s = await look(); }
    if (a.do === 'resolution') {
      let row = resolutionRow(s.elements, a.w, a.h);
      if (!row) { const text = s.elements.find((e) => e.role === 'text' && /^resolution:?$/i.test(e.name.trim())), box = text ? s.elements.find((e) => e.role === 'popup' && Math.abs(e.rect[1] - text.rect[1]) < 18 && e.rect[0] > text.rect[0]) : undefined; if (box) { await press(box); row = (await until(host, (x) => resolutionRow(x.elements, a.w, a.h), 2500))?.it; if (!row) s = await look(); } }
      if (!row) { const have = resolutions(s.elements); return end(`**I don’t see ${a.w} × ${a.h} among the sizes this display offers.** ${have.length ? `It shows ${have.slice(0, 6).join(', ')}.` : 'The Displays page is open: its sizes are pictures there, from Larger Text to More Space.'}`, false); }
      await press(row, true); did.push(`Chose ${a.w} × ${a.h}`); return end(`**I chose ${a.w} × ${a.h}${wanted?.label ? ` for “${wanted.label}”` : ''}.** If the screen asks whether to keep it, that button is yours.`);
    }
    const box = useAs(s.elements); if (!box) return two ? end('**The Displays page is open, but I don’t see “Use as” for the other display.** Choose that display at the top and it shows.', false) : end(oneScreen(true), false);
    const want = a.do === 'extend' ? 'extend' : a.do === 'mirror' ? 'mirror' : 'main', is = usedAs(box);
    if (is === want || want === 'extend' && is === 'main') return end(want === 'mirror' ? '**Your displays show the same picture already.**' : want === 'main' ? '**That is the main display already.**' : '**Your displays are extended already: each has its own picture.**');
    host.status(want === 'mirror' ? 'Mirroring' : want === 'main' ? 'Changing the main display' : 'Extending');
    await press(box); const choice = await until(host, (x) => useAsChoice(x.elements, want), 3000); if (!choice) return end('**I opened “Use as”, but the choice I need is not in its list.** It is open for you.', false);
    await press(choice.it); did.push(`Chose “${(choice.it.name || choice.it.value).trim()}”`);
    const now = await until(host, (x) => { const b = useAs(x.elements); return b && usedAs(b) === want ? b : want === 'mirror' && monitors().length === 1 ? true : null; }, 6000);
    return now ? end(didSay(a, wanted?.label ?? '')) : end('**I chose it, but the page doesn’t show the change yet.** The Displays page is open, so please look.', false);
  } catch { return false; }
}
async function displaysOnWindows(a: DisplayAsk, host: PlanHost, end: (reply: string, ok?: boolean) => true, did: string[], before: Monitor[]): Promise<Result> {
  const press = presser(host.helper), look = looker(host.helper);
  if (a.do === 'extend' || a.do === 'mirror' || a.do === 'only') {
    const key = a.do === 'only' ? a.which : a.do, tool = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'DisplaySwitch.exe');
    const as = (list: Monitor[]) => (a.do === 'extend' ? list.length > 1 && !mirrored(list) : a.do === 'mirror' ? list.length === 1 || mirrored(list) : list.length === 1);
    host.status(a.do === 'extend' ? 'Extending' : a.do === 'mirror' ? 'Mirroring' : 'Switching');
    // The word first, the number for the builds of Windows 11 that no longer take the word.
    for (const arg of displaySwitch[key]) { await run(tool, [arg], 8000); did.push(`Ran DisplaySwitch ${arg}`); await sleep(2800); if (a.do !== 'mirror' && as(monitors()) || a.do === 'mirror' && before.length > 1 && as(monitors())) break; if (a.do === 'mirror' && before.length < 2) break; }
    const after = monitors();
    if (a.do === 'extend') return as(after) ? end('**Your display is extended: each screen has its own picture.**') : end(oneScreen(false), false);
    if (a.do === 'mirror') return before.length > 1 && as(after) ? end('**Your displays now show the same picture.**') : before.length < 2 ? end('**I asked Windows to mirror, and I see one display.** Either it was mirrored already, or no second display is connected.') : end('**I asked Windows to mirror, but both screens still have their own picture.** Press Windows + P to choose Duplicate.', false);
    return after.length === 1 ? end(`**Only ${a.which === 'internal' ? 'this computer’s own screen' : 'the second screen'} is on now.**`) : end('**I asked Windows to switch, but both screens are still on.** Press Windows + P to choose.', false);
  }
  if (a.do === 'night') {
    await shell.openExternal(displayPane.winNight); did.push('Opened Night light in Settings');
    const n = await until(host, (s) => (/settings/i.test(s.app) ? winNight(s.elements) : null), 7000); if (!n) return end('**Night light is open in Settings, but I don’t see its button.** Please press it there.', false);
    if (n.it.on === a.on) return end(`**Night light is ${a.on ? 'on' : 'off'} already.**`);
    await press(n.it.button); did.push(`Turned Night light ${a.on ? 'on' : 'off'}`); await sleep(700);
    const now = winNight((await look()).elements); return now && now.on !== a.on ? end('**I pressed the Night light button, but it didn’t change.**', false) : end(`**Night light is ${a.on ? 'on' : 'off'}.**`);
  }
  await shell.openExternal(displayPane.win); did.push('Opened Display in Settings');
  if (a.do === 'resolution') {
    const box = await until(host, (s) => (/settings/i.test(s.app) ? winResolutionBox(s.elements) : null), 7000); if (!box) return end('**Display settings are open, but I don’t see the resolution box.** It is under Scale and layout.', false);
    if (new RegExp(`\\b${a.w} ?[x×] ?${a.h}\\b`).test(`${box.it.value} ${box.it.name}`)) return end(`**The resolution is ${a.w} × ${a.h} already.**`);
    await press(box.it); const row = await until(host, (s) => resolutionRow(s.elements, a.w, a.h), 3000);
    if (!row) { const have = resolutions((await look()).elements); return end(`**This display doesn’t offer ${a.w} × ${a.h}.** ${have.length ? `It has ${have.slice(0, 6).join(', ')}.` : 'The list is open.'}`, false); }
    await press(row.it); did.push(`Chose ${a.w} × ${a.h}`);
    const keep = await until(host, (s) => winKeep(s.elements), 5000); if (keep) { await press(keep.it); did.push('Pressed Keep changes'); }
    return end(`**The resolution is now ${a.w} × ${a.h}.**${keep ? '' : ' If Windows asks whether to keep it, press Keep changes within 15 seconds.'}`);
  }
  if (before.length < 2 && !mirrored(before)) return end(oneScreen(false), false);
  return a.do === 'main' ? end('**Display settings are open.** Click the picture of the display you want at the top, then tick “Make this my main display”. Which number is which screen is yours to see: press Identify there.') : end('**Display settings are open.** Drag the numbered displays at the top to where they stand on your desk, then press Apply.');
}

// ---- Home commands

async function shortcutNames(state: PlanState): Promise<string[]> {
  if (state.shortcuts && Date.now() - state.shortcuts.at < 60_000) return state.shortcuts.names;
  const r = await run('/usr/bin/shortcuts', ['list'], 10_000), names = r.ok ? parseShortcuts(r.out) : []; state.shortcuts = { names, at: Date.now() }; return names;
}
async function home(words: string, a: HomeAsk | null, saved: HomeCommand | null, host: PlanHost, state: PlanState): Promise<Result> {
  const started = Date.now(), did: string[] = [], end = (reply: string, ok = true): true => { host.end(words, reply, did, ok, started); return true; };
  host.status('On it');
  let cmd = saved, fresh = false;
  // A Shortcut whose name says what was asked: this is how Apple Home is reached without a window.
  if (!cmd && a && isMac) { const name = findShortcut(await shortcutNames(state), a); if (name) { cmd = { id: randomUUID(), phrase: words.trim().replace(/[.!?]+$/, '').slice(0, 80), kind: 'shortcut', target: name, method: 'GET', tried: false }; fresh = true; } }
  if (!cmd) {
    // A scene nobody saved and no Shortcut is named after may be a scene in a film: that is for someone else.
    if (!a || a.do === 'scene') return false;
    // Nothing saved and no Shortcut: the Home app or the Alexa site, with a model, and an offer to keep the way afterwards.
    if (isMac) await host.helper.call('open_app', { name: 'Home' }).catch(() => {}); else await shell.openExternal('https://alexa.amazon.com');
    state.offer = { words, at: Date.now() };
    return { note: homeNote(a, isMac) };
  }
  // The first time it shows what it will do.
  if (!cmd.tried) {
    if (!await host.approve({ guard: 'system', ...firstRunCard(cmd) })) return end('**I left it.**');
    const list = host.settings().homeCommands, tried = { ...cmd, tried: true }; host.save({ homeCommands: fresh ? [...list, tried] : list.map((c) => (c.id === cmd!.id ? tried : c)) }); cmd = tried;
  }
  if (cmd.kind === 'shortcut') {
    if (!isMac) return end('**Shortcuts are on a Mac only.** Change this home command in Settings to a web address or a route.', false);
    host.status(`Running “${cmd.target.slice(0, 40)}”`); const r = await run('/usr/bin/shortcuts', ['run', cmd.target], 45_000); did.push(`Ran the Shortcut “${cmd.target}”`);
    return end(shortcutSays(cmd.target, r.ok, r.ok ? r.out : r.err.replace(/^.*?Error: /s, '')), r.ok);
  }
  if (cmd.kind === 'web') {
    const bad = addressProblem(cmd.target); if (bad) return end(`**I didn’t call it.** ${bad}`, false);
    host.status('Calling the address');
    // The address and nothing else: no body, no cookies, no words of theirs.
    try { const r = await fetch(cmd.target, { method: cmd.method, signal: AbortSignal.timeout(8000), credentials: 'omit', cache: 'no-store' }); did.push(`Called ${new URL(cmd.target).host}`); return end(webSays(cmd.phrase, r.status), r.ok); }
    catch (e) { return end(webSays(cmd.phrase, 0, /timeout|abort/i.test(String(e)) ? 'It took too long.' : 'Check that the device is on and on the same network.'), false); }
  }
  const route = host.settings().routes.find((r) => r.name.toLowerCase() === cmd!.target.toLowerCase());
  if (!route) return end(`**The route “${cmd.target}” is gone.** Change this home command in Settings.`, false);
  host.status('Starting your route'); const name = route.name; setTimeout(() => host.submit(name), 60);
  return true;
}
/** After a home request went to a model: the question whether to keep it, as the end of his answer. */
export function offerAfter(state: PlanState, words: string, ok: boolean): string {
  if (state.offer?.words !== words) return '';
  if (!ok) { state.offer = null; return ''; }
  state.offer.at = Date.now(); return `\n${rememberOffer}`;
}
/** "Remember that", said after such an offer: the way he just went becomes a route, and the words a home command for it. True when the words were for this. */
export function heardOffer(text: string, host: PlanHost, state: PlanState): string | null {
  const o = state.offer; if (!o || Date.now() - o.at > 180_000) { state.offer = null; return null; }
  state.offer = null; if (!remembers(text)) return null;
  const s = host.settings(), phrase = o.words.trim().replace(/[.!?]+$/, '').slice(0, 60), last = host.lastTask(); if (!last.hints.length) return '**I have nothing to remember: that one did not work out.**';
  let name = phrase[0]!.toUpperCase() + phrase.slice(1); for (let i = 2; s.routes.some((r) => r.name.toLowerCase() === name.toLowerCase()); i++) name = `${phrase.slice(0, 56)} ${i}`;
  host.save({ routes: [...s.routes, { id: randomUUID(), name, ...last }], homeCommands: [...s.homeCommands, { id: randomUUID(), phrase, kind: 'route', target: name, method: 'GET', tried: true }] });
  return `**Saved as a home command.** Next time you say “${phrase}”, I go the same way. You can change it in Settings, under Smart home.`;
}

// ---- A file to a device

/** Turns Wi-Fi or Bluetooth on at its page in Settings, the way "turn on Bluetooth" does. */
async function radioOn(what: 'wifi' | 'bluetooth', host: PlanHost): Promise<boolean> {
  const s = await openPage(host, pane[what], what === 'wifi' ? /wi.?fi|network/i : /bluetooth/i), sw = s ? mainSwitch(s.elements) : undefined; if (!sw) return false;
  if (isOn(sw)) return true; await presser(host.helper)(sw); await sleep(2500); const now = mainSwitch((await looker(host.helper)()).elements); return !!now && isOn(now);
}
async function share(words: string, a: ShareAsk, host: PlanHost, state: PlanState): Promise<Result> {
  const started = Date.now(), did: string[] = [], end = (reply: string, ok = true): true => { host.end(words, reply, did, ok, started); return true; };
  const h = host.helper, press = presser(h), look = looker(h);
  const no = barred(host, 'AirDrop', 'Finder'); if (no && a.do === 'send') return end(barredSays(no), false);
  host.status(a.do === 'send' ? 'Finding the file' : 'Opening Settings');
  try {
    if (!isMac) {
      if (a.do === 'receive' || /\b(?:pc|laptop|computer|desktop|surface)\b/.test(a.to)) { await shell.openExternal('ms-settings:crossdevice'); did.push('Opened Nearby sharing in Settings'); return end(a.do === 'receive' ? `**Windows has no AirDrop.** Its own way is Nearby sharing, which is open in Settings: turn it on there.` : winNearbySays); }
      await shell.openExternal('ms-phone:'); did.push('Opened Phone Link'); return end(winPhoneSays);
    }
    if (a.do === 'receive') {
      const s = await openPage(host, airdropPane, /airdrop|handoff/i); if (!s) return false; did.push('Opened AirDrop & Handoff in Settings');
      const box = receiveBox(s.elements); if (!box) return end('**The AirDrop page is open, but I don’t see its box.** Please choose there.', false);
      if (receiveIs(box, a.who)) return end(receiveSays(a.who).replace(/ is (on|off)/, ' is already $1'));
      await press(box); const choice = await until(host, (x) => receiveChoice(x.elements, a.who), 3000); if (!choice) return end('**I opened the AirDrop list, but the choice I need is not in it.** It is open for you.', false);
      await press(choice.it); did.push(`Chose “${choice.it.name.trim()}”`); await sleep(500);
      const now = receiveBox((await look()).elements); return now && !receiveIs(now, a.who) ? end('**I chose it, but the page doesn’t show the change.** Please look.', false) : end(receiveSays(a.who));
    }
    // Which file.
    let paths: string[] = [];
    if (a.file.this) {
      const front = await h.call<Snapshot>('snapshot', { image: false, elements: false, excludePids: [process.pid] }).catch(() => null);
      if (front && /^finder$/i.test(front.app)) { const r = await osa(finderSelectionScript); if (!r.ok) return end(`**${failed('Finder', r)}**`, false); paths = r.out.split(/\r?\n/).map((p) => p.trim().replace(/\/$/, '')).filter(Boolean); if (!paths.length) return end('**No file is selected in Finder.** Click the file once and ask me again, or say its name.', false); }
      else if (front?.pid) { const r = await osa(frontDocumentScript, [String(front.pid)]); if (!r.ok && scriptProblem(r.err, r.slow) === 'denied') return end(`**${failed('System Events', r)}**`, false); const p = r.ok ? pathOf(r.out) : ''; if (!p) return end(`**I can’t tell which file is open in ${front.app || 'that app'}.** It may not be saved yet. Select the file in Finder and ask me again, or say its name.`, false); paths = [p]; }
      else return end('**I can’t tell which file you mean.** Select it in Finder and ask me again, or say its name.', false);
    } else {
      const dirs = { desktop: app.getPath('desktop'), downloads: app.getPath('downloads'), documents: app.getPath('documents') }, where = a.file.where ? [dirs[a.file.where]] : [dirs.desktop, dirs.downloads, dirs.documents];
      const files = (await Promise.all(where.map(listFolder))).flat(), hit = chooseShared(a.file, files);
      if (!hit) return end(`**I don’t see that file ${a.file.where ? `in ${a.file.where === 'desktop' ? 'your Desktop' : a.file.where === 'downloads' ? 'your Downloads' : 'your Documents'}` : 'on your Desktop, in Downloads or in Documents'}.** Select it in Finder and say “AirDrop this to ${a.to}”.`, false);
      if ('many' in hit) { const said = (await host.wonder('Which file?', hit.many.map((f) => f.name))).toLowerCase(), one = hit.many.find((f) => f.name.toLowerCase() === said) ?? hit.many.find((f) => said && f.name.toLowerCase().includes(said)); if (!one || host.stopped()) return end('**I didn’t send anything.**'); paths = [one.path]; }
      else paths = [hit.one.path];
    }
    const file = paths.length === 1 ? basename(paths[0]!) : `${paths.length} files`; did.push(`Found “${file}”`);
    // AirDrop needs both radios. Read first, and only when one is off is its page opened.
    const port = wifiPort((await run('/usr/sbin/networksetup', ['-listallhardwareports'], 6000)).out), wifi = port ? wifiIsOn((await run('/usr/sbin/networksetup', ['-getairportpower', port], 6000)).out) : null, blue = bluetoothIsOn((await run('/usr/sbin/system_profiler', ['SPBluetoothDataType', '-json'], 12_000)).out);
    const turned: string[] = [];
    for (const [what, on, name] of [['wifi', wifi, 'Wi-Fi'], ['bluetooth', blue, 'Bluetooth']] as const) if (on === false) { host.status(`Turning ${name} on`); if (!await radioOn(what, host)) return end(`**${name} is off, and AirDrop needs it.** Its page in Settings is open: turn it on and ask me again.`, false); turned.push(name); did.push(`Turned ${name} on`); }
    if (host.stopped()) return true;
    // The system's own AirDrop sheet for this file. Nothing goes anywhere until a device is pressed.
    host.status('Opening AirDrop'); state.sheet?.kill();
    const sheet = state.sheet = spawn('/usr/bin/osascript', ['-l', 'JavaScript', '-e', airdropScript, ...paths], { stdio: 'ignore' }); sheet.once('exit', () => { if (state.sheet === sheet) state.sheet = null; }); sheet.once('error', () => {});
    const close = () => { sheet.kill(); };
    const open = await until(host, (s) => (airdropOpen(s.app, s.window, s.elements) ? true : null), 9000); if (!open) { close(); return end(`**I couldn’t open AirDrop for “${file}”.** In Finder, right-click the file and choose Share, then AirDrop.`, false); }
    did.push('Opened AirDrop'); host.status(`Looking for ${a.to.replace(/^my /, 'your ')}`);
    // Devices show up one by one, a phone only once it is awake.
    let pick = await until(host, (s) => pickTarget(airdropTargets(s.elements, file), a.to), 15_000);
    if (!pick) { const there = airdropTargets((await look()).elements, file).map((t) => `“${t.name}”`); return end(`**I don’t see ${a.to.replace(/^my /, 'your ')} in AirDrop.** ${there.length ? `It shows ${there.slice(0, 5).join(', ')}. ` : ''}Wake the device, bring it near, and check that its AirDrop is on. The window is open, so you can also choose there.`, false); }
    let target: Target;
    if ('many' in pick.it) { const names = pick.it.many.slice(0, 4).map((t) => t.name), said = (await host.wonder('Which one?', names)).toLowerCase(), one = pick.it.many.find((t) => t.name.toLowerCase() === said) ?? pick.it.many.find((t) => said && t.name.toLowerCase().includes(said)); if (!one || host.stopped()) { close(); return end('**I didn’t send anything.**'); } target = one; }
    else target = pick.it.one;
    // A file that leaves the computer is a send: one yes, with the file and the device.
    const card = shareCard(file, target.name), yes = host.settings().auto ? await host.maySend(`${card.preview} (AirDrop)`, target.name) : await host.approve({ guard: 'send', ...card });
    if (!yes) { close(); return end(`**I didn’t send “${file}”.**`); }
    // The window may have changed while the card was up: the device as it stands now.
    const again = pickTarget(airdropTargets((await look()).elements, file), target.name), at = again && 'one' in again ? again.one : target;
    host.status(`Sending to ${target.name.slice(0, 40)}`); await press(at.el, true); did.push(`Chose “${target.name}” in AirDrop`);
    let state2 = sendState((await look()).elements, target.name, file);
    for (const stop = Date.now() + 25_000; Date.now() < stop && !host.stopped() && !['sent', 'declined', 'failed'].includes(state2); await sleep(500)) state2 = sendState((await look().catch(() => ({ elements: [] as ScreenElement[] }))).elements, target.name, file);
    return end(`${sentSays(state2, file, target.name)}${turned.length ? ` I turned ${turned.join(' and ')} on first.` : ''}`, state2 !== 'failed' && state2 !== 'declined');
  } catch { return false; }
}

// ---- A mail with a file (src/core/mailing.ts)

/** Which file is meant, as a path, or the words that say why there is none. */
async function fileToMail(a: MailAsk, host: PlanHost, front: Snapshot | null): Promise<{ path: string; name: string; copy?: boolean } | string> {
  const dirs = { desktop: app.getPath('desktop'), downloads: app.getPath('downloads'), documents: app.getPath('documents') }, there = async (p: string) => !!p && !!(await stat(p).catch(() => null))?.isFile();
  if (!('it' in a.file)) {
    const files = (await Promise.all([dirs.desktop, dirs.downloads, dirs.documents].map(listFolder))).flat(), hit = chooseShared({ this: false, named: a.file.named, ends: [], newest: false }, files);
    if (!hit) return `**I don’t see a file called “${a.file.named}” on your Desktop, in Downloads or in Documents.** Open it or say its name as it is, and ask me again. Nothing was written.`;
    if ('one' in hit) return { path: hit.one.path, name: basename(hit.one.path) };
    const said = (await host.wonder('Which file?', hit.many.map((f) => f.name))).toLowerCase(), one = hit.many.find((f) => f.name.toLowerCase() === said) ?? hit.many.find((f) => said && f.name.toLowerCase().includes(said));
    return one ? { path: one.path, name: basename(one.path) } : '**I didn’t write the mail.** I don’t know which file you mean.';
  }
  const w = host.written(), fresh = w && Date.now() - w.at < 45 * 60_000 ? w : null;
  if (isMac) {
    // The document itself, when it has been saved: the app that holds it knows where.
    const { apps } = await host.helper.call<{ apps: { name: string; pid?: number; front: boolean }[] }>('apps').catch(() => ({ apps: [] })), holder = fresh ? apps.find((x) => x.name.trim().toLowerCase() === fresh.app.trim().toLowerCase())?.pid : front?.pid;
    if (front && /^finder$/i.test(front.app) && !fresh) { const r = await osa(finderSelectionScript), p = r.ok ? r.out.split(/\r?\n/).map((x) => x.trim().replace(/\/$/, '')).filter(Boolean) : []; if (p.length === 1 && await there(p[0]!)) return { path: p[0]!, name: basename(p[0]!) }; }
    else if (holder) { const r = await osa(frontDocumentScript, [String(holder)]), p = r.ok ? pathOf(r.out) : ''; if (await there(p)) return { path: p, name: basename(p) }; }
  }
  // Never saved, but he wrote it himself and knows every word: a copy of the text, and the mail says that it is one.
  if (fresh?.text.trim()) {
    const dir = join(dirs.documents, 'Asku Pilot'), about = aboutOf(fresh.ask); await mkdir(dir, { recursive: true });
    if (isMac) { const plain = join(app.getPath('temp'), `asku-${randomUUID()}.txt`), out = join(dir, copyName(about, new Date(), 'docx')); await writeFile(plain, fresh.text, 'utf8'); const r = await run('/usr/bin/textutil', ['-convert', 'docx', '-output', out, plain], 15_000); if (r.ok && await there(out)) return { path: out, name: basename(out), copy: true }; }
    const out = join(dir, copyName(about, new Date(), 'rtf')); await writeFile(out, rtfOf(fresh.text), 'latin1'); return { path: out, name: basename(out), copy: true };
  }
  return '**I can’t tell which file you mean.** Save the document first, or say the file’s name, and ask me again. Nothing was written.';
}
async function mailing(words: string, a: MailAsk, host: PlanHost): Promise<Result> {
  const started = Date.now(), s = host.settings(), mine = s.instructions, told = [mine, ...s.memory], h = host.helper, end = (reply: string, did: string[] = [], ok = true): true => { host.end(words, reply, did, ok, started); return true; };
  const front = await h.call<Snapshot>('snapshot', { image: false, elements: false, excludePids: [process.pid] }).catch(() => null);
  const where = mailPlace(told.join(' '), isMac, { app: front?.app ?? '', window: front?.window ?? '' }, app.getApplicationNameForProtocol('mailto:') || '');
  // Another mail app, or a way of their own with mail: a model follows that, and still asks before it sends.
  if (!where || /\b(?:e-?mails?|mails?|attach\w*)\b/i.test(mine) && /\b(?:never|don't|do not|always|only|must|cc|bcc|sign(?:ature)?)\b/i.test(mine)) return false;
  const name = where === 'mail' ? 'Mail' : 'Gmail', no = barred(host, name) ?? (against(mine, name) ? name : undefined); if (no) return end(barred(host, name) ? barredSays(no) : `**I left that alone.** Your instructions say “${against(mine, name)}”.`, [], false);
  host.status('Finding the file');
  try {
    const file = await fileToMail(a, host, front); if (host.stopped()) return true; if (typeof file === 'string') return end(file, [], false);
    const known = peopleTold(told), first = (a.name || known.roles[a.role] || '').split(' ')[0] ?? '';
    // Their contacts, on a Mac, by the first name only. A no from the system is no reason to stop: Gmail knows people too.
    const book = isMac && first && !first.includes('@') && !barred(host, 'Contacts') ? parseContacts((await osa(contactsScript, [first], 14_000)).out) : [];
    const look = looker(h), press = presser(h), desk: MailDesk = {
      mac: isMac, look: () => look().catch(() => null), press: async (e) => { await press(e); }, open: async (url) => { await h.call('open_url', { url }); },
      type: async (text, pid, element) => { await h.call('type', { text, pid, own: process.pid, ...(element ? { element } : {}) }); }, key: async (keys, pid) => { await h.call('key', { keys, pid, own: process.pid }); },
      script: async (script, args) => { const r = await osa(script, args, 40_000); return { ok: r.ok, out: r.out }; }, sleep: async (ms) => { await sleep(ms); }, now: () => Date.now(), status: (t) => host.status(t), stopped: () => host.stopped(),
      // Always the card. A mail with a file never goes by itself, whatever is set for simple messages.
      approve: (card) => host.approve(card), wonder: (q, choices) => host.wonder(q, choices),
    };
    const r = await mailFile({ ask: a, file, where, people: [...known.people, ...book], roles: known.roles, about: host.written() && 'it' in a.file ? aboutOf(host.written()!.ask) : '', me: host.me() }, desk);
    return host.stopped() && !r.sent ? true : end(r.reply, r.did, r.ok);
  } catch (e) { return end(`**That didn’t work, and nothing was sent.** ${e instanceof Error ? e.message : ''}`.trim(), [], false); }
}
