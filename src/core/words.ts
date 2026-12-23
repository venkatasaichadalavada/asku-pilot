/**
 * How this person says things: the names and addresses they use, and what Asku misheard before. Learned from what they
 * type, from their corrections and from saying it again. All of it stays on this computer and can be cleared in Settings.
 */
export interface Word { /** What was heard instead. Empty for a name that is only good to know. */ heard: string; means: string }

const place = '(?:to|with|for|named|called|call|email|mail|message|text|tell|ask|remind|invite|from|cc|ping|whatsapp|add|meet|contact|dear|hi|hello)';
const common = new Set('me my you your him her them it this that everyone everybody someone the a an all us now today tomorrow monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december google gmail youtube whatsapp facebook amazon photoshop chrome safari brave english india usa asku'.split(' '));
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
export const low = (s: string) => s.toLowerCase().trim();
const address = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

export function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length]!;
}
/** Spellings that sound alike get the same key: Choudhary, Chowdary and Chaudhari. */
export function sound(s: string): string {
  const t = low(s).replace(/[^a-z]/g, '').replace(/ph/g, 'f').replace(/([aeiou])[wy]/g, '$1').replace(/h/g, '').replace(/ck|c|q/g, 'k').replace(/z/g, 's').replace(/w/g, 'v').replace(/y/g, 'i');
  return (t[0] ?? '') + t.slice(1).replace(/[aeiou]/g, '').replace(/(.)\1+/g, '$1');
}
const alike = (a: string, b: string) => { const x = low(a), y = low(b); return x !== y && (y.startsWith(x) || x.startsWith(y) || sound(x) === sound(y) || distance(x, y) <= Math.max(1, Math.floor(Math.max(x.length, y.length) / 3))); };

/** Adds what is new, newest last. One thing heard means one thing. */
export function keepWords(words: Word[], more: Word[]): Word[] {
  let all = words;
  for (const w of more) {
    const heard = w.heard.trim().slice(0, 60), means = w.means.trim().slice(0, 60);
    if (!means || low(heard) === low(means) || /\d{6,}/.test(means.replace(/@.*/, ''))) continue;
    all = [...all.filter((x) => (heard ? low(x.heard) !== low(heard) : !!x.heard || low(x.means) !== low(means))), { heard, means }];
  }
  return all.slice(-200);
}

/** Names and addresses in something they typed themselves, so spelled the way they want. */
export function namesIn(typed: string): Word[] {
  const found = [...typed.match(address) ?? []];
  for (const m of typed.replace(address, ' ').matchAll(new RegExp(`\\b${place}\\s+((?:\\p{Lu}[\\p{L}'-]+)(?:\\s+\\p{Lu}[\\p{L}'-]*)*)`, 'gu'))) if (!common.has(low(m[1]!)) && !common.has(low(m[1]!.split(/\s+/)[0]!))) found.push(m[1]!);
  return found.map((means) => ({ heard: '', means }));
}

/** "S A I" and "S-A-I" are letters of one word. */
const joined = (s: string) => { const l = s.trim().split(/[\s.,-]+/); return l.length > 1 && l.every((x) => x.length === 1) ? l[0]!.toUpperCase() + l.slice(1).join('').toLowerCase() : s.trim(); };
const tidy = (s: string) => joined(s.replace(/[.!?,]+$/, '').replace(/^(?:the (?:word|name) )/i, ''));
const short = (s: string) => s.trim().split(/\s+/).length <= 4;

