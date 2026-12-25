import type { Approval, Guard, ScreenElement, Step } from './types.ts';

/**
 * The checks here do not depend on the model. Whatever it decides, a step that sends, deletes, pays, installs or
 * changes the system waits for the person's yes, and blocked apps and secrets are refused outright.
 */

const words: [Guard, RegExp][] = [
  ['pay', /\b(pay|pay now|buy|buy now|purchase|(place|confirm|complete|submit|finish) (your |the |my |this )?(order|purchase|payment|booking|reservation)|order now|book now|reserve now|confirm (and )?pay|checkout and pay|subscribe|start (free )?trial|donate|transfer|send money|withdraw|deposit|bid|request (uber|ride|lyft))\b/i],
  ['delete', /\b(delete|remove|erase|discard|move to (trash|bin)|empty (trash|bin|recycle bin)|trash|don.?t save|reset|wipe|clear (all|history|data)|unsubscribe|deactivate|close account)\b/i],
  ['send', /\b(send|post|publish|tweet|reply all|submit|share now|invite|forward|call|go live|accept|decline|rsvp|merge pull request|apply now|sign up|register|create (my |an )?account)\b/i],
  ['install', /\b(install|uninstall|update now|download and install|get app)\b/i],
  ['system', /\b(shut down|restart|sign out|log out|erase all|turn off|disable|allow|authorize|grant|format|join network|update now|upgrade now|install now|update tonight|restart now|reset (?:this|all|network)|erase)\b/i],
];

/** Words that look like a guard but are not one, such as opening a list of sent mail. */
const harmless = /^(submit (?:search|query)|search|sent|sent mail|sent items|posts|posted on|calls|call history|call log|sharing|share(?! now\b)|forward$|go forward|deleted items|recently deleted|trash|bin|recycle bin|allowed|installed|downloads|updates|clear$|clear (search|text|field)\b|remove (filter|formatting|bold)|reset zoom|reset view|send feedback|submit feedback|turn off (captions|grid)|calls and )/i;

const messengers = /\b(messages|whatsapp|slack|teams|discord|telegram|signal|messenger|imessage|skype|zoom|instagram|line|wechat)\b/i;
const fileApps = /\b(finder|explorer|file explorer|files)\b/i;
const mailApps = /\b(mail|outlook|gmail|thunderbird|spark|airmail)\b/i;

export interface Situation { app: string; window: string; element?: Pick<ScreenElement, 'role' | 'name'>; /** Text was typed since the last Return. */ drafting: boolean }

/** What a step would do that needs a yes, or null. */
export function guardFor(step: Step, at: Situation): Guard | null {
  if (step.do === 'click' || step.do === 'double_click') {
    const name = at.element?.name ?? '', role = at.element?.role ?? '';
    // Some pages draw their button as a plain text or a picture. By its whole name it is still a purchase.
    if (/^(?:text|image)$/.test(role) && /^(?:(?:pay|buy|order) now|(?:place|confirm|complete|submit) (?:your |the |my )?(?:order|purchase|payment))\W*$/i.test(name)) return 'pay';
    if (!name || role === 'text' || role === 'row' || role === 'cell' || role === 'textfield' || role === 'textarea' || role === 'image') return null;
    // A long label is an item in a list, not a command: "Delete the old report, meeting notes" is a document. A button is always a command.
    if ((role !== 'button' && name.split(/\s+/).length > 6 && !/^(pay|buy now|place (your )?order)\b/i.test(name)) || (harmless.test(name.trim()) && !/empty|all|order|money/i.test(name))) return null;
    const guard = words.find(([, w]) => w.test(name))?.[0] ?? null;
    // "Send me news" with a box to tick sends nothing. Only a switch in the system's settings acts at once.
    return role === 'checkbox' || role === 'radio' ? (guard === 'system' ? guard : null) : guard;
  }
  const keys = step.do === 'key' ? (step.keys ?? '').toLowerCase().replace(/\s/g, '') : '', place = `${at.app} ${at.window}`;
  const enters = keys === 'enter' || keys === 'return' || ((step.do === 'type' || step.do === 'fill') && step.enter === true);
  if (enters && messengers.test(place) && (at.drafting || step.do !== 'key')) return 'send';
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
  const y = "(?:yes|yeah|yep|yup|ok|okay|sure|do it|go|go ahead|send|send it|send that|approve|approve it|confirm|confirm it|please do|correct|that's right)";
  return new RegExp(`^${y}(?:[,.! ]+(?:${y}|please|thanks|thank you|asku))*[.! ]*$`, 'i').test(words.trim().replace(/\u2019/g, "'"));
}

