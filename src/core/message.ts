/** "Send this in Claude Code: fix the login bug" and "message Maya on WhatsApp that I'm late": who gets it and the words, read without a model. */
import { twoThings } from './sites.ts';
import { repaired } from './words.ts';

export interface Message { app: string; /** The person, or null for the box that is open. */ to: string | null; text: string }

/** What people say, and what the app is called on the computer. The first one that is there counts. */
const people: Record<string, string[]> = { whatsapp: ['whatsapp'], 'whats app': ['whatsapp'], slack: ['slack'], imessage: ['messages'], messages: ['messages'], telegram: ['telegram', 'telegram desktop'], discord: ['discord'], signal: ['signal'], 'microsoft teams': ['microsoft teams'], teams: ['microsoft teams'], messenger: ['messenger'] };
const thinkers: Record<string, string[]> = { 'claude code': [], 'cloud code': [], claude: ['claude'], 'chat gpt': ['chatgpt'], chatgpt: ['chatgpt'], codex: ['codex'], gemini: ['gemini'], perplexity: ['perplexity'], copilot: ['microsoft copilot', 'copilot'] };
const any = (o: object) => Object.keys(o).sort((a, b) => b.length - a.length).join('|');
const P = any(people), T = any(thinkers).replace(/\bclaude(?=\||$)/, 'claude(?! code\\b)'), A = `${T}|${P}`, on = '(?:on|in|over|via|through|using)', end = '(?: app)?(?: please)?[.!]*$';
const N = "(?:my )?\\p{L}[\\p{L}'-]*(?: \\p{L}[\\p{L}'-]*){0,2}?", sentToo = / and(?: then)? (?:(?:send|submit)(?: it| this| that)?|(?:press|hit) (?:enter|return|send))[.!]*$/i;
const clean = (s: string) => s.replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, '').trim(), low = (s: string) => clean(s).toLowerCase();