/** "No, I said Venkata Sai", "it's Sai, not say", "Sai is spelled S A I". What it corrects comes from what was said before. */
export function readCorrection(text: string, before = ''): Word[] {
  const t = text.trim().replace(/\u2019/g, "'").replace(/[.!]+$/, '');
  let m = /^(?:no[, ]+|sorry[, ]+|asku[, ]+)*(?:i said|i mean|i meant|it's|it is|the name is|(?:his|her|their) name is|write|say)?\s*(.+?),? (?:and )?not (.+)$/i.exec(t);
  if (m && short(m[1]!) && short(m[2]!) && alike(tidy(m[1]!), tidy(m[2]!))) return [{ heard: tidy(m[2]!), means: tidy(m[1]!) }];
  m = /^(?:no[, ]+|asku[, ]+)*(?:the name |the word )?(.+?),? (?:is )?(?:spelled|spelt|spelling is|spell it)(?: like| as)?[: ]+(.+)$/i.exec(t);
  if (m && short(m[1]!) && /^[\p{L}\s.,-]+$/u.test(m[2]!)) { const means = joined(m[2]!); return low(means) === low(m[1]!) ? [{ heard: '', means }] : [{ heard: tidy(m[1]!), means }]; }
  m = /^(?:no[, ]+|sorry[, ]+|asku[, ]+)+(?:i said |i mean |i meant |it's |it is |the name is )?(.+)$/i.exec(t) ?? /^(?:i said|i meant) (.+)$/i.exec(t);
  if (!m || !before || !short(m[1]!)) return [];
  const means = tidy(m[1]!); if (!/^\p{Lu}/u.test(means)) return [];
  const size = means.split(/\s+/).length, was = before.replace(/[.!?]+$/, '').split(/\s+/); let best: string | null = null, far = Infinity;
  for (const n of [size, size + 1, size - 1]) for (let i = 0; n > 0 && i + n <= was.length; i++) { const part = was.slice(i, i + n).join(' '), d = distance(low(part), low(means)); if (alike(part, means) && d < far) { far = d; best = part; } }
  return best ? [{ heard: best, means }] : [];
}

/** The same request said again a moment later with one name different: the first was misheard. */
export function saidAgain(first: string, second: string): Word[] {
  const a = first.replace(/[.!?]+$/, '').split(/\s+/), b = second.replace(/[.!?]+$/, '').split(/\s+/); if (b.length < 3 || Math.abs(a.length - b.length) > 1) return [];
  let i = 0, x = a.length, y = b.length;
  while (i < x && i < y && low(a[i]!) === low(b[i]!)) i++;
  while (x > i && y > i && low(a[x - 1]!) === low(b[y - 1]!)) { x--; y--; }
  if (i < 2 || x - i > 2 || y - i > 2 || x === i || y === i) return [];
  const heard = a.slice(i, x).join(' '), means = b.slice(i, y).join(' ');
  if (!/^\p{Lu}/u.test(means) || common.has(low(means)) || !alike(heard, means)) return [];
  // "S" alone says little. With the name before it, it does: "Venkata S".
  const prior = /^\p{Lu}/u.test(b[i - 1]!) ? `${b[i - 1]} ` : ''; return [{ heard: prior + heard, means: prior + means }];
}

/** What they most likely said, with their own names and earlier corrections in mind. */
export function understand(heard: string, words: Word[]): string {
  let t = heard;
  for (const w of words.filter((x) => x.heard).sort((a, b) => b.heard.length - a.heard.length)) {
    // One plain word, such as "say" for Sai, is only changed where a name belongs or where it was written like a name.
    const plain = !/\s/.test(w.heard);
    t = t.replace(new RegExp(`(^|[^\\p{L}\\p{N}@.])(${esc(w.heard)})(?![\\p{L}\\p{N}@])`, 'giu'), (all, lead: string, what: string, at: number, whole: string) =>
      plain && !(at > 0 && /^\p{Lu}/u.test(what)) && !new RegExp(`\\b${place}\\s*$`, 'iu').test(whole.slice(0, at) + lead) ? all : lead + w.means);
  }
  for (const { means } of words) {
    if (means.includes('@')) continue;
    const parts = means.split(/\s+/), last = parts.at(-1)!;
    // "Venkata S" when they know a Venkata Sai.
    if (parts.length > 1 && last.length > 2) t = t.replace(new RegExp(`(^|[^\\p{L}])(${esc(parts.slice(0, -1).join(' '))})\\s+(\\p{L}{1,${last.length - 1}})\\.?(?![\\p{L}'])`, 'giu'), (all, lead: string, _f: string, end: string) => (low(last).startsWith(low(end)) ? lead + means : all));
    // The same name in another spelling.
    t = t.replace(new RegExp(`\\b(${place}\\s+)((?:[\\p{L}'-]+\\s+){${parts.length - 1}}[\\p{L}'-]+)`, 'giu'), (all, lead: string, name: string) => {
      const ps = name.split(/\s+/); return low(name) !== low(means) && !common.has(low(name)) && ps.every((p, i) => low(p) === low(parts[i]!) || (sound(p).length > 2 && sound(p) === sound(parts[i]!) && distance(low(p), low(parts[i]!)) <= 3)) ? lead + means : all;
    });
  }
  // An address they have typed before. Numbers have to match exactly; the yes before sending still shows it.
  const known = words.filter((w) => w.means.includes('@')).map((w) => w.means);
  return t.replace(address, (a) => {
    if (known.some((k) => low(k) === low(a))) return a;
    const [me, at] = low(a).split('@') as [string, string], digits = (s: string) => s.replace(/\D/g, ''), near = known.filter((k) => { const [n, d] = low(k).split('@') as [string, string]; return d === at && digits(n) === digits(me) && distance(n, me) <= 2 && n.length > 5; });
    return near.length === 1 ? near[0]! : a;
  });
}

const local: Record<string, string[]> = { 'en-IN': ['Aadhaar', 'UPI', 'GST', 'Paytm', 'PhonePe', 'Flipkart', 'Swiggy', 'Zomato', 'Zepto', 'Blinkit', 'Myntra', 'IRCTC', 'Jio', 'Hyderabad', 'Bengaluru', 'Chennai', 'Vijayawada', 'Diwali', 'lakh', 'crore', 'rupees', 'at the rate gmail.com'] };
/** Words the speech recognizer should expect, the person's own first. It takes a hundred. */
export function hintsFor(words: Word[], memory: string[], apps: string[], language: string): string[] {
  const own = memory.map((m) => /\bname is ([\p{L}' -]+)/iu.exec(m)?.[1] ?? '').filter(Boolean), names = [...words].reverse().filter((w) => !w.means.includes('@')).map((w) => w.means);
  return [...new Set(['Asku', ...own, ...names.slice(0, 50), ...(local[language] ?? []), ...apps])].slice(0, 100);
}
export const knownNames = (words: Word[]) => [...new Set([...words].reverse().map((w) => w.means))].slice(0, 30);

/**
 * "Venkata Sai Chowdhury, C H O W D A R Y": spelling a name out right after saying it. The spelling takes the place of
 * what was heard, false starts included, and is worth keeping.
 */
export function respell(text: string): { text: string; learned: Word[] } {
  const parts = text.replace(/\b(?:\p{Lu}[ ,.-]+){2,}\p{Lu}\b(?![\p{Ll}'])/gu, (m) => m.replace(/[ ,.-]+/g, '')).split(/(\s+)/), learned: Word[] = [], out: string[] = [];
  let said = '';   // the word as it was first heard, while spellings of it follow
  for (const p of parts) {
    const bare = p.replace(/[,.]+$/, ''), last = out.findLastIndex((x) => x.trim()), before = last < 0 ? '' : out[last]!.replace(/[,.]+$/, '');
    if (/^\p{Lu}{3,}$/u.test(bare) && /^\p{Lu}\p{Ll}{2,}$/u.test(before) && low(before).slice(0, 2) === low(bare).slice(0, 2) && !common.has(low(before))) {
      const means = bare[0]! + low(bare.slice(1)); said ||= before;
      out.splice(last, out.length - last, means + (/[.]$/.test(p) ? '.' : ''));
      const at = learned.findIndex((w) => w.heard === said); if (at >= 0) learned.splice(at, 1); learned.push({ heard: said, means });
    } else { if (p.trim()) said = ''; out.push(p); }
  }
  return { text: out.join(''), learned: learned.filter((w) => low(w.heard) !== low(w.means)) };
}

/** What dictation and quick fingers make of the words of a command. */
const slips: [RegExp, string][] = [
  [/\b(?:skreen|screan|scren|sceen)\b/gi, 'screen'], [/\bscrol\b/gi, 'scroll'], [/^(\W*)(?:opan|opn|oepn|opne)\b/i, '$1open'], [/^(\W*)(?:serch|seach|sarch)\b/i, '$1search'], [/\b(go|switch|move|skip|jump|scroll) too (?=(?:the|my|tab)\b)/gi, '$1 to '],
  [/\ban other\b/gi, 'another'], [/\bgimme\b/gi, 'give me'], [/\bflip kart\b/gi, 'flipkart'], [/\b(?:g|gee) mail\b/gi, 'gmail'], [/\bface book\b/gi, 'facebook'], [/\binsta gram\b/gi, 'instagram'], [/\byou tube\b/gi, 'youtube'], [/\bwhat['’]s ?app\b(?! store)/gi, 'whatsapp'], [/\btask manger\b/gi, 'task manager'], [/\bchat g p t\b/gi, 'chatgpt'],
];
export const repaired = (s: string): string => slips.reduce((t, [r, to]) => t.replace(r, to), s);

const unsay = '(?:no|nope|nah|wait|sorry|oops|actually|rather|hang on|hold on|scratch that|i mean|i meant)', back = new RegExp(`^(.*?\\S)[,. ]+(${unsay}(?:[,. ]+${unsay})*)[,. ]+(\\S.*)$`, 'i');
/** "Open Chrome, no sorry, Safari": what came before the change of mind, how sure that is, and what is meant instead. */
export function takenBack(s: string): { before: string; sure: boolean; after: string } | null {
  // "Close this, no no no don't close, make this video full screen"
  const stop = /^(.+?)[,. ]+(?:no|wait|stop)(?:[,. ]+(?:no|wait|stop))*[,. ]+(?:don['’]?t|do not) (?:do (?:it|that)|(\w+)(?: (?:it|this|that|the \w+))?)[,. ]+(?:(?:just|and|but|instead)[, ]+)*(.+)$/i.exec(s); if (stop && (!stop[2] || stop[1]!.toLowerCase().includes(stop[2].toLowerCase()))) return { before: stop[1]!, sure: true, after: stop[3]! };
  const m = back.exec(s.trim()); return m && m[1]!.trim().includes(' ') || m && /^(?:minimi[sz]e|maximi[sz]e|mute|pause|play|undo|refresh)$/i.test(m[1]!) ? { before: m![1]!, sure: /\s/.test(m![2]!), after: m![3]! } : null;
}
