import { amount, cartTotal, choose, oneItemTask, searchFor, tilesOn, type Basket, type Filled, type Item, type Line, type Tile } from './basket.ts';
import { checkShowing } from './human.ts';
import { inCart, onBadge, onPage } from './shops.ts';
import type { ScreenElement, Snapshot } from './types.ts';

/**
 * A list into a cart, one thing after the other: search it in the shop, pick the product, press Add, see that it went
 * in, set the amount. The hands are given from outside, so this runs the same against a real browser and a pretend one.
 * It never opens a checkout, never orders and never pays: the cart is where it ends.
 */
export interface Hands {
  /** The page in front, touching nothing. */ look(): Promise<Snapshot>;
  open(url: string): Promise<void>;
  click(e: ScreenElement): Promise<void>;
  /** Types into the shop's own search box and presses Return. Without it, a shop with no known address for its search goes to the model. */ search?(box: ScreenElement, text: string): Promise<void>;
  scroll(e: ScreenElement, dy: number): Promise<void>;
  status(text: string): void; stopped(): boolean; sleep(ms: number): Promise<void>; now?(): number;
  /** The page belongs to this shop, in a browser he may look at. */ safe(shot: Snapshot): boolean;
  /** A check that a person is there, or a sign-in: theirs. The page once it is done, null when it is not. */ theirs(first: Snapshot, why: 'check' | 'signin'): Promise<Snapshot | null>;
  /** One thing for a model, when the page cannot be read by rule. What it answered, null when there is none or it failed. */ model?(task: string): Promise<string | null>;
}
type Wall = 'check' | 'signin' | 'stopped';

/** A page that wants the person first: a sign-in, or where to deliver. Their password and their address are theirs. */
export function signInWall(shot: Pick<Snapshot, 'window' | 'elements'>): boolean {
  const all = onPage(shot.elements), has = (r: RegExp) => all.some((e) => e.name.length < 90 && r.test(e.name.trim()));
  if (all.some((e) => e.role === 'password')) return true;
  if (/^(?:sign|log)[- ]?in\b|\b(?:sign|log)[- ]?in (?:to|or)\b|^create (?:an |your )?account\b/i.test(shot.window.trim()) && all.length < 120) return true;
  const ways = all.filter((e) => /^(?:button|link)$/.test(e.role) && /^(?:continue|sign in|log in|sign up) with (?:google|apple|facebook|email|phone)\b/i.test(e.name.trim())).length;
  return ways >= 2 || has(/^(?:log in or sign up|sign in or create (?:an )?account|sign in to continue|log in to continue|enter your (?:delivery )?address|enter (?:your )?zip ?code|where should we deliver|add (?:a |your )?delivery address to (?:continue|see))\W*$/i);
}
const noResults = (shot: Snapshot) => onPage(shot.elements).some((e) => e.name.length < 160 && /\b(?:no results (?:found|for)|0 results|we couldn['’]t find (?:any|a match|results)|didn['’]t (?:find|match) any|nothing matched|no (?:items|products|matches) found|sorry, (?:we|no) .{0,40}(?:results|matches))\b/i.test(e.name));
const count = (shot: Snapshot): number | null => onBadge(shot.elements) ?? inCart(shot.elements);
const near = (a: ScreenElement['rect'], b: ScreenElement['rect'], far: number) => Math.abs(a[0] + a[2] / 2 - b[0] - b[2] / 2) <= far && Math.abs(a[1] + a[3] / 2 - b[1] - b[3] / 2) <= far;
const firstWords = (title: string) => title.toLowerCase().split(/\s+/).slice(0, 2).join(' ');
const plus = /^(?:increment|increase|add (?:one|1|another)(?: more)?|plus|\+)\b|\bincrease (?:the )?quantity\b/i, stepper = /^(?:increment|increase|decrement|decrease|remove|subtract|minus|plus)\b|\bquantity\b|\b\d+ in (?:your )?cart\b|^(?:−|-|\+)$/i;
/** The plus and minus that take the place of Add once the thing is in the cart. */
const steppers = (shot: Snapshot, tile: Tile<ScreenElement>, which: RegExp) => onPage(shot.elements).filter((e) => e.role === 'button' && e.enabled !== false && which.test(e.name.trim()) && !/^add\b(?! (?:one|1|another))/i.test(e.name.trim()) && (near(e.rect, tile.add.rect, 150) || tile.title.length > 3 && e.name.toLowerCase().includes(firstWords(tile.title)))).sort((a, b) => Math.abs(a.rect[0] - tile.add.rect[0]) + Math.abs(a.rect[1] - tile.add.rect[1]) - Math.abs(b.rect[0] - tile.add.rect[0]) - Math.abs(b.rect[1] - tile.add.rect[1]));
/** How many of it the page says are in the cart, beside its plus and minus. */
function shownAmount(shot: Snapshot, tile: Tile<ScreenElement>): number | null {
  for (const e of onPage(shot.elements)) { if (!near(e.rect, tile.add.rect, 150)) continue; const m = /^(\d{1,2})(?: ?(?:ct|lbs?|in cart|item|items|each))?$/i.exec(e.name.trim()) ?? /^(\d{1,2})$/.exec((e.value ?? '').trim()) ?? /\bquantity:? (\d{1,2})\b|\b(\d{1,2}) in (?:your )?cart\b/i.exec(e.name); if (m) return Number(m.slice(1).find(Boolean)); }
  return null;
}
/** A window that wants a size, a flavor or a side chosen before anything is added. */
const asksChoice = (shot: Snapshot) => { const all = onPage(shot.elements); return all.filter((e) => e.name.length < 60 && /^(?:required|choose (?:a|an|your|one)\b.*|select (?:a|an|your|one)\b.*|pick (?:a|an|your|one)\b.*|select (?:size|option|flavor|flavour|weight))\W*$/i.test(e.name.trim())).length > 0; };
const short = (t: string) => t.replace(/\s+/g, ' ').replace(/\*\*/g, '').trim().split(/(?<=[.!?])\s/)[0]!.slice(0, 140);

