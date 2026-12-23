import type { ScreenElement, Snapshot } from './types.ts';
import { distance, sound } from './words.ts';

/** The website someone is looking at. A search belongs there, not on the web, and one more look at it needs no new tab. */
export type Site = 'youtube' | 'amazon' | 'amazon.in' | 'flipkart' | 'ebay' | 'walmart' | 'wikipedia' | 'reddit' | 'linkedin' | 'netflix' | 'web' | 'new tab';

export const browsers = /^(safari|google chrome|brave browser|brave|firefox|mozilla firefox|microsoft edge|edge|chrome|arc|opera|vivaldi|chromium|duckduckgo)$/i;
// Browsers put their own name, and sometimes a profile, after the page's title.
const ends = '(?=\\s*$|\\s+[-–—|]\\s)';
const titles: [Site, RegExp][] = [
  ['youtube', new RegExp(`^(?:\\(\\d+\\+?\\) )?(?:.* - )?YouTube${ends}`)], ['amazon.in', /^(?:.*\s)?Amazon\.in\b/], ['amazon', /^(?:.*\s)?Amazon\.com\b/],
  ['flipkart', /\bFlipkart(?:\.com)?\b/], ['ebay', new RegExp(`(?:^|\\| )eBay${ends}`)], ['walmart', new RegExp(`(?:^|[-|] )Walmart\\.com${ends}`)], ['wikipedia', new RegExp(`(?:^| [-–—] )Wikipedia${ends}`)],
  ['reddit', /^Reddit - | : r\/\w+/], ['linkedin', new RegExp(`(?:^|\\| )LinkedIn${ends}`)], ['netflix', new RegExp(`(?:^|- )Netflix${ends}`)],
  ['web', new RegExp(`- (?:Google|Brave) Search${ends}`)], ['new tab', new RegExp(`^(?:New Tab|Start Page|Google)${ends}`)],
];
export function siteInFront(shot: Pick<Snapshot, 'app' | 'window'>): Site | null {
  return browsers.test(shot.app.trim()) ? titles.find(([, t]) => t.test(shot.window.trim()))?.[0] ?? null : null;
}

/** Whether this address can take the place of the page in front, the way a person would go on in the same tab. */
export function sameTab(site: Site | null, url: string): boolean {
  if (!site) return false;
  if (site === 'new tab') return /^https?:/i.test(url);
  if (site === 'web') return /^https:\/\/(?:www\.google\.com|search\.brave\.com)\/search\?/i.test(url);
  // Not a basket or a half-written post: only from one page of the site to another place people look around in.
  if (site !== 'youtube' && site !== 'wikipedia' && site !== 'netflix') return false;
  try { return new RegExp(`(^|\\.)${site}\\.(com|org)$`).test(new URL(url).hostname) && !/^studio\./.test(new URL(url).hostname); } catch { return false; }
}

const pointing = /^(?:it|this|that|these|those|them|one|something|anything|more|another)\b|^(?:the |my |a )?(?:first|second|third|fourth|fifth|last|next|previous|other|same)\b|^(?:the |this |that |my )?(?:video|videos|song|music|channel|playlist)$/i;
const elsewhere = / (?:on|in|from) (?:spotify|netflix|apple music|music|amazon music|prime(?: video)?|soundcloud|vlc|hotstar|jio\w*|my \w+)$/i;
const more = /\b(?:and|then) (?:then |also )?(?:like|subscribe|pause|stop|play|open|send|share|add|download|write|save|comment|tell|click|press|turn|make)\b/i;
const tidy = (s: string) => s.trim().replace(/[.!?…]+$/, '').replace(/^(?:(?:hey|hi|ok|okay|asku|also|then|and|now|please|can you|could you|will you|would you|just|i want you to|i want to)[, ]+)+/i, '').replace(/[, ]+(?:please|now|for me)$/i, '').trim();

