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

const places: [RegExp, string][] = [[/\byoutube\b/i, 'YouTube'], [/\bgmail\b/i, 'Gmail'], [/\bwhatsapp\b/i, 'WhatsApp'], [/\bspotify\b/i, 'Spotify'], [/\binstagram\b/i, 'Instagram'], [/\blinkedin\b/i, 'LinkedIn'], [/\bphotoshop\b/i, 'Photoshop'], [/\bfigma\b/i, 'Figma'], [/\bcanva\b/i, 'Canva'], [/\bnotion\b/i, 'Notion'], [/\bslack\b/i, 'Slack'], [/\bexcel\b/i, 'Excel'], [/\bcalendar\b/i, 'Calendar']];
const browsers: [RegExp, string][] = [[/\bbrave\b/i, 'Brave'], [/\bchrome\b/i, 'Chrome'], [/\bsafari\b/i, 'Safari'], [/\bfirefox\b/i, 'Firefox'], [/\bedge\b/i, 'Edge'], [/\barc\b/i, 'Arc']];
/** Habits seen in the logbook, once something has come up three times. */
export function habits(log: Pick<LogEntry, 'task' | 'outcome'>[]): string[] {
  const done = log.filter((e) => e.outcome === 'done').slice(0, 120), count = (list: [RegExp, string][]) => list.map(([r, n]) => [n, done.filter((e) => r.test(e.task)).length] as const).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]);
  const web = count(browsers)[0], often = count(places).slice(0, 4).map(([n]) => n);
  return [...(web ? [`Usually browses with ${web[0]}`] : []), ...(often.length ? [`Often uses ${often.length > 1 ? `${often.slice(0, -1).join(', ')} and ${often.at(-1)}` : often[0]}`] : [])];
}

/** An answer with its main point in bold. When the model marked nothing, the first sentence of a longer answer is the point. */
export function bold(escaped: string): string {
  if (/\*\*[^*\n]+\*\*/.test(escaped)) return escaped.replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/\*\*/g, '');
  const t = escaped.replace(/\*\*/g, ''), first = /^[^\n]{12,170}?[.!?](?=\s+\S)/.exec(t)?.[0];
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