/** The app by the name it has here. Claude Code lives in the Claude app or in a terminal, so it is known everywhere. */
function appHere(said: string, apps: string[]): string | null {
  const want = said.toLowerCase(); if (/^cl(?:aude|oud) code$/.test(want)) return 'Claude Code';
  for (const name of people[want] ?? thinkers[want] ?? []) { const it = apps.find((a) => low(a) === name); if (it) return clean(it); }
  return null;
}
// Not a person, or more than one.
const nobody = /^(?:me|you|him|her|them|us|it|i|this|that|these|those|everyone|everybody|someone|somebody|anyone|all|both|each|the|a|an|and|or|asku|back|to|no|not|is|are|was|on|in|at|of|for|from|with|by|as|field|box|size|colou?r|editor|file|messages?|settings|group|team|channel|chat|speech|now|here|there|please|about|saying)$/i;
const named = (s: string) => { const n = s.replace(/^my /i, ''); return n.split(' ').some((w) => nobody.test(w)) ? null : n; };
/** How a message begins when nothing but its own words says so. */
const begins = /^(?:hi+|hello|hey+|yo|namaste|good (?:morning|afternoon|evening|night|luck)|happy|congrat\w*|thanks?|sorry|yes|yeah|yep|no|nope|ok(?:ay)?|sure|please|i|i'm|im|i'll|i've|i'd|we|we're|we'll|we've|you|you're|are|what|what's|when (?:are|is|will|do|did|can)|where|where's|who|who's|how|how's|why|can|could|will|would|do|did|does|don't|let's|lets|call me|come|coming|running|going|leaving|getting|reaching|reached|landed|almost|just|on my way|omw|be there|see you|miss you|love you|got it|done|wait|it's|there's|bye|all good)\b/i;
/** A thing to send, a time, a condition or a subject. The words themselves are still missing, or it isn't for now. */
const notWords = /^(?:this|that|it|these|those|the|an?|my|our|his|her|their|some|all|something|message|screenshots?|photos?|pictures?|pics?|images?|files?|links?|pdfs?|videos?|documents?|attachments?|clipboard|selection|location|contacts?|money|about|regarding|if|whether|for|with|at|in|on|from|to|by|after|before|once|when i|later|tomorrow|tonight|today|every|and|or|asking|[\d$₹€£])(?![\p{L}\p{N}'])/iu;
const others = /\b(?:he|she|they|him|her|hers|his|them|their|theirs|he's|she's|they're|he'll|she'll|they'll|himself|herself|themselves)\b/i;
const verbs = 'open(?! (?:a |an |the )?(?:new )?(?:pr|pull request|issue|branch|ticket)\\b)|close (?:the )?(?:app|window|tab)|go to|google|play|message|whatsapp|text|email|call|remind|show me|switch to|quit|launch|tell|ask|turn (?:on|off|up|down)|mute|send';
const next = new RegExp(`(?:[,;.!?]| and| then) +(?:(?:and|then|also|please|now|just) )*(?:${verbs})\\b`, 'i'), nextThen = new RegExp(`\\bthen +(?:(?:also|please|just) )*(?:${verbs})\\b`, 'i');

/** The words to send, or null when it isn't certain that these are the words, all of them and nothing else. */
function said(raw: string, o: { exact?: boolean; told?: boolean; person?: boolean }): string | null {
  const quoted = /^"([^"]+)"[.!]*$/.exec(raw.trim()), text = (quoted?.[1] ?? raw).trim(), exact = o.exact || !!quoted;
  // A new line would send, and these signs open menus in which Return picks something.
  if (!/[\p{L}\p{N}]/u.test(text) || text.length > 2000 || /[\n\r\t]/.test(text) || /^[!#/@&]|(?:^|\s)[@:#/][\p{L}\p{N}]/u.test(text)) return null;
  if (/^(?:this|that|it|them|these|those|please|now|something)[.!]*$/i.test(text)) return null;
  if (exact) return nextThen.test(text) ? null : text;
  if (next.test(text) || (o.person && twoThings(text)) || (!o.told && notWords.test(text)) || /^(?:about|regarding|if|whether)\b/i.test(text)) return null;
  // "That she is late" may be about her or about someone else, and only a person can tell.
  if (o.person && others.test(text)) return null;
  if (o.person && !o.told && !begins.test(text)) return null;
  if (/^(?:hi|hello|hey|happy|good|congrat|thank)/i.test(text) && / (?:at \d{1,2}(?::\d\d)? ?(?:am|pm)?|at (?:noon|midnight)|in (?:an?|\d+) (?:minutes?|hours?))$/i.test(text)) return null;
  return text;
}

/** One message for one place, said in one go. Null for everything a model should read. */
export function message(words: string, apps: string[]): Message | null {
  const s = repaired(words).trim().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/^(?:(?:hey|hi|ok(?:ay)?|asku|now|please|can you|could you|will you|would you|just|i want you to|quickly)[, ]+)+/i, '');
  const re = (p: string) => new RegExp(p, 'iu').exec(s);
  const box = (app: string, raw: string, exact: boolean, sends: boolean, told = false): Message | null => {
    const here = appHere(app, apps), person = app.toLowerCase() in people, sent = sentToo.test(raw); if (!here || (!sends && !sent)) return null;
    // "Hi to Maya" names someone, and the open conversation may be another one.
    const body = raw.replace(sentToo, ''); if (person && !exact && / to \S+(?: \S+)?$/i.test(body)) return null;
    const text = said(body, { exact, person, told }); return text ? { app: here, to: null, text } : null;
  };
  const someone = (app: string, name: string, sep: string, raw: string): Message | null => {
    const here = appHere(app, apps), to = named(name), told = /\b(?:that|say(?:ing)?|to)\b/i.test(sep); if (!here || !to) return null;
    const text = said(raw, { exact: sep.includes(':'), person: true, told }); return text ? { app: here, to, text } : null;
  };
  let m: RegExpExecArray | null;

  // A person, with the app before the words: "message Maya on WhatsApp that…", "send a message to Maya on Slack saying…".
  const reach = '(?:message|msg|text|ping|dm|tell|write(?: to)?|(?:send|drop|write)(?: an?)? (?:message|msg|text|dm|note|line) to|send(?: this| that)? to)', sep = '(?: ?: ?|, ?(?:that )?| that | saying(?: that)?:? | to say(?: that)? | )';
  if ((m = re(`^(?:tell|ask) (${N}) ${on} (${P}) (to) (.+)$`))) return someone(m[2]!, m[1]!, m[3]!, m[4]!);
  if ((m = re(`^${reach} (${N}) ${on} (${P})(?: app)?(${sep})(.+)$`))) return someone(m[2]!, m[1]!, m[3]!, m[4]!);
  if ((m = re(`^(?:send|type|write)(?: this| that)?(?: message)? ${on} (${P}) to (${N})(${sep})(.+)$`))) return someone(m[1]!, m[2]!, m[3]!, m[4]!);
  if ((m = re(`^(?:send|write|drop)(?: an?)? (${P})(?: message| msg| text)? to (${N})(${sep})(.+)$`))) return someone(m[1]!, m[2]!, m[3]!, m[4]!);
  if ((m = re(`^send (${N}) an? (${P}|text)(?: message| msg)?(${sep})(.+)$`))) return someone(m[2]!.toLowerCase() === 'text' ? 'messages' : m[2]!, m[1]!, m[3]!, m[4]!);
  // "Send hi to Ravi on Slack". The name must be all that stands between "to" and the app.
  if ((m = re(`^(?:send|say|write|type) (.+) to (${N}) ${on} (${P})(?: and(?: then)? send(?: it)?)?${end}`))) return someone(m[3]!, m[2]!, '', m[1]!);

  // An assistant: everything after "to" is for it.
  if ((m = re(`^(?:tell|ask) (${T})(?:, ?| )(?:to|that) (.+)$`))) return box(m[1]!, m[2]!, false, true, true);
  if ((m = re(`^(?:tell|ask) (${T}) ?: ?(.+)$`))) return box(m[1]!, m[2]!, true, true);
  if ((m = re(`^ask (${T}),? ((?:why|how|what|where|which)\\b.+)$`))) return box(m[1]!, m[2]!, false, true);
  // The box that is open in an app.
  if ((m = re(`^(send|say|type|write|enter)(?: this| that| it)?(?: message| prompt| text)? (?:in|into|to|on) (${A})(?: app| chat)?( ?: ?| ?, ?| )(.+)$`)) && !/^and\b/i.test(m[4]!)) {
    // "Send this to Slack and Teams" and "send this in WhatsApp to Maya" are not words to send.
    return /^(?:to|app|chat)\b/i.test(m[4]!) ? null : box(m[2]!, m[4]!, m[3]!.includes(':'), /^(?:send|say)$/i.test(m[1]!));
  }
  if ((m = re(`^(?:open|go to|switch to|in|on) (${A})(?: app)?(?:,| and(?: then)?| then)* (send|say|type|write|enter)(?: this| that| it)?(?: message| prompt)?( ?: ?| ?, ?| )(.+)$`))) return box(m[1]!, m[4]!, m[3]!.includes(':'), /^(?:send|say)$/i.test(m[2]!));
  if ((m = re(`^(send|say|type|write|enter) (.+?) (?:in|into|to|on) (${A})(?: app| chat)?( and(?: then)? (?:(?:send|submit)(?: it| this| that)?|(?:press|hit) (?:enter|return|send)))?${end}`))) return box(m[3]!, m[2]!, false, /^(?:send|say)$/i.test(m[1]!) || !!m[4]) ?? null;

  // The name and then the words at once. "Text ravi kumar I'm late" has two ways to read it, so a longer name needs its capitals.
  const direct = (app: string, rest: string): Message | null => {
    const strong = new RegExp(`^(${N})( ?: ?| that | saying(?: that)? | to say(?: that)? )(.+)$`, 'iu').exec(rest); if (strong) return someone(app, strong[1]!, strong[2]!, strong[3]!);
    const one = /^((?:my )?\p{L}[\p{L}'-]*),? (.+)$/iu.exec(rest); if (one && begins.test(one[2]!)) return someone(app, one[1]!, '', one[2]!);
    const two = /^(\p{Lu}[\p{L}'-]* \p{Lu}[\p{L}'-]*),? (.+)$/u.exec(rest); return two ? someone(app, two[1]!, '', two[2]!) : null;
  };
  // "…on WhatsApp" at the end, unless it belongs to the words, as in "call me on WhatsApp".
  if ((m = re(`^(?:message|msg|text|ping|dm|(?:send|drop)(?: an?)? (?:message|msg|text|dm|note) to) (.+) ${on} (${P})${end}`))) return /\b(?:am|is|are|was|be|i'm|you're|we're|it|get|got|join|me|you|us|talk|chat|here|there|available|online|active|call|sent|send|see|saw|check|not)$/i.test(m[1]!) ? null : direct(m[2]!, m[1]!);
  if ((m = re('^whats ?app (.+)$'))) return direct('whatsapp', m[1]!);
  if ((m = re('^(?:text|(?:send|drop)(?: an?)? text(?: message)? to) (.+)$'))) return direct('messages', m[1]!);
  return null;
}

// The screen

export interface Box { id: number; role: string; name: string; value: string; focused?: boolean; rect: number[] }
export interface Shot { app: string; window: string; elements: Box[] }
const empty = (e: Box) => { const v = clean(e.value); return !v || v === clean(e.name); };
const isBox = (e: Box) => (e.role === 'textarea' || e.role === 'textfield') && e.rect[2]! >= 180 && e.rect[3]! >= 14 && !/\b(?:search|find|filter|address|url|web ?site|jump to|go to|subject|title|recipients?|to:|password|email|rename)\b/i.test(e.name);
/** The box messages are written in, whatever is in it. Null when two could be it. */
function theBox(shot: Shot): Box | null {
  const all = shot.elements.filter(isBox), has = all.filter((e) => e.focused); if (has.length) return has.length === 1 ? has[0]! : null;
  const [a, b] = all.sort((x, y) => y.rect[1]! + y.rect[3]! - x.rect[1]! - x.rect[3]!); if (!a) return null;
  return b && Math.abs(b.rect[1]! + b.rect[3]! - a.rect[1]! - a.rect[3]!) < 60 ? null : a;
}
/** Where to write in the app in front, only while nothing is written there yet. */
export function chatBox(shot: Shot): Box | null { const it = theBox(shot); return it && empty(it) ? it : null; }

const terminal = /^(?:terminal|iterm2?|warp|ghostty|kitty|alacritty|wezterm|hyper|tabby|windows terminal|powershell|windows powershell|command prompt|cmd)$/i;
export const isTerminal = (app: string) => terminal.test(clean(app));
/** What stands behind the assistant's own prompt in a terminal. Null when no assistant is clearly running there: Return in a shell runs a command. */
function prompt(shot: Shot, app: string): { box: Box; text: string } | null {
  const who = /claude/i.test(app) ? /(?<![\p{L}\d./~_-])claude(?: code)?(?![\p{L}\d./_])/iu : /codex/i.test(app) ? /(?<![\p{L}\d./~_-])codex(?![\p{L}\d./_])/iu : null; if (!isTerminal(shot.app) || !who?.test(shot.window)) return null;
  const box = shot.elements.filter((e) => e.role === 'textarea').sort((a, b) => b.rect[2]! * b.rect[3]! - a.rect[2]! * a.rect[3]!)[0]; if (!box) return null;
  // Its box is drawn between two long lines, right at the end. A shell draws nothing like it.
  const lines = box.value.trimEnd().split('\n').slice(-24), edges = lines.flatMap((l, i) => (/^\s*[╭╰]?[─━]{20,}/.test(l) ? [i] : [])), last = edges.at(-1), first = edges.at(-2);
  if (last === undefined || first === undefined || lines.length - last > 7) return null;
  const inside = lines.slice(first + 1, last).map((l) => l.replace(/^\s*│|│\s*$/g, '')), m = /^\s*[>❯›](?:[\s\u00a0]+(.*))?$/.exec(inside[0] ?? ''); if (!m) return null;
  const text = [m[1] ?? '', ...inside.slice(1)].map((l) => l.trim()).join(' ').trim(); return { box, text: /^Try "/.test(text) ? '' : text };
}
/** Where a message for this app goes in what is in front now, or null. */
export function writeIn(shot: Shot, app: string): Box | null {
  if (isTerminal(shot.app)) { const p = prompt(shot, app); return p && !p.text ? p.box : null; }
  // Claude has a chat and Claude Code side by side. The chat is the wrong place for this.
  if (app === 'Claude Code' && shot.elements.some((e) => /^(?:tab|radio)$/.test(e.role) && /^(?:claude )?code$/i.test(e.name.trim()) && e.value === 'off')) return null;
  return chatBox(shot);
}
/** True when this app is the one that was meant. */
export const isPlace = (front: string, app: string) => low(front) === low(app) || (app === 'Claude Code' && low(front) === 'claude') || (isTerminal(front) && (app === 'Claude Code' || low(app) === 'codex'));

const same = (s: string) => clean(s).replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...').replace(/[\s\u00a0]+/g, ' ');
/** The box still holds exactly these words, and nothing else has the keyboard. */
export function holds(shot: Shot, app: string, text: string): boolean {
  // A terminal breaks a long line where it likes.
  if (isTerminal(shot.app)) return prompt(shot, app)?.text.replace(/\s+/g, '') === text.replace(/\s+/g, '');
  const it = theBox(shot); return !!it && same(it.value) === same(text) && !shot.elements.some((e) => e.focused && e.id !== it.id && /^(?:textarea|textfield|password|button|link|popup|checkbox|radio)$/.test(e.role));
}
/** The window's title without a count of new messages or a sign that turns while it works. */
export const title = (window: string) => window.replace(/\(\d+\+?\)/g, '').replace(/^[^\p{L}\p{N}#@~/]+/u, '').replace(/\s+/g, ' ').trim();

/** "Maya Rao" for Maya, but not "Maya, Ravi", "#maya" or "Maya's birthday". */
function isName(shown: string, to: string): boolean {
  const s = title(shown).replace(/\((?:dm|you)\)/i, '').replace(/^@/, '').trim().toLowerCase(), want = to.toLowerCase(), more = s.split(' ').length - want.split(' ').length;
  return !/[,&#:@]|\band\b/.test(s) && (s === want || (s.startsWith(`${want} `) && more <= 2 && !/\b(?:group|team|family|friends|work|school|class|project|office|club|chat|channel|trip|party|is|was|has|sent|says?|typing)\b/.test(s)));
}
/** The conversation in front is clearly with this person: by the window's title, or by the name at the top above the box. */
export function theirs(shot: Shot, to: string, box: Box): boolean {
  const head = title(shot.window).split(/ [-–—|•·] /)[0]!; if (isName(head, to)) return true;
  // A title that names someone else, as Slack and Messages show it, settles it too.
  if (head && low(head) !== low(shot.app)) return false;
  const seen = shot.elements.filter((e) => e.role !== 'menu' && e.role !== 'menuitem'), top = Math.min(...seen.map((e) => e.rect[1]!));
  // Only what stands in the column of the box: a list of people at the side holds that name as well.
  const above = seen.filter((e) => /^(?:text|button)$/.test(e.role) && /\p{L}/u.test(e.name) && e.rect[0]! >= box.rect[0]! - 100 && e.rect[0]! < box.rect[0]! + box.rect[2]! / 2 && e.rect[1]! < box.rect[1]!).sort((a, b) => a.rect[1]! - b.rect[1]!)[0];
  return !!above && above.rect[1]! - top < 90 && isName(above.name, to);
}
