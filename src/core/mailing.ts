import type { Approval, ScreenElement, Snapshot } from './types.ts';
import { twoThings } from './sites.ts';

/**
 * "Now email it to my manager, Jane": a short mail with a file attached, written in Gmail or in the Mac's Mail app and
 * shown on a card before it goes. Who is meant comes from what they told him, their contacts and the people their mail
 * knows; two who fit or none is a question, never a guess. The file is chosen in the system's own file window, the way
 * a person does it. Nothing here sends by itself: the one press that sends comes after `approve` said yes, and only then.
 */

// ---- What was asked

export interface MailAsk { /** As they said it, "Jane", "Jane Cooper", an address, or '' when only a role was said. */ name: string; /** "manager", or ''. */ role: string; file: { it: true } | { named: string }; /** Words they want in it. */ say: string }
const roles = 'manager|boss|supervisor|team lead|lead|director|professor|teacher|tutor|advis[eo]r|mentor|colleague|co-?worker|assistant|accountant|lawyer|landlord|doctor|dentist|wife|husband|partner|mom|mum|mother|dad|father|brother|sister|son|daughter|friend|client|customer|recruiter|editor|agent|coach|team|hr';
const person = "[\\p{L}][\\p{L}'-]*(?: [\\p{L}][\\p{L}'-]*){0,2}|[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+";
const who = `(?:my (${roles})(?:,| called| named)? ?(${person})?|(${person})(?:,? my (${roles}))?)`;
const thing = "(it|this|that|(?:the|this|that|my|our) [\\p{L}\\p{N}' -]{2,50}?|what i (?:just )?wrote)";
const tail = "(?:,? (?:and )?(?:saying|say|tell (?:her|him|them)|let (?:her|him|them) know|with the (?:message|note|words)|and write|mention)(?: that)? (.{3,200}))?";
const pointed = /^(?:it|this|that|what i (?:just )?wrote|(?:the|this|that|my) (?:new |finished |same |whole )?(?:document|doc|file|summary|report|list|letter|note|text|page|draft|one)(?: (?:i|you|we) (?:just )?(?:wrote|made|created|finished))?)$/;
/** A mail with a file to a person, or null. A mail without a file, or more than a mail, is read elsewhere. */
export function mailAsk(words: string): MailAsk | null {
  const s = words.trim().replace(/[’‘]/g, "'").replace(/[.!?…]+$/, '').replace(/^(?:(?:hey|ok|okay|now|then|and|also|so|please|great|good|perfect|nice|asku|can you|could you|will you|would you|just|go ahead and|i want you to|i need you to)[, ]+)+/i, '').replace(/[, ]+(?:please|for me|now|thanks|thank you|asku)$/i, '').replace(/\s+/g, ' ');
  if (!s || s.length > 260) return null;
  const forms: [RegExp, number[]][] = [
    // thing, role, name, name, role, say
    [new RegExp(`^(?:e-?mail|mail) ${thing} to ${who}(?: (?:as|with) an? attachment| as an? (?:file|document)| by e-?mail)?${tail}$`, 'iu'), [1, 2, 3, 4, 5, 6]],
    [new RegExp(`^(?:send|share|forward) ${thing} to ${who} (?:by|via|through|over|in an?|as an?|with an?) (?:e-?mail|mail)(?: attachment)?${tail}$`, 'iu'), [1, 2, 3, 4, 5, 6]],
    [new RegExp(`^attach ${thing} (?:to|in) (?:an?|a new) (?:e-?mail|mail) (?:to|for) ${who}${tail}$`, 'iu'), [1, 2, 3, 4, 5, 6]],
    [new RegExp(`^(?:e-?mail|mail) ${who} ${thing}${tail}$`, 'iu'), [5, 1, 2, 3, 4, 6]],
    [new RegExp(`^(?:send|write) ${who} an? (?:e-?mail|mail) with ${thing}(?: attached| as an? attachment)?${tail}$`, 'iu'), [5, 1, 2, 3, 4, 6]],
  ];
  for (const [re, at] of forms) {
    const m = re.exec(s); if (!m) continue;
    const what = m[at[0]!]!.toLowerCase(), role = (m[at[1]!] ?? m[at[4]!] ?? '').toLowerCase(), name = (m[at[2]!] ?? m[at[3]!] ?? '').trim(), say = (m[at[5]!] ?? '').trim();
    if (/^(?:me|myself|him|her|them|us|everyone|everybody|all|someone|anyone|it|this|that)$/i.test(name) || twoThings(say) || /\b(?:and|then) (?:delete|close|print|save|schedule|open|call|text|message)\b/i.test(s)) return null;
    // "Email it to my manager Jane as an attachment": the last words are not part of her name.
    const clean = name.replace(/ (?:as|with|by|via|and|saying|please)\b.*$/i, '').trim(); if (!clean && !role) return null;
    return { name: clean.includes('@') ? clean.toLowerCase() : clean.replace(/(^|[ '-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase()), role, file: pointed.test(what) ? { it: true } : { named: what.replace(/^(?:the|this|that|my|our) /, '').replace(/ (?:file|document|doc)$/, '').trim() }, say };
  }
  return null;
}

// ---- Who is meant

export interface Person { name: string; email: string; from: 'told' | 'contacts' | 'mail' }
const address = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
/** People they told him about, in their instructions and in what he remembers: "Jane's email is …", "Their manager is Jane Cooper". */
export function peopleTold(told: string[]): { people: Person[]; roles: Record<string, string> } {
  const people: Person[] = [], known: Record<string, string> = {};
  for (const line of told.flatMap((t) => t.split(/\n|(?<=[.!?;]) +/))) {
    const t = line.trim().replace(/[’‘]/g, "'"), mail = address.exec(t)?.[0];
    const r = new RegExp(`\\b(?:their|my|his|her) (${roles})(?: is|'s name is| is called|,)? (${person.split('|')[0]})`, 'iu').exec(t); if (r && !/^(?:a|an|the|not|in|on|at|very|always|usually|never|out|away|here|there)$/i.test(r[2]!.split(' ')[0]!)) known[r[1]!.toLowerCase()] = r[2]!.replace(/ (?:and|who|is|has|at|in|on|from|with|whose|works?)\b.*$/i, '').trim();
    if (!mail) continue;
    const n = new RegExp(`(${person.split('|')[0]})(?:'s)?(?: (?:work|private|personal|new))? (?:e-?mail(?: address)?|address|mail)(?: is|:)? ${mail.replace(/[.+]/g, '\\$&')}`, 'iu').exec(t) ?? new RegExp(`(${person.split('|')[0]}) (?:has the e-?mail(?: address)?|is at|can be reached at|<|\\() ?${mail.replace(/[.+]/g, '\\$&')}`, 'iu').exec(t);
    const name = (n?.[1] ?? (r ? known[r[1]!.toLowerCase()] : '') ?? '').replace(/^(?:their|my|his|her) (?:\w+ )?/i, '').replace(/'s?(?: .*)?$/, '').replace(/ (?:work|private|personal|new)$/i, '').trim(); if (name && !/^(?:e-?mail|address|mail|their|my|the)$/i.test(name)) people.push({ name, email: mail.toLowerCase(), from: 'told' });
  }
  return { people, roles: known };
}
/** For `osascript`, with the name as its one argument: the people in Contacts whose name has it, one line each, name, tab, address. Nothing is changed. */
export const contactsScript = ['on run argv', '  set out to {}', '  with timeout of 12 seconds', '    tell application "Contacts"', '      repeat with p in (every person whose name contains (item 1 of argv))', '        repeat with e in (emails of p)', '          set end of out to (name of p) & tab & (value of e)', '        end repeat', '        if (count of out) > 40 then exit repeat', '      end repeat', '    end tell', '  end timeout', "  set AppleScript's text item delimiters to linefeed", '  return out as text', 'end run'].join('\n');
export const parseContacts = (out: string): Person[] => out.split(/\r?\n|\r/).map((l) => l.split('\t')).filter((p) => p.length >= 2 && address.test(p[1]!.trim())).map((p) => ({ name: p[0]!.trim(), email: p[1]!.trim().toLowerCase(), from: 'contacts' as const }));
/** The people Gmail offers under the box for the recipient while a name is typed there: the ones with an address. */
export function offered(elements: Pick<ScreenElement, 'role' | 'name'>[], typed: string): Person[] {
  const out: Person[] = [], first = typed.trim().toLowerCase().split(' ')[0] ?? '';
  for (const e of elements) {
    if (/^(?:textfield|textarea|password|button|tab|checkbox|radio|slider|image)$/.test(e.role)) continue;
    const mail = address.exec(e.name)?.[0]; if (!mail || e.name.length > 160) continue;
    const name = e.name.replace(mail, ' ').replace(/[<>()[\],;|]|\bpress (?:tab|enter) to (?:select|insert)\b.*$/gi, ' ').replace(/\s+/g, ' ').trim();
    if (first && !`${name} ${mail}`.toLowerCase().includes(first)) continue;
    if (!out.some((p) => p.email === mail.toLowerCase())) out.push({ name: name || mail, email: mail.toLowerCase(), from: 'mail' });
  }
  return out;
}
const sameName = (a: string, b: string) => { const x = a.toLowerCase().split(/\s+/).filter(Boolean), y = b.toLowerCase().split(/\s+/).filter(Boolean); return x.length > 0 && x.every((w) => y.includes(w)); };
/** The one person who is meant, the several who could be, or nobody. A first name and a role together have to fit both. */
export function whoFits(ask: Pick<MailAsk, 'name' | 'role'>, people: Person[], known: Record<string, string> = {}): { one: Person } | { many: Person[] } | { none: true } {
  if (ask.name.includes('@')) return address.test(ask.name) ? { one: { name: ask.name, email: ask.name.toLowerCase(), from: 'told' } } : { none: true };
  const byRole = ask.role ? known[ask.role] ?? '' : '', name = ask.name || byRole; if (!name) return { none: true };
  const unique = people.filter((p, i) => people.findIndex((o) => o.email === p.email) === i), fit = unique.filter((p) => sameName(name, p.name) || p.name.includes('@') && p.email.split('@')[0]!.split(/[._-]/).includes(name.toLowerCase().split(' ')[0]!));
  // "My manager, Jane" and they told him that their manager is Jane Cooper: of two Janes it is her.
  const narrowed = byRole && fit.length > 1 ? fit.filter((p) => sameName(byRole, p.name) || sameName(p.name, byRole)) : fit, list = narrowed.length ? narrowed : fit;
  // One person with two addresses is still a question: work or private is theirs to say.
  return list.length === 1 ? { one: list[0]! } : list.length ? { many: list.slice(0, 6) } : { none: true };
}
export const shownAs = (p: Person) => (p.name && p.name !== p.email ? `${p.name} <${p.email}>` : p.email);

// ---- What it says

/** What a request to write was about, for the subject: "Write a summary of this week's sprint from my notes" is "summary of this week's sprint". */
export const aboutOf = (ask: string): string => ask.trim().replace(/[.!?]+$/, '').replace(/^(?:write|draft|compose|make|create|type|prepare|put together|give|jot down|get)(?: up)?(?: me| us)? (?:(?:a|an|the|my|our|some) )?/i, '').replace(/ (?:from|based on|using|out of|with) (?:my|the|these|those|this|our) [\w' -]*(?:notes?|drafts?|documents?|docs?|text|files?|transcript|minutes)\b.*$/i, '').replace(/^(?:turn|convert|change|summari[sz]e|sum up)\b.*$/i, '').trim().slice(0, 80);
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** A short mail that says what is attached and nothing they did not say. */
export function mailDraft(to: Person, file: string, about: string, say: string, me: string): { subject: string; body: string } {
  const first = to.name.includes('@') ? '' : to.name.split(' ')[0]!, title = file.replace(/\.[a-z0-9]{1,5}$/i, ''), what = about ? `the ${about.replace(/^the /i, '')}` : `“${title}”`, more = say ? `${cap(say.replace(/[.!]+$/, ''))}. ` : '';
  return { subject: cap(about || title), body: `Hi${first ? ` ${first}` : ''},\n\n${more}Please find ${what} attached.\n\nBest regards${me ? `,\n${me}` : ''}` };
}
/** A name for a copy of a text that was never saved: letters, numbers and spaces of what it is about, and the day. */
export const copyName = (about: string, day: Date, ending: string) => `${cap((about || 'Document').replace(/[^\p{L}\p{N}' -]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)) || 'Document'} ${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}.${ending}`;
/** A text as a file that Word and every other editor opens, where the system has no tool that makes one. */
export const rtfOf = (text: string) => `{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Calibri;}}\\f0\\fs24 ${[...text].map((c) => (c === '\n' ? '\\par\n' : c === '\\' || c === '{' || c === '}' ? `\\${c}` : c.codePointAt(0)! > 126 ? (c.length === 1 ? `\\u${c.charCodeAt(0) > 32767 ? c.charCodeAt(0) - 65536 : c.charCodeAt(0)}?` : [...Array(c.length).keys()].map((i) => `\\u${c.charCodeAt(i) > 32767 ? c.charCodeAt(i) - 65536 : c.charCodeAt(i)}?`).join('')) : c)).join('')}}`;
export const gmailCompose = (to: string, subject: string, body: string) => `https://mail.google.com/mail/u/0/?view=cm&fs=1&tf=1${to ? `&to=${encodeURIComponent(to)}` : ''}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
/** Where their mail is, without asking: what they told him, what is in front, and the app this computer opens for an address. Null for a mail app he has no sure way in, which a model then does. */
export function mailPlace(told: string, mac: boolean, front: { app: string; window: string }, handler: string): 'gmail' | 'mail' | null {
  const t = told.toLowerCase(), browser = /\b(?:chrome|brave|safari|firefox|edge|arc|opera|vivaldi|chromium)\b/i;
  if (/\b(?:outlook|thunderbird|spark|airmail|proton ?mail|yahoo mail|superhuman|hey\.com)\b/.test(t)) return null;
  if (/\bgmail\b|\bgoogle mail\b/.test(t)) return 'gmail'; if (mac && /\bapple mail\b|\bmail app\b|\bmail\.app\b/.test(t)) return 'mail';
  if (/\bgmail\b|mail\.google\./i.test(front.window) && browser.test(front.app)) return 'gmail'; if (mac && /^mail$/i.test(front.app.trim())) return 'mail';
  if (/\b(?:outlook|thunderbird|spark|airmail)\b/i.test(`${front.app} ${handler}`)) return null;
  return mac && /^mail$/i.test(handler.trim()) ? 'mail' : 'gmail';
}
/** For `osascript` with address, name, subject, body and the file's path: a new message in Mail, shown and not sent. */
export const mailScript = ['on run argv', '  set {theAddress, theName, theSubject, theBody, thePath} to argv', '  with timeout of 30 seconds', '    tell application "Mail"', '      if (count of accounts) is 0 then return "NOACCOUNT"', '      set m to make new outgoing message with properties {subject:theSubject, content:theBody & return & return, visible:true}', '      tell m', '        make new to recipient at end of to recipients with properties {name:theName, address:theAddress}', '        tell content to make new attachment with properties {file name:(POSIX file thePath)} at after the last paragraph', '      end tell', '      activate', '      return "DRAFT"', '    end tell', '  end timeout', 'end run'].join('\n');

// ---- What is on the screen

type El = ScreenElement;
const named = (s: Snapshot | null, roles: RegExp, name: RegExp) => s?.elements.find((e) => roles.test(e.role) && name.test(e.name.trim()) && e.enabled !== false) ?? null;
const box = /^(?:textfield|textarea|other|popup)$/;
/** The parts of a new message as Gmail and Mail show them to a screen reader. */
export const compose = {
  body: (s: Snapshot | null) => named(s, /^(?:textarea|textfield|other)$/, /^message body\b/i),
  subject: (s: Snapshot | null) => named(s, box, /^subject\b/i),
  to: (s: Snapshot | null) => named(s, box, /^to(?: recipients)?\b[: ]*$|^to recipients\b/i),
  attach: (s: Snapshot | null) => named(s, /^(?:button|other|link)$/, /^attach (?:files?|a (?:file|document))\b/i),
  /** The button that sends this message, and nothing that only starts with the word. */
  send: (s: Snapshot | null) => s?.elements.find((e) => e.role === 'button' && e.enabled !== false && /^send(?: message)?\b/i.test(e.name.trim().replace(/[\u200e\u200f\u202a-\u202e]/g, '')) && !/\b(?:feedback|later|schedule|options|scheduled|invit|money|payment|to phone)\b/i.test(e.name)) ?? null,
  open: (s: Snapshot | null) => !!(compose.body(s) ?? compose.subject(s)),
  /** The address stands in the message: in the box for the recipient, or as the chip Gmail makes of it. */
  has: (s: Snapshot | null, to: Person) => !!s?.elements.some((e) => `${e.name} ${e.value}`.toLowerCase().includes(to.email) || to.name.length > 2 && !to.name.includes('@') && /^(?:button|other|text|cell|row)$/.test(e.role) && e.name.trim().toLowerCase().replace(/\s*\(.*$/, '') === to.name.toLowerCase()),
  /** The file is on the message: its name stands there outside any file window. */
  holds: (s: Snapshot | null, file: string) => !!s && !fileWindow(s) && s.elements.some((e) => !/^(?:textfield|textarea)$/.test(e.role) && e.name.toLowerCase().includes(file.toLowerCase())),
  signIn: (s: Snapshot | null) => !!s && !compose.open(s) && (/\bsign in\b|accounts\.google/i.test(s.window) || s.elements.some((e) => /^(?:button|link|text)$/.test(e.role) && /^(?:sign in|choose an account|use another account)$/i.test(e.name.trim()))),
  sent: (s: Snapshot | null) => !!s && (s.elements.some((e) => /^message sent\b|^your message has been sent\b/i.test(e.name.trim())) || !compose.open(s) && !compose.send(s)),
};
/** The system's window for choosing a file is open: it has Open and Cancel, or on Windows a box for the file's name. */
export function fileWindow(s: Snapshot | null): { open: El | null; name: El | null } | null {
  if (!s) return null;
  const b = (r: RegExp) => s.elements.find((e) => e.role === 'button' && r.test(e.name.trim())) ?? null, cancel = b(/^cancel$/i), open = b(/^(?:open|choose|upload|select)$/i), name = s.elements.find((e) => /^(?:textfield|popup|other)$/.test(e.role) && /^file ?name:?$/i.test(e.name.trim())) ?? null;
  return cancel && (open || name) ? { open, name } : null;
}
/** The box of "Go to the folder" on a Mac, which takes a whole path. */
export const goToBox = (s: Snapshot | null): El | null => s?.elements.find((e) => e.role === 'textfield' && e.focused && !/^(?:search|subject|to\b|file ?name)/i.test(e.name.trim())) ?? s?.elements.find((e) => e.role === 'textfield' && /go to|folder|path/i.test(e.name)) ?? null;

// ---- Doing it

/** What the steps need from the computer and from the person. In the app this is the helper and the bar; in tests a pretend screen. */
export interface MailDesk {
  mac: boolean;
  /** The window in front, with what a screen reader finds in it. */ look(): Promise<Snapshot | null>;
  press(e: El): Promise<void>; type(text: string, pid: number, element?: number): Promise<void>; key(keys: string, pid: number): Promise<void>;
  /** A page in the browser. */ open(url: string): Promise<void>;
  /** A script for another app on the Mac, with what it printed. */ script(script: string, args: string[]): Promise<{ ok: boolean; out: string }>;
  sleep(ms: number): Promise<void>; now(): number; status(text: string): void; stopped(): boolean;
  /** The card. True is the person's yes and nothing else is. */ approve(card: Approval): Promise<boolean>;
  wonder(question: string, choices: string[]): Promise<string>;
}
export interface Mailing { ask: MailAsk; file: { path: string; name: string; /** A copy he made of a text that was never saved. */ copy?: boolean }; where: 'gmail' | 'mail'; people: Person[]; roles: Record<string, string>; about: string; me: string }
export interface Mailed { reply: string; did: string[]; ok: boolean; sent: boolean }

const until = async <T>(d: MailDesk, ms: number, f: (s: Snapshot | null) => T | null | false | undefined, every = 200): Promise<T | null> => { for (const end = d.now() + ms; ; await d.sleep(every)) { const v = f(await d.look()); if (v) return v; if (d.now() >= end || d.stopped()) return null; } };

/** Asks which of several people, or for an address when nobody fits. Null when they gave none. */
async function choose(m: Mailing, people: Person[], d: MailDesk): Promise<Person | null> {
  const fit = whoFits(m.ask, people, m.roles), called = m.ask.name || (m.ask.role ? `your ${m.ask.role}` : 'them');
  if ('one' in fit) return fit.one;
  if ('many' in fit) {
    const said = (await d.wonder(`Which ${m.ask.name || m.ask.role}? I know ${fit.many.length} who fit.`, fit.many.map(shownAs))).trim().toLowerCase(); if (!said) return null;
    return fit.many.find((p) => shownAs(p).toLowerCase() === said) ?? fit.many.find((p) => said.includes(p.email)) ?? (() => { const by = fit.many.filter((p) => p.name.toLowerCase().split(' ').some((w) => w.length > 1 && said.split(/\W+/).includes(w) && !sameName(w, m.ask.name))); return by.length === 1 ? by[0]! : null; })();
  }
  const said = address.exec(await d.wonder(`What is the email address of ${called}? I don’t find it in what you told me${m.where === 'gmail' ? ', your contacts or your mail' : ' or your contacts'}.`, []))?.[0];
  return said ? { name: m.ask.name || said, email: said.toLowerCase(), from: 'told' } : null;
}

/** Puts the file on the message through the system's file window. True only when its name then stands on the message. */
async function attach(file: Mailing['file'], pid: number, d: MailDesk, did: string[]): Promise<boolean> {
  const clip = compose.attach(await d.look()); if (!clip) return false;
  d.status('Attaching the file'); await d.press(clip);
  const win = await until(d, 6000, fileWindow); if (!win) return false;
  if (win.name) { await d.type(file.path, pid, win.name.id); await d.key('enter', pid); }
  else {
    // A Mac's file window takes a whole path after Command Shift G.
    await d.key('cmd+shift+g', pid); const field = await until(d, 3000, goToBox); if (!field) { await d.key('escape', pid); return false; }
    await d.type(file.path, pid); await d.sleep(400); await d.key('enter', pid);
    // The folder opens with the file chosen. Then Open takes it.
    const ready = await until(d, 4000, (s) => { const w = fileWindow(s); return w && !goToBox(s) && (!w.open || w.open.enabled !== false) ? w : null; }); if (!ready) { for (let i = 0; i < 2 && fileWindow(await d.look()); i++) await d.key('escape', pid); return false; }
    if (ready.open) await d.press(ready.open); else await d.key('enter', pid);
  }
  const on = await until(d, 20_000, (s) => compose.holds(s, file.name), 300);
  // A file window that is still open would take whatever is typed next.
  for (let i = 0; i < 2 && fileWindow(await d.look()); i++) await d.key('escape', pid);
  if (on) did.push(`Attached “${file.name}”`); return !!on;
}

/**
 * The whole way: who, the message, the file, the card, and Send after a yes. Every end says what is true: sent, left
 * as a draft, or not written at all.
 */
export async function mailFile(m: Mailing, d: MailDesk): Promise<Mailed> {
  const did: string[] = [], place = m.where === 'gmail' ? 'Gmail' : 'Mail', end = (reply: string, ok: boolean, sent = false): Mailed => ({ reply, did, ok, sent }), stopped = () => end('**Stopped.** Nothing was sent.', true);
  let to: Person | null = null, people = m.people;
  const first = whoFits(m.ask, people, m.roles), write = (p: Person) => mailDraft(p, m.file.name, m.about, m.ask.say, m.me);
  // Gmail knows the people they write to. With no one sure yet, its own list under the recipient's box is read first.
  let shot: Snapshot | null = null, filled = false;
  if ('none' in first && m.where === 'gmail' && (m.ask.name || m.roles[m.ask.role])) {
    const name = m.ask.name || m.roles[m.ask.role]!; d.status('Opening Gmail'); await d.open(gmailCompose('', '', ''));
    shot = await until(d, 15_000, (s) => (compose.open(s) || compose.signIn(s) ? s : null)); if (d.stopped()) return stopped();
    if (!shot || compose.signIn(shot)) return end(shot ? '**Gmail wants you to sign in first.** Sign in there and ask me again. Nothing was written.' : '**Gmail didn’t open a new message.** Nothing was written.', false);
    const box = compose.to(shot);
    if (box) {
      d.status(`Looking for ${name}`); await d.press(box); await d.type(name, shot.pid);
      const list = await until(d, 2500, (s) => { const o = offered(s?.elements ?? [], name); return o.length ? o : null; }) ?? []; people = [...people, ...list];
      // What was typed to look goes away again, so the box holds only what is chosen.
      await d.key(d.mac ? 'cmd+a' : 'ctrl+a', shot.pid); await d.key('backspace', shot.pid);
    }
    to = await choose({ ...m, people }, people, d); if (d.stopped()) return stopped();
    if (!to) return end(`**I didn’t write the mail.** I don’t know which address to use for ${m.ask.name || `your ${m.ask.role}`}.`, true);
    const now = await d.look(), toBox = compose.to(now), subject = compose.subject(now), body = compose.body(now), text = write(to);
    if (!now || !toBox || !subject || !body) return end('**The new message in Gmail doesn’t look the way I know it.** I left it empty.', false);
    await d.press(toBox); await d.type(`${to.email}, `, now.pid); await d.type(text.subject, now.pid, subject.id); await d.type(text.body, now.pid, body.id); filled = true;
  } else {
    to = await choose(m, people, d); if (d.stopped()) return stopped();
    if (!to) return end(`**I didn’t write the mail.** I don’t know which address to use for ${m.ask.name || `your ${m.ask.role}`}.`, true);
  }
  const text = write(to);
  if (m.where === 'mail') {
    d.status('Writing the mail'); const r = await d.script(mailScript, [to.email, to.name.includes('@') ? '' : to.name, text.subject, text.body, m.file.path]);
    // Mail is on every Mac, also where nobody uses it. Then their mail is on the web.
    if (/NOACCOUNT/.test(r.out)) return mailFile({ ...m, where: 'gmail', ask: { ...m.ask, name: to.email }, people: [to] }, d);
    if (!r.ok || !/^DRAFT\b/.test(r.out.trim())) return end( '**Mail didn’t take the new message.** It may need your permission: System Settings, Privacy & Security, Automation. Nothing was sent.', false);
    did.push(`Wrote a mail to ${shownAs(to)} in Mail`);
    shot = await until(d, 8000, (s) => (s && /^mail$/i.test(s.app.trim()) && compose.send(s) ? s : null)); if (d.stopped()) return stopped();
    if (!shot) return end(`**The mail to ${to.name} is written in Mail, but I can’t see its window.** Look at it and send it yourself. Nothing was sent.`, false);
    if (!await until(d, 6000, (s) => compose.holds(s, m.file.name))) return end(`**The mail to ${to.name} is written, but I don’t see “${m.file.name}” on it.** Drag the file onto the message and send it yourself. Nothing was sent.`, false);
    did.push(`Attached “${m.file.name}”`);
  } else {
    if (!filled) { d.status('Opening Gmail'); await d.open(gmailCompose(to.email, text.subject, text.body)); }
    shot = await until(d, 15_000, (s) => (compose.open(s) && compose.has(s, to!) || compose.signIn(s) ? s : null)); if (d.stopped()) return stopped();
    if (!shot || compose.signIn(shot)) return end(shot ? '**Gmail wants you to sign in first.** Sign in there and ask me again. Nothing was written.' : `**Gmail didn’t show a new message to ${to.email}.** Nothing was sent.`, false);
    did.push(`Wrote a mail to ${shownAs(to)} in Gmail`);
    if (!await attach(m.file, shot.pid, d, did)) return d.stopped() ? stopped() : end(`**The mail to ${to.name} is written, but I couldn’t attach “${m.file.name}”.** It is open in Gmail: attach the file there and send it yourself. Nothing was sent.`, false);
  }
  if (d.stopped()) return stopped();
  // The card. Only its yes goes on to Send.
  const yes = await d.approve({ guard: 'send', title: 'Send this email?', detail: `To ${shownAs(to)} from ${place}, with “${m.file.name}” attached${m.file.copy ? ' (a copy of the text, because the document isn’t saved)' : ''}`.slice(0, 220), preview: `${text.subject}\n\n${text.body}` });
  const draft = `The draft to ${to.name} is open in ${place}, with “${m.file.name}” attached.`;
  if (!yes || d.stopped()) return end(`**I didn’t send it.** ${draft}`, true);
  // The message has to be the one the card showed: still open, to the same person, with the file on it.
  const now = await d.look(), button = compose.send(now);
  if (!now || !button || now.pid !== shot.pid || !compose.holds(now, m.file.name) || (m.where === 'gmail' && !compose.has(now, to))) return end(`**I didn’t send it, because the message changed or went out of sight.** ${draft.replace('is open', 'should still be')} Please look.`, false);
  d.status('Sending'); await d.press(button); did.push('Pressed Send');
  const gone = await until(d, 8000, (s) => compose.sent(s) || (s && s.pid !== now.pid));
  return gone ? end(`**Sent to ${to.name}.** “${m.file.name}” is attached${m.file.copy ? ', as a copy of the text: the document itself isn’t saved yet' : ''}.`, true, true) : end(`**I pressed Send, but I can’t tell whether it went.** Please look at ${place}.`, false, true);
}
