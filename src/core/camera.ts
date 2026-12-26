export type Spot = 'head' | 'nose' | 'mouth' | 'chin';
/** What Asku can do with the camera, and the words for it. Pictures from the camera are only ever used on this computer. */
export type CameraDo =
  | { do: 'open' } | { do: 'close' } | { do: 'names'; names: string[] } | { do: 'place'; at: Spot } | { do: 'swap' } | { do: 'caption'; name: string; text: string }
  | { do: 'play'; goal: number } | { do: 'stop' } | { do: 'reset' } | { do: 'point'; name: string; by: number };

const title = (s: string) => s.trim().split(/\s+/).map((w) => w[0]!.toUpperCase() + w.slice(1)).join(' ');
const filler = /\b(hey|asku|keep|put|set|write|my|name'?s?|is|as|his|her|their|the|other|others?|one|persons?|guy|girl|i'?m|he'?s|she'?s|we'?re|i|am|he|she|they|are|call|me|him|them|us|this|that|we|left|on|right|side|to|friend'?s?|brother'?s?|sister'?s?|please|above|over|heads?|our|show|with|a|an|of|it|and)\b/gi;
const numbers: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, seven: 7, ten: 10 };
const count = (s: string | undefined) => (s ? numbers[s] ?? Number(s) : NaN);

