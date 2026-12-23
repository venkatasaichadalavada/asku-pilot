import { browsers } from './sites.ts';
import type { ScreenElement, Snapshot } from './types.ts';

/** "Look at this video until it reaches 100K views": something Asku goes back to by himself until it is so, or until a set time. */
export interface Watch {
  /** What they pointed at or named: "this video", "the price". For a task, the task itself. */ what: string;
  kind: 'number' | 'text' | 'change' | 'task';
  goal: number | string | null; compare: 'atLeast' | 'atMost';
  everyMinutes: number; stopAt: number;
  /** What the number counts, such as views, or price. */ of: string;
  /** The goal in their own words: "1 lakh views". */ said: string;
  /** What to look for, as a sentence: "it reaches 1 lakh views". */ until: string;
  /** No time was given, so it ends after 24 hours. */ day: boolean;
  /** "Every time it changes": goes on after the first. */ again: boolean;
}
/** One that is running, kept with the settings. */
export interface Watching extends Watch { id: string; /** Read in the background. Empty for one that needs an app or a sign-in. */ url: string; title: string; value: string; checked: number; next: number; fails: number }
export interface Reading { value: string; n: number | null; reached: boolean }

const minute = 60_000, dayLong = 24 * 60 * minute;
export const maxWatches = 10;
const small: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30, fifty: 50, few: 3, other: 2, 'couple of': 2, 'a couple of': 2, 'half a': 0.5, 'half an': 0.5, 'one and a half': 1.5 };
const units: Record<string, number> = { hundred: 100, 'hundred thousand': 1e5, k: 1e3, thousand: 1e3, m: 1e6, mn: 1e6, million: 1e6, b: 1e9, bn: 1e9, billion: 1e9, l: 1e5, lakh: 1e5, lac: 1e5, crore: 1e7, cr: 1e7 };
const unit = '(?:hundred thousand|hundred|k|thousand|mn|million|m|bn|billion|b|lakhs?|lacs?|crores?|cr|l)';
const digits = '\\d[\\d,]*(?:\\.\\d+)?', money = '(?:[$₹£€]|\\brs\\.?|\\binr|\\busd)', coin = '(?:dollars?|bucks|rupees|rs|pounds|euros|usd|inr)';
const nouns = 'views?|likes?|subscribers?|followers?|comments?|votes?|signatures?|members?|reviews?|points?|shares?|downloads?|stars?|plays?|listeners?|bids?|people|percent|degrees?|runs?|goals?|sales';
const asNumber = (n: string, u = '') => Math.round(Number(n.replace(/,/g, '')) * (units[u.toLowerCase().replace(/s$/, '')] ?? 1) * 100) / 100;
const plural = (n: string) => (/^(?:people|percent|sales)$/.test(n) ? n : n.replace(/s$/, '') + 's');

/** "100K views", "1 lakh", "$199.99", "half a million likes", in what someone says. */
function amount(t: string): { n: number; said: string; of: string } | null {
  const m = new RegExp(`(${money})?\\s*(${digits}|\\b(?:half an?|an?|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|fifty)(?= ${unit}\\b))(?: ?(${unit})\\b)?\\+?(?: ?(%|${coin}\\b))?(?: (?:more )?(${nouns})\\b)?`, 'i').exec(t); if (!m) return null;
  if (/^\s*(?:[ap]\.?m\b|o.?clock|minutes?|mins?|hours?|hrs?|days?|weeks?|seconds?)/i.test(t.slice(m.index + m[0].length)) || /^:\d/.test(t.slice(m.index + m[0].length))) return null;
  const word = small[m[2]!.toLowerCase()], n = word === undefined ? asNumber(m[2]!, m[3]) : word * (units[m[3]!.toLowerCase().replace(/s$/, '')] ?? 1);
  const about = new RegExp(`\\b(${nouns}|price|cost|temperature)(?: count)?\\b`, 'i').exec(t)?.[1]?.toLowerCase();
  const of = m[5]?.toLowerCase() ?? (m[1] || (m[4] && m[4] !== '%') ? 'price' : m[4] ? 'percent' : about === 'cost' ? 'price' : about === 'temperature' ? 'degrees' : about) ?? '';
  return Number.isFinite(n) ? { n, said: m[0].trim(), of: of === 'price' ? of : of && plural(of) } : null;
}

