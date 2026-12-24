import { guardFor, guardNames, hasCardNumber, isBlockedApp } from './safety.ts';
import type { Approval, Guard, Route, ScreenElement, ShownStep, Snapshot } from './types.ts';

/**
 * "Watch me once": the person does a task themselves while Asku watches, and it becomes a route he can do again.
 * Everything here is plain code. Nothing that is seen goes to a model while he watches, passwords, card numbers and
 * codes are never kept, and a replay finds each control again by its role and name, not by where it was.
 */

/** The most he watches in one go. After that he stops by himself and says so. */
export const mostSteps = 60;
export const mostMs = 5 * 60_000;
export const watchingSays = 'Watching you. Say “done” when you’re finished.';

// What the person says

const hello = /^(?:(?:hey|hi|ok|okay)[, ]+)?(?:asku[, ]+)?(?:(?:can|could|will|would) you[, ]+)?(?:please[, ]+)?/i;
const tidyName = (t: string) => { const n = t.replace(/^[\s"“”'‘’]+|[\s"“”'‘’.!?]+$/g, '').replace(/\s+/g, ' ').slice(0, 60).trim(); return n ? n[0]!.toUpperCase() + n.slice(1) : ''; };

/** Words before the asking that carry nothing: "okay so just watch me". */
const lead = /^(?:(?:just|now|so|and|then|alright|all right|yeah|yes|right)[, ]+)*/i;
/** Words around a name that are not part of it: "watch me carefully, okay". */
const empty = /^(?:(?:please|okay|ok|carefully|closely|now|once|first|here|then|and learn|and remember|thanks|thank you)[, ]*)+$/i;
/** "Watch me", "let me show you how", "I'll teach you how to post the weekly report". The name is empty when none was said. */
export function teachAsk(words: string): { name: string } | null {
  const t = words.trim().replace(/[\u2018\u2019]/g, "'").replace(lead, '').replace(hello, '').replace(lead, '').replace(/[.!?]+$/, '').replace(/(?:[, ]+(?:okay|ok|please|asku))+$/i, '');
  const bare = /^(?:watch (?:this|what i do|how i do (?:it|this|that)|and learn|closely|carefully)|learn (?:this|from me|how i do (?:it|this|that)))(?: once| now| first| carefully| closely)?$/i;
  if (bare.test(t)) return { name: '' };
  const m = /^(?:(watch me|learn how(?= (?:to|i)\b))|let me (?:show|teach) you|i(?:'ll| will| want to|'m going to| am going to| can) (?:show|teach) you)(?:[,:]? +(.+))?$/i.exec(t);
  if (!m) return null;
  let rest = (m[2] ?? '').replace(/^(?:and |then )?(?:save|record|keep|remember|make|store|turn) (?:this|that|it|what i do)?(?: ?(?:as|into|in))? ?(?:a|my|the)(?: new)? route\b.*$/i, '').replace(/(?:[, ]+(?:okay|ok|please))+$/i, '').trim();
  // "Watch me on YouTube" and "let me show you the photos" are said to a person, or ask for something else.
  if (m[1] ? /^(?:on|in|at|from|live)\b/i.test(rest) : rest && !/^(?:how|what (?:to do|i do)|the (?:steps|way i)|this|that|it|something$|once|first|now|and\b|please|okay|ok)/i.test(rest)) return null;
  for (let i = 0; i < 2; i++) rest = rest.replace(/^(?:how (?:to|i)|to|i|while i|as i|do|doing)\b */i, '');
  rest = rest.replace(/\b(?:once|first|now|and (?:learn|remember|save)(?: (?:it|this|that))?)$/i, '').trim().replace(/^(?:it|this|that|how|something|a task|once|how (?:it|this|that)(?:'s| is) done)$/i, '');
  return { name: empty.test(rest) ? '' : tidyName(rest) };
}
const heard = (words: string) => words.trim().replace(/[\u2018\u2019]/g, "'");
/** "Done", "that's it", "stop watching", "stop recording", "save the route". */
export const teachEnd = (words: string) => /^(?:(?:ok|okay|all right|alright|and|yeah|yes|yep|yup|right|so|hey|asku)[, ]+)*(?:(?:all )?(?:done|finished)(?: done)?|(?:(?:i(?:'m| am)|we(?:'re| are)|it(?:'s| is)|its) )(?:all )?(?:done|finished)(?: now)?(?: recording| with (?:it|that|this|the route))?|(?:done|finished) (?:recording|with (?:it|that|this|the route))|i(?:'ve| have)? finished|that(?:'s| is|s) (?:it|all|everything|the route)|(?:you can )?stop(?: watching| recording| the recording)?|end(?: it)?|finish|save|completed?|(?:stop|end|finish|save|keep|store) (?:the |this |that |my )?(?:route|recording|lesson)|save (?:it|that|this)(?: as (?:a|my|the)(?: new)? route)?)(?:[, ]+(?:now|asku|thanks|thank you|please|okay|ok|for now))*[.! ]*$/i.test(heard(words));
/** "Never mind": what was seen is thrown away. */
export const teachDrop = (words: string) => /^(?:(?:ok|okay|oh|no|actually|please|hey|asku)[, ]+)*(?:cancel(?: (?:it|that|this|(?:the |this )?(?:recording|route|lesson)))?|abort|never ?mind|forget (?:it|that|this|about it)|(?:don'?t|do not) (?:save|keep)(?: (?:it|that|this))?|throw (?:it|that|this) away|(?:discard|scrap|delete)(?: (?:it|that|this|(?:the |this )?recording))?)(?:[, ]+(?:now|asku|please|okay|ok|thanks|thank you))*[.! ]*$/i.test(heard(words)) && !/^delete[.! ]*$/i.test(heard(words));
/** What they answer when asked for a name. */
export const nameSaid = (words: string) => tidyName(words.trim().replace(hello, '').replace(/^(?:no|yes|ok|okay)[, ]+/i, '').replace(/^(?:call (?:it|this|that)|name (?:it|this|that)|it(?:'s| is)(?: called)?|save (?:it|this|that) as)\b[,: ]*/i, ''));

// What the helper saw

/** One report from the native helper while it watches, as it comes over the wire. */
export interface Seen {
  kind: 'click' | 'typed' | 'key' | 'app' | 'url' | 'scroll';
  app: string; window?: string; role?: string; name?: string; text?: string; keys?: string; url?: string;
  secure?: boolean; right?: boolean; double?: boolean; dy?: number;
}
/** A step with the moment it was seen, which only the tidying needs. */
export type Timed = ShownStep & { at?: number };

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u200e\u200f\u202a-\u202e]/g, '').slice(0, max) : '');
export function readSeen(raw: unknown): Seen | null {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, kind = r.kind;
  if (kind !== 'click' && kind !== 'typed' && kind !== 'key' && kind !== 'app' && kind !== 'url' && kind !== 'scroll') return null;
  return { kind, app: str(r.app, 80).trim(), window: str(r.window, 200), role: str(r.role, 20), name: str(r.name, 120).trim(), text: str(r.text, 2000), keys: str(r.keys, 40).toLowerCase(), url: str(r.url, 600), secure: r.secure === true, right: r.right === true, double: r.double === true, dy: Number(r.dy) < 0 ? -1 : 1 };
}

const secretField = /\b(?:pass ?words?|pass ?codes?|passphrase|pwd|pin|cvv|cvc|security (?:code|answer)|secret|api keys?|token|ssn|social security|aadhaa?r|card ?(?:number|no)|account number|routing|iban)\b/i;
const codeField = /\b(?:otp|one[- ]?time|verification|verify|2fa|two[- ]factor|auth(?:entication)? code|(?:sms|login|sign[- ]?in|security|confirmation) code|enter (?:the )?code)\b|^code$/i;
/** Launchers and the like. What they lead to is seen as the app that came to the front. */
const launcher = /^(?:dock|spotlight|launchpad|mission control|start|search|searchhost|startmenuexperiencehost|task switching|task view|control cent(?:er|re)|notification cent(?:er|re)|window server|loginwindow)(?:\.exe)?$/i;
const textRole = (r?: string) => r === 'textfield' || r === 'textarea';
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** An address without what may be private in it: only a search keeps its words. */
export function plainUrl(url: string): string | null {
  let u: URL; try { u = new URL(url); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const kept = new URLSearchParams(); for (const k of ['q', 'query', 'search_query', 'k', '_nkw']) { const v = u.searchParams.get(k); if (v && !hasCardNumber(v)) kept.set(k, v); }
  const q = kept.toString(); return `${u.origin}${u.pathname}${q ? `?${q}` : ''}`.slice(0, 400);
}

/**
 * One report as a step that may be kept, or null when it is nobody's business: Asku's own window, an app on the blocked
 * list, a click that only went into a password box. What was typed into a password box, or looks like a card number or a
 * code, never gets this far as text: the step only says that the person typed it themselves.
 */
export function keep(e: Seen, blocked: string[], own = 'Asku Pilot'): ShownStep | null {
  const app = e.app.trim();
  if (!app || same(app, own) || isBlockedApp(app, blocked)) return null;
  const name = hasCardNumber(e.name ?? '') ? '' : (e.name ?? '').trim();
  switch (e.kind) {
    case 'app': return launcher.test(app) ? null : { do: 'app', app };
    case 'url': { const url = plainUrl(e.url ?? ''); return url ? { do: 'url', app, url } : null; }
    case 'scroll': return { do: 'scroll', app, dy: (e.dy ?? 1) < 0 ? -1 : 1 };
    case 'key': return /^(?:[a-z0-9]+\+)*[a-z0-9]+$/.test(e.keys ?? '') ? { do: 'key', app, keys: e.keys! } : null;
    case 'click': return e.secure || e.role === 'password' ? null : { do: e.double ? 'double_click' : e.right ? 'right_click' : 'click', app, role: e.role || 'other', name };
    case 'typed': {
      const text = e.text ?? '';
      if (e.secure || e.role === 'password' || secretField.test(name)) return { do: 'yours', app, why: 'password' };
      if (hasCardNumber(text)) return { do: 'yours', app, why: 'card' };
      if (codeField.test(name) || (/^\s*\d{4,8}\s*$/.test(text) && codeField.test(e.window ?? ''))) return { do: 'yours', app, why: 'code' };
      if (!text.trim()) return { do: 'yours', app, why: 'unread' };
      return { do: 'type', app, role: textRole(e.role) ? e.role : 'textfield', name, text: text.slice(0, 2000) };
    }
  }
}

/**
 * What was seen, as the fewest steps that do the same: one report for a double click, no click that only went into a
 * box that is typed in next, one scroll for many, the page instead of the address that was typed, and the app that
 * came to the front instead of the way it was brought there. The order stays.
 */
export function tidy(seen: Timed[]): ShownStep[] {
  const out: Timed[] = []; let app = '';
  const last = () => out.at(-1), twin = (a: Timed, b: Timed) => a.do === b.do && same(a.app, b.app) && a.role === b.role && (a.name ?? '') === (b.name ?? '');
  for (const s of seen) {
    const p = last();
    if (s.do === 'app') {
      // Command Tab, a click in the Dock: only where they led counts.
      while (last() && (last()!.do === 'app' || (last()!.do === 'key' && /^(?:cmd|alt)\+(?:shift\+)?tab$/.test(last()!.keys ?? '')))) out.pop();
      if (!same(s.app, app) || !out.length) out.push({ ...s }); app = s.app; continue;
    }
    if (launcher.test(s.app)) continue;
    if (!same(s.app, app)) { out.push({ do: 'app', app: s.app }); app = s.app; }
    const q = last()!;
    if (s.do === 'click' || s.do === 'double_click' || s.do === 'right_click') {
      // The second press of a double click is reported once more.
      if (p && p === q && (p.do === 'click' || p.do === 'double_click') && twin({ ...p, do: 'click' }, { ...s, do: 'click' }) && (s.do === 'double_click' || (s.at !== undefined && p.at !== undefined && s.at - p.at < 450))) { if (s.do === 'double_click') q.do = 'double_click'; continue; }
      out.push({ ...s }); continue;
    }
    if (s.do === 'type' || s.do === 'yours') {
      // The click that put the keyboard there, and the same box reported twice.
      const into = q.do === 'click' && (textRole(q.role) || q.role === 'password') && (s.do === 'yours' || !s.name || (q.name ?? '') === s.name) ? out.pop()! : null;
      const b = last(), t = s.do === 'type' && !s.name && into?.name ? { ...s, name: into.name } : { ...s };
      if (b && t.do === 'type' && b.do === 'type' && twin(b, t)) { b.text = t.text; continue; }
      if (b && t.do === 'yours' && b.do === 'yours' && b.why === t.why) continue;
      out.push(t); continue;
    }
    if (s.do === 'scroll') { if (q.do === 'scroll') q.dy = s.dy; else out.push({ ...s }); continue; }
    if (s.do === 'url') {
      const a = out.at(-2);
      // An address typed and sent is the page it opened.
      if (q.do === 'key' && /^(?:enter|return)$/.test(q.keys ?? '') && a?.do === 'type' && /address|search|url|location/i.test(a.name ?? '')) { out.splice(-2, 2); if (last()?.do === 'url') out.pop(); out.push({ ...s }); continue; }
      if (q.do === 'url') { q.url = s.url; continue; }
      // The page they began on is where a replay begins too. One that follows a click is what the click does anyway.
      if (q.do === 'app') out.push({ ...s });
      continue;
    }
    out.push({ ...s });
  }
  // Tab only moved the keyboard to the next box, which is found by its name anyway. Escape at the end was the sign to stop.
  let steps = out.filter((s, i) => !(s.do === 'key' && s.keys === 'tab' && (out[i - 1]?.do === 'type' || out[i - 1]?.do === 'yours') && (!out[i + 1] || out[i + 1]!.do === 'click' || out[i + 1]!.do === 'yours' || (out[i + 1]!.do === 'type' && !!out[i + 1]!.name))));
  while (steps.at(-1)?.do === 'key' && /^esc(?:ape)?$/.test(steps.at(-1)!.keys ?? '')) steps.pop();
  while (steps.at(-1)?.do === 'app' || steps.at(-1)?.do === 'scroll') steps.pop();   // going somewhere and doing nothing there
  steps = steps.slice(0, mostSteps);
  return steps.map((s) => { const c = { ...s }; delete c.at; return c; });
}

// In words

const quote = (t: string, max: number) => { const s = t.replace(/\s+/g, ' ').trim(); return `“${s.length > max ? `${s.slice(0, max - 1)}…` : s}”`; };
const keyNames: Record<string, string> = { cmd: 'Command', command: 'Command', ctrl: 'Control', control: 'Control', alt: 'Alt', option: 'Option', shift: 'Shift', win: 'Windows', enter: 'Return', return: 'Return', esc: 'Escape', escape: 'Escape', tab: 'Tab', space: 'Space', backspace: 'Backspace', delete: 'Delete', up: 'Up', down: 'Down', left: 'Left', right: 'Right', pageup: 'Page Up', pagedown: 'Page Down', home: 'Home', end: 'End' };
export const keyWords = (keys: string) => keys.split('+').map((k) => keyNames[k] ?? k.toUpperCase()).join(' ');
const roleNames: Record<string, string> = { button: 'button', link: 'link', menuitem: 'menu item', menu: 'menu', tab: 'tab', checkbox: 'box', radio: 'choice', popup: 'list', textfield: 'field', textarea: 'field', row: 'row', cell: 'cell', slider: 'slider', image: 'picture', text: 'text' };
const page = (url: string) => { try { const u = new URL(url), q = ['q', 'query', 'search_query', 'k', '_nkw'].map((k) => u.searchParams.get(k)).find(Boolean); return `${u.host.replace(/^www\./, '')}${u.pathname === '/' ? '' : u.pathname}${q ? `, searching for ${quote(q, 60)}` : ''}`; } catch { return url; } };
const yoursSaid = { password: 'Typed your password yourself', card: 'Typed a card number yourself', code: 'Typed a code yourself', unread: 'Typed something I could not read' };
const yoursTold = { password: 'The person types their password themselves', card: 'The person types their card number themselves', code: 'The person types the code themselves', unread: 'The person types something here themselves' };

/** What they did, the way one would tell it: "Pressed “New Message”." */
export function said(s: ShownStep): string {
  const n = s.name ? quote(s.name, 70) : '';
  switch (s.do) {
    case 'app': return `Opened ${s.app}.`;
    case 'url': return `Went to ${page(s.url ?? '')}.`;
    case 'scroll': return `Scrolled ${(s.dy ?? 1) < 0 ? 'up' : 'down'}.`;
    case 'key': return `Pressed ${keyWords(s.keys ?? '')}.`;
    case 'yours': return `${yoursSaid[s.why ?? 'unread']}.`;
    case 'type': return `Typed ${quote(s.text ?? '', 80)}${n ? ` in ${n}` : ''}.`;
    case 'double_click': return n ? `Opened ${n} with a double click.` : `Double clicked in ${s.app}.`;
    case 'right_click': return n ? `Right clicked ${n}.` : `Right clicked in ${s.app}.`;
    case 'click':
      if (!n) return `Clicked in ${s.app}.`;
      return s.role === 'button' ? `Pressed ${n}.` : s.role === 'menuitem' || s.role === 'menu' ? `Chose ${n} from the menu.` : s.role === 'checkbox' || s.role === 'radio' ? `Ticked ${n}.` : s.role === 'tab' ? `Went to the tab ${n}.` : s.role === 'popup' ? `Opened the list ${n}.` : textRole(s.role) ? `Clicked in ${n}.` : `Clicked ${n}.`;
  }
}
/** The same step as something to do, with the exact names. This is what a model reads when it has to adapt. */
export function told(s: ShownStep): string {
  const what = s.name ? `the ${roleNames[s.role ?? ''] ?? 'control'} “${s.name}”` : `the same place in ${s.app} (it had no name)`;
  switch (s.do) {
    case 'app': return `Open ${s.app}`;
    case 'url': return `Open ${s.url}`;
    case 'scroll': return `Scroll ${(s.dy ?? 1) < 0 ? 'up' : 'down'}`;
    case 'key': return `Press ${s.keys}`;
    case 'yours': return `${yoursTold[s.why ?? 'unread']}: stop here and ask them to`;
    case 'type': return `Type “${(s.text ?? '').slice(0, 150)}”${s.name ? ` in the field “${s.name}”` : ''}`;
    case 'double_click': return `Double click ${what}`;
    case 'right_click': return `Right click ${what}`;
    case 'click': return `Click ${what}`;
  }
}
export const listed = (steps: ShownStep[]) => steps.map((s, i) => `${i + 1}. ${said(s)}`).join('\n');
const appsOf = (steps: ShownStep[]) => { const a = [...new Set(steps.map((s) => s.app))]; return a.length < 2 ? a[0] ?? '' : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`; };

/** A route made from what was shown. The hints are the steps in words, so a model can do it another way when asked. */
export function routeFrom(name: string, steps: ShownStep[]): Omit<Route, 'id'> {
  const title = tidyName(name) || 'What you showed me';
  return { name: title, task: `${title}. Do it the way the person showed once, in ${appsOf(steps)}.`, hints: steps.map((s, i) => `${i + 1}. ${told(s)}`.slice(0, 200)), shown: steps };
}
/** What stands behind the task when a model does a shown route: the steps, what is different this time, and how far it got. */
export function shownNote(steps: ShownStep[], o: { change?: string; done?: number; stuck?: string } = {}): string {
  return `They showed you this once by doing it themselves. The steps were: ${steps.map((s, i) => `${i + 1}. ${told(s)}`).join('; ')}. Find each control by its name on the screen as it is now.`
    + (o.change ? ` This time they ask: “${o.change}”. Change only what that needs and keep the rest as shown.` : '')
    + (o.done ? ` Steps 1 to ${o.done} were just done again.` : '') + (o.stuck ? ` ${o.stuck} Look at the screen and go on from there.` : '')
    + ' Never type a password, a card number or a code, and never place an order or pay.';
}

/** Takes only steps that are well formed, so an edited or older file can never break the app. */
export function readShown(raw: unknown): ShownStep[] {
  if (!Array.isArray(raw)) return [];
  const kinds = ['app', 'url', 'click', 'double_click', 'right_click', 'type', 'key', 'scroll', 'yours'], whys = ['password', 'card', 'code', 'unread'], out: ShownStep[] = [];
  for (const x of raw.slice(0, mostSteps)) {
    if (!x || typeof x !== 'object' || !kinds.includes(x.do) || typeof x.app !== 'string' || !x.app.trim()) continue;
    const s: ShownStep = { do: x.do, app: x.app.slice(0, 80) };
    if (typeof x.role === 'string') s.role = x.role.slice(0, 20); if (typeof x.name === 'string') s.name = x.name.slice(0, 120);
    if (s.do === 'type') { if (typeof x.text !== 'string' || !x.text || hasCardNumber(x.text)) continue; s.text = x.text.slice(0, 2000); }
    if (s.do === 'key') { if (typeof x.keys !== 'string' || !/^(?:[a-z0-9]+\+)*[a-z0-9]+$/.test(x.keys)) continue; s.keys = x.keys.slice(0, 40); }
    if (s.do === 'url') { const u = typeof x.url === 'string' ? plainUrl(x.url) : null; if (!u) continue; s.url = u; }
    if (s.do === 'scroll') s.dy = Number(x.dy) < 0 ? -1 : 1;
    if (s.do === 'yours') s.why = whys.includes(x.why) ? x.why : 'unread';
    out.push(s);
  }
  return out;
}

// Doing it again, a little differently

const bare = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
const rx = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** "Weekly report for Ravi", "do the weekly report with November instead of October": a shown route, and what is different this time. */
export function taughtAsk(routes: Route[], words: string): { route: Route; change: string } | null {
  const t = words.trim().replace(/[\u2018\u2019]/g, "'");
  for (const r of [...routes].filter((x) => x.shown?.length).sort((a, b) => b.name.length - a.name.length)) {
    const name = bare(r.name).split(' ').filter(Boolean).map(rx).join('[^\\p{L}\\p{N}]+'); if (!name) continue;
    const m = new RegExp(`^(?:please[, ]+)?(?:(?:run|start|do|fly|open|launch|repeat)\\s+)?(?:(?:my|the)\\s+)?${name}(?:\\s+route)?(?![\\p{L}\\p{N}])[\\s,:;]*(.*)$`, 'iu').exec(t);
    const rest = m?.[1]?.replace(/[.!]+$/, '').trim();
    if (rest && /^(?:but|and|this time|only|except|for|with|to|using|on|in|instead|not|where|replac\w+|chang\w+|swap\w*|use)\b/i.test(rest)) return { route: r, change: rest };
  }
  return null;
}

const months = /^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)$/i;
const days = /^(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?$/i;
const kindOf = (w: string) => (months.test(w) ? 'month' : days.test(w) ? 'day' : /^\d+(?:[.,]\d+)?$/.test(w) ? 'number' : /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(w) ? 'email' : null);
const value = (t: string) => t.replace(/^[\s"“”'‘’]+|[\s"“”'‘’.,!?]+$/g, '').trim();

export interface Adapted { steps: ShownStep[]; swaps: [from: string, to: string][] }

/** What a value is, when it shows: a phone number goes where the phone number was typed, a name where the name was. */
type Kind = 'phone' | 'email' | 'date' | 'month' | 'day' | 'number' | 'name';
const monthW = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const dateW = `(?:\\d{4}-\\d{1,2}-\\d{1,2}|\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?|\\d{1,2}\\.\\d{1,2}\\.\\d{2,4}|\\d{1,2}(?:st|nd|rd|th)?(?: of)? ${monthW}(?:,? \\d{4})?|${monthW} \\d{1,2}(?:st|nd|rd|th)?(?:,? \\d{4})?)`;
const phoneW = '\\+?\\(?\\d[\\d ().-]{5,}\\d', emailW = '[^\\s@,;<>()]+@[^\\s@,;<>()]+\\.[a-z]{2,}';
const isDate = (t: string) => new RegExp(`^${dateW}$`, 'i').test(t), isPhone = (t: string) => new RegExp(`^${phoneW}$`).test(t) && t.replace(/\D/g, '').length >= 7 && !isDate(t);
const nameLike = (t: string) => /^\p{L}[\p{L}'’.-]*(?: \p{L}[\p{L}'’.-]*){0,2}$/u.test(t.trim()) && !kindOf(t.trim());
const valueKind = (t: string): Kind | null => (isDate(t) ? 'date' : isPhone(t) ? 'phone' : kindOf(t) ?? (nameLike(t) ? 'name' : null));
const takesPerson = /\b(?:to|recipients?|name|who|search|find|contact|person|people|invite)\b/i;
const kindWord = '(?:(?:phone|mobile|cell|telephone|contact)(?: number)?|number|e-?mail(?: address)?|mail|names?|person|recipient|contact|date|day|month)';
const kindFor = (w: string): Kind => (/number|phone|mobile|cell/i.test(w) ? 'phone' : /mail/i.test(w) ? 'email' : /date/i.test(w) ? 'date' : /day/i.test(w) ? 'day' : /month/i.test(w) ? 'month' : 'name');
/** Where one value ends and the next change begins: "for Maya | with 0400999888", "Maya to Ravi | and the phone number to …". */
const stop = `(?=\\s*(?:$|[,;]|\\b(?:and|but)\\s+(?:also\\s+)?(?:chang|replac|swap|use\\b|set\\b|with\\b|for\\b|the\\b|a new\\b|his\\b|her\\b|their\\b|${kindWord}\\b|\\+?\\d|\\S+@)|\\b(?:with|for|using|but)\\s))`;
interface Clause { from?: string; kind?: Kind; to: string }
/** The request cut into its changes. Null when it is not said that way, which leaves it to the plain reading below. */
function clauses(change: string): Clause[] | null {
  let c = change.trim().replace(/[.!]+$/, ''); const out: Clause[] = [];
  for (let n = 0; n < 6; n++) {
    c = c.replace(/^(?:[\s,;]|(?:and|but|this time|only|also|then|just)\b)+/i, ''); if (!c) break;
    let m: RegExpExecArray | null;
    if ((m = new RegExp(`^(?:chang(?:e|ing)|replac(?:e|ing)|swap(?:ping)?|set) (.+?) (?:to|with|for|by|into) (.+?)${stop}`, 'i').exec(c))) {
      const what = value(m[1]!).replace(/^(?:the|a|an|his|her|their|that|this|my) /i, ''), to = value(m[2]!);
      out.push(new RegExp(`^${kindWord}$`, 'i').test(what) ? { kind: kindFor(what), to } : { from: value(m[1]!), to });
    } else if ((m = new RegExp(`^(?:use |with |using |for |to )?(.+?) (?:instead of|rather than|in place of) (.+?)${stop}`, 'i').exec(c))) out.push({ from: value(m[2]!), to: value(m[1]!) });
    else if ((m = new RegExp(`^(?:with |using |for |to |use )?(?:the |a |an |a new |new |his |her |their |this )?(${kindWord})(?: as| is| of| to| being|:)? (.+?)${stop}`, 'i').exec(c)) && fits(kindFor(m[1]!), value(m[2]!))) out.push({ kind: kindFor(m[1]!), to: value(m[2]!) });
    else if ((m = new RegExp(`^(?:for|with|to|using|on|in) (.+?)${stop}`, 'i').exec(c)) || (n > 0 && (m = new RegExp(`^(.+?)${stop}`, 'i').exec(c)))) out.push({ to: value(m[1]!) });
    else return null;
    c = c.slice(m[0].length);
  }
  return c.trim() || !out.length || out.some((x) => !x.to) ? null : out;
}
/** "The phone number 0400…" names a phone number. "For Mail Team" names nobody's email. */
const fits = (kind: Kind, to: string) => { const v = valueKind(to); return kind === 'name' ? !!to : kind === 'phone' ? v === 'phone' || v === 'number' : kind === 'date' ? v === 'date' || v === 'month' || v === 'day' : v === kind; };
/** Every value of that kind that was typed, each once. */
function typedOf(kind: Kind, slots: ShownStep[]): string[] {
  const all = (w: string, ok: (t: string) => boolean = () => true) => slots.flatMap((s) => s.text!.match(new RegExp(w, 'gi')) ?? []).map((t) => t.trim()).filter(ok);
  const words = (k: string) => slots.flatMap((s) => s.text!.split(/[^\p{L}\p{N}@.+_-]+/u).map((w) => w.replace(/[.,]+$/, '')).filter((w) => kindOf(w) === k));
  const found = kind === 'date' ? all(dateW) : kind === 'email' ? all(emailW) : kind === 'phone' ? all(phoneW, isPhone) : kind === 'name' ? [] : words(kind).filter((w) => kind !== 'number' || w.replace(/\D/g, '').length < 7);
  return found.filter((w, i) => found.findIndex((x) => x.toLowerCase() === w.toLowerCase()) === i);
}
/**
 * Puts the new value where the old one was typed. Null when the words do not say which value they mean, which is when
 * a model has to read them. Only what the person typed is ever changed: never a button, a key or a step that is theirs.
 * Several changes in one request work when each new value shows what it is: a phone number takes the place of the phone
 * number that was typed, an email of the email, a date of the date, a name of the name. It never guesses.
 */
export function adapt(shown: ShownStep[], change: string): Adapted | null {
  const list = clauses(change), lone = list?.length === 1 && !list[0]!.kind;
  return adaptMany(shown, change, list) ?? (lone ? adaptOne(shown, change) : null);
}
function adaptMany(shown: ShownStep[], change: string, list: Clause[] | null): Adapted | null {
  const kinds = list?.map((x) => x.kind ?? (x.from ? null : valueKind(x.to))) ?? [];
  // One plain value, or two that both read like names, is read the plain way.
  if (!list || !(list.length > 1 ? list.some((x, i) => x.kind || x.from || (kinds[i] && kinds[i] !== 'name')) : list[0]!.kind || kinds[0] === 'phone' || kinds[0] === 'date')) return adaptOne(shown, change);
  let steps = shown; const swaps: Adapted['swaps'] = [], used = new Set<string>();
  const put = (from: string, to: string): boolean => {
    const find = new RegExp(from.includes('@') ? `(?<![\\p{L}\\p{N}])${rx(from)}(?![\\p{L}\\p{N}])` : `(?<![\\p{L}\\p{N}@._-])${rx(from)}(?![\\p{L}\\p{N}@]|[._-][\\p{L}\\p{N}]*@)`, 'giu'); let was = '';
    if (used.has(from.toLowerCase())) return false;
    steps = steps.map((s) => { if (s.do !== 'type' || !s.text) return s; const text = s.text.replace(find, (old) => { was ||= old; return to; }); return text === s.text ? s : { ...s, text }; });
    if (was) { swaps.push([was, to]); used.add(from.toLowerCase()); used.add(to.toLowerCase()); } return !!was;
  };
  for (const [i, x] of list.entries()) {
    if (x.from) { if (!put(x.from, x.to)) return null; continue; }
    let kind = x.kind ?? kinds[i]; const v = valueKind(x.to); if (!kind) return null;
    if (kind === 'date' && (v === 'month' || v === 'day')) kind = v;
    const slots = steps.filter((s) => s.do === 'type' && s.text && !used.has(s.text.toLowerCase()));
    if (kind === 'name') {
      // The box that takes a person, or else the one thing typed that reads like a name.
      const who = slots.filter((s) => takesPerson.test(s.name ?? '')), names = slots.filter((s) => nameLike(s.text!)), pool = [...new Set((who.length ? who : names).map((s) => s.text!))];
      if (pool.length !== 1) return null;
      if (nameLike(pool[0]!)) { if (!put(pool[0]!, x.to)) return null; continue; }
      steps = steps.map((s) => (s.do === 'type' && s.text === pool[0] ? { ...s, text: x.to } : s)); swaps.push([pool[0]!, x.to]); used.add(x.to.toLowerCase()); continue;
    }
    // "The number 5" is a plain number, not a phone number.
    if (kind === 'phone' && v === 'number') kind = 'number';
    const found = typedOf(kind, slots).filter((w) => !used.has(w.toLowerCase()));
    if (found.length !== 1 || !put(found[0]!, x.to)) return null;
  }
  return { steps, swaps };
}
function adaptOne(shown: ShownStep[], change: string): Adapted | null {
  const c = change.trim().replace(/[.!]+$/, ''), slots = shown.filter((s) => s.do === 'type' && s.text), swaps: Adapted['swaps'] = [];
  const put = (from: string, to: string): ShownStep[] | null => {
    const find = new RegExp(from.includes('@') ? `(?<![\\p{L}\\p{N}])${rx(from)}(?![\\p{L}\\p{N}])` : `(?<![\\p{L}\\p{N}@._-])${rx(from)}(?![\\p{L}\\p{N}@]|[._-][\\p{L}\\p{N}]*@)`, 'giu'); let was = '';
    const steps = shown.map((s) => { if (s.do !== 'type' || !s.text) return s; const text = s.text.replace(find, (old) => { was ||= old; return to; }); return text === s.text ? s : { ...s, text }; });
    if (was) swaps.push([was, to]); return was ? steps : null;
  };
  // "November instead of October", "replace October with November", "change October to November", "not October but November"
  const pair = /^(?:but |and |this time |only )*(?:with |use |using |for |to )?(.+?) (?:instead of|rather than|in place of|and not) (.+)$/i.exec(c) ?? (() => { const m = /^(?:but |and |this time )*(?:replac(?:e|ing)|swap(?:ping)?|chang(?:e|ing)) (.+?) (?:with|to|for|by) (.+)$/i.exec(c) ?? /^(?:but |and |this time )*not (.+?),? but (.+)$/i.exec(c); return m ? [m[0], m[2]!, m[1]!] : null; })();
  if (pair) { const steps = put(value(pair[2]!), value(pair[1]!)); return steps ? { steps, swaps } : null; }
  const m = /^(?:but |and |this time |only )*(for|with|to|using|on|in) (.+)$/i.exec(c); if (!m || !slots.length) return null;
  const to = value(m[2]!), kind = kindOf(to); if (!to) return null;
  // A month for a month, a number for a number: the word of the same kind is the one they mean, when there is only one.
  if (kind) {
    const found = [...new Set(slots.flatMap((s) => s.text!.split(/[^\p{L}\p{N}@.+_-]+/u).map((w) => w.replace(/[.,]+$/, '')).filter((w) => kindOf(w) === kind)).map((w) => w.toLowerCase()))];
    if (found.length === 1) { const steps = put(found[0]!, to); if (steps) return { steps, swaps }; }
    if (found.length > 1) return null;
  }
  const whole = (slot: ShownStep) => { swaps.push([slot.text!, to]); return { steps: shown.map((s) => (s === slot ? { ...s, text: to } : s)), swaps }; };
  if (slots.length === 1) return whole(slots[0]!);
  // "For Ravi": the one box that takes a person.
  const who = /^(?:for|to)$/i.test(m[1]!) ? slots.filter((s) => /\b(?:to|recipients?|name|who|search|find|contact|person|people|invite)\b/i.test(s.name ?? '')) : [];
  return who.length === 1 ? whole(who[0]!) : null;
}

// Doing it again

/** What a replay needs from the computer. The app gives the real thing, a test gives a made-up screen. */
export interface Player {
  look(): Promise<Snapshot>;
  click(e: ScreenElement, o: { right: boolean; count: 1 | 2 }): Promise<void>;
  /** Into that box, in place of what it holds. Without a box, wherever the keyboard is. */
  type(text: string, e?: ScreenElement): Promise<void>;
  key(keys: string): Promise<void>;
  openApp(name: string): Promise<string>;
  openUrl(url: string): Promise<void>;
  scroll(shot: Snapshot, dy: number): Promise<void>;
  /** The same question the agent asks before a step that sends, deletes, installs or changes a setting. */
  approve(a: Approval): Promise<boolean>;
  wait(ms: number): Promise<void>;
  status?(text: string): void;
  stopped?(): boolean;
}
export interface Played {
  /** done: every step was carried out. yours: a step only the person may do. lost: a control was not there. no: they said no. */
  end: 'done' | 'stopped' | 'yours' | 'lost' | 'no' | 'blocked';
  /** How many steps were carried out, and the step it ended at. */
  done: number; at: number; why?: string;
}
export interface PlayRules { askFor: Record<Guard, boolean>; blockedApps: string[]; /** How long a control may take to appear. */ waitMs?: number; /** Steps before this one are done already. */ from?: number }

const plainName = (s: string) => s.toLowerCase().replace(/[\u2026.:*]+$/g, '').replace(/\s+/g, ' ').trim();
/** A name without the part that counts: "Inbox, 3 unread" and "Inbox, 5 unread" are the same place. */
const stem = (s: string) => plainName(s).replace(/[\s,(\[–-]*\d.*$/, '').trim();
/** The control with that role and name on the screen as it is now. The name has to be the same, not only alike. */
export function locate(elements: ScreenElement[], step: Pick<ShownStep, 'role' | 'name'>): ScreenElement | undefined {
  const want = plainName(step.name ?? ''); if (!want) return undefined;
  const role = (e: ScreenElement) => e.role === step.role || (textRole(e.role) && textRole(step.role)), exact = (e: ScreenElement) => plainName(e.name) === want;
  return elements.find((e) => role(e) && exact(e) && e.enabled) ?? elements.find((e) => role(e) && exact(e)) ?? elements.find((e) => exact(e) && e.role !== 'text')
    ?? (stem(want).length >= 3 ? elements.find((e) => role(e) && stem(e.name) === stem(want)) : undefined);
}
const inApp = (shot: Snapshot, app: string) => same(shot.app, app) || bare(shot.app).includes(bare(app)) || bare(app).includes(bare(shot.app) || '\u0000');

/**
 * Does the shown steps again without a model. Each control is looked for by role and name on the screen of now, for a
 * short while. A step that sends, deletes, installs or changes a setting asks first, exactly as it would in any other
 * task. Nothing is ever paid or ordered, and a password is never typed: there it stops and says so. It only says "done"
 * when the last step was really carried out.
 */
export async function replay(steps: ShownStep[], p: Player, rules: PlayRules): Promise<Played> {
  const patience = rules.waitMs ?? 3000, from = rules.from ?? 0; let drafting = false, typed = '';
  const until = async <T>(find: (s: Snapshot) => T | undefined | null | false, ms = patience): Promise<{ shot: Snapshot; it: T } | null> => {
    for (let waited = 0; ; waited += 250) { const shot = await p.look(), it = find(shot); if (it) return { shot, it }; if (waited >= ms || p.stopped?.()) return null; await p.wait(250); }
  };
  /** The app the step belongs to has to be the one in front. Once, he brings it there himself. */
  const front = async (app: string): Promise<boolean> => {
    if (inApp(await p.look(), app)) return true;
    try { await p.openApp(app); } catch { return false; }
    return !!await until((s) => inApp(s, app));
  };
  /** Looks where the screen is now. Only when it is not there and another app is in front does he bring the right one forward. */
  const seek = async <T>(app: string, find: (s: Snapshot) => T | undefined | null | false, ms = patience) => await until(find, ms) ?? (inApp(await p.look(), app) || !await front(app) ? null : await until(find, ms));
  for (let i = from; i < steps.length; i++) {
    const s = steps[i]!, end = (e: Played['end'], why?: string): Played => ({ end: e, done: i, at: i, ...(why ? { why } : {}) });
    if (p.stopped?.()) return end('stopped');
    if (isBlockedApp(s.app, rules.blockedApps)) return end('blocked', `${s.app} is on your list of apps I leave alone.`);
    p.status?.(`Step ${i + 1} of ${steps.length}`);
    try {
      if (s.do === 'yours') return end('yours', s.why ?? 'unread');
      if (s.do === 'app') { try { await p.openApp(s.app); } catch { return end('lost', `I could not open ${s.app}.`); } if (!await until((x) => inApp(x, s.app), Math.max(patience, 4000))) return end('lost', `${s.app} did not come to the front.`); continue; }
      if (s.do === 'url') { await p.openUrl(s.url ?? ''); await p.wait(1200); drafting = false; continue; }
      // Keys and the wheel go to whatever is in front, so there it has to be the right app.
      if ((s.do === 'scroll' || s.do === 'key' || (s.do === 'type' && !s.name)) && !await front(s.app)) return end('lost', `${s.app} is not in front.`);
      if (s.do === 'scroll') { await p.scroll(await p.look(), s.dy ?? 1); await p.wait(200); continue; }
      if (s.do === 'key') {
        const shot = await p.look(), guard = guardFor({ do: 'key', keys: s.keys }, { app: shot.app, window: shot.window, drafting });
        if (guard === 'pay') return end('yours', 'pay');
        if (guard && rules.askFor[guard] && !await p.approve({ guard, title: guardNames[guard], detail: `Press ${keyWords(s.keys ?? '')} in ${shot.app}`, preview: guard === 'send' ? typed : '' })) return end('no');
        await p.key(s.keys ?? ''); if (/^(?:enter|return)$/.test(s.keys ?? '')) drafting = false; await p.wait(300); continue;
      }
      if (s.do === 'type') {
        if (hasCardNumber(s.text ?? '')) return end('yours', 'card');
        const found = s.name ? await seek(s.app, (x) => locate(x.elements, { role: s.role, name: s.name })) : await until((x) => x.elements.find((e) => e.focused && textRole(e.role)), 800);
        if (!found && s.name) return end('lost', `I could not find the field “${s.name}” in ${s.app}.`);
        if (found?.it.role === 'password') return end('yours', 'password');
        if (found && !found.it.enabled) return end('lost', `The field “${found.it.name}” can’t be typed in right now.`);
        await p.type(s.text ?? '', found?.it); drafting = true; typed = s.text ?? '';
        // What the box holds now is the proof. A box that says nothing about itself is taken at its word.
        if (found) { await p.wait(150); const now = locate((await p.look()).elements, { role: found.it.role, name: found.it.name }), holds = (now?.value ?? '').replace(/\s+/g, ' ').trim().toLowerCase(), want = (s.text ?? '').replace(/\s+/g, ' ').trim().toLowerCase(); if (now && holds && holds !== plainName(now.name) && !holds.includes(want) && !want.includes(holds)) return end('lost', `“${found.it.name}” did not take what I typed.`); }
        continue;
      }
      // A click, by the name the control had.
      if (!s.name) return end('lost', `Step ${i + 1} was a click on something without a name, so I can’t find it again.`);
      const found = await seek(s.app, (x) => { const e = locate(x.elements, s); return e?.enabled ? e : undefined; });
      if (!found) { const there = locate((await p.look()).elements, s); return end('lost', there ? `“${there.name}” in ${s.app} can’t be pressed right now.` : `I could not find the ${roleNames[s.role ?? ''] ?? 'control'} “${s.name}” in ${s.app}.`); }
      const { shot, it } = found, guard = guardFor({ do: s.do === 'double_click' ? 'double_click' : 'click' }, { app: shot.app, window: shot.window, element: it, drafting });
      if (guard === 'pay') return end('yours', 'pay');
      if (guard && rules.askFor[guard] && !await p.approve({ guard, title: guardNames[guard], detail: `Press “${it.name}” in ${shot.app}`, preview: guard === 'send' ? typed : '' })) return end('no');
      if (p.stopped?.()) return end('stopped');
      await p.click(it, { right: s.do === 'right_click', count: s.do === 'double_click' ? 2 : 1 });
      if (!textRole(it.role)) drafting = false;
      await p.wait(350);
    } catch (e) {
      if (p.stopped?.()) return end('stopped');
      return end('lost', `Step ${i + 1} did not work: ${e instanceof Error ? e.message : 'something went wrong'}`);
    }
  }
  return { end: 'done', done: steps.length, at: steps.length };
}

const handOver = { password: 'your password', card: 'your card number', code: 'the code', unread: 'what you typed there', pay: '' };
/** What he tells the person when a replay ended, in plain words and without claiming more than was done. */
export function playedSays(name: string, steps: ShownStep[], r: Played, swaps: Adapted['swaps'] = []): string {
  const before = r.done ? ` Steps 1 to ${r.done} are done.`.replace('Steps 1 to 1 are', 'Step 1 is') : ' Nothing was changed.', at = `step ${r.at + 1} of ${steps.length}`;
  switch (r.end) {
    case 'done': return `**Done: ${name}.**${swaps.length ? ` ${swaps.map(([a, b]) => `With ${quote(b, 40)} in place of ${quote(a, 40)}.`).join(' ')}` : ''}`;
    case 'stopped': return 'Stopped.';
    case 'no': return `**Okay, I left it as it is.** I stopped at ${at}.${before}`;
    case 'blocked': return `**I left that alone.** ${r.why ?? ''}${before}`;
    case 'yours': return r.why === 'pay' ? `**I stopped before paying.** That step is always yours, at ${at}.${before}` : `**The next step is yours.** Type ${handOver[r.why as keyof typeof handOver] || 'it'} yourself, then say “go on”.${before}`;
    case 'lost': return `**I stopped at ${at}.** ${r.why ?? ''}${before}`;
  }
}
/** "Go on", after they typed their password themselves. */
export const goesOnPlaying = (words: string) => /^(?:(?:ok|okay|done|ready)[, ]+)?(?:go on|go ahead|carry on|continue|keep going|next|done|ready|i(?:'ve| have)? (?:typed|entered|did|done) (?:it|that))[.! ]*$/i.test(words.trim().replace(/[\u2018\u2019]/g, "'"));
