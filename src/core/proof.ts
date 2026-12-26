import { core as plain } from './everyday.ts';
import { guardFor } from './safety.ts';
import { findByName } from './screen.ts';
import { browsers } from './sites.ts';
import type { Rect, ScreenElement, Snapshot, Step } from './types.ts';
import { distance, sound } from './words.ts';

/**
 * Small models say "Opened the trailer" when nothing opened. Here the screen before and after a step is compared, and what
 * Asku says at the end comes from what is really there. Nothing in this file touches the computer.
 */
export type Look = Pick<Snapshot, 'app' | 'window' | 'display' | 'elements'>;
/** One step that was carried out, and the control it reached. */
export interface Touch { do: Step['do']; text?: string; keys?: string; enter?: boolean; id?: number; role?: string; label?: string; rect?: Rect; /** The app that really came up. */ opened?: string }
export interface Verdict {
  state: 'proven' | 'plausible' | 'nothing' | 'wrong';
  /** What the person reads if this is the end. */ reply: string;
  /** What the model reads if it has to try again. */ why: string;
  /** Looking longer would not tell more. */ final?: boolean;
  /** Doing it twice could send, buy or delete twice, so there is no second try. */ once?: boolean;
}

const clip = (s: string, max = 70) => { const t = s.replace(/\s+/g, ' ').replace(/[*_]{2,}/g, '').trim(); return t.length > max ? `${t.slice(0, max - 1).trim()}…` : t; };
const words = (s: string) => s.toLowerCase().normalize('NFKD').replace(/(?<=\p{Script=Latin})\p{M}+/gu, '').match(/[\p{L}\p{N}\p{M}]+/gu) ?? [];
/** The same word, also in another spelling or cut short. Numbers have to be exact. */
export const sameWord = (a: string, b: string): boolean => {
  if (a === b) return true; if (/\d/.test(a + b)) return false;
  const short = Math.min(a.length, b.length), long = Math.max(a.length, b.length); if (short < 4) return false;
  return (a.startsWith(b) || b.startsWith(a)) && long - short <= 3 || (sound(a).length > 2 && sound(a) === sound(b)) || (short > 4 && distance(a, b) <= Math.floor(long / 5));
};
/** How many of these words a text has, from 0 to 1. */
export function shared(want: string[], text: string): number {
  if (!want.length) return 0;
  const has = words(text); return want.filter((w) => has.some((h) => sameWord(w, h)) || w.length > 5 && has.some((h, i) => h + (has[i + 1] ?? '') === w)).length / want.length;
}

