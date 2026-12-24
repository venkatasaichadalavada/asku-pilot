import type { Route } from './types.ts';

/**
 * Routes as people ask for them out loud: "record a route", "do the route", "do the same route for Ravi". All of it is
 * plain code. A speech recogniser often writes "root" where "route" was said, so that is put right here, in one place,
 * and only where a route is meant: "square root of 16" and "the root folder" stay as they are.
 */

const verbs = 'record|recording|start|begin|make|create|add|save|keep|store|remember|turn|end|stop|finish|do|redo|run|rerun|play|replay|repeat|launch|fly|use|try|show|list|delete|remove|rename|edit';
/** Doing one. What it is done to or with may follow: "run the root on this sheet". */
const doing = 'do|redo|run|rerun|play|replay|repeat|launch|fly|use|try';
/** What may follow the word when a route is meant. A noun never does: "root folder", "root of 16", "root canal". */
const then = '(?=\\s*(?:$|[.,!?;:]|(?:for|but|with|again|now|please|okay|ok|called|named|using|this time|once more|one more time|thanks|thank you)\\b))';
/** After doing one, more may follow: where, for whom, and what comes next. */
const thenMore = then.replace('for|', 'for|on|in|at|to|and|then|here|instead|only|except|today|tomorrow|twice|');
const some = '(?:a|an|the|my|that|this|same|new|last|another|all|saved|any)';
const meant = [
  // "save this as a root", "do the roots", "run my root", "record a new root"
  new RegExp(`(\\b(?:${verbs})\\s+(?:(?:me|this|that|it|what i (?:do|did))\\s+)?(?:(?:as|into|in)\\s+)?(?:${some}\\s+)+)(roots?|routs?)${then}`, 'gi'),
  // "run the root on this sheet", "do the root and then close it"
  new RegExp(`(\\b(?:${doing})\\s+(?:me\\s+)?(?:${some}\\s+)+)(roots?|routs?)${thenMore}`, 'gi'),
  // Said short: "record root", "new root", "my roots"
  new RegExp(`(^(?:(?:ok|okay|yeah|yes|and|so|hey|hi|asku|please)[, ]+)*(?:record|run|do|start|new|a new|my|list|show)\\s+)(roots?|routs?)${then}`, 'gi'),
  // "same root for Ravi", "that root again"
  new RegExp(`(^(?:(?:ok|okay|yeah|yes|and|so|hey|hi|asku|please)[, ]+)*(?:the\\s+)?(?:same|that|last)\\s+)(roots?|routs?)${then}`, 'gi'),
  // "what roots do I have", "which roots are there"
  /(^(?:(?:ok|okay|so|hey|hi|asku)[, ]+)*(?:what|which|how many)\s+(?:are\s+)?(?:my\s+)?)(roots?)(?=\s+(?:do i have|have i (?:got|saved|made)|are there|did i save|can you (?:do|run))\b|\s*[?.!]*$)/gi,
  // "do I have any roots"
  /(^(?:(?:ok|okay|so|hey|hi|asku)[, ]+)*(?:do i have|have i got|are there) (?:any|some) (?:saved )?)(roots?)(?=(?: saved)?\s*[?.!]*$)/gi,
];
const right = (w: string) => w.replace(/(?:oot|out)(s?)$/i, (m, s: string) => (m[0] === 'O' ? `OUTE${s.toUpperCase()}` : `oute${s}`));
const rx = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** "Root" heard for "route", put right only in words that are about a route. `names` are the routes there are, for "weekly report root". */
export function hearRoute(words: string, names: string[] = []): string {
  let t = words; for (const m of meant) t = t.replace(m, (_all, before: string, w: string) => before + right(w));
  for (const n of names) {
    const name = n.trim().split(/\s+/).filter(Boolean).map(rx).join('\\s+'); if (!name) continue;
    t = t.replace(new RegExp(`((?<![\\p{L}\\p{N}])${name}\\s+)(roots?|routs?)${then}`, 'giu'), (_all, before: string, w: string) => before + right(w));
  }
  return t;
}