function names(t: string): string[] | null {
  if (!/^(?:keep|put|set|write|show|call|names?|my|his|her|our|i'?m|i am|we|we're|this is|(?:on )?(?:the )?(?:left|right|person|one|guy|girl)\b)/i.test(t)) return null;
  if (!/\b(names?|call (?:me|us|him|her|them)|i am|i'm|we are|we're|this is|(?:left|right) is|on the (?:left|right))\b/i.test(t)) return null;
  const list = t.split(/,|\band\b|&/i).map((p) => p.replace(filler, ' ').replace(/[^\p{L}\p{M} '-]/gu, ' ').replace(/\s+/g, ' ').trim()).filter((p) => p && p.split(' ').length <= 3).map(title);
  if (!list.length || list.length > 4) return null;
  // Names go from left to right, the way people see themselves on the screen.
  return /\bright\b/i.test(t) && /\bleft\b/i.test(t) && t.search(/\bright\b/i) < t.search(/\bleft\b/i) ? list.reverse() : list;
}

/** The camera commands in what was said, or null when it is about something else. */
export function cameraWords(words: string, now: { open: boolean; playing: boolean }): CameraDo[] | null {
  const said = words.trim().replace(/[.!?]+$/, '').replace(/’/g, "'").replace(/^(?:hey |ok(?:ay)? )?(?:asku[, ]+)?(?:no[,.]? (?=(?:please|can you|could you|open|turn on|start|show|switch on)\b))?(?:please |can you |could you |let'?s |now )*/i, ''), s = said.toLowerCase();
  const rps = /\b(?:rock|stone)[, ]+paper(?:[, ]+(?:and )?|\s+)scissors?\b/.test(s);
  if (/^(?:close|quit|exit|turn off|stop|hide|switch off) (?:the |my )?(?:camera|webcam)(?: app| window)?$/.test(s)) return [{ do: 'close' }];
  // Where the camera's window goes is about the window, not about a name on somebody's head.
  if (/^(?:put|move|keep|send|set|place|make|bring|take) (?:the |my )?(?:camera|webcam)\b/.test(s) && !/^(?:bring|get) .+ back(?: up)?$/.test(s)) return null;
  if (/^(?:bring|get) (?:the |my )?(?:camera|webcam)(?: app| window)? back(?: up)?$/.test(s)) return [{ do: 'open' }];
  const open = /^(?:open|turn on|start|show|switch on|use|bring back|get back|restore|unminimi[sz]e)(?: up)? (?:the |my |your )?(?:camera|webcam)\b(?: app\b| window\b)?(?:,? (?:and|then)(?: then)? |, )?(.*)$/.exec(s);
  if (open) {
    if (!open[1]) return [{ do: 'open' }];
    const rest = cameraWords(said.slice(said.length - open[1].length), { ...now, open: true });
    return rest && [{ do: 'open' }, ...rest];
  }
  if (rps && /^(?:play|start|rock|stone|again|a game|another|new|best of|first to|we|i want|i'd like)\b/.test(s)) {
    if (now.playing && !/\b(play|start|again|new|first to|best of)\b/.test(s)) return [];   // the players count out loud
    const first = count(/\bfirst to (\w+)/.exec(s)?.[1]), best = count(/\bbest of (\w+)/.exec(s)?.[1]);
    return /\bhow\b|\brules?\b|\bhistory\b/.test(s) ? null : [{ do: 'play', goal: first >= 1 && first <= 20 ? first : best >= 1 && best <= 39 ? Math.ceil(best / 2) : 3 }];
  }
  if (!now.open) return null;
  if (/^(?:play|start|go)?\s*(?:again|a new game|new game|one more(?: game| time)?|rematch)$/.test(s)) return [{ do: 'play', goal: 3 }];
  if (/^(?:stop|end|finish|quit)(?: (?:the |this )?(?:game|playing|match))?$/.test(s)) return now.playing ? [{ do: 'stop' }] : /game|playing|match/.test(s) ? [{ do: 'stop' }] : null;
  if (/^(?:reset|clear|restart) (?:the )?(?:scores?|points|game)$/.test(s)) return [{ do: 'reset' }];
  if (/^(?:swap|switch|change|flip|exchange) (?:the |our )?names?(?: around)?$/.test(s)) return [{ do: 'swap' }];
  const point = /^(?:give|add) (.+?) (a|an|one|two|three|\d+)(?: more)? points?$|^(?:a |one )?point (?:for|to) (.+)$/.exec(s);
  if (point) return [{ do: 'point', name: title(point[1] ?? point[3]!), by: Math.min(100, count(/^an?$/.test(point[2] ?? 'a') ? 'one' : point[2]) || 1) }];
  // "Keep my name on my nose" is about where the label goes, and may say the name too.
  const spot = /^(?:keep|put|set|move|show|write|place|i want)\b(.*?)\b(?:on|over|above|below|under|at|to|near)\b.*?\b(nose|mouth|lips|chin|beard|head|forehead|hair|face)\b/.exec(s);
  if (spot && /\b(?:names?|it|that|this|labels?|tags?|them)\b/.test(spot[1]!)) {
    const at: Spot = spot[2] === 'nose' || spot[2] === 'face' ? 'nose' : /mouth|lips/.test(spot[2]!) ? 'mouth' : /chin|beard/.test(spot[2]!) ? 'chin' : 'head';
    const who = names(said.slice(0, s.search(/\b(?:on|over|above|below|under|at|to|near)\b/)));
    return [...(who ? [{ do: 'names', names: who } as const] : []), { do: 'place', at }];
  }
  const caption = /^(?:write|put|show) ["“]?(.+?)["”]? (?:on|above|over) (.+?)(?:'s)?(?: head)?$/.exec(s);
  if (caption && !/\bnames?\b/.test(caption[1]!)) return [{ do: 'caption', name: title(caption[2]!), text: said.slice(s.indexOf(caption[1]!), s.indexOf(caption[1]!) + caption[1]!.length) }];
  const n = names(said);
  return n && [{ do: 'names', names: n }];
}

export interface Box { x: number; y: number; w: number; h: number; /** The tip of the nose, when it was found. */ nose?: { x: number; y: number } }
/** The same face found in several cuts of the picture counts once. The surest one stays. */
export function once(found: (Box & { sure: number })[]): Box[] {
  const kept: Box[] = [];
  for (const { sure: _, ...b } of [...found].sort((a, c) => c.sure - a.sure)) {
    const same = kept.some((k) => { const w = Math.min(k.x + k.w, b.x + b.w) - Math.max(k.x, b.x), h = Math.min(k.y + k.h, b.y + b.h) - Math.max(k.y, b.y); return w > 0 && h > 0 && w * h > 0.35 * Math.min(k.w * k.h, b.w * b.h); });
    if (!same) kept.push(b);
  }
  return kept;
}
export interface Someone { id: number; box: Box; seen: number; name: string; caption: string; points: number }
const middle = (b: Box) => [b.x + b.w / 2, b.y + b.h / 2] as const;

/** Keeps each name with its face from one picture to the next, by where the face is. Nobody's face is recognized or stored. */
export class People {
  list: Someone[] = [];
  private next = 1;
  private waiting: string[] = [];
  /** Boxes run from 0 to 1 across the picture as it is shown, so the person on the left is on the left. */
  update(boxes: Box[], now: number): void {
    const free = new Set(boxes), pairs = this.list.flatMap((p) => boxes.map((b) => { const [ax, ay] = middle(p.box), [bx, by] = middle(b); return { p, b, d: Math.hypot(ax - bx, ay - by) / Math.max(p.box.w, b.w) }; })).sort((a, b) => a.d - b.d), done = new Set<Someone>();
    // The longer a face was away, the further it may have moved.
    for (const { p, b, d } of pairs) if (!done.has(p) && free.has(b) && d < 0.9 + (now - p.seen) / 400) { p.box = b; p.seen = now; done.add(p); free.delete(b); }
    for (const b of [...free].sort((a, c) => a.x - c.x)) this.list.push({ id: this.next++, box: b, seen: now, name: this.waiting.shift() ?? '', caption: '', points: 0 });
    // Someone with a name can leave and come back; a passer-by is forgotten.
    this.list = this.list.filter((p) => now - p.seen < (p.name ? 60_000 : 1500));
  }
  here(now: number): Someone[] { return this.list.filter((p) => now - p.seen < 700).sort((a, b) => a.box.x - b.box.x); }
  call(names: string[], now: number): void {
    const here = this.here(now); this.waiting = names.slice(here.length);
    // One new name with two people there goes to someone without one.
    const open = names.length < here.length ? here.filter((p) => !p.name) : here;
    names.slice(0, here.length).forEach((n, i) => { const p = (open.length >= names.length ? open : here)[i]!; for (const o of this.list) if (o !== p && o.name === n) o.name = ''; p.name = n; });
  }
  swap(now: number): void { const [a, b] = this.here(now); if (a && b) { [a.name, b.name] = [b.name, a.name]; [a.points, b.points] = [b.points, a.points]; } }
  find(name: string): Someone | undefined { const want = name.toLowerCase(); return this.list.find((p) => p.name.toLowerCase() === want) ?? this.list.find((p) => p.name && want.includes(p.name.toLowerCase())); }
}

export type Shape = 'rock' | 'paper' | 'scissors';
/** Reads a hand from its 21 points. A finger is out when its tip is clearly further from the wrist than its middle joint. */
export function shapeOf(hand: { x: number; y: number }[], ratio = 1): Shape | null {
  if (hand.length < 21) return null;
  const far = (i: number) => Math.hypot((hand[i]!.x - hand[0]!.x) * ratio, hand[i]!.y - hand[0]!.y), out = ([[8, 6], [12, 10], [16, 14], [20, 18]] as const).map(([tip, joint]) => far(tip) > far(joint) * 1.1), n = out.filter(Boolean).length;
  if (out[0] && out[1] && !out[2] && !out[3]) return 'scissors';
  return n >= 3 ? 'paper' : n === 0 ? 'rock' : null;
}
/** 1 when the first wins, 2 when the second does, 0 for a tie. */
export function winner(a: Shape, b: Shape): 0 | 1 | 2 { return a === b ? 0 : { rock: 'scissors', paper: 'rock', scissors: 'paper' }[a] === b ? 1 : 2; }
/** What a hand showed most often during the moment that counts. */
export function mostSeen(shapes: Shape[]): Shape | null {
  const n = new Map<Shape, number>(); for (const s of shapes) n.set(s, (n.get(s) ?? 0) + 1);
  const [best] = [...n].sort((a, b) => b[1] - a[1]); return best && best[1] >= 2 ? best[0] : null;
}
