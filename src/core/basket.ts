import { known, price } from './shops.ts';
import { storeNamed, type Store } from './stores.ts';
import type { ScreenElement } from './types.ts';

/**
 * A shopping list said out loud, and the way into a cart: "open Instacart and add these from Costco: one pound of grapes,
 * air chilled chicken, bananas, two gallons of milk". This file reads the sentence, reads a page of results, picks the
 * product and words the report. What is pressed, and in which order, is in basketflow.ts. Nothing here ever checks out.
 */
export interface Item { /** The thing without its amount and its qualifiers: "chicken". */ name: string; quantity?: number; /** lb, oz, kg, g, gal, qt, pt, l, ml, dozen, or a container such as pack. */ unit?: string; /** "air chilled", "organic", "large". */ note?: string; /** As they said it. */ said: string }
/** A place with a cart. `grocery` and `shop` show products with a button to add them. `food` is restaurants, where a dish has choices first. */
export interface Shelf extends Store { id: string; kind: 'grocery' | 'food' | 'shop'; home: string; /** The search for a thing, inside one of its stores when it has them. */ search?: (what: string, store?: string) => string }
export interface Basket { site: Shelf; /** The store or restaurant inside it: Costco on Instacart, Chipotle on DoorDash. */ store?: string; items: Item[]; /** The list is still to come: "add these to my Instacart cart". */ open: boolean }