const clock = '(?:(noon|midnight)|(\\d{1,2})(?:[:. ](\\d{2}))?(?: ?([ap])\\.?m\\b\\.?)?(?: ?o.?clock)?)(?: (?:in the )?(morning|afternoon|evening|at night))?(?: (today|tonight|tomorrow))?';
const stops = 'until|till|til|up ?to|(?:and |then |but )*stops?(?: it| that| this| checking| watching| looking| refreshing| doing (?:it|this|that))? (?:at|by|around)|(?:and |then )?(?:finish|end)(?: it)? at';
const untilTime = new RegExp(`,? ?\\b(?:${stops}) (?:around |about )?(?:(tomorrow|tonight),? (?:at )?)?${clock}(?=$|,| (?:and|or|then|but|tell|let|every|check|keep|please)\\b)`, 'i');
const untilPart = /,? ?\b(?:until|till|til) (?:the )?(?:(tomorrow)(?: (morning|afternoon|evening|night))?|(morning|afternoon|evening|night|tonight|end of (?:the )?day))(?=$|,| (?:and|or|then|tell|let|every)\b)|,? ?\b(?:all|the whole|for the whole|for the rest of the|for the) day\b/i;
const span = /,? ?\b(?:and |then |but )*(?:for|stops?(?: it| checking| watching)? after|over)(?: the)?(?: next| another)? (\d+(?:\.\d+)?|one and a half|half an?|a couple of|an?|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty)[ -]?(minutes?|mins?|hours?|hrs?|days?)(?=$|,| (?:and|then|but|or|tell|let|keep|check|every|refresh|please)\b)/i;
const gap = /,? ?\b(?:(?:in|after|once|at) )?(?:every|each) (?:(\d{1,3}|an?|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|half an?|few|a couple of|couple of|other) )?(seconds?|secs?|minutes?|mins?|hours?|hrs?)\b/i;
const parts: Record<string, number> = { morning: 8, afternoon: 14, evening: 18, night: 21, tonight: 21 };

/** When it should end, and the words that said so. */
function readStop(t: string, now: Date): { at: number; text: string } | null {
  const day = (h: number, m = 0, plus = 0) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + plus, h, m).getTime(), later = (h: number, m = 0) => { const x = day(h, m); return x > now.getTime() ? x : day(h, m, 1); };
  const s = span.exec(t); if (s) { const n = small[s[1]!.toLowerCase()] ?? Number(s[1]); return { at: now.getTime() + Math.min(7 * dayLong, n * (/^h/i.test(s[2]!) ? 60 : /^d/i.test(s[2]!) ? 1440 : 1) * minute), text: s[0] }; }
  const m = untilTime.exec(t);
  const c = m && { early: m[1], word: m[2], h: m[3], min: m[4], half: m[5], part: m[6], late: m[7] };
  if (c) {
    const next = /tomorrow/i.test(`${c.early} ${c.late}`), min = Number(c.min ?? 0); let h = c.word ? (/noon/i.test(c.word) ? 12 : 0) : Number(c.h); if (h > 23 || min > 59) return null;
    const half = c.half?.toLowerCase() ?? (/afternoon|evening|night/i.test(`${c.part} ${c.early} ${c.late}`) ? 'p' : /morning/i.test(c.part ?? '') || next ? 'a' : '');
    if (half === 'p' && h < 12) h += 12; else if (half === 'a' && h === 12) h = 0;
    // A bare "6:30" is the next time the clock shows it, morning or evening.
    const at = next ? day(h, min, 1) : half || c.word || h > 12 ? later(h, min) : Math.min(later(h % 12, min), later(h % 12 + 12, min));
    return { at, text: m![0] };
  }
  const p = untilPart.exec(t); if (!p) return null;
  return { text: p[0], at: p[1] ? (p[2] ? day(parts[p[2].toLowerCase()]!, 0, 1) : now.getTime() + dayLong) : p[3] && parts[p[3].toLowerCase()] ? later(parts[p[3].toLowerCase()]!) : day(23, 59) };
}
/** "Stop at 6:30", said on its own about something that is running. */
export function stopTime(words: string, now: Date): number | null {
  const t = tidy(words), s = /^(?:stop|until|till|only|for|and stop)\b/i.test(t) ? readStop(t.replace(/^only /i, ''), now) : null;
  return s && !t.replace(/^only /i, '').replace(s.text, '').trim() ? s.at : null;
}