const praise = "(?:(?:yes|yeah|yep|ok|okay|alright|all right|asku)|(?:(?:that|it|this|everything|all)(?:'s| is)? ?)?(?:(?:looks?|sounds?|reads?) )?(?:(?:really|very|just|all) )?(?:good|great|perfect|fine|nice|right|lovely|excellent|wonderful|awesome|correct)(?: to (?:me|go))?|i(?:'m| am) happy with (?:it|that|this)|i (?:like|love) (?:it|that|this))";
const sendIt = "(?:(?:go ahead and|you can|you may|now|please|just) )*send (?:it|that|this|(?:the|this|that|my) (?:e-?mail|mail|message|reply|response|answer))(?: (?:now|off|please|asku|thanks|thank you))*";
const said = (words: string) => words.trim().toLowerCase().replace(/\u2019/g, "'").replace(/[,.!;…]+/g, ' ').replace(/\s+/g, ' ').trim();
/**
 * "Looks good. Send it.": a yes for a card that sends, and for no other. Every word has to be praise or the plain
 * instruction to send, so a condition, a change, another time or another person in it makes it something else.
 */
export const sendYes = (words: string): boolean => new RegExp(`^(?:${praise} (?:and )?)*${sendIt}$`).test(said(words));
/** "Looks good" with nothing after it. It sends nothing, and it is no reason to put the card away. */
export const onlyPraise = (words: string): boolean => !plainYes(words) && new RegExp(`^${praise}(?: (?:and )?${praise})*$`).test(said(words));
/** What the words mean for the card that is showing. `null` leaves it where it is. */
export function cardAnswer(words: string, card: Pick<Approval, 'guard' | 'title'> | null): boolean | null {
  if (plainYes(words)) return true;
  // A card that says it sends and speaks of money or of deleting is not answered this way.
  if (card?.guard !== 'send' || /\b(?:pay|payment|buy|purchase|order|money|transfer|delete|remove|erase)\b/i.test(card.title)) return false;
  return sendYes(words) ? true : onlyPraise(words) ? null : false;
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

// Sending by itself

/** How long a simple message is shown before it goes out. */
export const sendWait = 2000;
/** Where a message would go: the app, its window, and what else is known about the box it stands in. */
export interface Place { app: string; window: string; /** The name of the message box. */ field?: string; /** What a terminal shows. */ shows?: string }

const chatApp = /^(?:messages|whatsapp(?: (?:beta|desktop|web))?|slack|(?:microsoft )?teams|discord|telegram(?: desktop| lite| web)?|signal|messenger|imessage|skype|line|wechat|google chat)$/i;
const helperApp = /^(?:claude|chatgpt|codex|gemini|(?:microsoft )?copilot)$/i;
const browserApp = /\b(?:safari|chrome|chromium|brave|firefox|edge|arc|opera|vivaldi|zen)\b/i;
const terminalApp = /^(?:terminal|iterm2?|warp|ghostty|kitty|alacritty|wezterm|hyper|tabby|windows ?terminal|command prompt|cmd|(?:windows )?powershell|pwsh|console)\b/i;
const publicPlace = /\b(?:twitter|linkedin|instagram|facebook|reddit|youtube|threads|tiktok|bluesky|mastodon|comments?|channel|broadcast|announcements?|community|everyone|status)\b|(?:^|[\s(])#\w/i;
const plainName = (t: string) => t.replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/\.exe$/i, '').trim();
/** "(3) WhatsApp", "Maya (DM) - Acme - Slack": the service is the first or the last part of the title. */
const titleParts = (w: string) => plainName(w).split(/\s+[-|–—]\s+|\s*\|\s*/).map((p) => p.replace(/^\(\d+\+?\)\s*/, '').trim()).filter((p) => p && !browserApp.test(p));

/** An assistant really runs in this terminal. A folder that only has its name does not count, and neither does a shell. */
function assistantRuns(p: Place): boolean {
  const w = plainName(p.window), parts = w.split(/\s+[-–—]\s+/);
  if (/(?:^|[\s(\-–—])(?:zsh|bash|fish|sh|tcsh|ksh|nu|pwsh|powershell(?:\.exe)?|cmd(?:\.exe)?|vim?|nvim|nano|emacs|ssh|less|top|htop|python\d?|psql|mysql)(?=$|[\s)\-–—])/i.test(w)) return false;
  // A shell's own prompt on the last line: whatever was there has ended.
  if (/[%$#]\s/.test((p.shows ?? '').trimEnd().split('\n').at(-1) ?? '')) return false;
  return /[✳✻✽✶✢·●]\s*claude code\b/i.test(w) || /^(?:claude code|codex cli)$/i.test(w) || /[◂◀]\s*(?:claude|codex)\b/i.test(w) || /\((?:claude|codex)\)$/i.test(w) || parts.slice(1).some((x) => /^(?:claude|codex)$/i.test(x.trim()));
}
/** A place where the words go to an assistant and to nobody else. */
export function assistantBox(p: Place): boolean {
  const app = plainName(p.app);
  if (terminalApp.test(app)) return assistantRuns(p);
  if (browserApp.test(app)) { const t = titleParts(p.window); return !mailApps.test(p.window) && [t[0], t.at(-1)].some((x) => helperApp.test(x ?? '')); }
  return helperApp.test(app);
}
function privateChat(p: Place): boolean {
  const app = plainName(p.app), t = titleParts(p.window), at = `${p.window} ${p.field ?? ''}`;
  if (terminalApp.test(app) || mailApps.test(`${app} ${at}`) || publicPlace.test(at)) return false;
  return browserApp.test(app) ? [t[0], t.at(-1)].some((x) => chatApp.test(x ?? '')) : chatApp.test(app);
}

const short: Record<string, string> = {
  im: 'i am', ive: 'i have', ill: 'i will', its: 'it is', youre: 'you are', theyre: 'they are', thats: 'that is', whats: 'what is', lets: 'let us', cannot: 'can not', wont: 'will not', cant: 'can not', shant: 'shall not', aint: 'is not',
  gonna: 'going to', wanna: 'want to', u: 'you', ur: 'your', r: 'are', pls: 'please', plz: 'please', thx: 'thanks', tmrw: 'tomorrow', tmr: 'tomorrow', abt: 'about', msg: 'message', teh: 'the', ok: 'okay',
  zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', eleven: '11', twelve: '12',
};
/** Words as they sound: no capitals or signs, and "I'm", "Im" and "I am" are the same. */
const heardWords = (t: string) => t.toLowerCase().replace(/[’‘`]/g, "'").replace(/\b(\w+)n't\b/g, (_, w: string) => ({ ca: 'can', wo: 'will', sha: 'shall', ai: 'is' }[w] ?? w) + ' not')
  .replace(/\b(it|that|he|she|what|who|where|there|here|how)'s\b/g, '$1 is').replace(/'(m|re|ve|ll|d)\b/g, (_, e: string) => ({ m: ' am', re: ' are', ve: ' have', ll: ' will', d: ' would' })[e]!)
  .replace(/(\d)(?=[a-z])/g, '$1 ').split(/[\s\-–—/]+/).map((w) => w.replace(/[^\p{L}\p{M}\p{N}]/gu, '')).filter(Boolean)
  .flatMap((w) => (Object.hasOwn(short, w) ? short[w]! : w).replace(/^(did|does|do|is|are|was|were|would|could|should|have|has|had)nt$/, '$1 not').split(' '));

const weighty = (w: string) => /\d/.test(w) || /^(?:no|not|never|nobody|nothing|none|without)$/.test(w);
/** The same word, or one with a slip in the spelling. Short words and words that turn the meaning around have to be exact. */
function sameWord(a: string, b: string): boolean {
  if (a === b) return true;
  if (weighty(a) || weighty(b) || a[0] !== b[0] || Math.min(a.length, b.length) < 5) return false;
  const most = Math.min(a.length, b.length) >= 8 ? 2 : 1; if (Math.abs(a.length - b.length) > most) return false;
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
  }
  return d[a.length]![b.length]! <= most;
}
/** Only small words may be put in or left out. */
const little = (w: string) => (/^(?:a|an|the|to|and|that|is|are|am|of|so|just|please|then|well)$/.test(w) ? 1 : 99);
const slip = (w: string) => (/^(?:um+|uh+|er+|ah+|hm+|mm+)$/.test(w) ? 0 : little(w));

/** Every stretch of the request that says the same as the message, from its first word to the one after its last. */
function spoken(text: string[], task: string[]): [from: number, to: number][] {
  let row = Array.from({ length: task.length + 1 }, (_, j) => [0, j] as [number, number]);
  for (const w of text) {
    const next: [number, number][] = [[row[0]![0] + little(w), 0]];
    for (let j = 1; j <= task.length; j++) {
      const ways: [number, number][] = [[row[j]![0] + little(w), row[j]![1]], [next[j - 1]![0] + slip(task[j - 1]!), next[j - 1]![1]]];
      if (sameWord(w, task[j - 1]!)) ways.push(row[j - 1]!);
      next.push(ways.reduce((a, b) => (b[0] < a[0] || (b[0] === a[0] && b[1] > a[1]) ? b : a)));
    }
    row = next;
  }
  const most = text.length < 4 ? 0 : Math.max(1, Math.floor(text.length / 6));
  return row.flatMap(([cost, from], to) => (cost <= most && to > from ? [[from, to] as [number, number]] : []));
}

const sendWord = /^(?:send|sending|sent|tell|say|saying|says|message|text|ask|reply|replying|respond|answer|ping|dm|know|shoot|bhejo|bolo)$/, writeWord = /^(?:type|typing|write|writing|put|paste|enter)$/;
const notYet = /\b(?:not|never|draft|review|later|schedule|tomorrow|tonight|when|after|until|before|yet|if|unless|first|show me|ask me|check with me)\b/;
/** What stands around the message has to be the wish to send it, and nothing that was cut off the message itself. */
function wantsItSent(head: string[], tail: string[], place: Place): boolean {
  if (notYet.test(head.join(' ')) || notYet.test(tail.join(' '))) return false;
  if (![...head, ...tail].some((w) => sendWord.test(w))) return false;
  const last = head.findLastIndex((w) => sendWord.test(w) || writeWord.test(w)), to = head.slice(last + 1);
  if (head.length && (last < 0 || to.some((w) => /^(?:i|we|you|it|he|she|they|and|but|or|because|so)$/.test(w)))) return false;
  let rest = tail.join(' ').replace(/^(?:(?:please|now|thanks|okay) ?)+/, '');
  if (!rest || /^(?:(?:and|then) )*(?:send|press|hit|submit|click)(?: (?:the|enter|return|send|button|now|please))*$/.test(rest)) return true;
  if (/^(?:(?:and|then) )*(?:send|say|type|write|ask|tell|paste|put|message|text) (?:it|this|that)\b(?: \S+){0,8}$/.test(rest)) return true;
  if (!/^(?:to|in|on|via|using|through|into)(?: \S+){1,6}$/.test(rest)) return false;
  // "Send hello to Maya", or the name of the app. "I'll come on Friday" without its end is another message.
  const names = heardWords(`${place.app} ${place.window}`).filter((w) => w.length > 2);
  return rest.split(' ').slice(1).some((w) => names.includes(w)) || (rest.startsWith('to ') && last >= 0 && to.every((w) => /^(?:a|the|this|message|text|that)$/.test(w)));
}

/**
 * Whether a message may go out by itself when the person turned that on. Their own words, short, in a private chat or an
 * assistant's box, with nothing in it that would hurt if it were wrong. Everything else still waits for a yes.
 */
export function simpleMessage(text: string, task: string, place: Place): boolean {
  const t = text.trim(), low = t.toLowerCase(), said = task.toLowerCase();
  if (!t || t.length > 240 || t.split(/\r?\n/).length > 3 || !(privateChat(place) || assistantBox(place))) return false;
  if (/^[!/#$]/.test(t) || /(?:^|\s)@(?:everyone|here|channel|all)\b/i.test(t)) return false;   // these are commands, or call a whole group
  if (hasCardNumber(t) || /\d(?:[ .\-]?\d){3,}/.test(t) || /\b(?=\w*\d)(?=\w*[a-z])\w{6,}\b/i.test(t)) return false;
  if (/[$₹€£¥]|\b(?:dollars?|rupees?|bucks|lakhs?|crores?|euros?|pounds|paise|cents|usd|inr|upi|rs\.?(?=\s*\d))\b/i.test(t) || /\d\s*k\b/i.test(t)) return false;
  if (/\b(?:pass ?words?|pass ?codes?|pwd|pin|otp|cvv|cvc|ssn|aadhaa?r|ifsc|iban|api keys?|secret|token|(?:account|routing|card|pan|security|verification|one.?time|login|access) (?:numbers?|codes?|card))\b/i.test(t)) return false;
  if ((low.match(/https?:\/\/\S+|www\.\S+|\b[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b(?:\/\S*)?/g) ?? []).some((l) => !said.includes(l.replace(/[.,!?)]+$/, '')))) return false;
  if ((t.match(/\p{Extended_Pictographic}/gu) ?? []).some((e) => !task.includes(e))) return false;
  const words = heardWords(t), all = heardWords(task);
  // Read out one by one, digits are a code too.
  if (!words.length || words.some((_, i) => words.slice(i, i + 4).length === 4 && words.slice(i, i + 4).every((w) => /^\d+$/.test(w)))) return false;
  return spoken(words, all).some(([from, to]) => wantsItSent(all.slice(0, from), all.slice(to), place));
}

/** Their own instructions want to be asked about messages, or want none sent. */
export const wantsAsking = (instructions: string) => instructions.split(/[\n.;]+/).some((l) => /\b(?:ask|check|confirm|approv\w*|review|show|never|don['’]?t|do not|without|permission|wait)\b/i.test(l) && /\b(?:send\w*|messages?|text(?:s|ing)?|repl(?:y|ies|ying)|chats?|post\w*)\b/i.test(l));
/** A button that sends the words in the box, and does nothing else. */
export const sendsWords = (button: string) => /^(?:send|send (?:a )?(?:message|prompt|reply|text)|send now|reply|submit(?: prompt| message)?)$/i.test(button.replace(/\s*\([^)]*\)\s*$/, '').trim());