/** Their own words. The app's notes to the model stand at the end, in brackets. */
const core = (task: string) => plain(task.replace(/\n\n\([\s\S]*$/, ''));
const filler = new Set('the a an this that these those my your our his her their its it me you i we us to of for in on at from with by into onto up and or then is are be as so some any one thing something please again now here there new open opens play playing watch start launch show go visit see put take click press tap hit select choose push button link icon option first second third fourth fifth last next previous latest top bottom left right page tab window screen app website site browser video videos movie movies film films song songs music clip clips file folder'.split(' '));
const places = /^(?:youtube|tube|google|chrome|safari|brave|firefox|edge|arc|netflix|web|internet)$/, extras = /^(?:trailer|teaser|official|episode|full|online|hd)$/;
/** What the request is about, without the words around it: "open the Avengers trailer on YouTube" is avengers. */
export function about(task: string): string[] {
  const all = [...new Set(words(core(task)).filter((w) => !filler.has(w) && (w.length > 1 || /\d|[^\x00-\x7f]/.test(w))))];
  const named = all.filter((w) => !places.test(w)), main = named.filter((w) => !extras.test(w));
  return main.length ? main : named.length ? named : all;
}
const opening = /^(?:open|play|watch|start|launch|show|go to|visit|put on|take me to)\b|\b(?:and|then) (?:open|play|watch)\b/;
const opens = (task: string) => opening.test(core(task)), full = (task: string) => /\bfull ?-?screen\b/.test(core(task)) && !/\b(?:screenshot|capture|picture of)\b/.test(core(task));
const leaves = (task: string) => /\b(?:exit|leave|out of|close|stop|end|quit|no more|turn off|minimi[sz]e)\b/.test(core(task));

const control = new Set(['button', 'link', 'menuitem', 'menu', 'tab', 'checkbox', 'radio', 'popup', 'row', 'cell', 'image', 'other']);
const fields = new Set(['textfield', 'textarea', 'other', 'password', 'slider', 'popup', 'checkbox', 'radio']);
const inBrowser = (l: Look) => browsers.test(l.app), readable = (s: string) => /\p{Script=Latin}|\d/u.test(s);
/** Parts of any app. Asked for in other words than the button has, they are no reason to be suspicious. */
const parts = /^(?:settings?|menu|cart|basket|bag|inbox|mail|profile|account|home|downloads?|history|bookmarks?|preferences|help|messages?|chats?|notifications?|details|comments?|description|results?|search|attachments?|document|sidebar|options|more|login|sign|orders?|list|calendar|notes?|photos?|camera|map|maps|captions|subtitles|emails?|letters?|items?|products?|articles?|stor(?:y|ies)|posts?|channels?|playlists?|news|weather|ones?|tickets?)$/;
const helpers = /\b(?:search|menu|more|close|dismiss|back|skip|accept|agree|allow|ok|okay|cancel|continue|got it|not now|no thanks|show all)\b/i;

/** Buttons that take, buy or join something. Asked to open or show a thing, he never presses them. */
const takes = /^(?:add|buy|order|purchase|save|follow|subscribe|wish ?list|place order|join|like|get it now|check ?out|pre-?order)\b/i;
/** The thing itself beside such a button: the link or picture with the same name. */
function itself(task: string, steps: Step[], look: Look): { at: number; id: number } | { no: string; said: string } | null {
  if (!opens(task)) return null; const asked = words(task).join(' ');
  for (const [at, s] of steps.entries()) {
    const e = !/^(?:click|double_click)$/.test(s.do) ? undefined : s.id !== undefined ? look.elements.find((x) => x.id === s.id) : s.name ? findByName(look.elements, s.name) : undefined, verb = e && takes.exec(e.name)?.[0];
    if (!e || !verb || !['button', 'menuitem', 'other'].includes(e.role) || asked.split(' ').some((w) => w === words(verb)[0])) continue;
    const thing = words(e.name.slice(verb.length)).filter((w) => !/^(?:to|for|the|now|cart|basket|bag|later|list)$/.test(w)), want = thing.length ? thing : about(task);
    const score = (x: ScreenElement) => shared(want, x.name) + shared(about(task), x.name) + (x.role === 'link' ? 0.1 : 0), like = look.elements.filter((x) => ['link', 'image', 'row', 'cell'].includes(x.role) && x.enabled && shared(want, x.name) >= 0.8), best = like.sort((a, b) => score(b) - score(a))[0];
    return best ? { at, id: best.id } : { no: `“${clip(e.name)}” was not pressed: it would not open anything. Press the link or the picture of the thing instead.`, said: `I only see “${clip(e.name)}” for that, which wouldn’t open it, so I pressed nothing.` };
  }
  return null;
}

const finds = /\b(?:search|look(?:ing)? (?:for|up)|find|google|browse|filter|address bar|url|go to|website)\b/i, tells = /\b(?:tell|message|text|reply|respond|answer|send|say|saying|ask|inform|let|dm|ping|whatsapp|comment|note|write)\b/i;
const search = (n: string): boolean => /\bsearch\b|^find\b|\baddress (?:and|bar)\b|\burl\b|^filter\b/i.test(n);
/** A message on its way into a search or address field. The name of the person to look for may go there. */
export function strayWords(field: string, text: string, task: string): boolean {
  const said = task.replace(/\n\n\([\s\S]*$/, ''); if (!search(field) || finds.test(said) || !tells.test(said) || !text.trim()) return false;
  const value = words(text), all: string[] = words(said), lead = /^(?:tell|message|text|reply|respond|ask|inform|let|dm|ping|whatsapp|to|with|my|send)$/;
  const who = value.length < 4 && all.some((w, i) => i > 0 && lead.test(all[i - 1] ?? '') && !(all[i - 1] === 'send' && all.lastIndexOf('to') > i) && (w === value[0] || sameWord(w, value[0]!)));
  return !who;
}
/** The one box a message can go in. None when there is no such box, or more than one. */
export function messageBox(elements: ScreenElement[]): ScreenElement | undefined {
  const boxes = elements.filter((e) => ['textfield', 'textarea'].includes(e.role) && e.enabled && !search(e.name)), named = boxes.filter((e) => /\b(?:message|reply|comment|note|answer|compose|type (?:a|your|here|something)|write)\b/i.test(e.name)), fit = named.length ? named : boxes.filter((e) => e.role === 'textarea');
  return fit.length === 1 ? fit[0] : undefined;
}
/** "Sent message to Mom", said about their own message. */
export const claimsSent = (reply: string) => /^(?:(?:done|ok(?:ay)?)[,.!] )?(?:i(?:['’]ve| have)? )?(?:just |successfully )*(?:sent|replied|texted|messaged|told|emailed|posted)\b|\b(?:message|reply|text|email|answer|it|note)\b[^.!?]{0,60}\b(?:has been|have been|was|is|got) (?:now |successfully )?(?:sent|delivered|posted)\b/i.test(reply.replace(/[*_]/g, '').trim()) && !/\b(?:not|never|\w+n['’]t)\b/i.test(reply);
/** "I do not have access to general knowledge", or a task asked back, to a question that only had to be answered. */
export const dodges = (reply: string) => /\b(?:do not|don['’]t|cannot|can['’]t|no|unable to|not able to) (?:have |currently )*(?:access|provide|general knowledge|answer|see any)\b|\bgeneral knowledge\b|\bneed (?:more |some |additional |further )?(?:information|details|context|instructions?)\b|\b(?:tell me|let me know|please (?:specify|provide|tell)|what would you like|what do you want)\b.{0,50}\b(?:to do|do for you|me to|task|instructions?|help with|request)\b/i.test(reply);
/** The words of a page, for a question about it. */
/** A question that points at what is in front: "when was he born", "how much is this", "what does it say about refunds". */
export const pointsAtPage = (task: string): boolean => /\b(?:he|she|him|his|her|hers|it|its|they|them|their|this|these|that|those|here|the (?:page|article|site|website|email|mail|document|letter|post|text|screen|video|product|item|list|table|form))\b/i.test(task.replace(/\b(?:what(?: time| day| date)? is it|how (?:hot|cold|warm|late|far|long) is it|is it (?:raining|snowing|going to))\b/gi, ' '));
/** The page with the lines first that have the question's own words in them, so the answer is not past the end of what a small model reads. */
export function pageFor(task: string, l: Look, max = 6000): string {
  const stem = (w: string) => w.toLowerCase().replace(/(?:ing|ed|es|s)$/, ''), dull = /^(?:what|when|where|which|who|whose|how|does|did|was|were|is|are|the|this|that|they|their|have|has|had|from|with|about|page|tell|much|many|here|it|he|she|his|her|say|says)$/i;
  const keys = [...new Set((task.match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter((w) => !dull.test(w)).map(stem))].filter((w) => w.length > 2);
  if (!keys.length) return pageText(l, max);
  const hit = (t: string) => { const low = t.toLowerCase(); return keys.some((k) => low.includes(k)); }, first = l.elements.filter((e) => hit(`${e.name} ${e.value ?? ''}`));
  const page = pageOnly(l.elements), mine = first.filter((e) => page.includes(e));
  return pageText({ ...l, elements: [...mine, ...page.filter((e) => !mine.includes(e))] }, max);
}
/** The page without the browser around it: menus, tabs with their memory use, and the row of buttons up to the address field say nothing about the page. */
export function pageOnly(elements: Look['elements']): Look['elements'] {
  const bar = elements.findIndex((e) => e.role === 'textfield' && /^address\b|search or (?:enter|type)|\burl\b/i.test(e.name)); if (bar < 0) return elements.filter((e) => e.role !== 'menu');
  let from = bar + 1; while (from < elements.length && /^(?:button|popup)$/.test(elements[from]!.role)) from++;
  const rest = elements.slice(from).filter((e) => e.role !== 'menu' && e.role !== 'tab'); return rest.length > 3 ? rest : elements;
}
export function pageText(l: Look, max = 6000): string { const out: string[] = []; let n = 0; for (const e of pageOnly(l.elements)) { const t = [e.name, e.role.startsWith('text') || e.role === 'cell' ? e.value : ''].filter(Boolean).join(': ').trim(); if (!t || out.includes(t)) continue; if ((n += t.length + 1) > max) break; out.push(t); } return `${l.app}${l.window ? `, “${l.window}”` : ''}\n${out.join('\n')}`; }

/**
 * A step at a control that has nothing to do with the request, on a page full of controls. Gives the control that fits
 * clearly better, or the reason not to press at all, or null when the step may go ahead.
 */
/** What macOS and Windows call the buttons in a window's corner. "Close" is left out: many things on a page are closed that way. */
const windowButton = /^(?:this button also has an action to (?:zoom|full ?screen).*|minimi[sz]e(?: (?:button|window))?|maximi[sz]e(?: (?:button|window))?|restore(?: down| (?:button|window))?|zoom button)$/i;
export function suspect(task: string, steps: Step[], look: Look, done: boolean): { at: number; id: number } | { no: string; said: string } | null {
  const own = itself(task, steps, look); if (own) return own;
  // The window's own little buttons stand at the top of every list, and a lost model takes one of them.
  const frame = steps.map((s) => (s.do !== 'click' ? undefined : s.id !== undefined ? look.elements.find((e) => e.id === s.id) : s.name ? findByName(look.elements, s.name) : undefined)).find((e) => e && windowButton.test(e.name.trim()));
  if (frame && !/\b(?:window|zoom|full ?-?screen|minimi[sz]e|maximi[sz]e|restore|bigger|smaller|larger|resize|shrink|enlarge|expand|hide|size|tile|split|side)\b/i.test(task)) return { no: `“${clip(frame.name)}” only changes the window, and they did not ask for that, so it was not pressed. Open what they want with open_app or open_url, or press the control that fits.`, said: 'I don’t see the right button for it.' };
  const at = steps.findLastIndex((s) => s.do === 'click' || s.do === 'double_click'), step = steps[at], many = look.elements.filter((e) => control.has(e.role) && e.name && e.enabled);
  if (!step || many.length < 12 || steps.some((s) => ['type', 'fill', 'cells', 'open_url', 'open_app', 'key'].includes(s.do))) return null;
  const of = (s: Step) => (s.id !== undefined ? look.elements.find((e) => e.id === s.id) : s.name ? findByName(look.elements, s.name) : undefined), e = of(step);
  if (!e?.name || !readable(e.name) || ['textfield', 'textarea'].includes(e.role)) return null;
  const big = full(task) && !leaves(task), want = full(task) ? ['full', 'screen'] : about(task); if (!want.length || want.length > 6) return null;
  const fits = (n: string) => (full(task) ? (/full ?-?screen/i.test(n) ? 1 : 0) : shared(want, n));
  if (steps.some((s) => { const x = of(s); return x && fits(x.name) > 0; })) return null;
  if (!done && helpers.test(e.name)) return null;
  // Little buttons that belong to the thing are not the thing.
  const beside = /^(?:more|action|options|menu|add|save|share|subscribe|unsubscribe|remove|not interested|go to channel|watch later|like|dislike|close|delete|report|mute)\b/i;
  const good = many.filter((x) => !beside.test(x.name) || shared(words(x.name).slice(0, 1), want.join(' ')) > 0), exact = full(task) ? undefined : findByName(good, want.join(' '));
  const score = (x: ScreenElement) => fits(x.name) + (x.role === 'link' && opens(task) ? 0.05 : 0) + shared(words(core(task)).filter((w) => extras.test(w)), x.name) / 10;
  const best = exact ?? good.reduce<ScreenElement | undefined>((a, x) => (!a || score(x) > score(a) ? x : a), undefined), need = want.length < 3 ? 0.99 : 0.66;
  if (best && fits(best.name) >= need) return { at, id: best.id };
  if (big && !/\b(?:expand|enlarge|maximi[sz]e|theat(?:er|re)|zoom|view|window)\b/i.test(e.name)) return { no: `“${clip(e.name)}” has nothing to do with full screen, so it was not pressed. No full screen button is listed. Use a key: f while a video is open, or ${process.platform === 'win32' ? 'f11' : 'ctrl+cmd+f'} for the window.`, said: 'I don’t see a full screen button here, so I pressed nothing.' };
  if (full(task) || !opens(task) || !inBrowser(look) || want.every((w) => parts.test(w)) || shared(want, look.window) > 0 || !(done || e.role === 'link' && words(e.name).length > 2)) return null;
  const what = clip(want.join(' ')), q = encodeURIComponent(words(core(task)).filter((w) => want.includes(w) || extras.test(w)).join(' ')).replace(/%20/g, '+');
  return { no: `“${clip(e.name)}” was not pressed: it has nothing to do with “${what}”, and nothing listed on this page fits.${best && fits(best.name) > 0 ? ` The closest is ${best.id} “${clip(best.name)}”. If that is not it,` : ''} ${best && fits(best.name) > 0 ? 'search' : 'Search'} for it with open_url: ${/youtube/i.test(look.window) ? 'https://www.youtube.com/results?search_query=' : 'https://www.google.com/search?q='}${q}`, said: `I don’t see “${what}” on this page, so I pressed nothing.` };
}

const clock = (s: string) => s.replace(/\b\d{1,2}(?::\d{2}){1,2}(?: ?[ap]\.?m\.?)?/gi, '#');
const spot = (e: ScreenElement) => `${e.role}|${e.rect}`;
const state = (e: ScreenElement) => `${e.role}|${clock(e.name)}|${e.role === 'slider' ? '' : clock(e.value)}|${e.focused}|${e.enabled}`;
/** What came, went or changed. Clocks and places that move by themselves do not count. */
export function changes(a: Look, b: Look, restless?: Set<string>): { came: ScreenElement[]; went: ScreenElement[]; turned: boolean } {
  const x = new Set(a.elements.map(state)), y = new Set(b.elements.map(state)), still = (e: ScreenElement) => !restless?.has(spot(e));
  const came = b.elements.filter((e) => !x.has(state(e)) && still(e)), went = a.elements.filter((e) => !y.has(state(e)) && still(e)), named = a.elements.filter((e) => e.name), left = new Set(b.elements.map((e) => clock(e.name)));
  return { came, went, turned: named.length > 4 && named.filter((e) => !left.has(clock(e.name))).length / named.length >= 0.4 };
}
/** Places on the screen that changed while nobody did anything, such as a ticker or an advert. */
export function moving(a: Look, b: Look): Set<string> { const c = changes(a, b); return new Set([...c.came, ...c.went].map(spot)); }

/** A title without its count of unread things. */
const title = (l: Look) => l.window.replace(/^[(\[]\d+\+?[)\]]\s*/, '').replace(/\u200e/g, '').trim();
const retitled = (a: Look, b: Look) => a.app !== b.app || title(a) !== title(b);
const leaveButton = (l: Look) => l.elements.some((e) => /\b(?:exit|leave|close)\b.{0,6}full ?-?screen/i.test(e.name));
const bar = (l: Look) => l.elements.some((e) => e.role === 'textfield' && /\b(?:address|url|search or enter)\b/i.test(e.name));
const covers = (l: Look) => l.elements.some((e) => e.rect[2] >= l.display[2] * 0.97 && e.rect[3] >= l.display[3] * 0.97);
function grown(a: Look, b: Look): number {
  const area = (l: Look) => { if (!l.elements.length) return 0; const r = l.elements.map((e) => e.rect); return (Math.max(...r.map((x) => x[0] + x[2])) - Math.min(...r.map((x) => x[0]))) * (Math.max(...r.map((x) => x[1] + x[3])) - Math.min(...r.map((x) => x[1]))) / (l.display[2] * l.display[3] || 1); };
  return area(b) >= 0.9 ? area(b) - area(a) : 0;
}

/** The field has the text, also when it wrote it its own way: "(860) 555-0100", "$1,200.00", "12/24/2026". */
export function holds(value: string, text: string): boolean {
  const flat = (s: string) => words(s).join(''), v = flat(value), t = flat(text); if (!t) return value.trim() === text.trim() || !text.trim();
  if (!v) return false; if (v.includes(t) || t.length > 60 && v.includes(t.slice(0, 50))) return true;
  if (/^(?:on|yes|true)$/i.test(text.trim())) return /^(?:on|yes|true|1)$/i.test(value.trim());
  const groups = (s: string) => (s.match(/\d+/g) ?? []).map((d) => d.replace(/^0+(?=\d)/, '')), a = groups(text), b = groups(value.replace(/(\d),(?=\d{3})/g, '$1')), run = (s: string) => s.replace(/\D/g, ''), dt = run(text);
  if (dt.length < 2) return false;
  // Letters may only be the name of a month. "Room 12" is not in a field that says "Hall 12".
  const months = (s: string) => words(s).filter((w) => /^\D/.test(w) && !/^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|st|nd|rd|th|am|pm|usd|inr|rs)/.test(w)); if (months(text).length) return false;
  return run(value).includes(dt) || a.length > 1 && a.every((n) => b.includes(n) || n.length === 4 && b.includes(String(Number(n.slice(2))))) || a.length > 1 && [...dt].sort().join() === [...run(value)].sort().join();
}

const quietKeys: [RegExp, string][] = [[/^(?:cmd|ctrl)\+c$/i, 'Copied it.'], [/^(?:cmd|ctrl)\+x$/i, 'Cut it.'], [/^(?:cmd|ctrl)\+s$/i, 'Pressed Save.'], [/^(?:cmd|ctrl)\+a$/i, 'Selected everything.'], [/^(?:cmd|ctrl)\+z$/i, 'Pressed Undo.'], [/^volumeup$/i, 'Turned the volume up.'], [/^volumedown$/i, 'Turned the volume down.'], [/^mute$/i, 'Pressed the mute key.'], [/^(?:playpause|nexttrack|prevtrack)$/i, 'Pressed the player’s key.'], [/^brightnessup$/i, 'Made the screen brighter.'], [/^brightnessdown$/i, 'Made the screen dimmer.']];
const quietName = /^(?:copy|copied|mute|unmute|volume|sound|louder|quieter|brightness|save|download|bookmark|refresh|reload|print|undo|redo)\b/i;
/** Keys that always show something when they work. */
const loudKey = /^(?:(?:cmd|ctrl)\+(?:shift\+)?[tnwlfop]|enter|return)$/i;

/** What was done, in plain words and nothing more. */
function did(t: Touch): string {
  const it = t.label ? `“${clip(t.label)}”` : 'that spot';
  switch (t.do) {
    case 'click': return `pressed ${it}`; case 'double_click': return `double-clicked ${it}`; case 'right_click': return `right-clicked ${it}`; case 'drag': return t.label ? `dragged ${it}` : 'dragged it';
    case 'type': return `typed “${clip(t.text ?? '', 60)}”${t.enter ? ' and pressed Return' : ''}`; case 'fill': return `filled in ${it}`; case 'cells': return `wrote “${clip(t.text ?? '', 60)}” in the sheet`;
    case 'key': return `pressed ${t.keys}`; case 'scroll': return 'scrolled'; case 'open_app': return `opened ${t.opened || t.label || 'it'}`; case 'open_url': return 'opened the address'; default: return 'waited';
  }
}
const sentence = (list: Touch[]) => { const s = [...new Set(list.slice(-3).map(did))].join(', then '); return `**${s[0]!.toUpperCase()}${s.slice(1)}.**`; };

/** Compares before and after, and says what can be said for certain. `start` is the screen when the task began. */
export function judge(task: string, o: { start: Look; before: Look; now: Look; trail: Touch[]; restless?: Set<string> }): Verdict {
  const { start, before, now } = o, acts = o.trail.filter((t) => !/^wait/.test(t.do)), last = acts.at(-1);
  const yes = (reply: string): Verdict => ({ state: 'proven', reply, why: '' }), maybe = (reply: string, final = false): Verdict => ({ state: 'plausible', reply, why: '', final });
  if (!last) return { state: 'nothing', reply: '**That didn’t work.** Nothing was changed.', why: 'Nothing was done.' };
  const no = (but: string, state: 'nothing' | 'wrong' = 'nothing', what = last): Verdict => ({ state, reply: `**That didn’t work.** I ${did(what)}, but ${but}.`, why: `You ${did(what)}, but ${but}.` });
  const lastWrite = acts.findLastIndex((t) => t.do === 'type' || t.do === 'fill' || t.do === 'cells'), wrote = acts.filter((t) => t.do === 'type' || t.do === 'fill' || t.do === 'cells');
  const gone = wrote.length > 0 && (acts[lastWrite]!.enter || acts.slice(lastWrite + 1).some((t) => /click$/.test(t.do) || t.do === 'open_app' || t.do === 'open_url' || t.do === 'key' && /enter|return/i.test(t.keys ?? '')));
  // A form that was sent off has to change somewhere else than in the fields he wrote in.
  const own = wrote.filter((t) => gone && t.rect).map((t) => `${t.role}|${t.rect}`);
  const diff = changes(before, now, own.length ? new Set([...o.restless ?? [], ...own]) : o.restless), any = diff.came.length + diff.went.length > 0 || retitled(before, now), blind = ![...before.elements, ...now.elements].some((e) => e.name || e.value), is = `“${clip(title(now), 90)}” is open`;
  const guard = acts.some((t) => ['send', 'delete', 'pay', 'install'].includes(guardFor({ do: t.do, text: t.text, keys: t.keys, enter: t.enter }, { app: before.app, window: before.window, element: t.label || t.role ? { role: t.role ?? 'other', name: t.label ?? '' } : undefined, drafting: acts.some((x) => x.do === 'type' || x.do === 'fill') }) ?? ''));
  // What may have been sent, bought or deleted is not tried a second time.
  if (guard) return any ? yes(sentence(acts)) : { ...maybe(`${sentence(acts)} I can’t see on the screen whether it went through, so please check.`), once: true };

  if (full(task)) {
    if (leaves(task)) return !leaveButton(now) && (leaveButton(before) || covers(before) && !covers(now) || !bar(before) && bar(now)) ? yes('**Out of full screen.**') : blind ? maybe(`${sentence(acts)} I can’t see from here whether it worked.`, true) : no(any ? 'it is still in full screen' : 'nothing changed');
    if (leaveButton(now) || covers(now) && !covers(before) || before.app === now.app && bar(before) && !bar(now) || grown(before, now) > 0.06) return yes('**It’s in full screen.**');
    return blind ? maybe(`${sentence(acts)} I can’t see from here whether it worked.`, true) : no(any ? 'it isn’t in full screen' : 'nothing changed', any ? 'wrong' : 'nothing');
  }

  const want = about(task), byName = opens(task) && want.length > 0 && !want.every((w) => parts.test(w));
  // Every field that was written, unless a later step sent the form off.
  if (wrote.length && !gone) {
    const seen: string[] = []; let unsure = false, other = '';
    for (const t of wrote) {
      if (t.do === 'cells') { seen.push('the sheet'); continue; }   // read back while it was written
      const e = after(t, now) ?? (t.role ? undefined : now.elements.find((x) => x.focused && fields.has(x.role))), text = t.text ?? '';
      if (t.do === 'fill' && ['checkbox', 'radio', 'popup', 'slider'].includes(t.role ?? '')) { seen.push(t.label || 'the choice'); continue; }   // checked by the step itself
      if (e && holds(e.value, text)) { seen.push(e.name || t.label || ''); continue; }
      if (now.elements.some((x) => (x.focused || x.role === 'text') && holds(`${x.name} ${x.value}`, text) && words(text).length)) { seen.push(t.label ?? ''); continue; }
      const was = before.elements.find((x) => x.id === t.id)?.value ?? '';
      if (e?.value.trim() && e.value !== was) { other = `**“${clip(e.name || t.label || 'The field')}” now says “${clip(e.value)}”.**`; continue; }
      if (e?.role === 'textfield') return no(e.value.trim() ? `“${clip(e.name || 'the field')}” still says “${clip(e.value)}”` : `“${clip(e.name || 'the field')}” is still empty`, 'nothing', t);
      unsure = true;
    }
    const one = wrote.length === 1 ? wrote[0]! : null;
    if (unsure) return maybe(`${sentence(wrote)} I can’t read it back from here, so please check.`, blind);
    if (other) return maybe(wrote.length === 1 ? other : `**Filled in ${wrote.length} fields.** ${other.replace(/\*\*/g, '')}`);
    if (one) { const e = after(one, now); return yes(one.do === 'cells' || !e?.name ? `**Wrote “${clip(one.text ?? '', 60)}” in ${clip(now.app)}.**` : `**“${clip(e.name)}” now says “${clip(e.value || one.text || '')}”.**`); }
    return yes(`**Filled in ${seen.length} fields.** ${[...new Set(seen.filter(Boolean))].slice(0, 6).map((x) => clip(x, 30)).join(', ')}`.trim());
  }

  if (last.do === 'open_app') {
    const name = last.opened || last.label || '', here = `${now.app} ${title(now)}`, app = now.app.replace(/\u200e/g, '');
    if (shared(words(name), here) > 0 || shared(words(last.label ?? ''), here) > 0) return yes(`**${shared(words(last.label ?? name), app) > 0 || !title(now) ? clip(app) : `“${clip(title(now))}”`} is open.**`);
    return before.app !== now.app ? maybe(`**${clip(app)} is in front now.**`) : no(`${clip(app) || 'nothing'} is still in front`);
  }
  if (last.do === 'open_url') {
    if (/\b(?:can['’]t (?:be reached|open|connect)|cannot (?:open|connect)|not found|404|no internet|failed to open|problem loading)\b/i.test(title(now))) return no(`the page says “${clip(title(now))}”`, 'wrong');
    const site = words((last.text ?? '').replace(/^\w+:\/\//, '').replace(/[?#].*$/, '')).filter((w) => !/^(?:www|com|org|net|in|co|html?)$/.test(w)), found = title(now) && (shared(want, title(now)) > 0 || shared(site, title(now)) > 0);
    if (found && (any || /^(?:open|go|visit|show|take)/.test(core(task)))) return yes(`**${is}.**`);
    return any ? maybe(title(now) ? `**${is}.**` : `**${clip(now.app)} is open.**`) : no('no page opened');
  }

  if (blind) return maybe(`${sentence(acts)} I can’t see from here whether it worked.`, true);
  const fits = Math.max(...acts.map((t) => shared(want, t.label ?? '')), 0);
  if (byName) {
    if (retitled(start, now) && title(now) && shared(want, `${title(now)} ${now.app}`) > (want.length > 3 ? 0.3 : 0)) return yes(`**${is}.**`);
    // On its page already: "play Avengers" is the play button then.
    if (shared(want, title(before)) > 0 && any && /^(?:play|pause|resume|replay|watch)\b/i.test(last.label ?? last.keys ?? '')) return yes(sentence(acts));
    const page = shared(want, now.elements.map((e) => e.name).join(' '));
    if (retitled(before, now)) return fits > 0 || page === 1 || !readable(title(now)) ? maybe(title(now) ? `**${is}.**` : sentence(acts), fits > 0 && !!title(now)) : no(`“${clip(title(now) || now.app)}” opened`, 'wrong');
    if (fits > 0 && (diff.turned || diff.came.some((e) => e.role !== 'text' && e.name))) return maybe(sentence(acts));
    if (page === 1 && shared(want, before.elements.map((e) => e.name).join(' ')) < 1) return maybe(sentence(acts));
    return no(any && !fits ? `that didn’t open “${clip(want.join(' '))}”` : 'nothing changed', any && !fits ? 'wrong' : 'nothing');
  }
  if (last.role === 'checkbox' || last.role === 'radio') {
    const e = after(last, now), was = before.elements.find((x) => x.id === last.id);
    if (e && was && /click$/.test(last.do)) return e.value !== was.value ? yes(`**“${clip(e.name || last.label || 'It')}” is ${e.value === 'on' ? 'on' : e.value === 'off' || !e.value ? 'off' : clip(e.value)}.**`) : no('it didn’t change');
  }
  if (retitled(before, now) && title(now)) return yes(gone || !opens(task) ? `${sentence(acts)} ${is[0]!.toUpperCase()}${is.slice(1)} now.` : `**${is}.**`);
  if (any) return yes(sentence(acts));
  // These work without anything to see.
  const key = last.do === 'key' ? quietKeys.find(([k]) => k.test(last.keys ?? ''))?.[1] : undefined;
  if (key) return maybe(`**${key}**`, true);
  if (last.do === 'scroll' || last.do === 'drag' || last.do === 'key' && !loudKey.test(last.keys ?? '') || /click$/.test(last.do) && quietName.test(last.label ?? '')) return maybe(sentence(acts), true);
  return no('nothing changed');
}

/** The same control on the new screen: by its number, its place, or its name. */
function after(t: Touch, now: Look): ScreenElement | undefined {
  if (t.role === undefined) return undefined; const kind = now.elements.filter((e) => e.role === t.role);
  return kind.find((e) => e.id === t.id) ?? kind.find((e) => t.rect && String(e.rect) === String(t.rect)) ?? (t.label ? kind.find((e) => e.name === t.label) : undefined);
}

/** What the model is told when its step did nothing or the wrong thing. */
export const tryAgain = (why: string, now: Look, task: string) => `${why} The task is not done.${now.app ? ` In front now: ${now.app}${now.window ? `, “${clip(title(now), 80)}”` : ''}.` : ''} They asked: "${task.replace(/\n\n\([\s\S]*$/, '').slice(0, 200)}". Choose another control from the newest list, or search for it. Don't do the same step again.`;

const started: Record<string, string> = { opened: 'Opening', played: 'Playing', entered: 'Entering', pressed: 'Pressing', clicked: 'Clicking', typed: 'Typing', wrote: 'Writing', filled: 'Filling', searched: 'Searching', added: 'Adding', turned: 'Turning', made: 'Making', created: 'Creating', set: 'Setting', closed: 'Closing', changed: 'Changing', switched: 'Switching', went: 'Going', selected: 'Selecting', sent: 'Sending', updated: 'Updating', started: 'Starting', saved: 'Saving', removed: 'Removing', deleted: 'Deleting', copied: 'Copying', muted: 'Muting', paused: 'Pausing', scrolled: 'Scrolling' };
/** "Opened the trailer", said before anything opened, is shown as "Opening the trailer". */
export const underway = (say: string) => say.replace(/^(?:(?:i(?:['’]ve| have)?|successfully) )*(\p{L}+)/iu, (all, w: string) => started[w.toLowerCase()] ?? all);