/** "Search for lamps" while Amazon is in front. Null when they named another place, or when it points at something they see. */
export function searchHere(words: string, site: Site | null): string | null {
  if (!site || site === 'new tab') return null;
  const m = /^(?:search for|search|look up|look for) (.+)$/i.exec(tidy(words)), what = m?.[1]!.trim();
  return what && !pointing.test(what) && !more.test(what) && !/ (?:on|in|from|inside) \S+(?: \S+)?$/i.test(what) ? what : null;
}

export interface Lead { url: string; what: string; note: string; say: string; /** Set when it is a name, and what to try when nothing by that name is there. */ shorter?: Lead[] }
/**
 * Asking for a channel or a video takes a search and then a choice. The search needs no thought, so it is on the screen
 * before the model starts, and what is left for the model is to pick the right one.
 */
export function lead(words: string, site: Site | null): Lead | null {
  const said = tidy(words), named = /\byou ?tube\b/i.test(said);
  if (!named && site !== 'youtube') return null;
  const s = said.replace(/ (?:on|in|from) you ?tube$/i, ''), q = encodeURIComponent;
  const channel = /^(?:open|go to|show me|show|find|search for|search|visit|take me to|look for) (?:up )?(?:the )?(.+?)(?:['’]s?)? (?:you ?tube )?channel$/i.exec(s) ?? /^(?:open|go to|show me|show|find|search for|search|visit|look for) (?:the |a )?(?:you ?tube )?channel (?:of |by |called |named )?(.+)$/i.exec(s);
  let what = channel?.[1]!.trim() ?? '';
  if (channel && what && !/^(?:my|your|his|her|their|our|a|the)$/i.test(what) && !/^(?:my|this|that)\b/i.test(what) && !pointing.test(what) && !more.test(what) && !/\byou ?tube\b/i.test(what)) {
    const w = what.split(/\s+/), fewer = w.length > 2 ? [w.slice(0, -1), [w[0]!, w.at(-1)!], w.slice(1)].map((x) => x.join(' ')) : [];
    return { ...channels(what, what), shorter: [...new Set(fewer)].map((x) => ({ ...channels(x, what), shorter: [] })) };
  }
  const video = /^(?:play|watch|put on) (.+)$/i.exec(s); what = video?.[1]!.trim() ?? '';
  if (video && what && !elsewhere.test(what) && !pointing.test(what) && !more.test(what) && !/\byou ?tube\b/i.test(what)) return {
    url: `https://www.youtube.com/results?search_query=${q(what)}`, what, say: 'Searching YouTube',
    note: `\n\n(YouTube is already open and shows the videos found for "${what}". Play the first one that fits, not an ad: click its title. Stay on YouTube.)`,
  };
  return null;
}

const channels = (search: string, asked: string): Lead => ({
  url: `https://www.youtube.com/results?search_query=${encodeURIComponent(search)}&sp=EgIQAg%253D%253D`, what: search, say: 'Searching YouTube',
  note: `\n\n(YouTube is already open and shows the channels found for "${search}". Open the one they mean by "${asked}": click its name. A spoken name can be spelled another way, so take the closest one. Never open a channel with a different name: if none is close, say it isn't there and ask for its handle. Stay on YouTube.)`,
});
const letters = (t: string) => t.toLowerCase().normalize('NFKD').match(/[\p{L}\p{N}]+/gu) ?? [];
const sameWord = (a: string, b: string) => a === b || (a.length > 3 && b.length > 3 && (sound(a) === sound(b) || distance(a, b) <= Math.floor(Math.max(a.length, b.length) / 3)));
/** Whether something on the page goes by this name, however it is spelled. */
export function listed(name: string, elements: Pick<ScreenElement, 'role' | 'name'>[]): boolean {
  const want = letters(name);
  return elements.some((e) => e.role === 'link' && !/^(?:search instead|showing results|did you mean)/i.test(e.name) && want.every((w) => letters(e.name).slice(0, 12).some((x) => sameWord(w, x))));
}