const q = encodeURIComponent, slug = (s: string) => s.toLowerCase().replace(/['’.]/g, '').replace(/&/g, ' ').replace(/\band\b/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** Stores on Instacart whose address is not simply their name. */
const instaStores: Record<string, string> = { 'sams-club': 'sams-club', sams: 'sams-club', bjs: 'bjs-wholesale-club', 'bjs-wholesale': 'bjs-wholesale-club', 'stop-shop': 'stop-shop', 'total-wine': 'total-wine-more', 'whole-foods': 'whole-foods', 'the-fresh-market': 'the-fresh-market', 'fresh-market': 'the-fresh-market', 'smart-final': 'smart-final', 'restaurant-depot': 'restaurant-depot', 'costco-business': 'costco-business-center' };
const shelf = (id: string, name: string, host: string, kind: Shelf['kind'], search?: Shelf['search'], cart?: string): Shelf => ({ id, name, host, kind, home: `https://www.${host}/`, ...(search && { search }), ...(cart && { cart }) });
/** Places Asku knows the address of. Every one of these addresses is written from memory of the site and may have changed. */
export const shelves: Record<string, Shelf> = {
  instacart: shelf('instacart', 'Instacart', 'instacart.com', 'grocery', (w, s) => { const at = s ? slug(s) : ''; return at ? `https://www.instacart.com/store/${instaStores[at] ?? at}/s?k=${q(w)}` : `https://www.instacart.com/store/s?k=${q(w)}`; }),
  doordash: shelf('doordash', 'DoorDash', 'doordash.com', 'food', (w) => `https://www.doordash.com/search/store/${q(w)}/`),
  ubereats: shelf('ubereats', 'Uber Eats', 'ubereats.com', 'food', (w) => `https://www.ubereats.com/search?q=${q(w)}`),
  grubhub: shelf('grubhub', 'Grubhub', 'grubhub.com', 'food', (w) => `https://www.grubhub.com/search?queryText=${q(w)}`),
  swiggy: shelf('swiggy', 'Swiggy', 'swiggy.com', 'food', (w) => `https://www.swiggy.com/search?query=${q(w)}`),
  zomato: shelf('zomato', 'Zomato', 'zomato.com', 'food'),
  costco: shelf('costco', 'Costco', 'costco.com', 'grocery', (w) => `https://www.costco.com/s?keyword=${q(w)}`),
  kroger: shelf('kroger', 'Kroger', 'kroger.com', 'grocery', (w) => `https://www.kroger.com/search?query=${q(w)}`, 'https://www.kroger.com/cart'),
  safeway: shelf('safeway', 'Safeway', 'safeway.com', 'grocery', (w) => `https://www.safeway.com/shop/search-results.html?q=${q(w)}`),
  bigbasket: shelf('bigbasket', 'BigBasket', 'bigbasket.com', 'grocery', (w) => `https://www.bigbasket.com/ps/?q=${q(w)}`),
  blinkit: { ...shelf('blinkit', 'Blinkit', 'blinkit.com', 'grocery', (w) => `https://blinkit.com/s/?q=${q(w)}`), home: 'https://blinkit.com/' },
  zepto: { ...shelf('zepto', 'Zepto', 'zeptonow.com', 'grocery', (w) => `https://www.zeptonow.com/search?query=${q(w)}`) },
  instamart: { ...shelf('instamart', 'Swiggy Instamart', 'swiggy.com', 'grocery', (w) => `https://www.swiggy.com/instamart/search?query=${q(w)}`), home: 'https://www.swiggy.com/instamart' },
};
const spoken: Record<string, string> = { 'insta cart': 'instacart', 'door dash': 'doordash', 'uber eats': 'ubereats', ubereats: 'ubereats', 'grub hub': 'grubhub', 'big basket': 'bigbasket', 'blink it': 'blinkit', 'swiggy instamart': 'instamart', 'wal mart': 'walmart', 'best buy': 'bestbuy', 'amazon india': 'amazon.in' };
/** The place with a cart that somebody names: one from above, or a shop Asku knows from shops.ts and stores.ts. */
export function shelfNamed(said: string): Shelf | null {
  const s = said.trim().toLowerCase().replace(/[’']s\b/g, 's').replace(/ (?:website|site|app|\.com)$/, '').replace(/\.com$/, ''), id = spoken[s] ?? s;
  if (Object.hasOwn(shelves, id)) return shelves[id]!;
  const six = (known as Record<string, Store>)[id]; if (six) return { ...six, id, kind: 'shop', home: `https://www.${six.host}/`, search: (w) => six.find! + q(w) };
  const other = storeNamed(said); if (other?.store.host) return { ...other.store, id: other.id, kind: 'shop', home: `https://www.${other.store.host}/`, ...(other.store.find && { search: (w: string) => other.store.find! + q(w) }) };
  return null;
}
const places = 'insta ?cart|door ?dash|uber ?eats|grub ?hub|swiggy instamart|instamart|swiggy|zomato|costco|kroger|safeway|big ?basket|blink ?it|zepto|amazon(?:\\.in| india)?|flipkart|e-?bay|wal ?mart|best ?buy|target|etsy|ikea|sephora|myntra|ajio|croma|meesho|nykaa';
/** Where many stores sell through one cart. A shop named beside one of these is the store inside it. */
const markets = /^(?:instacart|doordash|ubereats|grubhub|swiggy|zomato|instamart)$/;

// Amounts

const ones: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, eighteen: 18, twenty: 20, couple: 2, single: 1 };
const units: [string, RegExp][] = [
  ['lb', /^(?:lbs?|pounds?|lb\.)$/], ['oz', /^(?:oz|ounces?|oz\.)$/], ['kg', /^(?:kgs?|kilos?|kilograms?)$/], ['g', /^(?:g|gm|gms|grams?)$/], ['gal', /^(?:gal|gals|gallons?)$/], ['qt', /^(?:qts?|quarts?)$/], ['pt', /^(?:pts?|pints?)$/], ['l', /^(?:l|lit(?:er|re)s?|ltr)$/], ['ml', /^(?:ml|millilit(?:er|re)s?)$/], ['dozen', /^(?:dozens?|doz)$/],
  ['pack', /^(?:packs?|packets?|packages?|pkgs?)$/], ['bag', /^bags?$/], ['box', /^box(?:es)?$/], ['bottle', /^bottles?$/], ['can', /^cans?$/], ['jar', /^jars?$/], ['loaf', /^(?:loaf|loaves)$/], ['bunch', /^bunch(?:es)?$/], ['carton', /^cartons?$/], ['case', /^cases?$/], ['head', /^heads?$/], ['piece', /^(?:pieces?|pcs?)$/], ['tub', /^tubs?$/], ['stick', /^sticks?$/], ['slice', /^slices?$/], ['cup', /^cups?$/],
];
/** By weight or by volume, which a pack has a size in. The others are things one counts. */
export const measures = new Set(['lb', 'oz', 'kg', 'g', 'gal', 'qt', 'pt', 'l', 'ml']);
const unitOf = (w: string): string | null => units.find(([, r]) => r.test(w.toLowerCase()))?.[0] ?? null;
const numberOf = (w: string): number | null => { const t = w.toLowerCase(); if (/^\d+(?:\.\d+)?$/.test(t)) return Number(t); const f = /^(\d+)\/(\d+)$/.exec(t); if (f && Number(f[2])) return Number(f[1]) / Number(f[2]); return t === 'half' ? 0.5 : t === 'quarter' ? 0.25 : Object.hasOwn(ones, t) ? ones[t]! : null; };
/** Words about the thing that are no part of its name. */
const qualifier = /^(?:organic|air[- ]chilled|boneless|skinless|bone[- ]in|skin[- ]on|large|small|medium|extra[- ]large|jumbo|fresh|frozen|ripe|seedless|low[- ]fat|non[- ]?fat|fat[- ]free|reduced[- ]fat|skim|unsalted|salted|gluten[- ]free|sugar[- ]free|unsweetened|sweetened|free[- ]range|cage[- ]free|grass[- ]fed|pasture[- ]raised|raw|sliced|shredded|diced|chopped|lean|extra[- ]lean|decaf|lactose[- ]free|plant[- ]based|vegan|kosher|halal|spicy|mild|wild[- ]caught|farm[- ]raised|low[- ]sodium|light|diet|zero[- ]sugar|family[- ]size|king[- ]size|party[- ]size|unscented|2%|1%|two percent|one percent|thin[- ]sliced|thick[- ]cut|whole[- ]grain|whole[- ]wheat|roasted|unflavou?red|plain)$/i;
const qualifiers = /\b(?:air[- ]chilled|bone[- ]in|skin[- ]on|extra[- ]large|low[- ]fat|non[- ]fat|fat[- ]free|reduced[- ]fat|gluten[- ]free|sugar[- ]free|free[- ]range|cage[- ]free|grass[- ]fed|pasture[- ]raised|extra[- ]lean|lactose[- ]free|plant[- ]based|wild[- ]caught|farm[- ]raised|low[- ]sodium|zero[- ]sugar|family[- ]size|king[- ]size|party[- ]size|two percent|one percent|thin[- ]sliced|thick[- ]cut|whole[- ]grain|whole[- ]wheat)\b/gi;
const filler = /^(?:(?:and|also|plus|then|um+|uh+|like|maybe|oh|okay|ok|well|so|please|i (?:also )?(?:need|want)|we (?:also )?(?:need|want)|get(?: me)?|add|grab|let'?s (?:get|add)|can you (?:add|get)|i'?d like|give me|the|my|our|some more|some|any|a few|few|several|more|other things like|things like|other things|such as|stuff like) )+/i;
const nothing = /^(?:everything|etc|et cetera|and so on|so on|other things|things|stuff|items?|that|this|these|those|it|them|all|all of (?:it|them|that)|the following|the rest|more|some|please|okay|ok|yes|yeah|thanks|thank you|um+|uh+|hmm+|er|oh|well|let me see|let'?s see|things like|other things like|such as|like)$/i;

/** One thing of a list: "one pound of grapes", "2 gallons milk", "a dozen eggs", "grapes of 1 LB", "air chilled chicken", "bananas x3". */
export function readItem(text: string): Item | null {
  const said = text.trim().replace(/[.!?;:]+$/, '').replace(/\s+/g, ' ');
  let t = said.replace(/^["“”']+|["“”']+$/g, '').replace(/\u00bd/g, ' 1/2').replace(/(\d)\s*(lbs?|oz|kgs?|g|gms?|ml|l|gal|ct|pk)\b/gi, '$1 $2').replace(/\ba half\b/gi, 'half').replace(filler, '').trim();
  let quantity: number | undefined, unit: string | undefined; const notes: string[] = [];
  // "Two percent milk" is a kind of milk, and no two of anything.
  t = t.replace(/\b(two|one|2|1) ?(?:percent|%)(?= )/i, (_, k: string) => { notes.push(/^(?:two|2)$/i.test(k) ? '2%' : '1%'); return ''; }).replace(/\s+/g, ' ').trim();
  const take = (n: number | null, u: string | null) => { if (n !== null && quantity === undefined) quantity = n; if (u && !unit) unit = u; };
  // "one and a half pounds of", "two and a half", "half a kilo of", "half dozen"
  let m = /^(\S+) and (?:a )?half (\S+)(?: of)? (.+)$/i.exec(t); if (m && numberOf(m[1]!) !== null && unitOf(m[2]!)) { take(numberOf(m[1]!)! + 0.5, unitOf(m[2]!)); t = m[3]!; }
  m = quantity === undefined ? /^half (?:a |an |of a )?(\S+)(?: of)? (.+)$/i.exec(t) : null; if (m && unitOf(m[1]!)) { take(0.5, unitOf(m[1]!)); t = m[2]!; }
  // "a couple of", "x3 bananas", "3x bananas", "2 lb chicken", "a pack of", "two gallons of milk", "a dozen eggs", "three bananas"
  m = quantity === undefined ? /^(?:a )?couple(?: of)? (.+)$/i.exec(t) : null; if (m) { take(2, null); t = m[1]!; }
  m = quantity === undefined ? /^(?:x ?(\d+)|(\d+) ?x) (.+)$/i.exec(t) : null; if (m) { take(Number(m[1] ?? m[2]), null); t = m[3]!; }
  m = quantity === undefined ? /^(\S+) (\S+?)(?: of(?: the)?)? (.+)$/i.exec(t) : null;
  if (m && numberOf(m[1]!) !== null && unitOf(m[2]!) && (measures.has(unitOf(m[2]!)!) || unitOf(m[2]!) === 'dozen' || / of /i.test(t.slice(0, m[1]!.length + m[2]!.length + 5)))) { take(numberOf(m[1]!), unitOf(m[2]!)); t = m[3]!; }
  else { m = quantity === undefined ? /^(\S+) (.+)$/.exec(t) : null; const n = m ? numberOf(m[1]!) : null; if (m && n !== null && !/^(?:half|quarter)$/i.test(m[1]!) && !(/^an?$/i.test(m[1]!) && false)) { if (!/^an?$/i.test(m[1]!)) take(n, null); t = m[2]!; } }
  // After the thing: "grapes of 1 LB", "grapes, one pound", "milk two gallons", "bananas x 3", "eggs a dozen", "bananas times three"
  m = /^(.+?)(?:,| of| -|:)? (\S+) (\S+)$/i.exec(t); if (m && numberOf(m[2]!) !== null && unitOf(m[3]!) && (quantity === undefined || !unit)) { quantity = unit ? quantity : undefined; take(numberOf(m[2]!), unitOf(m[3]!)); t = m[1]!; }
  m = /^(.+?),? (?:x|times) ?(\d+|\S+)$/i.exec(t) ?? /^(.+?),? (\d+) ?x$/i.exec(t); if (m && numberOf(m[2]!) !== null && quantity === undefined) { take(numberOf(m[2]!), null); t = m[1]!; }
  m = /^(.+?),? (?:a|one|half a) (dozen)$/i.exec(t); if (m && quantity === undefined) { take(/half/i.test(t) ? 0.5 : 1, 'dozen'); t = m[1]!; }
  t = t.replace(filler, '').replace(/^of /i, '').replace(/[,.]+$/, '').trim();
  // What describes it comes off the name, wherever it stands: "air chilled chicken", "chicken, boneless and skinless".
  t = t.replace(qualifiers, (w) => { notes.push(w.toLowerCase().replace(/-/g, ' ')); return ' '; });
  const kept: string[] = []; for (const w of t.split(/[\s,]+/).filter(Boolean)) { if (qualifier.test(w)) notes.push(w.toLowerCase().replace(/-/g, ' ')); else if (!/^(?:and|or)$/i.test(w) || kept.length) kept.push(w); }
  while (kept.length && /^(?:and|or|of|the)$/i.test(kept.at(-1)!)) kept.pop();
  let name = kept.join(' ').trim();
  // "Whole milk" and "plain yogurt" have a name left. "Organic" alone has none, so the words stay together.
  if (!name && notes.length) { name = notes.pop()!; }
  if (!name || nothing.test(name) || !/\p{L}{2}/u.test(name) || name.split(' ').length > 8) return null;
  return { name: name.toLowerCase(), ...(quantity !== undefined && quantity > 0 && { quantity }), ...(unit && { unit }), ...(notes.length && { note: [...new Set(notes)].join(' ') }), said };
}
/** What goes into the shop's search box. */
export const searchFor = (i: Item): string => [i.note, i.name].filter(Boolean).join(' ');
/** The amount as one says it: "1 lb", "2 gal", "a dozen", "3". */
export function amount(i: Pick<Item, 'quantity' | 'unit'>): string {
  if (i.quantity === undefined) return ''; const n = String(Math.round(i.quantity * 100) / 100);
  return !i.unit ? n : i.unit === 'dozen' ? (i.quantity === 1 ? 'a dozen' : `${n} dozen`) : measures.has(i.unit) ? `${n} ${i.unit}` : `${n} ${i.unit}${i.quantity > 1 ? (/(?:x|ch)$/.test(i.unit) ? 'es' : i.unit === 'loaf' ? '' : 's') : ''}`.replace('loaf', i.quantity > 1 ? 'loaves' : 'loaf');
}

// Lists

/** Names with "and" in them, which are one thing. */
const pairs = /\b(mac(?:aroni)?|salt|half|peanut butter|pb|fish|cookies|sweet|bread|surf|ham|sour cream|oil|biscuits|black|rice|franks|m|chips|spaghetti|bacon|pork|cream|bed bath|head|arm|country crock|wine|beer|lemon|strawberries|peaches|milk) and (cheese|pepper|half|jelly|j|chips|cream|sour|butter(?! (?:milk|\w+s\b))|turf|vinegar|onion|gravy|white|beans|ms?|salsa|meatballs|eggs|sugar|beyond|shoulders|hammer|lime)\b/gi;
const mass = new Set('broth sauce powder paste mix jam jelly syrup dressing seasoning granola milk bread butter rice sugar salt flour cheese yogurt yoghurt water coffee tea honey pasta cereal oatmeal chicken beef pork salmon tofu spinach lettuce garlic ginger cilantro broccoli celery corn ketchup mustard mayonnaise mayo vinegar juice soup oil cream soda salsa hummus bacon ham turkey fish shrimp tuna kale cabbage basil parsley mint paneer ghee dal atta curd maida'.split(' '));
const goesOn = new Set('broth sauce stock soup powder paste mix salad seasoning dressing syrup jam jelly extract flakes juice breast breasts thighs thigh wings drumsticks nuggets tenders fillet fillets patties noodles sticks sausage sausages'.split(' ')), counted = new Set('bananas grapes apples eggs oranges onions potatoes tomatoes carrots lemons limes avocados berries blueberries strawberries raspberries chips cookies crackers tortillas beans peppers mushrooms nuts almonds raisins cucumbers napkins towels peaches pears mangoes cherries dates olives pickles bagels waffles pancakes'.split(' ')), joined = new Set('butter milk|rice milk|milk bread|cheese bread|garlic bread|corn bread|ginger bread|honey butter|garlic butter|cream cheese|rice water|corn oil|fish oil|garlic oil|milk chocolate|cheese pizza|butter chicken|honey mustard|ginger ale|coffee creamer|tea bags|rice noodles|corn tortillas|flour tortillas|sugar cookies|chicken sandwich|chicken burrito|chicken burritos|chicken bowl|chicken tacos|chicken wrap|chicken pizza|fish tacos|fish sticks|turkey sandwich|turkey burger|beef burger|pork chops|ham sandwich|cheese sandwich|chicken sausage|turkey sausage|pork sausage|bacon bits|tuna salad|chicken salad|pasta salad|pasta sauce|water bottles|juice boxes|soda water|cream soda|rice paper|corn chips|tofu scramble|salmon fillet|salmon fillets|bread rolls|bread crumbs|butter cookies|sugar free|salt crackers|rice cakes|rice crackers|corn flakes|oil spray|cheese sticks|cheese slices|cheese crackers|milk powder|coffee beans|coffee pods|tea leaves|honey oats|mint chutney|curd rice'.split('|'));
const starts = new Set('organic boneless skinless large small medium jumbo fresh frozen ripe seedless whole plain unsalted salted'.split(' '));
const plural = (w: string) => w.length > 3 && /s$/.test(w) && !/(?:ss|us|is|less)$/.test(w) && !/^(?:brussels|hass|swiss|texas|this|plus|always|couscous|molasses|citrus|hummus|asparagus|lays|kelloggs|hersheys|reeses)$/.test(w);
/** Things said in one breath, with no comma between them: "grapes bananas bread two gallons of milk". A guess from how groceries are named. */
function breaths(run: string): string[] {
  const w = run.split(' '), out: string[] = []; let from = 0;
  for (let k = 1; k < w.length; k++) {
    const a = w[k - 1]!.toLowerCase(), b = w[k]!.toLowerCase(), amountNext = numberOf(b) !== null && !/^an?$/.test(b) && !(unitOf(a) && k - from <= 2) && !(numberOf(a) !== null) && a !== 'and' && a !== 'of' || b === 'some' || /^an?$/.test(b) && !!w[k + 1] && (!!unitOf(w[k + 1]!) || w[k + 1] === 'couple');
    const ended = (plural(a) || mass.has(a)) && k - from >= 1 && !unitOf(a) || numberOf(w[from]!) !== null && k - from >= 2 && (plural(a) || mass.has(a));
    // After "bananas" a new thing begins. After "chicken" it does only when another plain food follows: "chicken tacos" is one dish.
    const blocked = joined.has(`${a} ${b}`) || b === 'of' || b === 'and' || /^(?:x|times)$/.test(b), after = ended && !unitOf(a) && !blocked && (plural(a) ? !/^(?:sauce|juice|jam|jelly|pie|soup|cake|salad|muffins|smoothie)$/.test(b) : !goesOn.has(b) && (mass.has(b) || counted.has(b) || starts.has(b) || b === 'air'));
    if ((amountNext && k - from >= 2 && !(numberOf(w[from]!) !== null && k - from === 2 && unitOf(w[from + 1]!)) || amountNext && k - from === 1 && numberOf(a) === null && !unitOf(a) || after) && !/^(?:of|and|a|an|the)$/.test(a)) { out.push(w.slice(from, k).join(' ')); from = k; }
  }
  out.push(w.slice(from).join(' ')); return out;
}
/** A list as people say it: with commas, with "and", or one thing per breath. Words that only describe join the thing before them. */
export function readList(text: string): Item[] {
  const held: string[] = [], t = text.replace(/\s+/g, ' ').replace(pairs, (all) => { held.push(all); return `\u0001${held.length - 1}\u0001`; }).replace(/\b(\w+) and a half\b/gi, '$1\u0002a half').replace(/\bhalf and half\b/gi, 'half\u0002half');
  const back = (s: string) => s.replace(/\u0001(\d+)\u0001/g, (_, k: string) => held[Number(k)]!).replace(/\u0002/g, ' and ');
  const separated = /[,;\n]|\band\b|\balso\b|\bplus\b|\bthen\b/i.test(t), parts = t.split(/\s*(?:[,;\n]+|\.(?=\s|$)|\band then\b|\bas well as\b|\band also\b|\band\b|\balso\b|\bplus\b|\bthen\b|&)\s*/i).map((p) => back(p).trim()).filter(Boolean);
  const items: Item[] = [];
  for (const part of parts) {
    const clean = part.replace(filler, '').replace(/[.!?]+$/, '').trim(); if (!clean || nothing.test(clean)) continue;
    // "…some chicken, air chilled": only describing words, so they belong to what came before.
    const words = clean.replace(qualifiers, ' ').split(/\s+/).filter(Boolean), last = items.at(-1);
    if (last && words.every((w) => qualifier.test(w))) { const more = clean.toLowerCase().replace(/-/g, ' '); last.note = [last.note, more].filter(Boolean).join(' '); last.said += `, ${clean}`; continue; }
    // An amount by itself after the thing: "grapes, one pound".
    const alone = /^(\S+) (\S+)$/.exec(clean); if (last && alone && numberOf(alone[1]!) !== null && unitOf(alone[2]!) && last.quantity === undefined) { last.quantity = numberOf(alone[1]!)!; last.unit = unitOf(alone[2]!)!; last.said += `, ${clean}`; continue; }
    for (const one of separated || clean.split(' ').length < 3 ? [clean] : breaths(clean)) { const item = readItem(one); if (item) items.push(item); }
  }
  // Said twice, with nothing new the second time.
  return items.filter((i, k) => !(i.quantity === undefined && !i.note && items.findIndex((x) => x.name === i.name) < k)).slice(0, 40);
}

// The sentence

const lead = /^(?:(?:hey|hi|ok|okay|asku|also|now|please|kindly|so|and|can you|could you|will you|would you|just|i want you to|i want to|i need you to|i need to|i'?d like to|i'?d like you to|let'?s)[, ]+)+/i, trail = /(?:[, ]+(?:please|now|for me|thanks|thank you|okay|ok))+$/i;
const verbs = '(?:add|order|get|buy|put|grab|pick up|purchase)', these = '(?:these|those|this|the following|a few|some|all (?:of )?these|a list of|my|the)?(?: ?(?:items?|things?|groceries|stuff|list|grocery list|shopping list|products))?';
const cartOf = '(?:to|in|into|on) (?:my |the |our )?';
/** "That's all", "nothing else", "go ahead": the list is said. */
const closing = /(?:^|[,. ]+)(?:and )?(?:that(?:'?s| is| will be| would be) (?:all|it|everything)(?: for now)?|that(?:'?s| is) the (?:whole )?list|nothing else|no more|that'?s about it|i'?m done|i am done|done|finished|go ahead|okay go|you can start|start now|add them(?: now)?|go)[.!]*$/i;
const dropped = /^(?:never ?mind|cancel(?: that| it| the list)?|forget (?:it|that|the list)|stop|leave it|no thanks|not now)[.!]*$/i;

/**
 * "Open Instacart and add these from Costco: …", "add grapes, bananas and bread to my Instacart cart", "order from
 * DoorDash: two chicken burritos and a coke from Chipotle". Null when it names no place with a cart or asks for something
 * else. One thing without an amount, in a shop that shops.ts already serves, is left to that.
 */
export function readBasket(words: string): Basket | null {
  let s = words.trim().replace(/[\u2018\u2019]/g, "'").replace(/[.!?…]+$/, '').replace(/\s+/g, ' ').replace(lead, '').replace(trail, '').trim();
  const place = `(${places})`, P = (r: string, f = 'i') => new RegExp(r.replace(/PLACE/g, place), f);
  if (!P('\\bPLACE\\b').test(s) || !new RegExp(`\\b${verbs}\\b`, 'i').test(s)) return null;
  if (/\b(?:remove|delete|take out|empty|clear|what(?:'s| is)|how (?:much|many)|show|check ?out|place (?:the|my) order|pay|track|cancel|where is|status|cheapest|best rated|most reviewed|compare)\b/i.test(s) || /\b(?:wish ?list|shopping list|grocery list|notes?|reminders?|calendar|playlist|meeting)\b(?! (?:to|in|into|on) )/i.test(s.replace(/\b(?:my |the )?(?:shopping|grocery) list (?=to|in|into|on|from)/i, 'these '))) return null;
  let site = '', store = '';
  const cut = (r: RegExp, on: (m: RegExpExecArray) => void, to = ' ') => { const m = r.exec(s); if (m) { on(m); s = (s.slice(0, m.index) + to + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(); } return !!m; };
  // The place: opened first, as the cart, or named with "on", "from", "in", "at", "through", "using".
  cut(P(`^(?:open|go to|go on|launch|use|start|pull up|on|in|from|at) (?:the |my )?PLACE(?: (?:website|site|app))?(?:,? and(?: then)?|,? then|[,:])? (?=\\S)`), (m) => { site = m[1]!; }, ' ');
  cut(P(`${cartOf}PLACE (?:cart|basket|bag|order)\\b`), (m) => { if (site && site.toLowerCase() !== m[1]!.toLowerCase()) store = m[1]!; else site = m[1]!; });
  for (let k = 0; k < 3; k++) cut(P('\\b(?:on|from|in|at|through|via|using|with|off) (?:the |my )?PLACE(?: (?:website|site|app))?\\b'), (m) => { if (!site) site = m[1]!; else if (site.toLowerCase() !== m[1]!.toLowerCase()) { const a = shelfNamed(site), b = shelfNamed(m[1]!); if (b && markets.test(b.id) && !(a && markets.test(a.id))) { store = site; site = m[1]!; } else store ||= m[1]!; } });
  cut(P('^PLACE[,:]? (?=\\S)'), (m) => { if (!site) site = m[1]!; else store ||= m[1]!; }, '');
  cut(new RegExp(`${cartOf}(?:cart|basket|bag|order)\\b`, 'i'), () => {});
  const at = shelfNamed(site); if (!at) return null;
  // A store that is no shop of its own: "from Chipotle", "from Trader Joe's", at the end or before the list.
  if (!store && (markets.test(at.id))) cut(/\b(?:from|at) (?:the )?((?:\p{Lu}[\p{L}'’&.-]*)(?: \p{Lu}[\p{L}'’&.-]*){0,3})(?=$|[,:]| (?:to|and|please)\b)/u, (m) => { store = m[1]!; });
  if (shelfNamed(store) && shelfNamed(store)!.id === at.id) store = '';
  if (store) store = (shelfNamed(store)?.name ?? store).trim();
  // What is left is the asking and the list.
  s = s.replace(lead, '').replace(new RegExp(`^(?:and |then )?(?:(?:i )?(?:want|need|would like) (?:to )?)?${verbs}(?: me| us)?\\b[ ,]*`, 'i'), '').replace(new RegExp(`^(?:and |then )?${verbs}(?: me| us)?\\b[ ,]*`, 'i'), '').trim();
  const said = /^(?:these|those|the following|a few things|some things|some stuff|a list|my list|my groceries|my grocery list|my shopping list|some groceries|groceries|things|items|a few items|some items)\b/i.test(s) || !s;
  s = s.replace(new RegExp(`^${these}[ ,:]*`, 'i'), '').replace(/^(?:for me|to it|there|in it|here)[ ,:]*/i, '').replace(/^[,:; -]+/, '').replace(closing, '').trim();
  const items = readList(s);
  if (!items.length) return said ? { site: at, ...(store && { store }), items, open: true } : null;
  if (items.some((i) => /^(?:it|this|that|one|them|these|those|the same|something|anything)$/.test(i.name))) return null;
  // One plain thing in a shop that already has its own way to the cart.
  if (items.length === 1 && at.kind === 'shop' && items[0]!.quantity === undefined) return null;
  return { site: at, ...(store && { store }), items, open: false };
}
/** What is said while a list is being told: more things, the end of it, or never mind. */
export function moreItems(text: string): { items: Item[]; done: boolean; dropped: boolean } {
  const t = text.trim().replace(/[\u2018\u2019]/g, "'").replace(lead, '');
  if (dropped.test(t)) return { items: [], done: false, dropped: true };
  const done = closing.test(t), rest = t.replace(closing, '').replace(new RegExp(`^(?:and |then |also )?${verbs}(?: me| us)?\\b[ ,]*`, 'i'), '');
  return { items: readList(rest), done, dropped: false };
}

// A page of results

type El = Pick<ScreenElement, 'id' | 'role' | 'name' | 'rect'> & Partial<Pick<ScreenElement, 'enabled' | 'value'>>;
export interface Tile<T extends El = El> { /** The button that adds it. */ add: T; title: string; /** Everything the card says, for sizes. */ text: string; price?: string; sponsored: boolean; /** Under "similar items" or "you may also like". */ similar: boolean; /** Where it stands among the results. */ at: number }
const never = /\b(?:check ?out|place (?:your |the |my )?order|pay(?:ment)?|buy (?:it )?now|order now|subscribe)\b|^(?:\+ ?|quick )?add (?:a |an |your |my |the |new |another )*(?:address|promo|coupon|gift card|tip|note|instructions?|payment|card|list|to (?:a |my |your )?(?:list|favou?rites?|wish ?list|registry)|all\b.*\b(?:cart|list|bag|basket)|both|protection|warranty|plan|items?$|more items|store|member|review|photo|filter|location|zip|delivery|pickup|substitution|preferences?)\b/i;
const adds = /^(?:add|\+ ?add|quick add)\b|^\+$/i;
const center = (r: El['rect']): [number, number] => [r[0] + r[2] / 2, r[1] + r[3] / 2];
const shownSize = /\b\d+(?:\.\d+)?\s?(?:lbs?|pounds?|oz|ounces?|fl\.? ?oz|kg|g|gal(?:lons?)?|qt|quarts?|pt|pints?|l|lit(?:er|re)s?|ml|ct|count|pk|packs?|dozen|each|ea)\b|\b(?:per|\/) ?(?:lb|pound|kg|oz|each|ea)\b|\bdozen\b/i;
/** The name of the thing in "Add 1 lb Organic Bananas to cart". Empty when the button says only "Add". */
export function namedOnButton(name: string): string {
  return name.trim().replace(/^(?:\+ ?|quick )?add\b/i, '').replace(/\bto (?:your |my |the )?(?:shopping )?(?:cart|basket|bag|order)\b.*$/i, '').replace(/^[ :,-]+/, '').replace(/^(?:\d+(?:\.\d+)? ?(?:ct|item|items|each|ea|lbs?|oz|pk|unit|units)\b\.?|one\b|an?\b) ?/i, '').replace(/^(?:of )/i, '').trim();
}
/**
 * The products on a page, each with the button that adds it. A card is read from what stands nearest its button: the
 * name on the button itself when it has one, else the nearest words that are no price. Buttons that order, pay or add
 * anything but a product are never among them.
 */
export function tilesOn<T extends El>(elements: T[]): Tile<T>[] {
  const buttons = elements.filter((e) => e.role === 'button' && e.enabled !== false && e.rect[2] > 8 && e.rect[3] > 8 && adds.test(e.name.trim()) && !never.test(e.name.trim()) && e.name.length < 160).sort((a, b) => a.rect[1] - b.rect[1] || a.rect[0] - b.rect[0]);
  if (!buttons.length) return [];
  const mine = new Map<T, T[]>(buttons.map((b) => [b, []]));
  const heads = elements.filter((e) => /^(?:heading|text)$/.test(e.role) && /^(?:similar (?:items|products)|you (?:may|might) also like|related (?:items|products)|customers also (?:bought|viewed)|often bought with|frequently bought together|recommended for you|more to (?:consider|explore)|people also (?:bought|buy)|goes well with|complete your (?:meal|cart)|buy it again|sponsored products?)\b/i.test(e.name.trim()));
  // Some shops put Add on the corner of the picture, with the name under it. Others put it under everything. The last row tells which.
  const lowest = Math.max(...buttons.map((b) => b.rect[1])), under = elements.filter((e) => e.role !== 'button' && /\p{L}{3}/u.test(e.name) && e.rect[1] > lowest + 20 && e.rect[1] < lowest + 380 && buttons.some((b) => b.rect[1] === lowest && Math.abs(center(e.rect)[0] - center(b.rect)[0]) < 300)).length, onTop = under >= buttons.filter((b) => b.rect[1] === lowest).length;
  for (const e of elements) {
    if (e.role === 'button' && adds.test(e.name.trim()) || !e.name.trim() || e.name.length > 240 || /^(?:tab|textfield|window|menu|menuitem|toolbar)$/.test(e.role)) continue;
    // Each word belongs to the button it stands nearest, within the width and height of a card.
    let best: T | undefined, far = Infinity; const [x, y] = center(e.rect);
    for (const b of buttons) { const [bx, by] = center(b.rect), inside = b.rect[0] >= e.rect[0] - 4 && b.rect[0] + b.rect[2] <= e.rect[0] + e.rect[2] + 4 && b.rect[1] >= e.rect[1] - 4 && b.rect[1] + b.rect[3] <= e.rect[1] + e.rect[3] + 4, dx = inside ? 0 : Math.abs(x - bx), dy = inside ? 0 : Math.abs(y - by); if (dx > 300 || dy > 380) continue; const wrong = !inside && (onTop ? y < by - 30 : y > by + 30), d = dx * 1.4 + dy + (wrong ? 420 : 0); if (d < far) { far = d; best = b; } }
    if (best) mine.get(best)!.push(e);
  }
  return buttons.map((b, at) => {
    const near = mine.get(b)!, by = (e: T) => { const [x, y] = center(e.rect), [bx, by] = center(b.rect); return Math.abs(x - bx) * 1.4 + Math.abs(y - by); }, sorted = [...near].sort((p, r) => by(p) - by(r));
    const wordy = (e: T) => /\p{L}{3}/u.test(e.name) && !price(e.name) && !/^[$₹£€]/.test(e.name.trim()) && !/^(?:(?:sponsored|ad|featured|best ?seller|in stock|out of stock|low stock|many in stock|ebt|snap|pickup|delivery|free delivery|buy \d|save\b|\d+% off|limit \d|likely out of stock|\d+ (?:ratings?|reviews?))\b.{0,24}|new|sale|organic|vegan|gluten[- ]free|add|remove|options?|details)$/i.test(e.name.trim()) && !(shownSize.test(e.name) && e.name.trim().split(/\s+/).length <= 3);
    const own = namedOnButton(b.name), title = (own.length > 2 ? own : sorted.find((e) => wordy(e) && e.name.trim().length >= 3)?.name ?? '').replace(/\s+/g, ' ').trim();
    const cost = sorted.map((e) => price(e.name)).find(Boolean), top = heads.filter((h) => h.rect[1] <= b.rect[1]).sort((p, r) => r.rect[1] - p.rect[1])[0], firstPlain = buttons[0]!;
    return { add: b, title: title.replace(/[.,]? ?opens in a new (?:window|tab).*$/i, ''), text: [b.name, ...sorted.map((e) => e.name)].join(' · '), ...(cost && { price: cost.shown }), sponsored: near.some((e) => /^(?:sponsored|ad|featured)\b/i.test(e.name.trim()) && e.name.length < 30) || /\bsponsored\b/i.test(b.name), similar: !!top && top.rect[1] > firstPlain.rect[1] - 60 || !!top && /sponsored products?/i.test(top.name) && false, at };
  }).filter((t) => t.title);
}

// Which one

const stem = (w: string) => w.toLowerCase().replace(/[’']s$/, '').replace(/ies$/, 'y').replace(/(?:ches|shes|sses|xes)$/, (m) => m.slice(0, -2)).replace(/oes$/, 'o').replace(/(?<=[a-z]{3})s$/, '');
const bits = (t: string) => (t.toLowerCase().replace(/-/g, ' ').match(/[\p{L}\p{N}%]+/gu) ?? []).map(stem);
/** Made from the thing, with the thing, or for it. Bananas are no banana bread. */
const other = new Set('bread chip juice flavored flavor flavour flavoured scented candy gummy soda yogurt smoothie jam jelly sauce seasoning mix snack cookie cake muffin tea drink cereal bar pudding pie pouch dried dehydrated extract syrup soup broth stock nugget treat toy powder puree dog cat kit maker slicer holder keeper peeler cutter spread dip dressing ice cream popsicle shake supplement vitamin gum oil vinegar wine beer salad sandwich wrap pizza pastry tart crisp cracker granola oatmeal butter milk cheese creamer lotion soap shampoo candle plant seed tree costume'.split(' '));
/** A size the card shows, as a weight in grams, a volume in millilitres or a count. */
export function sizeOf(text: string): { grams?: number; ml?: number; count?: number; byWeight?: boolean; shown?: string } {
  const out: ReturnType<typeof sizeOf> = {}, t = text.replace(/,/g, ' ');
  if (/(?:\/|\bper) ?(?:lb|pound|kg)\b|\$[\d.]+ ?\/ ?lb\b|\bsold by weight\b|\bby the pound\b/i.test(t)) out.byWeight = true;
  const packs = /\b(\d+)\s?(?:x|×|pk of|pack of)\s?(\d+(?:\.\d+)?)\s?(fl\.? ?oz|oz|ml|l|g|lb)\b/i.exec(t);
  for (const m of t.matchAll(/(?<![\d.$/])(\d+(?:\.\d+)?)\s?(fl\.? ?oz|lbs?|pounds?|oz|ounces?|kg|g|grams?|gal(?:lons?)?|qts?|quarts?|pts?|pints?|l|lit(?:er|re)s?|ml|ct|count|pk|packs?|pieces?|eggs|dozen)\b(?! ?\/)/gi)) {
    const n = Number(m[1]), u = m[2]!.toLowerCase().replace(/\.| /g, ''), times = packs && m.index !== undefined && packs.index !== undefined && m.index >= packs.index && m.index < packs.index + packs[0].length ? Number(packs[1]) : 1;
    const g = /^(?:lb|lbs|pound|pounds)$/.test(u) ? 453.6 : /^(?:oz|ounce|ounces)$/.test(u) ? 28.35 : u === 'kg' ? 1000 : /^(?:g|gram|grams)$/.test(u) ? 1 : 0, v = /^gal/.test(u) ? 3785 : /^(?:qt|qts|quart|quarts)$/.test(u) ? 946 : /^(?:pt|pts|pint|pints)$/.test(u) ? 473 : /^(?:l|liter|litre|liters|litres)$/.test(u) ? 1000 : u === 'ml' ? 1 : u === 'floz' ? 29.57 : 0;
    if (g && out.grams === undefined) { out.grams = n * g * times; out.shown ??= m[0].trim(); } else if (v && out.ml === undefined) { out.ml = n * v * times; out.shown ??= m[0].trim(); } else if (!g && !v && out.count === undefined) out.count = u === 'dozen' ? n * 12 : n;
  }
  if (out.count === undefined && /\b(?:a|one|1) dozen\b|\bdozen\b/i.test(t)) out.count = 12;
  if (out.count === undefined && /\bhalf (?:a )?gallon\b/i.test(t) && out.ml === undefined) out.ml = 1892;
  return out;
}
const inGrams: Record<string, number> = { lb: 453.6, oz: 28.35, kg: 1000, g: 1 }, inMl: Record<string, number> = { gal: 3785, qt: 946, pt: 473, l: 1000, ml: 1 };
export interface Choice<T extends El = El> { tile: Tile<T>; score: number; /** How many times it goes in: once, then the plus button. */ times: number; /** What they should know about the amount. */ say: string; /** Good enough to press without a second look. */ sure: boolean }
/** How well a card is the thing that was asked for, from 0 to about 1.3. 0 is something else. */
export function fit(item: Item, tile: Pick<Tile, 'title' | 'text' | 'sponsored' | 'similar' | 'at'>, store = ''): number {
  const name = bits(item.name), notes = bits(item.note ?? ''), has = new Set(bits(tile.title)), all = new Set(bits(tile.text));
  if (!name.length || !has.size) return 0;
  const hit = name.filter((w) => has.has(w)).length; if (hit < name.length && !(name.length >= 3 && hit >= name.length - 1)) return 0;
  // Another store's product, where the card says whose it is.
  if (store && /\bsold by\b|\bfrom\b/i.test(tile.text)) { const whose = /\b(?:sold by|from) ([\p{L}'’& ]{2,30})/iu.exec(tile.text)?.[1]?.toLowerCase() ?? ''; if (whose && !whose.includes(store.toLowerCase().split(' ')[0]!)) return 0; }
  let s = 0.6 * (hit / name.length);
  const want = new Set([...name, ...notes]), extra = [...has].filter((w) => !want.has(w) && other.has(w));
  // "Banana bread" for bananas: the name goes on to become something else.
  if (extra.length) s -= 0.45;
  if (notes.length) s += 0.25 * (notes.filter((w) => all.has(w)).length / notes.length) - 0.05; else s += 0.2;
  // Few other words: the plain thing, and not a kind of it nobody asked for.
  s += 0.15 * Math.min(1, (name.length + notes.length + 1) / Math.max(1, has.size));
  const size = sizeOf(tile.text);
  if (item.unit && item.quantity !== undefined) {
    const wantG = inGrams[item.unit] ? inGrams[item.unit]! * item.quantity : 0, wantMl = inMl[item.unit] ? inMl[item.unit]! * item.quantity : 0, have = wantG ? size.grams : wantMl ? size.ml : undefined;
    if (wantG && size.byWeight) s += 0.12;
    else if ((wantG || wantMl) && have) { const single = wantG ? inGrams[item.unit]! : inMl[item.unit]!, r1 = Math.max(have, wantG || wantMl) / Math.min(have, wantG || wantMl), r2 = Math.max(have, single) / Math.min(have, single); s += 0.15 * Math.max(0, 1 - (Math.min(r1, r2) - 1) / 3); }
    else if (item.unit === 'dozen' && size.count) s += size.count % 12 === 0 ? 0.12 : size.count >= 6 ? 0.04 : 0;
    else if (!measures.has(item.unit) && item.unit !== 'dozen' && all.has(stem(item.unit))) s += 0.05;
  }
  if (tile.similar) s -= 0.3;
  if (tile.sponsored) s -= 0.12;
  return Math.max(0, s - Math.min(0.08, tile.at * 0.008));
}
/** How many times to add it, and what to say about the size. */
export function howMany(item: Item, tile: Pick<Tile, 'text' | 'title'>): { times: number; say: string } {
  const n = item.quantity, cap = (k: number) => Math.max(1, Math.min(20, Math.round(k)));
  if (n === undefined) return { times: 1, say: '' };
  if (!item.unit) return { times: cap(Math.ceil(n)), say: '' };
  const size = sizeOf(tile.text), asked = amount(item);
  if (item.unit === 'dozen') { const per = size.count ?? 0, total = n * 12; if (!per) return { times: cap(Math.ceil(n)), say: `I couldn’t read how many are in it, so check that it is ${asked}.` }; const times = cap(Math.ceil(total / per - 0.01)); return { times, say: per * times === total ? '' : `You asked for ${asked}. It comes as ${per}, so I added ${times === 1 ? 'one' : times}.` }; }
  if (!measures.has(item.unit)) return { times: cap(Math.ceil(n)), say: '' };
  const want = inGrams[item.unit] ? inGrams[item.unit]! * n : inMl[item.unit]! * n, have = inGrams[item.unit] ? size.grams : size.ml;
  if (!have && size.byWeight && inGrams[item.unit]) { const lb = want / 453.6, times = cap(lb); return { times, say: `It is sold by weight. I set it to ${times}, so check that the cart says ${asked}.` }; }
  if (!have) return { times: 1, say: `I couldn’t read its size, so I added one. You asked for ${asked}.` };
  const times = cap(want / have), got = have * times, off = Math.abs(got - want) / want;
  return { times, say: off <= 0.1 ? '' : `You asked for ${asked}. The closest is ${size.shown}${times > 1 ? `, so I added ${times}` : ''}.` };
}
/**
 * The card to press for this thing. A plain result goes before a sponsored one that is no better, the thing itself
 * before what is made from it, and a pack near the asked size before a far one. Null when nothing on the page is it.
 */
export function choose<T extends El>(item: Item, tiles: Tile<T>[], store = ''): Choice<T> | null {
  const scored = tiles.map((tile) => ({ tile, score: fit(item, tile, store) })).filter((x) => x.score >= 0.5).sort((a, b) => b.score - a.score || a.tile.at - b.tile.at);
  let best = scored[0]; if (!best) return null;
  if (best.tile.sponsored) { const plain = scored.find((x) => !x.tile.sponsored && x.score >= best!.score - 0.25); if (plain) best = plain; }
  const { times, say } = howMany(item, best.tile);
  return { tile: best.tile, score: best.score, times, say, sure: best.score >= 0.62 };
}

// What he says at the end

export interface Line { item: Item; how: 'added' | 'model' | 'missing' | 'unsure' | 'stopped'; /** The product he chose. */ title?: string; price?: string; times?: number; say?: string }
export interface Filled { lines: Line[]; end: 'done' | 'stopped' | 'check' | 'signin' | 'closed'; /** The cart's own sum, when the page shows one. */ total?: string }
const asked = (i: Item) => `${amount(i) ? `${amount(i)}${i.unit ? ' of' : ''} ` : ''}${searchFor(i)}`.replace(/^a dozen of /, 'a dozen ').replace(/^(\S+) dozen of /, '$1 dozen ');
/** What went in, what did not, and where he stopped. Only what the page confirmed is called added. */
export function report(b: Pick<Basket, 'site' | 'store'>, r: Filled): string {
  const name = b.site.name, where = b.store && b.store !== name ? `${name} cart, from ${b.store}` : `${name} cart`, n = r.lines.length;
  const went = r.lines.filter((l) => l.how === 'added'), by = r.lines.filter((l) => l.how === 'model'), none = r.lines.filter((l) => l.how === 'missing'), maybe = r.lines.filter((l) => l.how === 'unsure'), left = r.lines.filter((l) => l.how === 'stopped');
  const out: string[] = [];
  if (went.length) out.push(`**${went.length === n ? (n === 1 ? 'It is' : `All ${n} are`) : `${went.length} of ${n} are`} in your ${where}.**`); else out.push(`**Nothing went into your ${where} for sure.**`);
  for (const l of went) out.push(`${cap(asked(l.item))}: “${(l.title ?? '').slice(0, 70)}”${l.times && l.times > 1 ? `, ${l.times} of them` : ''}${l.price ? `, ${l.price}${l.times && l.times > 1 ? ' each' : ''}` : ''}.${l.say ? ` ${l.say}` : ''}`);
  if (by.length) out.push(`**Please look at ${by.length === 1 ? 'this one' : 'these'} in the cart.** I could not read the page myself there: ${by.map((l) => `${asked(l.item)}${l.say ? ` (${l.say.replace(/[.]+$/, '')})` : ''}`).join('; ')}.`);
  if (none.length) out.push(`**I couldn’t find:** ${none.map((l) => asked(l.item)).join(', ')}.`);
  if (maybe.length) out.push(`**Not sure about:** ${maybe.map((l) => `${asked(l.item)}${l.say ? ` (${l.say.replace(/[.]+$/, '')})` : ''}`).join('; ')}.`);
  if (left.length) out.push(`**Not done yet:** ${left.map((l) => asked(l.item)).join(', ')}.`);
  if (r.end === 'check') out.push('The check that you’re human is still there, so I stopped.'); else if (r.end === 'signin') out.push(`${name} still wants you to sign in, so I stopped.`); else if (r.end === 'stopped') out.push('You stopped me there.'); else if (r.end === 'closed') out.push(`I lost the ${name} page, so I stopped.`);
  if (r.total) out.push(`The cart shows ${r.total}.`);
  out.push(went.length || by.length ? 'It’s in your cart. Checking out is yours.' : 'I have not checked out or ordered anything.');
  return out.join('\n');
}
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
/** One thing for a model, when the page cannot be read by rule. Small models lose their way on a whole list. */
export function oneItemTask(b: Pick<Basket, 'site' | 'store'>, i: Item): string {
  const where = b.store && b.store !== b.site.name ? `${b.store} on ${b.site.name}` : b.site.name, n = amount(i);
  return `On the ${where} page in front, put exactly one thing in the cart: ${searchFor(i)}${n ? `, amount ${n}` : ''}. Use the site's own search box for "${searchFor(i)}"${b.site.kind === 'food' ? `, inside ${b.store ?? 'the restaurant they named'}. If it asks for choices, take the plain or default ones` : ''}. Pick the result that is this very thing, not a sponsored one and not something made from it, press its Add button${i.quantity && i.quantity > 1 && !measures.has(i.unit ?? '') ? ` and set the quantity to ${Math.ceil(i.quantity)}` : ''}, and look that the cart count went up. Then stop. Do not open the cart, do not check out, do not place an order, do not sign in and do not add anything else. Answer in one sentence: the name and price of what you added, or that you could not find it.`;
}
/** The sum a cart shows: "Subtotal $23.45", "Cart total: ₹512". */
export function cartTotal(elements: Pick<ScreenElement, 'name'>[]): string | null {
  for (const e of elements) { const m = /\b(?:sub ?total|cart total|estimated total|items? total|total)\b[^$₹£€\d]{0,24}((?:[$₹£€]|Rs\.? ?)\s?\d[\d,]*(?:\.\d{1,2})?)/i.exec(e.name); if (m && e.name.length < 120 && !/\b(?:saved?|savings|off|minimum|free delivery|away)\b/i.test(e.name)) return `${/sub ?total/i.test(e.name) ? 'a subtotal of' : 'a total of'} ${m[1]!.replace(/\s/g, '')}`; }
  return null;
}