export async function fill(b: Basket, h: Hands): Promise<Filled> {
  const now = h.now ?? Date.now, { site, store, items } = b, lines: Line[] = [], n = items.length; let end: Filled['end'] = 'done', seenSite = false;
  /** Whatever stands in the way and is theirs is handed over. The page after it, or why he stops. */
  const past = async (first: Snapshot): Promise<Snapshot | Wall> => {
    let shot = first;
    for (let k = 0; k < 4; k++) {
      const why = checkShowing(shot) ? 'check' : signInWall(shot) ? 'signin' : null; if (!why) return shot;
      const after = await h.theirs(shot, why); if (!after) return h.stopped() ? 'stopped' : why; shot = after;
    }
    return shot;
  };
  /** Looks until the shop is in front, for a few seconds. Null when it never is. */
  const see = async (ms: number): Promise<Snapshot | Wall | null> => { for (const until = now() + ms; now() < until && !h.stopped();) { await h.sleep(250); const shot = await h.look(); if (checkShowing(shot) || h.safe(shot)) { seenSite = true; return past(shot); } } return h.stopped() ? 'stopped' : null; };
  const byModel = async (item: Item, before: number | null, why: string): Promise<Line> => {
    if (!h.model) return { item, how: why ? 'unsure' : 'missing', ...(why && { say: why }) };
    h.status(`Adding ${searchFor(item)} step by step`);
    const said = await h.model(oneItemTask(b, item)); if (h.stopped()) return { item, how: 'stopped' };
    const shot = await h.look().catch(() => null), after = shot && h.safe(shot) ? count(shot) : null;
    // Only the cart's own number makes it certain. What a model says it did is passed on as that, and no more.
    if (before !== null && after !== null && after > before) return { item, how: 'model', ...(said && { say: `it reported: ${short(said)}` }) };
    return { item, how: 'unsure', say: said ? `I tried step by step and could not see the cart change. It reported: ${short(said)}` : 'I tried step by step and it did not work' };
  };
  const stop = (from: number, why: Filled['end']) => { end = why; for (const item of items.slice(from)) lines.push({ item, how: 'stopped' }); };

  if (site.kind === 'food' || !site.search && !h.search) {
    // A restaurant's dish has choices before it goes in, and every menu is laid out its own way: one dish at a time, by looking.
    h.status(`Opening ${site.name}`); await h.open(site.search && store ? site.search(store) : site.home);
    const first = await see(12_000); if (first === null) { stop(0, 'closed'); return { lines, end }; } if (typeof first === 'string') { stop(0, first); return { lines, end }; }
    for (let k = 0; k < n; k++) {
      if (h.stopped()) { stop(k, 'stopped'); break; }
      const shot = await h.look().catch(() => null), clear = shot ? await past(shot) : null; if (typeof clear === 'string') { stop(k, clear); break; }
      const line = await byModel(items[k]!, clear && h.safe(clear) ? count(clear) : null, 'I can’t read this menu by myself'); if (line.how === 'stopped') { stop(k, 'stopped'); break; } lines.push(line);
    }
    return { lines, end };
  }

  const retried = new Set<number>();
  for (let k = 0; k < n; k++) {
    const item = items[k]!, what = searchFor(item); if (h.stopped()) { stop(k, 'stopped'); break; }
    h.status(`${n > 1 ? `${k + 1} of ${n}: ` : ''}Finding ${what}${k === 0 ? ` on ${site.name}` : ''}`);
    let shot: Snapshot | null = null, wall: Wall | null = null;
    if (site.search) await h.open(site.search(what, store));
    else {
      // No address for its search is known, so the words go into the shop's own search box.
      if (k === 0) await h.open(site.home);
      const front = await see(12_000); if (front === null) { stop(k, 'closed'); break; } if (typeof front === 'string') { stop(k, front); break; }
      const box = onPage(front.elements).filter((e) => /^(?:textfield|searchfield|combobox|search)$/.test(e.role) && /\bsearch\b/i.test(`${e.name} ${e.value}`)).sort((p, r) => p.rect[1] - r.rect[1])[0];
      if (!box) { const line = await byModel(item, count(front), 'I can’t find the search box there'); if (line.how === 'stopped') { stop(k, 'stopped'); break; } lines.push(line); continue; }
      await h.search!(box, what);
    }
    // The results, once they stand still.
    let tiles: Tile<ScreenElement>[] = [], had = -1, none = false;
    for (let until = now() + 12_000; now() < until && !h.stopped();) {
      await h.sleep(300); const look = await h.look(); if (!checkShowing(look) && !h.safe(look)) continue; seenSite = true;
      const clear = await past(look); if (typeof clear === 'string') { wall = clear; break; }
      if (clear !== look) { until = now() + 12_000; had = -1; continue; }
      shot = clear; if (noResults(shot)) { none = true; break; }
      tiles = tilesOn(onPage(shot.elements)); if (tiles.length && tiles.length === had) break; had = tiles.length;
    }
    if (wall) { stop(k, wall); break; } if (h.stopped()) { stop(k, 'stopped'); break; }
    if (!shot) { if (!seenSite) { stop(k, 'closed'); break; } lines.push({ item, how: 'unsure', say: `${site.name} did not show its results` }); continue; }
    let pick = none ? null : choose(item, tiles, store);
    // What fits may stand further down.
    if (!pick && !none && tiles.length) { await h.scroll(tiles.at(-1)!.add, 12); await h.sleep(500); const more = await h.look(); if (h.safe(more)) { shot = more; tiles = tilesOn(onPage(more.elements)); pick = choose(item, tiles, store); } }
    const before = count(shot);
    if (!pick || !pick.sure) {
      if (none || !tiles.length && !h.model) { lines.push({ item, how: none ? 'missing' : 'unsure', ...(!none && { say: `I could not read the products on ${site.name}` }) }); continue; }
      const line = pick && !h.model ? { item, how: 'unsure' as const, say: `the closest I saw was “${pick.tile.title.slice(0, 60)}”, and I did not add it` } : !pick && tiles.length && !h.model ? { item, how: 'missing' as const } : await byModel(item, before, pick ? `the closest I saw was “${pick.tile.title.slice(0, 60)}”` : '');
      if (line.how === 'stopped') { stop(k, 'stopped'); break; } lines.push(line); continue;
    }
    const tile = pick.tile, title = tile.title; h.status(`Adding ${title.slice(0, 40)}`);
    await h.click(tile.add);
    // It went in when the cart counts one more, or when Add has turned into plus and minus.
    let went = false, choice = false, again = false, after: Snapshot = shot;
    for (const until = now() + 6000; !went && !choice && now() < until && !h.stopped();) {
      await h.sleep(300); const look = await h.look(); if (!checkShowing(look) && !h.safe(look)) continue;
      const clear = await past(look); if (typeof clear === 'string') { wall = clear; break; }
      after = clear; const has = count(clear);
      went = before !== null && has !== null && has > before || steppers(clear, tile, stepper).length > 0 || onPage(clear.elements).some((e) => e.name.length < 80 && /\b(?:added to|now in) (?:your |the )?(?:shopping )?(?:cart|basket|bag|order)\b/i.test(e.name));
      // After a sign-in the page is another one. Whether it went in is told by the cart alone.
      if (clear !== look && !went) { again = before !== null && has !== null && has <= before && !retried.has(k); break; }
      choice = !went && asksChoice(clear);
    }
    if (again && !wall && !h.stopped()) { retried.add(k); k--; continue; }
    if (wall) { lines.push({ item, how: 'unsure', title, say: `I pressed Add for “${title.slice(0, 60)}” before ${wall === 'check' ? 'the check came up' : wall === 'signin' ? 'the sign-in came up' : 'you stopped me'}, so look whether it is in the cart` }); stop(k + 1, wall); break; }
    if (h.stopped()) { lines.push({ item, how: 'unsure', title, say: `I had pressed Add for “${title.slice(0, 60)}”, so look whether it is in the cart` }); stop(k + 1, 'stopped'); break; }
    if (!went) { lines.push({ item, how: 'unsure', title, say: choice ? `“${title.slice(0, 60)}” asks for a choice first, and it is open for you` : `I pressed Add for “${title.slice(0, 60)}”, but I can’t see that it went in` }); continue; }
    // The amount: the plus button, as often as it takes.
    let times = 1, say = pick.say;
    for (; times < pick.times && !h.stopped(); times++) {
      const more = steppers(after, tile, plus)[0]; if (!more) break;
      await h.click(more); await h.sleep(450); const look = await h.look(); if (h.safe(look)) after = look;
    }
    const shown = shownAmount(after, tile);
    if (shown !== null && pick.times > 1) { if (shown !== pick.times && !/sold by weight/.test(say)) say = `${say} The page shows ${shown} of it, so set it to ${pick.times} yourself.`.trim(); times = shown; }
    else if (times < pick.times) say = `${say} I could add only ${times === 1 ? 'one' : times}, so set it to ${amount(item) || pick.times} yourself.`.trim();
    else if (pick.times > 1) say = `${say} I pressed plus ${pick.times - 1 === 1 ? 'once' : `${pick.times - 1} times`}, so check the amount.`.trim();
    lines.push({ item, how: 'added', title, ...(tile.price && { price: tile.price }), times, ...(say && { say }) });
  }
  // The cart's own sum, when the page in front shows it. The cart is opened only where its address is known: nothing is pressed for it.
  let total: string | undefined;
  if (end === 'done' && !h.stopped() && lines.some((l) => l.how === 'added' || l.how === 'model')) {
    const read = async () => { const shot = await h.look().catch(() => null); return shot && h.safe(shot) ? cartTotal(onPage(shot.elements)) : null; };
    total = await read() ?? undefined;
    if (!total && site.cart) { h.status('Opening the cart'); await h.open(site.cart); for (const until = now() + 5000; !total && now() < until && !h.stopped();) { await h.sleep(400); total = await read() ?? undefined; } }
  }
  return { lines, end, ...(total && { total }) };
}