const tidy = (s: string) => s.trim().replace(/[“”"]/g, '').replace(/[’]/g, "'").replace(/\s+/g, ' ').replace(/[.!?,]+$/, '').replace(/^(?:(?:hey|hi|ok|okay|asku|also|then|and|now|please|just|can you|could you|will you|would you|you have to|you need to|i want you to|i need you to|i would like you to)[, ]+)+/i, '').replace(/[, ]+(?:please|for me|thanks|thank you)$/i, '');
const tell = "(?:(?:tell|notify|alert|inform|ping|update|remind|warn) me|let me know|give me (?:an? )?(?:alert|notification|shout|heads up))(?: (?:about it|that|then|immediately|right away))?";
const tells = new RegExp(`\\b${tell}\\b`, 'i');
const opener = /^(?:keep|continue|every|each|for|until|till|when|whenever|once|as soon as|the moment|if|watch|look|check|refresh|reload|monitor|track|follow|observe|see|wait|stay|tell me|let me know|notify me|alert me|inform me|ping me|warn me|remind me|update me|give me|repeat)\b/i;
const keeping = /\bkeep(?: on)? (?:(?:an |your )?eyes? (?:on|at)|(\w+ing))\b|\bcontinue (?:to )?(\w+)|\b(?:continuously|constantly|repeatedly|again and again|over and over(?: again)?|non ?-?stop)\b/i;
/** These go on in one go. Coming back to them every few minutes is not what is meant. */
const oneGo = /^(?:go|scroll|play|listen|type|writ|talk|mov|record|walk|read|driv|sing|runn?|stream|sitt?|stand|wait|sleep|quiet|hold|sav|stor|us|work|liv|sound|shar|post|send|call|messag|lik|click|press|buy|order|pay)ing$/i;
const pageWork = /^(?:check|refresh|reload|watch|monitor|look|track|search|do|try|repeat|test|see|follow|observ)/i;
const pointer = /\b(?:this|that|it|these|(?:the )?(?:page|site|website|tab|video|song|link|listing|price|score|status|stock|rank|rate|result|count|number|total|views?|likes?|subscribers?|tickets?|seats?|slots?|appointments?|order|delivery|flight|something|anything))\b/i;
const mail = /\b(?:e-?mails?|inbox|gmail|outlook|messages?|whatsapp|texts?|slack|notifications?|folder|downloads|desktop|file)\b/i;
const base = (g: string) => { const w = g.toLowerCase().replace(/ing$/, ''); return ({ do: 'do', see: 'see', tr: 'try', try: 'try', observ: 'observe', updat: 'update', writ: 'write', tak: 'take', mak: 'make', clos: 'close', tell: 'tell', chang: 'change' } as Record<string, string>)[w] ?? (/([bdgmnpt])\1$/.test(w) ? w.slice(0, -1) : w); };

/** Reads a request to keep going back to something. Null when it is not clearly one: "watch Avengers" and "keep it" are something else. */
export function watchRequest(words: string, now: Date): Watch | null {
  // The computer's own updates have a page in its settings.
  if (/^(?:(?:please|can you|could you|asku)[, ]+)*check for (?:(?:any|new|mac|macos|windows|software|system) )*updates?(?: please)?[.!?]*$/i.test(words.trim())) return null;
  let t = tidy(words); const at = now.getTime();
  if (!opener.test(t) || /\bautomations?\b/i.test(t)) return null;
  // Looking after somebody is not looking at a page.
  if (/\b(?:baby|babies|kids?|child(?:ren)?|toddler|dog|cat|puppy|oven|stove|weather outside|house|car)\b/i.test(t) && /^keep (?:an )?eyes? /i.test(t)) return null;
  const g = gap.exec(t); let every = 0;
  if (g) { const n = g[1] ? small[g[1].toLowerCase()] ?? Number(g[1]) : 1; every = Math.max(1, Math.min(1440, Math.round(n * (/^h/i.test(g[2]!) ? 60 : /^s/i.test(g[2]!) ? 1 / 60 : 1)))); t = t.replace(g[0], ' ').trim(); }
  const stop = readStop(t, now); if (stop) t = t.replace(stop.text, ' ');
  t = t.replace(/\s+/g, ' ').replace(/ ,/g, ',').replace(/^(?:[\s,]+|and |then |please |to )+|(?:[\s,]+|\band|\bthen)+$/gi, '').trim();
  const kept = keeping.exec(t), wants = tells.test(t), going = !!kept || !!every || /^(?:refresh|reload|monitor|track)\b/i.test(t);
  if (kept?.[1] && oneGo.test(kept[1])) return null;
  const made = (w: Partial<Watch> & Pick<Watch, 'what' | 'kind'>): Watch => ({ goal: null, compare: 'atLeast', of: '', said: '', until: '', again: false, everyMinutes: every || (w.kind === 'task' ? 5 : 2), stopAt: stop?.at ?? at + dayLong, day: !stop, ...w });

  const c = /\b(until|till|til|whenever|when|once|as soon as|the moment|if|(?:every|each) time)\s+(.+)$/i.exec(t), link = c?.[1]!.toLowerCase() ?? '';
  const before = (c ? t.slice(0, c.index) : t).replace(new RegExp(`(?:,|\\band\\b|\\bthen\\b|\\s)*${tell}\\s*$`, 'i'), '').trim();
  const thing = before.replace(keeping, ' ').replace(/^\s*(?:watch|look(?:ing)?(?: at)?|check(?:ing)?(?: on)?|refresh|reload|monitor|track|follow|observe|see|wait|stay|on|at|for|to)\b/gi, ' ').replace(/\s+/g, ' ').replace(/^(?: ?(?:at|on|for|to|and) )+|[ ,]+$/g, '').trim();
  if (c) {
    const till = /^(?:until|till|til)$/.test(link), over = /^(?:whenever|every time|each time)$/.test(link);
    const clause = c[2]!.replace(new RegExp(`(?:[, ]+(?:and|then|please|just))*[, ]+${tell}$`, 'i'), '').replace(/[, ]+(?:and )?(?:then )?(?:refresh|reload|check|look)(?: at)?(?: it| this| the page)?$/i, '').replace(/,? keep (?:checking|refreshing|looking|watching)(?: (?:it|this))?$/i, '').trim();
    const mine = /^(?:i|we)\b/i.test(clause) && !/^i (?:get|receive|have) /i.test(clause);
    // "Tell me if" and "check if" are asked once. "Look when" is a question.
    if (till ? !(wants || going || /^(?:watch|look|check|see|observe|follow|wait|stay|until|till)\b/i.test(t)) : link === 'if' ? !(going || stop) : !(wants || going)) return null;
    if (!mine) {
      // A mailbox or a folder is not a page to read. That takes a look at the app.
      if (mail.test(`${thing} ${clause}`) && !/\b(?:done|finished)$/i.test(clause) && (till || /\b(?:new|get|gets|receive|comes?|arrives?|replies|reply|answers?)\b/i.test(clause))) return made({ what: thing ? sentence(before.replace(keeping, (_, v) => (v ? base(v) : 'check'))) : `Look whether ${clause}`, kind: 'task', until: clause.replace(/^i\b/i, 'you'), again: over });
      const found = condition(clause, till, going, !!stop || going || /^(?:watch|follow|observe)\b/i.test(t)); if (!found) return null;
      const subject = clause.replace(/\s+(?:reach|hit|get|cross|touch|pass|has|have|is|are|go|come|drop|fall|become|exceed|show|say|chang|update|move|below|above|under|over)(?:e?s|ing)?\b.*$/i, '').trim();
      const what = thing && !/^(?:it|this|that)$/i.test(thing) ? thing : /^(?:it|this|that)$/i.test(subject) && thing ? thing : subject || thing || 'this';
      if (found.kind === 'number' && !found.of && /\b(?:video|song|clip|trailer|reel|short)\b/i.test(what)) { found.of = 'views'; found.said += ' views'; found.until += ' views'; }
      return made({ ...found, what, again: over && found.kind === 'change' });
    }
    if (!till) return null;
  }
  // No condition: it goes on until the time they gave.
  if (/^(?:watch|look|monitor|check|follow|track)\b.* for (?:any )?(?:changes?|updates?)\b/i.test(t) && !(/^(?:check|look) for\b/i.test(t) && !going && !stop && !wants) || (going && /\b(?:any )?changes?$/i.test(before))) return made({ what: thing.replace(/ ?(?:for |about )?(?:any )?(?:changes?|updates?)$/i, '') || 'this page', kind: 'change', of: about(t), until: `${called(about(t), 'the page')} changes` });
  if (!(kept || (every && (stop || every < 5)) || (stop && /^(?:check|refresh|reload|monitor|track)\b/i.test(t)))) return null;
  if (!thing && /^(?:refresh|reload)/i.test(kept?.[1] ?? kept?.[2] ?? t)) return made({ what: 'this page', kind: 'change', until: 'the page changes', again: true });
  if (!thing || (kept && !stop && !every && !pageWork.test(kept[1] ?? kept[2] ?? 'watch')) || (/watch/i.test(kept?.[0] ?? t) && /\b(?:video|movie|film|show|series|episode|tv)\b/i.test(thing))) return null;
  if (/^(?:this|it|that|(?:this|that|the) (?:web ?)?(?:page|site|website|tab|listing|score|price|stock price|link))$/i.test(thing) && !/^do/i.test(kept?.[1] ?? '')) return made({ what: thing, kind: 'change', of: about(thing), until: `${called(about(thing), 'the page')} changes`, again: true });
  if (/^do/i.test(kept?.[1] ?? '') && /^(?:this|it|that|the same(?: thing)?)$/i.test(thing)) return made({ what: 'this', kind: 'task' });
  const task = sentence(before.replace(keeping, (_, a, b) => (a ? base(a) : b ?? (/eye/i.test(_) ? 'check' : ''))));
  return task.split(' ').length > 1 ? made({ what: task, kind: 'task' }) : null;
}
const sentence = (s: string) => { const x = s.replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, ''); return x ? x[0]!.toUpperCase() + x.slice(1) : ''; };
const about = (t: string) => (/\bscore\b/i.test(t) ? 'score' : /\b(?:price|cost|rate)\b/i.test(t) ? 'price' : /\b(view|like|subscriber|follower|comment|vote)s?\b/i.exec(t)?.[1]?.toLowerCase().concat('s') ?? '');
const called = (of: string, or: string) => (of === 'score' || of === 'price' ? `the ${of}` : of ? `the number of ${of}` : or);

function condition(clause: string, till: boolean, going: boolean, sure: boolean): (Partial<Watch> & Pick<Watch, 'kind'>) | null {
  const down = /\b(?:below|under|less than|lower than|cheaper|at most|or less|drops?|falls?|(?:goes?|comes?|gets?) down|down to)\b/i.test(clause), says = /\b(?:says?|shows?|reads|displays?)\b(?: that)?(?: it(?:'s| is))? (.+)$/i.exec(clause);
  const n = amount(clause), verb = /\b(?:reach(?:es)?|hits?|gets?|cross(?:es)?|touch(?:es)?|pass(?:es)?|has|have|is|are|it's|goes|go|comes?|drops?|falls?|becomes?|exceeds?|shows?|says?|above|below|under|over|more than|less than)\b/i.test(clause);
  if (n && verb) {
    const said = n.of === 'price' ? n.said : n.of && !new RegExp(`${n.of.replace(/s$/, '')}|%`, 'i').test(n.said) ? `${n.said} ${n.of}` : n.said;
    return { kind: 'number', goal: n.n, compare: down ? 'atMost' : 'atLeast', of: n.of, said, until: n.of === 'price' ? `the price is ${said} or ${down ? 'less' : 'more'}` : down ? `it is down to ${said}` : `it reaches ${said}` };
  }
  if (says) { const goal = says[1]!.trim().toLowerCase(); return goal.length < 80 ? { kind: 'text', goal, said: goal, until: `it says “${goal}”` } : null; }
  const here = pointer.test(clause), of = about(clause), name = called(of, 'the page');
  if (here && /\b(?:chang(?:es?|ed)|updates?|updated|moves?|different)\b/i.test(clause)) return { kind: 'change', of, until: `${name} changes` };
  if (here && of && !n && /\b(?:drops?|falls?|(?:goes?|comes?|gets?) down|decreases?|reduces?)$/i.test(clause)) return { kind: 'change', of, compare: 'atMost', goal: 'lower', until: `${name} goes down` };
  if (here && of && !n && /\b(?:rises?|(?:goes?|gets?) up|increases?)$/i.test(clause)) return { kind: 'change', of, goal: 'higher', until: `${name} goes up` };
  if (/\bresults?\b.*\b(?:out|announced|declared|published|released|up|available)$/i.test(clause) || (sure && /\b(?:is|are|comes?|gets?) (?:out|announced|declared|published|released|posted)$|\bnew \w+/i.test(clause))) return { kind: 'change', until: 'something new is on the page' };
  const state = /\b(back in stock|in stock|sold out|out of stock|available|on sale|live|delivered|shipped|out for delivery|landed)$/i.exec(clause.replace(/ (?:on|at|in) (?:this|the|that) (?:web ?)?(?:page|site|website)$/i, '').replace(/ (?:again|now)$/i, ''))?.[1]?.toLowerCase().replace(/^back /, '');
  const tickets = /\b(tickets?|seats?|slots?|appointments?)\b/i.exec(clause)?.[1]?.toLowerCase();
  if (state && here && !/\bnot\b|n't\b/i.test(clause)) return { kind: 'text', goal: state, said: state, of: tickets ? plural(tickets) : '', until: tickets ? `${plural(tickets)} are ${state}` : `it is ${state}` };
  const free = till && going && /\b(?:is|are|it's|becomes?|turns?) ((?!not\b|done|finished|over|loaded|complete|dark|cold|hot|late|time)[a-z][a-z ]{2,40})$/i.exec(clause)?.[1]?.toLowerCase();
  return free ? { kind: 'text', goal: free, said: free, until: `it says “${free}”` } : null;
}

/** "Stop watching", "stop checking", "cancel that". 'last' ends the newest one, 'all' every one. */
export function endsWatch(words: string): 'last' | 'all' | null {
  const t = tidy(words).replace(/^(?:you can|you may|i said) /i, '');
  if (/^(?:cancel|end|stop) (?:it|that|this)$/i.test(t)) return 'last';
  return /^(?:stop|cancel|end|quit|don't keep|no more)(?: (?:the|that|all|all the))? ?(?:watching|checking|looking|monitoring|refreshing|tracking|watch|checks|watches)(?: (?:for |at |on )?(?:it|that|this|them|everything|all|now|the (?:page|video|site|price|score|views?|inbox|pages)|this (?:page|video|site)|my (?:inbox|mail|email)))?(?: now)?$/i.test(t) ? 'all' : null;
}

// Reading a page

/** The page's own facts come first, above this line. After it stand its words as they are read from top to bottom. */
export const factsEnd = '\n=====\n';
const number = `(${digits})(?: ?(${unit}))?(?![\\w.,]*\\d)`;
const shaped = (n: string, u: string | undefined) => `${n}${u ? (u.length > 2 ? ` ${u}` : u.toUpperCase()) : ''}`;

const others = /\n[ \t]*(?:up next|related(?: \w+)?|recommended(?: .{1,20})?|recommendations|more (?:videos|like this|from .{1,40}|to (?:explore|consider))|you (?:may|might) also like|suggested(?: .{1,20})?|similar (?:items|products|videos|listings)|(?:customers|people) (?:who |also ).{1,40}|sponsored(?: .{1,20})?|trending(?: now)?)[ \t]*(?=\n)/i;
/** The part of the page about the thing itself: from its title to where the suggestions begin. */
function own(body: string, title: string): string { const from = titled(body, title), end = from.search(others); return end > 0 ? from.slice(0, end) : from; }
function titled(body: string, title: string): string {
  const flat = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim(), want = flat(title); if (want.length < 4) return body;
  let at = 0; for (const line of body.split('\n')) { const l = flat(line); if (l === want || (want.length > 14 && l.length > 14 && (want.startsWith(l) || l.startsWith(want)))) return body.slice(at); at += line.length + 1; }
  return body;
}
function count(text: string, of: string): { value: string; n: number } | null {
  if (of === 'price') {
    // The old price, the monthly rate and the delivery are not what it costs.
    for (const line of text.split('\n')) {
      if (/\b(?:was|list price|m\.?r\.?p|save|saving|you save|typical|shipping|delivery|emi|coupon|cashback|per month|used from|protection|trade.?in)\b|\/ ?mo\b|\d ?% off/i.test(line)) continue;
      const m = new RegExp(`(${money}) ?${number}|${number} ?(${coin})\\b`, 'i').exec(line); if (!m) continue;
      const n = m[2] ?? m[4]!, u = m[3] ?? m[5]; return { value: `${(m[1] ?? '').replace(/^(?:rs\.?|inr)$/i, '₹').replace(/^usd$/i, '$')}${shaped(n, u)}${m[6] ? ` ${m[6]}` : ''}`, n: asNumber(n, u) };
    }
    return null;
  }
  if (of === 'score') { const m = /\b\d{1,3}(?:\/\d{1,2})?(?: ?\([\d.]+(?: ov(?:ers)?)?\))? ?[-–:] ?\d{1,3}(?:\/\d{1,2})?\b(?![:\d-])|\b\d{1,3}\/\d{1,2}\b(?!\/)/.exec(text.replace(/\b\d{1,2}:\d{2}\b(?: ?[ap]\.?m)?|\b\d{4}-\d\d-\d\d\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/gi, ' ')); return m ? { value: m[0], n: 0 } : null; }
  if (!of) return null;
  const one = of === 'people' || of === 'sales' ? of : of.replace(/s$/, ''), word = of === 'percent' ? '(?:%|percent\\b)' : of === 'degrees' ? '(?:°|degrees?\\b)' : `(?:total |all-time )?${one}s?\\b`;
  const m = new RegExp(`(?<![\\w.,])${number}\\+? ?${word}`, 'i').exec(text), after = new RegExp(`(?:^|\\n)[ \\t]*(?:total |all-time )?${one}s?(?: count)?[ \\t]*[:\\n][ \\t]*${number}[ \\t]*(?=\\n|$)`, 'i').exec(text), it = m && after ? (after.index < m.index ? after : m) : m ?? after;
  return it ? { value: shaped(it[1]!, it[2]), n: asNumber(it[1]!, it[2]) } : null;
}
const never = /\b(?:not|isn't|aren't|no longer|never|un|currently un|when|once|if|until|notify|back)\b[^.\n]{0,24}$/i;
/** What stays the same on a page while nothing happens: without clocks, ages and counters. */
const calm = (t: string) => t.toLowerCase().replace(/\b\d+ (?:second|minute|hour|day|week|month|year)s? ago\b|\bjust now\b|\b\d{1,2}:\d{2}(?::\d{2})?\b(?: ?[ap]m)?/g, '').replace(/[\d.,]+ ?[km]? (?:views?|watching|online|likes?|comments?)\b/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const mark = (t: string) => { let h = 5381; for (const c of t) h = (h * 33 ^ c.codePointAt(0)!) >>> 0; return `#${h.toString(36)}`; };

/** Finds the value in the words of a page, and whether it is time to say so. Null when the page does not show it. */
export function reads(text: string, w: Pick<Watch, 'kind' | 'goal' | 'compare' | 'of'> & { title?: string; value?: string }): Reading | null {
  const cut = text.indexOf(factsEnd), facts = cut < 0 ? '' : text.slice(0, cut), body = own(cut < 0 ? text : text.slice(cut + factsEnd.length), w.title ?? '');
  if (w.kind === 'number' || (w.kind === 'change' && w.of)) {
    const c = count(facts, w.of) ?? count(body, w.of); if (!c) return null;
    if (w.kind === 'number') return { ...c, reached: w.compare === 'atMost' ? c.n <= Number(w.goal) : c.n >= Number(w.goal) };
    const m = new RegExp(number, 'i').exec(w.value ?? ''), had = m ? asNumber(m[1]!, m[2]) : null;
    return { ...c, reached: !!w.value && (w.goal === 'lower' ? had !== null && c.n < had : w.goal === 'higher' ? had !== null && c.n > had : c.value !== w.value) };
  }
  if (body.trim().length < 20 && !facts.trim()) return null;
  if (w.kind === 'change') { const value = mark(calm(body)); return { value, n: null, reached: !!w.value && value !== w.value }; }
  const goal = String(w.goal ?? '').toLowerCase(), stock = /^(?:in stock|available)$/.test(goal), sold = /\b(?:out of stock|sold out|currently unavailable|temporarily unavailable|not available|unavailable|coming soon)\b/i;
  const told = stock ? /\b(in stock|out of stock|sold out)\b/i.exec(facts)?.[1] : undefined; if (told) return { value: sentence(told.toLowerCase()), n: null, reached: /^in/i.test(told) };
  const near = body.slice(0, 6000), no = sold.exec(near)?.[0];
  for (const m of near.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${goal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')}(?![\\p{L}\\p{N}])`, 'giu'))) {
    // "Not available" is no yes, and neither is "email me when available".
    if (never.test(near.slice(Math.max(0, m.index - 40), m.index)) || (stock && no && near.search(sold) < m.index)) continue;
    return { value: sentence(m[0].toLowerCase()), n: null, reached: true };
  }
  return { value: no && stock ? sentence(no.toLowerCase()) : 'Not yet', n: null, reached: false };
}
/** A page that wants to know whether a person is there, or that turned the visit away. */
export const turnedAway = (title: string, text: string) => text.length < 2500 && /\b(?:verify (?:that )?you(?:'|’)?(?: a)?re (?:a )?(?:human|not a robot)|are you a robot|not a robot|robot check|unusual traffic|captcha|access denied|just a moment|checking your browser|pardon our interruption|press (?:and|&) hold|too many requests)\b/i.test(`${title}\n${text}`);
export const wantsSignIn = (url: string, text: string) => /\/(?:log-?in|sign-?in|signin|auth|sso|consent)\b|^https?:\/\/(?:accounts|login|signin|auth|consent)\./i.test(url) || (text.length < 700 && /\b(?:sign in|log in)\b/i.test(text));

// Addresses

const privateNumber = (h: string) => { const p = h.split('.').map(Number); return p[0] === 0 || p[0] === 10 || p[0] === 127 || p[0]! >= 224 || (p[0] === 100 && p[1]! >= 64 && p[1]! < 128) || (p[0] === 169 && p[1] === 254) || (p[0] === 172 && p[1]! >= 16 && p[1]! < 32) || (p[0] === 192 && (p[1] === 168 || (p[1] === 0 && p[2] === 0))) || (p[0] === 198 && (p[1] === 18 || p[1] === 19)); };
/** Whether a numeric address is out on the internet, and not in this home or office. */
export function publicNumber(ip: string): boolean {
  const h = ip.replace(/^\[|\]$/g, '').toLowerCase(); if (/^\d+(?:\.\d+){3}$/.test(h)) return !privateNumber(h);
  const inside = /^(?:::ffff:|64:ff9b::)(\d+(?:\.\d+){3})$/.exec(h)?.[1]; if (inside) return !privateNumber(inside);
  return /^[23][0-9a-f]{3}:/.test(h) && !/^2002:/.test(h);   // everything public in IPv6 starts with 2 or 3
}
/** A plain page on the internet, by its address. What the name leads to is looked up by the reader. */
export function publicAddress(url: string): boolean {
  let u: URL; try { u = new URL(url); } catch { return false; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) return false;
  const h = u.hostname.toLowerCase().replace(/\.$/, ''); if (/^[\d.]+$/.test(h) || h.startsWith('[')) return publicNumber(h);
  return h.includes('.') && !/(?:^|\.)(?:localhost|local|internal|intranet|lan|home|corp|private|test|example|invalid|onion|arpa)$/.test(h);
}
/** The address of the page in front, as the browser's own address field shows it. Null when it is not there in full. */
export function addressIn(shot: Pick<Snapshot, 'app' | 'elements'>, local = false): string | null {
  if (!browsers.test(shot.app.trim())) return null;
  // The browser's own field stands above everything in the page.
  const fields = shot.elements.filter((e: ScreenElement) => /^(?:textfield|textarea)$/.test(e.role) && /^\S+$/.test(e.value.trim())).sort((a, b) => a.rect[1] - b.rect[1]);
  const it = fields.find((e) => /address|smart search|search or enter|location/i.test(e.name)) ?? fields.find((e) => /^(?:https?:\/\/)?[\w-]+(?:\.[\w-]+)+(?:[/?#]|$)/i.test(e.value.trim())); if (!it) return null;
  const v = it.value.trim(), url = /^[a-z][a-z+.-]*:\/\//i.test(v) ? v : `https://${v}`;
  if (!publicAddress(url) && !local) return null;
  // Some browsers show only the site's name. That is not the page they are looking at.
  try { return new URL(url).pathname === '/' && /(?:^|\.)youtube\.com$/.test(new URL(url).hostname) ? null : new URL(url).href; } catch { return null; }
}
/** Whether what they named can be the page in front. "This video" always is, "bitcoin" only when the page is about it. */
export function isHere(what: string, window: string): boolean {
  const skip = /^(?:the|a|an|this|that|it|its|of|on|for|my|here|page|site|website|tab|video|song|clip|trailer|link|listing|item|product|price|cost|score|match|game|status|stock|views?|likes?|count|number|tickets?|seats?|slots?|appointments?|results?|order|something|anything|there|and|channel|subscribers?|followers?|youtube|amazon)$/i;
  const own = (what.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((x) => !skip.test(x)), title = window.toLowerCase();
  return own.every((x) => title.includes(x));
}

// What he says

export const timeOf = (t: number) => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
export const often = (m: number) => (m === 1 ? 'every minute' : m === 60 ? 'every hour' : m % 60 ? `every ${m} minutes` : `every ${m / 60} hours`);
/** "98,543 views", "$189", "2-1". Empty when the value says nothing to a person. */
export const shown = (w: Pick<Watch, 'of' | 'kind'>, value: string) => (!value || value.startsWith('#') ? '' : w.kind !== 'task' && w.of && !['price', 'score', 'percent', 'degrees'].includes(w.of) && w.kind !== 'text' ? `${value} ${w.of}` : w.of === 'percent' ? `${value}%` : w.of === 'degrees' ? `${value}°` : value);
const ends = (w: Watch, now: number) => (w.day ? 'I stop by myself after 24 hours.' : `I stop ${w.stopAt - now > dayLong || new Date(w.stopAt).getDate() !== new Date(now).getDate() ? `${new Date(w.stopAt).toLocaleDateString('en-US', { weekday: 'long' })} at` : 'at'} ${timeOf(w.stopAt)}.`);
const nowIs = (w: Watch, value: string) => { const v = shown(w, value); return !v ? '' : w.kind === 'text' ? (v === 'Not yet' ? ' It doesn’t yet.' : ` It says “${v.toLowerCase()}” now.`) : w.of === 'price' || w.of === 'score' ? ` It is ${v} now.` : ` It has ${v.replace(new RegExp(` ${w.of}$`), w.kind === 'number' && w.said.includes(w.of.replace(/s$/, '')) ? '' : ` ${w.of}`)} now.`; };
export const begun = (w: Watch, value: string, now: number) => (w.kind === 'task' && !w.until
  ? `**I’ll do that ${often(w.everyMinutes)}${w.day ? '' : ` until ${timeOf(w.stopAt)}`}.** I start now. ${w.day ? `${ends(w, now)} ` : ''}Each time I say so first, and I wait while you use the computer.`
  : `**I’ll ${w.again ? `tell you each time ${w.until}` : w.kind === 'change' && !w.goal ? `keep looking and tell you when ${w.until}` : `keep checking until ${w.until}`}.**${nowIs(w, value)} I look ${often(w.everyMinutes)}. ${ends(w, now)}`);
export function reachedSays(w: Watch, r: Reading, was = ''): string {
  if (w.kind === 'number') return w.of === 'price' ? `**The price is ${r.value} now.**` : `**It ${w.compare === 'atMost' ? 'is down to' : 'reached'} ${w.said}.**`;
  if (w.kind === 'text') return w.of ? `**${sentence(w.until)}.**` : `**${sentence(w.until.replace(/^it says/, 'it says'))} now.**`;
  const v = shown(w, r.value), before = shown(w, was);
  return w.of ? `**${sentence(called(w.of, 'it'))} changed.** ${v ? `It is ${v} now${before ? `, it was ${before}` : ''}.` : ''}`.trim() : '**The page changed.**';
}
export const stoppedSays = (w: Watching, at = w.stopAt) => { const v = shown(w, w.value); return `**I stopped at ${timeOf(at)}.**${!v || w.kind === 'task' ? '' : w.kind === 'text' ? (v === 'Not yet' ? ` It never said “${w.said}”.` : ` It still said “${v.toLowerCase()}”.`) : w.of === 'price' || w.of === 'score' ? ` It was ${v}.` : ` It had ${v}.`}`; };
/** What stands in the list in Settings. */
export const named = (w: Watching) => (w.kind === 'task' ? w.what : `${w.title || sentence(w.what)}`);

export function readWatches(raw: unknown): Watching[] {
  if (!Array.isArray(raw)) return [];
  const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
  return raw.filter((w) => w && typeof w.id === 'string' && text(w.what, 1) && ['number', 'text', 'change', 'task'].includes(w.kind) && Number(w.stopAt) > 0 && (w.kind !== 'number' || Number.isFinite(w.goal))).slice(-maxWatches).map((w) => ({
    id: w.id, what: text(w.what, 1000), kind: w.kind, goal: typeof w.goal === 'number' ? w.goal : typeof w.goal === 'string' ? w.goal.slice(0, 100) : null, compare: w.compare === 'atMost' ? 'atMost' : 'atLeast',
    everyMinutes: Math.min(1440, Math.max(1, Math.round(Number(w.everyMinutes)) || 5)), stopAt: Number(w.stopAt), of: text(w.of, 20), said: text(w.said, 100), until: text(w.until, 300), day: w.day === true, again: w.again === true,
    url: text(w.url, 2000), title: text(w.title, 200), value: text(w.value, 200), checked: Number(w.checked) || 0, next: Number(w.next) || 0, fails: Number(w.fails) || 0,
  }));
}
