import { hasCardNumber } from './safety.ts';
import type { LogEntry } from './types.ts';

/** What Asku learns about the person. All of it stays on this computer, in a list they can read and clear. */

const secret = /\b(password|passcode|pass word|pin|otp|cvv|one.time code|social security|ssn|aadhaar|passport|account number|routing number)\b/i;
export const canKeep = (fact: string) => !!fact.trim() && fact.length <= 200 && !secret.test(fact) && !hasCardNumber(fact);

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const name = (s: string) => s.trim().split(/\s+/).map(cap).join(' ');

/** A question or a wish behind the statement: "I use Excel a lot, teach me pivot tables". */
const asks = /\b(?:(?:is|are) (?:this|that|there|it|these|those)|how (?:do|can|to|should|much|many)|what (?:do|can|should|is|are)|why|where (?:do|can|is)|(?:can|could|should|would|do) (?:i|you|we)|help|(?:show|teach|make|give|tell|find|get|send|write|book|suggest|recommend|explain|draft|remind|reply(?: to)?|open|play|order|fix|change|delete|remove|stop|cancel|call|text|email|plan) (?:me|him|her|them|us|it|an?|the|my|this|that|some|something))\b/i;
/** Said about what is on the screen, to somebody else, or only about now. "I love this song" is nothing to keep. */
const passing = /^i (?:\w+ |do not |don't )?(?:like|love|hate|prefer|use|work with|live|want) (?:how|this|that|it|these|those|them|you|him|her|the)\b|\b(?:me|you|it)$|\btoo (?:much|many)\b|\b(?:can'?t|cannot|won'?t|anymore|right now|today|tonight|tomorrow|at the moment|sick|broken|missing|lost|late)\b|^my (?!favou?rite)[\w ]+? (?:is|are) (?!called|named)\w+ing (?:me|us|for|in|out|up|to|at|the|a)\b/i;

/**
 * A plain statement about themselves, kept without a model: "my name is Maya", "I prefer short emails", "remember that
 * I work from home". Anything with a task in it is left to the model, which has a tool for the same thing.
 */
export function readFact(words: string): { fact: string; reply: string } | null {
  const t = words.trim().replace(/[.!]+$/, '').replace(/\u2019/g, "'").replace(/^(?:hey |hi |hello |ok(?:ay)? )?(?:asku[, ]+)?/i, '').replace(/^(?:please |by the way,? |and |so |also )+/i, '');
  if (!t || t.length > 180 || /\?$|\b(then|and (?:open|search|make|send|write|play|show|go|find|add|create))\b/i.test(t) || !canKeep(t)) return null;
  let m = /^(?:my name is|my name's|call me|i am called)\s+([\p{L}][\p{L}'-]*(?: [\p{L}][\p{L}'-]*)?)$/iu.exec(t);
  if (m) return { fact: `Their name is ${name(m[1]!)}`, reply: `Nice to meet you, ${name(m[1]!)}.` };
  m = /^(?:remember|don't forget|keep in mind)(?: that)?\s+(.{4,})$/i.exec(t);
  if (m && !/^(?:to|this|it|me)\b/i.test(m[1]!) && !asks.test(m[1]!) && (/\bthat\s/i.test(t) || /\b(?:is|are|am|was|i'm|has|have|(?:i|we|he|she|they|my \w+) \w+)\b/i.test(m[1]!))) return { fact: about(m[1]!), reply: 'Got it. I’ll remember that.' };
  if (asks.test(t) || passing.test(t)) return null;
  if (/^i (?:always |usually |really |mostly |don't |do not |never )?(?:like|love|prefer|hate|use|live|work|study|speak|eat|drink|am a|am an)\b/i.test(t) || /^my (?:favou?rite|job|work|wife|husband|son|daughter|dog|cat|birthday|city|home|company|team|boss|school|college|university)\b.* (?:is|are) /i.test(t)) return { fact: about(t), reply: 'Got it. I’ll keep that in mind.' };
  return null;
}
/** From their words to a note about them: "I prefer my emails short" becomes "They prefer their emails short". */
function about(t: string): string {
  return cap(t.replace(/\bi am\b|\bi'm\b/gi, 'they are').replace(/\bi was\b/gi, 'they were').replace(/\bi\b/gi, 'they').replace(/\bmy\b/gi, 'their').replace(/\bmine\b/gi, 'theirs').replace(/\bme\b/gi, 'them'));
}
/** A newer note replaces the one it corrects: there is one name, one city, one birthday. */
export function keepFact(memory: string[], fact: string): string[] {
  const topic = /^(their (?:name|job|birthday|city|home|company|boss|favou?rite \w+)|they live|they work)\b/i.exec(fact)?.[1]?.toLowerCase();
  return [...memory.filter((m) => m.toLowerCase() !== fact.toLowerCase() && !(topic && m.toLowerCase().startsWith(topic))), fact].slice(-60);
}

/**
 * What forms ask for. It is kept apart from the notes above, because those go to the model with every task and this never
 * does: Asku types it into a form himself.
 */
export interface Details { first: string; last: string; email: string; phone: string; street: string; apt: string; city: string; state: string; zip: string; country: string; /** 1998-04-09 */ birth: string }
export type Detail = keyof Details;
export const detailNames: Record<Detail, string> = { first: 'first name', last: 'last name', email: 'email', phone: 'phone number', street: 'street address', apt: 'apartment or unit', city: 'city', state: 'state or region', zip: 'postal code', country: 'country', birth: 'date of birth' };
export const noDetails: Details = { first: '', last: '', email: '', phone: '', street: '', apt: '', city: '', state: '', zip: '', country: '', birth: '' };
const allDetails = Object.keys(noDetails) as Detail[];

/** One detail the way it is kept, or nothing when it can't be one. Card numbers never are. */
export function cleanDetail(k: Detail, raw: unknown): string {
  const v = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : ''; if (!v || v.length > 120 || hasCardNumber(v)) return '';
  if (k === 'email') return /^[^\s@,;<>]+@[\w-]+(?:\.[\w-]+)+$/.test(v) ? v : '';
  if (k === 'phone') { const n = v.replace(/\D/g, '').length; return /^\+?[\d\s().-]+$/.test(v) && n >= 6 && n <= 15 ? v : ''; }
  if (k === 'zip') return /^[a-z\d][a-z\d -]{1,9}$/i.test(v) && /\d/.test(v) ? v.toUpperCase() : '';
  if (k === 'birth') return readDate(v) ?? '';
  return /[\p{L}\p{N}]/u.test(v) && !(/^(?:first|last|city|state|country)$/.test(k) && /[\d@]/.test(v)) ? v : '';
}
export const cleanDetails = (raw: unknown): Details => { const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>; return Object.fromEntries(allDetails.map((k) => [k, cleanDetail(k, r[k])])) as unknown as Details; };
/** Their details, with the name Asku already goes by where none was given for forms. */
export function detailsWith(d: Details, memory: string[]): Details {
  const known = d.first ? '' : memory.map((m) => /^Their name is ([\p{L}'-]+(?: [\p{L}'-]+)?)$/iu.exec(m)?.[1] ?? '').find(Boolean) ?? '', [first = '', last = ''] = known.split(' ');
  return { ...d, first: d.first || first, last: d.last || last };
}
const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** "April 9, 1998", "9 April 1998" and "1998-04-09". Null for 4/9/1998, which is a different day in different countries, unless only one reading is possible. */
export function readDate(text: string): string | null {
  const t = text.toLowerCase().replace(/(\d)(?:st|nd|rd|th)\b/g, '$1').replace(/\b(?:the|of)\b/g, ' ').replace(/[,.]/g, ' ').replace(/\s+/g, ' ').trim(); let y = 0, mo = 0, d = 0, m: RegExpExecArray | null;
  const month = (w: string) => (w.length >= 3 ? months.indexOf(w.slice(0, 3)) + 1 : 0);
  if ((m = /^(\d{4})-(\d\d?)-(\d\d?)$/.exec(t))) [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  else if ((m = /^([a-z]+) (\d\d?) (\d{4})$/.exec(t))) [y, mo, d] = [Number(m[3]), month(m[1]!), Number(m[2])];
  else if ((m = /^(\d\d?) ([a-z]+) (\d{4})$/.exec(t))) [y, mo, d] = [Number(m[3]), month(m[2]!), Number(m[1])];
  else if ((m = /^(\d\d?)[/-](\d\d?)[/-](\d{4})$/.exec(t))) { const a = Number(m[1]), b = Number(m[2]); if (a <= 12 && b <= 12 && a !== b) return null; [y, mo, d] = [Number(m[3]), a > 12 ? b : a, a > 12 ? a : b]; }
  const at = new Date(Date.UTC(y, mo - 1, d)); if (y < 1900 || at.getTime() > Date.now() || at.getUTCMonth() !== mo - 1 || at.getUTCDate() !== d) return null;
  return at.toISOString().slice(0, 10);
}

/** Abbreviations of states, for menus that have the other way of writing them. */
export const stateNames: Record<string, string> = Object.fromEntries('AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming'.split('|').map((x) => [x.slice(0, 2), x.slice(3)]));
export const countryNames: string[][] = [['United States', 'United States of America', 'USA', 'US'], ['India', 'IN'], ['United Kingdom', 'Great Britain', 'UK', 'GB'], ['Canada', 'CA'], ['Australia', 'AU'], ['Ireland', 'IE'], ['New Zealand', 'NZ'], ['South Africa', 'ZA'], ['Singapore', 'SG'], ['Germany', 'DE'], ['France', 'FR']];
const low = (s: string) => s.toLowerCase().replace(/\./g, '').trim(), isState = (s: string) => Object.entries(stateNames).some(([a, n]) => low(s) === low(a) || low(s) === low(n));
const isCountry = (s: string) => countryNames.some((c) => c.some((n) => low(n) === low(s) && n !== 'IN' && n !== 'CA' && n !== 'DE'));
const road = '(?:street|st|avenue|ave|road|rd|lane|ln|drive|dr|court|ct|boulevard|blvd|way|place|pl|terrace|circle|square|parkway|highway|marg|nagar|colony)', door = '(?:apt|apartment|unit|suite|flat|floor|#)';
/** "12 Oak Street, Apt 4, Hartford, CT 06103" in its parts. Null when it is no address. */
export function readAddress(text: string): Partial<Details> | null {
  let rest = text.trim().replace(/[.]+$/, '').replace(/\s+/g, ' ').split(/\s*,\s*/).filter(Boolean); const a: Partial<Details> = {};
  if (rest.length > 1 && isCountry(rest.at(-1)!)) a.country = rest.pop()!;
  let last = rest.at(-1) ?? ''; const zip = /(?:^| )(\d{5}(?:-\d{4})?|\d{3} ?\d{3}|[a-z]{1,2}\d[a-z\d]? ?\d[a-z]{2}|[a-z]\d[a-z] ?\d[a-z]\d)$/i.exec(last);
  if (zip && (rest.length > 1 || last !== zip[1])) { a.zip = zip[1]!.toUpperCase(); last = last.slice(0, zip.index).trim(); rest = [...rest.slice(0, -1), ...(last ? [last] : [])]; }
  const beside = !!zip && !!last; last ||= rest.at(-1) ?? '';
  if (rest.length > 1 && isState(last)) { a.state = rest.pop()!; }
  else if (beside && rest.length > 2 && !new RegExp(`^${door}\\b`, 'i').test(rest.at(-2)!)) a.state = rest.pop()!;
  else { const m = /^(.+) (\S+(?: \S+)?)$/.exec(last); for (const n of [2, 1]) { const w = last.split(' '), end = w.slice(-n).join(' '); if (!a.state && m && w.length > n && isState(end) && (zip || rest.length > 1) && !(rest.length === 1 && n === 1 && !zip)) { a.state = end; rest[rest.length - 1] = w.slice(0, -n).join(' '); } } }
  // Said in one breath, without commas: the city begins after the word for the road.
  if (rest.length === 1) { const m = new RegExp(`^(\\d.*? ${road})\\.?(?: (${door} ?\\S+))?(?: (.+))?$`, 'i').exec(rest[0]!); if (m) rest = [m[1]!, m[2], m[3]].filter((x): x is string => !!x); }
  const at = rest.findIndex((p) => new RegExp(`^${door}\\b|^#`, 'i').test(p)); if (at >= 0 && rest.length > 1) a.apt = rest.splice(at, 1)[0]!;
  if (rest.length > 1) a.city = rest.pop()!;
  const street = rest.join(', '); if (!/\p{L}{2}/u.test(street) || !/\d/.test(street) && !a.city) return null;
  return { street, ...a };
}

/** "My phone number is…" and "change my address to…": kept for forms without a model. `also` is true for what the notes about them take too. */
export function readDetail(words: string): { set: Partial<Details>; reply: string; also: boolean } | null {
  const t = words.trim().replace(/[.!]+$/, '').replace(/\u2019/g, "'").replace(/^(?:(?:hey|hi|ok|okay|asku|please|and|so|by the way|also|actually|remember|save|keep in mind|don't forget|note)[, ]+(?:that )?)+/i, ''); if (!t || t.length > 200 || /\?$/.test(t)) return null;
  const said = (what: string) => (new RegExp(`^my ${what} (?:is|is now|:) ?(.+)$`, 'i').exec(t) ?? new RegExp(`^(?:change|update|set) my ${what} to (.+)$`, 'i').exec(t))?.[1]?.trim();
  const got = (set: Partial<Details>, also = false) => { const kept = Object.fromEntries(Object.entries(set).map(([k, v]) => [k, v && cleanDetail(k as Detail, v)]).filter(([, v]) => v !== undefined)) as Partial<Details>, names = (Object.keys(kept) as Detail[]).filter((k) => kept[k]); return !names.length || (Object.keys(set) as Detail[]).some((k) => set[k] && !kept[k]) ? null : { set: kept, also, reply: `**Got it.** I’ll use your ${set.street ? 'address' : set.first && set.last ? 'name' : detailNames[names[0]!]} when you ask me to fill in a form. It stays on this computer.` }; };
  const person = (v: string) => /^\p{L}[\p{L}'-]*(?: \p{L}[\p{L}'-]*){0,2}$/u.test(v) && !/\b(?:is|on|in|not|the|and|spelled|wrong|missing)\b/i.test(v), titled = (v: string) => /^\p{Lu}[\p{L}.'-]*(?: [\p{L}.'-]+){0,3}$/u.test(v); let v: string | undefined;
  if ((v = said('(?:first|given) name'))) return person(v) ? got({ first: name(v) }) : null;
  if ((v = said('(?:last|family|sur) ?name'))) return person(v) ? got({ last: name(v) }) : null;
  if ((v = said('(?:full |legal )?name'))) { const [first, ...last] = v.split(' '); return person(v) && last.length ? got({ first: name(first!), last: name(last.join(' ')) }, true) : null; }
  if ((v = said('(?:own |personal )?e-?mail(?: address| id)?'))) return got({ email: v });
  if ((v = said('(?:(?:phone|mobile|cell|cell ?phone|telephone|contact)(?: phone)?(?: number| no)?|number)'))) return got({ phone: v });
  if ((v = said('(?:zip|postal|post|pin) ?codes?')) || (v = said('zip'))) return got({ zip: v });
  if ((v = said('(?:apartment|apt|flat|unit)(?: number| no)?'))) return /\d/.test(v) && v.length < 20 ? got({ apt: v }) : null;
  if ((v = said('(?:(?:home|street|postal|mailing|shipping|delivery|full) )?address')) || (v = /^i (?:now )?live at (\d.+)$/i.exec(t)?.[1])) { const a = readAddress(v); return a ? got(a.city ? { apt: '', state: '', zip: '', ...a } : a) : null; }
  if ((v = said('city'))) return titled(v) ? got({ city: v }, true) : null;
  if ((v = said('(?:state|province)'))) return isState(v) || titled(v) ? got({ state: v }) : null;
  if ((v = said('country'))) return isCountry(v) || titled(v) ? got({ country: v.replace(/^the /i, '') }) : null;
  if ((v = said('(?:birth ?date|date of birth|dob|birthday)'))) { const birth = readDate(v); return birth ? got({ birth }, /birthday/i.test(t)) : null; }
  return null;
}

const places: [RegExp, string][] = [[/\byoutube\b/i, 'YouTube'], [/\bgmail\b/i, 'Gmail'], [/\bwhatsapp\b/i, 'WhatsApp'], [/\bspotify\b/i, 'Spotify'], [/\binstagram\b/i, 'Instagram'], [/\blinkedin\b/i, 'LinkedIn'], [/\bphotoshop\b/i, 'Photoshop'], [/\bfigma\b/i, 'Figma'], [/\bcanva\b/i, 'Canva'], [/\bnotion\b/i, 'Notion'], [/\bslack\b/i, 'Slack'], [/\bexcel\b/i, 'Excel'], [/\bcalendar\b/i, 'Calendar']];
const browsers: [RegExp, string][] = [[/\bbrave\b/i, 'Brave'], [/\bchrome\b/i, 'Chrome'], [/\bsafari\b/i, 'Safari'], [/\bfirefox\b/i, 'Firefox'], [/\bedge\b/i, 'Edge'], [/\barc\b/i, 'Arc']];
/** Habits seen in the logbook, once something has come up three times. */
export function habits(log: Pick<LogEntry, 'task' | 'outcome'>[]): string[] {
  const done = log.filter((e) => e.outcome === 'done').slice(0, 120), count = (list: [RegExp, string][]) => list.map(([r, n]) => [n, done.filter((e) => r.test(e.task)).length] as const).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]);
  const web = count(browsers)[0], top = count(places).slice(0, 4).map(([n]) => n), often = places.map(([, n]) => n).filter((n) => top.includes(n));   // always in this order, so a model on this computer finds the brief it has read already
  return [...(web ? [`Usually browses with ${web[0]}`] : []), ...(often.length ? [`Often uses ${often.length > 1 ? `${often.slice(0, -1).join(', ')} and ${often.at(-1)}` : often[0]}`] : [])];
}

/** An answer with its main point in bold. When the model marked nothing, the first sentence of a longer answer is the point. */
export function bold(escaped: string): string {
  if (/\*\*[^*\n]+\*\*/.test(escaped)) return escaped.replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/\*\*/g, '');
  const t = escaped.replace(/\*\*/g, ''), first = /^[^\n]{12,170}?(?<!\b(?:Mr|Mrs|Ms|Dr|St|vs|Jr|Sr|Prof|No|[A-Z]))[.!?](?=\s+\S)/.exec(t)?.[0];
  return first ? `<b>${first}</b>${t.slice(first.length)}` : t;
}

/**
 * What a person gets to read: plain English words. Instructions a model wrote as text, code, JSON and markup never
 * reach the screen. Null when nothing readable is left.
 */
export function plainAnswer(text: string): string | null {
  let t = text.replace(/<think>[\s\S]*?(<\/think>|$)/gi, ' ').replace(/```[\s\S]*?(```|$)/g, ' ').replace(/<\/?[a-z_][^>\n]{0,200}>/gi, ' ');
  // Any piece in braces that looks like data goes, also one that breaks off in the middle, with the tool's name before it.
  for (let at = t.search(/[{[]\s*["'{[]/); at >= 0; at = t.search(/[{[]\s*["'{[]/)) {
    let depth = 0, end = t.length, quoted = false;
    for (let i = at; i < t.length; i++) { const c = t[i]!; if (quoted) { if (c === '\\') i++; else if (c === '"') quoted = false; } else if (c === '"') quoted = true; else if (c === '{' || c === '[') depth++; else if ((c === '}' || c === ']') && --depth === 0) { end = i + 1; break; } }
    t = `${t.slice(0, at).replace(/\b(act|draw|poster|script|ask_user|ask_approval|remember|schedule|camera|tool_call)\s*:?\s*\(?$/i, '')} ${t.slice(end).replace(/^\s*\)/, '')}`;
  }
  t = t.replace(/^\s{0,3}#{1,6}\s+/gm, '').replace(/^\s*[-*•]\s+/gm, '• ').replace(/__|`/g, '').replace(/\*\*\s*\*\*/g, '').replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return /[\p{L}\p{N}]/u.test(t) ? t : null;
}
