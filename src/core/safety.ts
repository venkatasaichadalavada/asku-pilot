import type { Guard, ScreenElement, Step } from './types.ts';

/**
 * The checks here do not depend on the model. Whatever it decides, a step that sends, deletes, pays, installs or
 * changes the system waits for the person's yes, and blocked apps and secrets are refused outright.
 */

const words: [Guard, RegExp][] = [
  ['pay', /\b(pay|pay now|buy|buy now|purchase|place (your )?order|order now|submit order|confirm (and )?pay|checkout and pay|complete (order|purchase)|subscribe|start (free )?trial|donate|transfer|send money|withdraw|deposit|bid|request (uber|ride|lyft))\b/i],
  ['delete', /\b(delete|remove|erase|discard|move to (trash|bin)|empty (trash|bin|recycle bin)|trash|don.?t save|reset|wipe|clear (all|history|data)|unsubscribe|deactivate|close account)\b/i],
  ['send', /\b(send|post|publish|tweet|reply all|submit|share now|invite|forward|call|go live|accept|decline|rsvp|merge pull request|apply now|sign up|register|create (my |an )?account)\b/i],
  ['install', /\b(install|uninstall|update now|download and install|get app)\b/i],
  ['system', /\b(shut down|restart|sign out|log out|erase all|turn off|disable|allow|authorize|grant|format|join network)\b/i],
];

/** Words that look like a guard but are not one, such as opening a list of sent mail. */
const harmless = /^(sent|sent mail|sent items|posts|post(ed)? on|calls|call history|call log|sharing|share|forward$|go forward|deleted items|recently deleted|trash|bin|recycle bin|allowed|installed|downloads|updates|clear( search| text| field)?|remove (filter|formatting|bold)|reset zoom|reset view|send feedback|submit feedback|turn off (captions|grid)|calls and )/i;

const messengers = /\b(messages|whatsapp|slack|teams|discord|telegram|signal|messenger|imessage|skype|zoom|instagram|line|wechat)\b/i;
const fileApps = /\b(finder|explorer|file explorer|files)\b/i;
const mailApps = /\b(mail|outlook|gmail|thunderbird|spark|airmail)\b/i;

export interface Situation { app: string; window: string; element?: Pick<ScreenElement, 'role' | 'name'>; /** Text was typed since the last Return. */ drafting: boolean }

/** What a step would do that needs a yes, or null. */
export function guardFor(step: Step, at: Situation): Guard | null {
  if (step.do === 'click' || step.do === 'double_click') {
    const name = at.element?.name ?? '', role = at.element?.role ?? '';
    if (!name || role === 'text' || role === 'row' || role === 'cell' || role === 'textfield' || role === 'textarea' || role === 'image') return null;
    // A long label is an item in a list, not a command: "Delete the old report, meeting notes" is a document. A button is always a command.
    if ((role !== 'button' && name.split(/\s+/).length > 6 && !/^(pay|buy now|place (your )?order)\b/i.test(name)) || (harmless.test(name.trim()) && !/empty|all|order|money/i.test(name))) return null;
    const guard = words.find(([, w]) => w.test(name))?.[0] ?? null;
    // "Send me news" with a box to tick sends nothing. Only a switch in the system's settings acts at once.
    return role === 'checkbox' || role === 'radio' ? (guard === 'system' ? guard : null) : guard;
  }
  const keys = step.do === 'key' ? (step.keys ?? '').toLowerCase().replace(/\s/g, '') : '', place = `${at.app} ${at.window}`;
  const enters = keys === 'enter' || keys === 'return' || (step.do === 'type' && step.enter === true);
  if (enters && messengers.test(place) && (at.drafting || step.do === 'type')) return 'send';
  // A new line inside typed text is a Return too, and a Return sends in a chat app.
  if (step.do === 'type' && messengers.test(place) && /\n/.test(step.text ?? '')) return 'send';
  if (!keys) return null;
  if (/^(cmd|ctrl|command|control)\+(enter|return)$/.test(keys) && (messengers.test(place) || mailApps.test(place))) return 'send';
  if (mailApps.test(place) && /^(cmd\+shift\+d|shift\+cmd\+d|alt\+s)$/.test(keys)) return 'send';
  if (fileApps.test(place) && /^((cmd|ctrl)\+(backspace|delete)|(shift\+)?delete|alt\+cmd\+(backspace|delete)|shift\+cmd\+(backspace|delete))$/.test(keys)) return 'delete';
  if (/^(alt\+f4|cmd\+q|ctrl\+q)$/.test(keys)) return null;   // apps ask about unsaved work themselves
  return null;
}

/** Only a plain yes is a yes. "Okay, don't send" and "yes, but shorter" are something else, and nothing goes out on those. */
export function plainYes(words: string): boolean {
  const y = "(?:yes|yeah|yep|yup|ok|okay|sure|do it|go|go ahead|send|send it|send that|approve|approve it|confirm|confirm it|please do|correct|that's right|haan|avunu)";
  return new RegExp(`^${y}(?:[,.! ]+(?:${y}|please|thanks|thank you|asku))*[.! ]*$`, 'i').test(words.trim().replace(/\u2019/g, "'"));
}

/** Apps that never appear in a picture either, even when they only stand beside the app being used. */
export const hiddenApps = (blocked: string[]) => ['keychain access', '1password', 'bitwarden', 'lastpass', 'dashlane', 'keepass', 'proton pass', 'credential manager', ...blocked.map((b) => b.trim().toLowerCase()).filter(Boolean)];

/** The person's own list first, then the apps that hold every other secret. */
export function isBlockedApp(app: string, blocked: string[]): boolean {
  const name = app.toLowerCase();
  if (/keychain access|1password|bitwarden|lastpass|dashlane|keepass|proton pass|passwords$|credential manager/.test(name)) return true;
  return blocked.some((b) => b.trim() && name.includes(b.trim().toLowerCase()));
}

/** A script works inside one app. Anything that reaches files, other programs, the network or the person's messages is refused. */
export function scriptProblem(code: string): string | null {
  if (code.length > 24_000) return 'the script is too long. Do it in parts.';
  const bad = /do\s+shell\s+script|run\s+script|load\s+script|osascript|system\s+events|\bfinder\b|tell\s+(application|app)\b|system\.callsystem|app\.system\b|\.execute\s*\(|\bsocket\b|bridgetalk|\beval\s*\(|evalfile|#include|\.remove\s*\(\s*\)|do\s*javascript|\bkeystroke\b|https?:\/\/(?!ns\.|www\.w3\.)/i.exec(code);
  if (bad) return `scripts may not use "${bad[0]}". Work only on the document in this app.`;
  return /\b(send|delete)\b/i.test(code.replace(/(["'])(?:(?!\1).)*\1/g, '')) ? 'sending and deleting are done in the app itself, where the person can see it.' : null;
}

/** A payment card number typed anywhere is refused; the person types those. */
export function hasCardNumber(text: string): boolean {
  for (const run of text.match(/\d(?:[ -]?\d){12,18}/g) ?? []) {
    const d = run.replace(/\D/g, '');
    let sum = 0;
    for (let i = 0; i < d.length; i++) { let n = Number(d[d.length - 1 - i]); if (i % 2) { n *= 2; if (n > 9) n -= 9; } sum += n; }
    if (sum % 10 === 0 && !/^(\d)\1+$/.test(d)) return true;
  }
  return false;
}

export const guardNames: Record<Guard, string> = {
  send: 'Send this?', delete: 'Delete this?', pay: 'Pay for this?', system: 'Change this setting?', install: 'Install this?',
};
