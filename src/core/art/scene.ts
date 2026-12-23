import { animals } from './animals.ts';
import { people } from './people.ts';
import { things, backdrops, held } from './things.ts';
import type { Look, Piece } from './look.ts';

/** One ready-drawn piece in a picture. x and y are where it stands, in percent of the picture; size is its height in percent. */
export interface Part extends Look { what: string; x: number; y: number; size: number; flip?: boolean; /** Sits in or on this: the thing is drawn in front. */ rides?: string }
export interface Scene { shape: 'square' | 'wide' | 'tall'; backdrop: string; color?: string; second?: string; parts: Part[]; extra: string }

const pieces: Record<string, Piece> = { ...things, ...people, ...animals };
export const names = { characters: [...Object.keys(animals), ...Object.keys(people)], things: Object.keys(things), backdrops: Object.keys(backdrops) };
const sizes = { square: [1200, 1200], wide: [1600, 900], tall: [900, 1600] } as const;
const colors: Record<string, string> = { red: '#d9402f', orange: '#ee7f2d', yellow: '#f5c33b', green: '#4c9f57', blue: '#3f7fd1', purple: '#8559c2', pink: '#ef86ac', brown: '#8a5a3a', black: '#2e2e35', white: '#f4f1ea', grey: '#8d929b', gray: '#8d929b', gold: '#d9a62e', teal: '#2f9c95', lime: '#9ccf34' };
export const hex = (v: unknown): string | undefined => { const t = String(v ?? '').trim().toLowerCase(); return /^#[0-9a-f]{6}$/.test(t) ? t : /^#[0-9a-f]{3}$/.test(t) ? `#${[...t.slice(1)].map((c) => c + c).join('')}` : colors[t]; };
const between = (v: unknown, or: number, low: number, high: number) => { const n = typeof v === 'string' ? parseFloat(v) : Number(v); return v !== undefined && v !== null && Number.isFinite(n) ? Math.min(high, Math.max(low, n)) : or; };
const other: Record<string, string> = { puppy: 'dog', kitten: 'cat', kitty: 'cat', bunny: 'rabbit', hare: 'rabbit', teddy: 'bear', dad: 'man', mom: 'woman', mum: 'woman', lady: 'woman', guy: 'man', person: 'woman', kid: 'boy', child: 'girl', grandpa: 'old man', grandfather: 'old man', grandma: 'old woman', grandmother: 'old woman', cook: 'chef', home: 'house', cottage: 'house', hut: 'house', tower: 'building', skyscraper: 'building', automobile: 'car', bike: 'bicycle', cycle: 'bicycle', airplane: 'plane', aeroplane: 'plane', ship: 'boat', spaceship: 'rocket', 'palm tree': 'palm', 'pine tree': 'pine', 'christmas tree': 'pine', stone: 'rock', hill: 'mountain', flower: 'flowers', present: 'gift', chick: 'bird', parrot: 'bird', sparrow: 'bird', fire: 'campfire', apple: 'fruit' };
/** A name in the kit for a word: "Foxes", "puppy" and "old lady" all have one. */
export function known(word: unknown, from: Record<string, unknown> = pieces): string | null {
  const t = String(word ?? '').trim().toLowerCase().replace(/[_-]/g, ' ').replace(/^(?:an?|the|some) /, ''), one = [t, other[t], t.replace(/ies$/, 'y'), t.replace(/(?<=x|s|ch|sh)es$/, ''), t.replace(/s$/, '')].map((x) => (x && other[x]) || x).find((x) => x && Object.hasOwn(from, x)); return one ?? null;
}

/** How high a rider sits, how large he is next to the thing, and how far in front of its middle. */
const rides: Record<string, [number, number, number]> = { bicycle: [212, 0.62, -46], boat: [84, 0.5, 62], car: [150, 0.55, -10], bench: [92, 0.78, 0], chair: [120, 0.72, 0] };
const pick = <T extends string>(v: unknown, from: readonly T[]) => from.find((x) => x === String(v ?? '').toLowerCase());
/** Reads what a model sent. Names that are not in the kit come back in `missing`. */
export function readScene(a: Record<string, unknown>): { scene: Scene; missing: string[] } | null {
  let list = a.parts; if (typeof list === 'string') try { list = JSON.parse(list); } catch { return null; } if (!Array.isArray(list)) return null;
  const missing: string[] = [], parts: Part[] = [];
  for (const p of list.slice(0, 60) as Record<string, unknown>[]) {
    if (!p || typeof p !== 'object') continue; const what = known(p.what ?? p.name ?? p.kind); if (!what) { missing.push(String(p.what ?? p.name ?? 'something').slice(0, 40)); continue; }
    const wears = (Array.isArray(p.wears) ? p.wears : p.wears ? [p.wears] : []).map((w) => String(w).toLowerCase()).slice(0, 4), holds = String(p.holds ?? '').toLowerCase().replace(/^(?:an?|the) /, ''); if (holds && !held(holds, 'x')) missing.push(`${holds} to hold`);
    const on = p.rides ? known(p.rides) : null, ride = on && Object.hasOwn(rides, on) && names.characters.includes(what) ? on : ''; if (p.rides && !ride) missing.push(`${String(p.rides).slice(0, 30)} to ride`);
    parts.push({ what, x: between(p.x, 50, -10, 110), y: between(p.y, 86, 5, 115), size: between(p.size, 45, 3, 130), flip: p.flip === true || p.flip === 'true', color: hex(p.color), second: hex(p.second), mood: pick(p.mood, ['happy', 'calm', 'sad', 'surprised', 'angry', 'asleep'] as const), pose: pick(p.pose, ['sitting', 'standing', 'waving', 'walking', 'jumping'] as const), ...(holds ? { holds } : {}), ...(ride ? { rides: ride } : {}), ...(wears.length ? { wears } : {}) });
  }
  const said = String(a.backdrop ?? '').trim(), backdrop = known(said, backdrops) ?? ''; if (said && !backdrop && !/^(?:none|transparent)$/i.test(said)) missing.push(`${said} backdrop`);
  const extra = typeof a.art === 'string' ? a.art.trim() : ''; if (!parts.length && !extra) return null;
  return { scene: { shape: pick(a.shape, ['square', 'wide', 'tall'] as const) ?? 'square', backdrop, color: hex(a.color), second: hex(a.second), parts, extra: /^<svg/i.test(extra) ? extra.replace(/^<svg[^>]*>|<\/svg>\s*$/gi, '') : extra }, missing };
}

function riding(what: string, on: string, look: Look, id: string): string {
  const [up, k, dx] = rides[on]!, who = `<g transform="translate(${200 + dx} ${390 - up}) scale(${k}) translate(-200 -390)">${pieces[what]!({ ...look, pose: 'sitting' }, `${id}a-`)}</g>`, it = pieces[on]!({}, `${id}b-`); return on !== 'car' ? it + who : who + it;
}
/** The picture as one SVG. Pieces come back to front, as they are listed; whoever stands gets a soft shadow on the ground. */
export function drawScene(s: Scene): string {
  const [w, h] = sizes[s.shape], fly = /^(?:cloud|sun|moon|star|plane|bird|balloon|rocket|mountain)$/, flat = /^(?:grass|flowers|rock|bush|fish)$/;
  const back = s.backdrop ? backdrops[s.backdrop]!(w, h, 'back', s.color, s.second) : '';
  const all = s.parts.map((p, i) => { const k = (p.size / 100) * h / 390, x = (p.x / 100) * w, y = (p.y / 100) * h, { what, x: _x, y: _y, size: _s, flip, rides: ride, ...look } = p, r = (n: number) => Math.round(n * 1000) / 1000;
    const shadow = s.backdrop && !fly.test(what) && !flat.test(what) && s.backdrop !== 'space' && p.pose !== 'jumping' ? `<ellipse cx="${r(x + 10 * k)}" cy="${r(y - 2 * k)}" rx="${r(118 * k)}" ry="${r(15 * k)}" fill="#1d1a2b" fill-opacity=".16"/>` : '';
    return `${shadow}<g transform="translate(${r(x)} ${r(y)}) scale(${r(flip ? -k : k)} ${r(k)}) translate(-200 -390)">${ride ? riding(what, ride, look, `p${i}-`) : pieces[what]!(look, `p${i}-`)}</g>`; }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${back}${all}${s.extra}</svg>`;
}

const doing: [RegExp, Partial<Part>][] = [
  [/\b(?:reading|studying)(?: (?:an?|the|his|her|its|their))?(?: \w+)?(?: (?:book|story|novel|magazine|newspaper))?\b/, { holds: 'book', pose: 'sitting' }], [/\bholding (?:up )?(?:an?|the|some|his|her|its)?\s*(book|phone|laptop|cup|flower|balloon|pencil|camera|guitar|ball|gift|umbrella|heart|sign|ice cream|magnifier)s?\b/, {}],
  [/\b(?:drinking|sipping|having) (?:an? |some |its |his |her )?(?:cup of )?(?:tea|coffee|chai|cocoa|hot chocolate|milk)\b/, { holds: 'cup', pose: 'sitting' }], [/\b(?:playing|strumming) (?:an? |the |his |her )?guitar\b/, { holds: 'guitar', pose: 'sitting' }], [/\bplaying (?:with )?(?:an? |the )?(?:ball|football|cricket|soccer|basketball)\b/, { holds: 'ball', pose: 'standing' }],
  [/\b(?:taking|clicking) (?:an? |some )?(?:photos?|pictures?|selfies?)\b/, { holds: 'camera' }], [/\b(?:eating|licking) (?:an? |some )?ice ?creams?\b/, { holds: 'ice cream' }], [/\b(?:working|coding|typing)(?: on (?:an? |the |his |her |its )?(?:laptop|computer))?\b/, { holds: 'laptop', pose: 'sitting' }],
  [/\b(?:riding|driving|sailing|flying|cycling)(?: (?:on|in))?(?: (?:an?|the|his|her|its))?(?: (?:red|blue|green|small|little))?\s*(bicycle|bike|cycle|car|boat)?\b/, { pose: 'sitting' }], [/\b(?:sitting )?(?:on|in) (?:an?|the|his|her)\s*(bench|chair|boat|car|bicycle|bike)\b/, { pose: 'sitting' }],
  [/\b(?:sleeping|asleep|napping|dreaming)\b/, { mood: 'asleep', pose: 'sitting' }], [/\bsitting\b(?: down)?/, { pose: 'sitting' }], [/\bstanding\b/, { pose: 'standing' }], [/\b(?:waving|saying (?:hi|hello)|greeting)(?: (?:hello|hi|goodbye))?\b/, { pose: 'waving' }], [/\b(?:walking|strolling|running)\b/, { pose: 'walking' }], [/\b(?:jumping|dancing|celebrating)\b/, { pose: 'jumping', mood: 'happy' }],
  [/\bwith (?:an?|the|his|her|its)\s*(book|phone|laptop|cup|flower|balloon|pencil|camera|guitar|ball|gift|umbrella|ice cream|magnifier)\b(?: in (?:his|her|its) \w+)?/, {}], [/\bplaying\b(?: together)?/, { pose: 'jumping', mood: 'happy' }],
  [/\b(?:happy|smiling|cheerful|cute|friendly|laughing|joyful)\b/, { mood: 'happy' }], [/\b(?:sad|crying|unhappy)\b/, { mood: 'sad' }], [/\b(?:angry|grumpy|mad)\b/, { mood: 'angry' }], [/\b(?:surprised|shocked)\b/, { mood: 'surprised' }],
];
const where: [RegExp, string][] = [[/\b(?:in|during|on) (?:the )?(?:autumn|fall)(?: (?:season|day))?\b|\bautumn(?! tree)\b/, 'autumn'], [/\b(?:at|in|during) (?:the )?(?:night|moonlight)\b|\bunder (?:the )?(?:stars|moon)\b/, 'night'], [/\b(?:at|in|during) (?:the )?sun(?:set|rise)\b/, 'sunset'], [/\bin (?:the )?(?:snow|winter)\b/, 'snow'], [/\b(?:on|at) (?:the |a )?beach\b/, 'beach'], [/\bin (?:the |a )?(?:city|town|street)\b/, 'city'], [/\bin (?:the |a )?(?:forest|woods|jungle)\b/, 'forest'], [/\bin (?:the )?(?:mountains?|hills)\b/, 'mountains'], [/\bin (?:the |a )?desert\b/, 'desert'], [/\b(?:in|under) (?:the )?(?:sea|ocean|water)\b/, 'sea'], [/\bin (?:outer )?space\b|\bon the moon\b/, 'space'], [/\b(?:in|inside) (?:the |a |his |her )?(?:room|house|home|bedroom|library)\b/, 'room'], [/\bin (?:the |a )?(?:rain|monsoon)\b/, 'rain'], [/\bin (?:the |a )?(?:meadow|field|garden|park|grass|spring|summer)\b/, 'meadow']];

/**
 * "Draw a red fox reading a book under a tree in autumn", without a model. Null as soon as a word has no place in the picture,
 * unless `loose`: then it draws what it can, and the words it could not use come back in `left`.
 */
export function sceneFrom(words: string, loose = false): { scene: Scene; title: string; left: string[] } | null {
  let t = ` ${words.trim().toLowerCase().replace(/[.!?]+$/, '').replace(/[’]/g, "'")} `;
  const m = /^ (?:(?:please|can you|could you|asku|hey|i want you to|i want) )*(?:draw|illustrate|sketch|make|create|design)(?: me| us)?(?: (?:an?|the|one|some))?(?: (?:cute|nice|beautiful|simple|colou?rful|small|quick|wide|tall|square|vertical|landscape|portrait))*(?: (?:illustration|drawing|picture|sketch|scene|cartoon|image))?(?: (?:of|with|showing|where|that shows))? /.exec(t); if (!m) return null;
  if (!/draw|illustrat|sketch|picture|cartoon|scene/.test(m[0]) || /\b(?:logo|icon|poster|text|word|saying|named|called|says|photoshop|video|animat\w*|chart|graph|table of|excel|sheet|in (?:paint|illustrator|figma|canva))\b/.test(t)) return null;
  const title = t.slice(m[0].length).trim().replace(/^(?:an?|the) /, ''), format = /\b(wide|landscape|tall|portrait|vertical)\b/.exec(m[0])?.[1] ?? ''; t = ` ${t.slice(m[0].length).trim()} `; if (title.split(' ').length > 24) return null;
  const look: Partial<Part> = {}; let shape: Scene['shape'] = 'square', backdrop = '';
  const take = (r: RegExp) => { const g = r.exec(t); if (g) t = `${t.slice(0, g.index)} ${t.slice(g.index + g[0].length)}`; return g; };
  if (/wide|land/.test(format)) shape = 'wide'; else if (format) shape = 'tall'; else if (take(/\b(?:wide|landscape|wallpaper)\b/)) shape = 'wide'; else if (take(/\b(?:tall|portrait|vertical)\b/)) shape = 'tall';
  for (const [r, l] of doing) { const g = take(r); if (g) Object.assign(look, l, !g[1] ? (/^cycl/.test(g[0]) ? { rides: 'bicycle' } : {}) : Object.hasOwn(rides, known(g[1]) ?? '') ? { rides: known(g[1])! } : { holds: g[1] }); }
  const wears = [...t.matchAll(/\b(glasses|scarf|hat|crown|bow|headphones)\b/g)].map((x) => x[1]!); if (wears.length) { look.wears = wears; t = t.replace(/\b(?:wearing|with|and)?\s*(?:an?|the|his|her|its)?\s*(?:\w+ )?(?:glasses|scarf|hat|crown|bow|headphones)\b/g, (x) => (/\b(?:fox|cat|dog)\b/.test(x) ? x : ' ')); }
  for (const [r, b] of where) if (take(r)) backdrop ||= b;
  const count: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, '2': 2, '3': 3, '4': 4, '5': 5 }, found: { what: string; n: number; color?: string; at: number; size?: number }[] = [], options = [...new Set([...Object.keys(pieces), ...Object.keys(other)])].sort((a, b) => b.length - a.length).join('|');
  const each = new RegExp(`(?:\\b(an?|the|one|two|three|four|five|[2-5]|some|many|his|her|its) )?((?:(?:big|little|small|tiny|huge|baby|young|tall|cute|happy|beautiful|${Object.keys(colors).join('|')}) )*)\\b(${options})(?:es|s)?\\b`, 'g');
  t = t.replace(each, (_x, n: string | undefined, how: string, name: string, at: number) => { const what = known(name)!, c = how.split(' ').find((w) => colors[w]); found.push({ what, n: count[n ?? ''] ?? (/some|many/.test(n ?? '') ? 3 : 1), ...(c ? { color: colors[c] } : {}), at, ...(/big|huge|tall/.test(how) ? { size: 1.25 } : /little|small|tiny|baby/.test(how) ? { size: 0.72 } : {}) }); return ` # `; });
  const left = t.replace(/\b(?:under|beside|next to|near|with|and|by|in front of|behind|below|on|a|an|the|of|at|some|together|there|is|are|who|that|while)\b|[#,]/g, ' ').split(/\s+/).filter(Boolean); if (!found.length || (left.length && !loose)) return null;
  const isAlive = (w: string) => names.characters.includes(w), alive = found.filter((f) => isAlive(f.what)), rest = found.filter((f) => !isAlive(f.what)); if (alive.reduce((a, f) => a + f.n, 0) > 5 || rest.length > 6) return null;
  if (!alive.length && Object.keys(look).length) return null;
  const parts: Part[] = [], autumn = backdrop === 'autumn', sky = /^(?:sun|moon|star|cloud|plane|balloon|rocket)$/, large = /^(?:tree|autumn tree|pine|palm|cherry tree|house|building|mountain|tent)$/;
  let side = 0; for (const f of rest) for (let i = 0; i < Math.min(f.n, 4); i++) { const what = f.what === 'tree' && autumn && !f.color ? 'autumn tree' : f.what, k = f.size ?? 1;
    if (!alive.length && found.length === 1 && f.n === 1) parts.push({ what, x: 50, y: sky.test(what) ? 76 : 88, size: (sky.test(what) ? 54 : 72) * Math.min(k, 1.1), color: f.color }); else if (sky.test(what)) parts.push({ what, x: [78, 24, 50, 90][side++ % 4]!, y: [30, 26, 20, 40][i % 4]!, size: 20 * k, color: f.color });
    else if (large.test(what)) parts.push({ what, x: alive.length === 1 && rest.length === 1 && f.n === 1 ? 38 : [30, 74, 12, 90][side++ % 4]!, y: 84 - i, size: 78 * k, color: f.color }); else parts.push({ what, x: [78, 20, 90, 10][side++ % 4]!, y: 93, size: 24 * k, color: f.color }); }
  const n = alive.reduce((a, f) => a + f.n, 0); let i = 0; for (const f of alive) for (let j = 0; j < f.n; j++) { const middle = rest.some((r) => large.test(r.what)) && n === 1 ? 58 : 50, step = (n > 3 ? 19 : n > 2 ? 27 : 36) * (shape === 'wide' ? 0.78 : 1); parts.push({ what: f.what, x: middle + (i - (n - 1) / 2) * step, y: 91, size: (n > 3 ? 34 : n > 2 ? 40 : n > 1 ? 48 : rest.some((r) => large.test(r.what)) ? 56 : 64) * (shape === 'wide' && n > 1 ? 1.4 : 1) * (f.size ?? 1), flip: n > 1 && i >= n / 2, color: f.color, ...look }); i++; }
  const across = sizes[shape][1] / sizes[shape][0]; for (const p of parts) { const half = Math.min(45, p.size * across * (large.test(p.what) ? 0.36 : 0.46)); p.x = Math.min(100 - half, Math.max(half, p.x)); }
  if (found.some((f) => f.what === 'fish') && !backdrop) backdrop = 'sea'; if ((!backdrop || backdrop === 'sea') && (look.rides === 'boat' || found.some((f) => f.what === 'boat')) && backdrops.water) backdrop = 'water';
  return { scene: { shape, backdrop: backdrop || (alive.length || rest.some((r) => large.test(r.what)) ? 'meadow' : 'studio'), parts, extra: '' }, title: title[0]!.toUpperCase() + title.slice(1), left };
}