const hello = /^(?:(?:hey|hi|ok|okay|yeah|yes|yep|so|and|now|right|all right|alright)[, ]+)*(?:asku[, ]+)?(?:(?:can|could|will|would) you[, ]+)?(?:please[, ]+)?(?:(?:ok|okay)[, ]+)?/i;
const bye = /(?:[, ]+(?:please|okay|ok|now|thanks|thank you|asku|for me))+$/i;
const plain = (words: string, names: string[] = []) => hearRoute(words, names).trim().replace(/[\u2018\u2019]/g, "'").replace(hello, '').replace(/[.!?]+$/, '').replace(bye, '').trim();
const title = (t: string) => { const n = t.replace(/^[\s"“”'‘’]+|[\s"“”'‘’.!?]+$/g, '').replace(/\s+/g, ' ').slice(0, 60).trim(); return n ? n[0]!.toUpperCase() + n.slice(1) : ''; };
/** How a change begins: "for Ravi", "but change the phone number", "with November instead of October". */
const changes = /^(?:but|and|this time|only|except|for|with|to|using|on|in|instead|not|where|replac\w+|chang\w+|swap\w*|use)\b/i;
const runs = '(?:do|run|start|play|replay|repeat|launch|fly)';

/** The route most recently saved or run. `loose` while nothing else was done since, which is when "do it again" means that route. */
export interface LastRoute { id: string; loose: boolean }
export type RouteSaid =
  /** Start watching. `kept` when "this" may be the task that was just done, which can be saved as it is. */
  | { do: 'record'; name: string; kept: boolean }
  | { do: 'run'; route: Route; change: string }
  /** Several routes, and the words do not say which. */
  | { do: 'which'; names: string[]; change: string }
  | { do: 'list'; names: string[] }
  | { do: 'none' };

/**
 * What the words ask for when they are about routes without naming one. Null when they are about something else, or name
 * a route themselves ("weekly report for Ravi"), which is found the usual way.
 */
export function routeSaid(routes: Route[], words: string, last: LastRoute | null = null): RouteSaid | null {
  const names = routes.map((r) => r.name), t = plain(words, names); let m: RegExpExecArray | null;
  if (!t) return null;
  // Recording
  if ((m = /^(?:record|(?:start|begin) recording|recording)(?: me)? (?:a|an|another|the|my|this|that)?(?: ?new)? ?route(?: (?:called|named) (.+))?$/i.exec(t)) || (m = /^(?:start|begin|make|create|add)(?: me)? (?:a|an|another)(?: new)? route(?: (?:called|named) (.+))?$/i.exec(t)) || (m = /^(?:make |create |add |start |begin )?(?:a )?new route(?: (?:called|named) (.+))?$/i.exec(t))) return { do: 'record', name: title(m[1] ?? ''), kept: false };
  if (/^(?:(?:start|begin) recording|record)(?: (?:this|that|me|what i do|what i am doing|what i'm doing))?(?: as (?:a|my)(?: new)? route)?$/i.test(t)) return { do: 'record', name: '', kept: false };
  if (/^(?:save|keep|remember|store|make|turn) (?:this|that|it|what i (?:do|did))(?: as| into| in)? (?:a|my|the)(?: new)? routes?$/i.test(t)) return { do: 'record', name: '', kept: true };
  // The ones there are
  if (/^(?:(?:show|list|tell)(?: me)? (?:my|the|all my|all the) routes|(?:what|which|how many) (?:are )?(?:my )?routes(?: (?:do i have|have i (?:got|saved|made)|are there|did i save|can you (?:do|run)))?|(?:do i have|have i got|are there) (?:any|some) (?:saved )?routes(?: saved)?|(?:list|show) routes|my routes)$/i.test(t)) return routes.length ? { do: 'list', names } : { do: 'none' };
  // Doing one without saying its name
  let how: 'any' | 'same' | 'it' | null = null, rest = '';
  if ((m = new RegExp(`^${runs}(?: me)?(?: (the|my|a|that|this))?( same| last| saved| new)? routes?( again| once more| one more time)?(?:[\\s,:;]+(.*))?$`, 'i').exec(t))) { how = m[2] || m[3] || /^(?:that|this)$/i.test(m[1] ?? '') ? 'same' : 'any'; rest = m[4] ?? ''; }
  else if ((m = new RegExp(`^(?:${runs} )?(?:the )?(?:(?:same|that|last) route|same(?: (?:thing|one))?(?= again| once more| one more time))(?: again| once more| one more time)?(?:[\\s,:;]+(.*))?$`, 'i').exec(t))) { how = 'same'; rest = m[1] ?? ''; }
  else if ((m = new RegExp(`^(?:${runs} (?:it|that|this)(?: one)? (?:again|once more|one more time)|again|once more|one more time)(?:[\\s,:;]+(.*))?$`, 'i').exec(t))) { how = 'it'; rest = m[1] ?? ''; }
  if (!how) return null;
  rest = rest.trim(); if (rest && !changes.test(rest)) return null;
  const was = last ? routes.find((r) => r.id === last.id) : undefined;
  // "Do it again" is about whatever was done last. Only when that was a route is it for here.
  if (how === 'it' && !(was && last!.loose)) return null;
  if (!routes.length) return { do: 'none' };
  const route = how === 'any' ? (routes.length === 1 ? routes[0] : last?.loose ? was : undefined) : was ?? (routes.length === 1 ? routes[0] : undefined);
  return route ? { do: 'run', route, change: rest } : { do: 'which', names, change: rest };
}

/** "Do the route", said in answer to "save it?": they take it as saved and want it done. */
export const runsRoute = (words: string) => new RegExp(`^${runs}(?: me)?(?: (?:the|my|a|that|this))?(?: same| last| saved| new)? routes?(?: again| now)?$`, 'i').test(plain(words));

/** "A, B and C", the way one says a short list. */
export const listedNames = (names: string[], most = 6) => { const n = names.slice(0, most).map((x) => `“${x}”`), more = names.length - n.length; return more > 0 ? `${n.join(', ')} and ${more} more` : n.length < 2 ? n[0] ?? '' : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`; };
