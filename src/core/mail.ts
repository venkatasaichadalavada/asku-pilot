/**
 * "Find the emails from Ravi about the invoice last week" becomes a search in Gmail, without a model. Only what was
 * said goes into it. Words that don't fit this shape return null, and the model reads the request instead.
 */
const mails = '(?:e-?mails?|mails?|messages? in (?:my )?(?:gmail|inbox))';
const kinds: [RegExp, string][] = [
  [/\bunread\b|\bnot (?:yet )?read\b|\bi haven'?t read\b/, 'is:unread'], [/\bstarred\b/, 'is:starred'], [/\bimportant\b/, 'is:important'], [/\bsent\b(?= (?:e-?mails?|mails?))|\bi sent\b/, 'in:sent'],
  [/\bwith (?:an? |the )?(?:attachments?|files?|attached files?|pdfs? attached)\b|\bthat (?:has|have) (?:an? )?attachments?\b/, 'has:attachment'], [/\bwith (?:an? |the )?pdfs?\b/, 'filename:pdf'],
];
const day = (d: Date) => `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
const back = (now: Date, n: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
/** When, as Gmail wants it: `after` counts that day in, `before` leaves that day out. */
function days(s: string, now: Date): [RegExp, string] | null {
  const m = /\b(?:from|in|of|for|during|within|over)? ?(?:the )?(?:last|past|previous) (\d+|two|three|four|five|six|seven|ten) (day|week|month|year)s?\b/.exec(s);
  if (m) { const n = Number(m[1]) || { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10 }[m[1]!] || 0; return [new RegExp(m[0]), m[2] === 'week' ? `newer_than:${n * 7}d` : `newer_than:${n}${m[2]![0]}`]; }
  const monday = (now.getDay() + 6) % 7, list: [RegExp, () => string][] = [
    [/\b(?:from |of |for )?today(?:'?s)?\b/, () => `after:${day(back(now, 0))}`], [/\b(?:from |of |for )?yesterday(?:'?s)?\b/, () => `after:${day(back(now, 1))} before:${day(back(now, 0))}`],
    [/\b(?:from |in |of )?this week\b/, () => `after:${day(back(now, monday))}`], [/\b(?:from |in |of )?last week\b/, () => `after:${day(back(now, monday + 7))} before:${day(back(now, monday))}`],
    [/\b(?:from |in |of )?this month\b/, () => `after:${day(new Date(now.getFullYear(), now.getMonth(), 1))}`], [/\b(?:from |in |of )?last month\b/, () => `after:${day(new Date(now.getFullYear(), now.getMonth() - 1, 1))} before:${day(new Date(now.getFullYear(), now.getMonth(), 1))}`],
  ];
  const hit = list.find(([re]) => re.test(s)); return hit ? [hit[0], hit[1]()] : null;
}

export function mailSearch(words: string, now: Date): string | null {
  let s = words.trim().toLowerCase().replace(/[“”"’]/g, (c) => (c === '’' ? "'" : '')).replace(/[.!?]+$/, '').replace(/\s+/g, ' ');
  s = s.replace(/^(?:(?:hey|ok|okay|asku|please|kindly|can|could|will|would|you|now|just|also) )+/, '').replace(/ (?:please|for me|now)$/, '').replace(/^open (?:my )?(?:gmail|inbox|e-?mail|mail) and (?:then )?/, 'gmail ');
  // "Show me Mail and Calendar side by side" is about the two apps.
  if (/\b(?:side by side|at (?:the )?same time|together|next to each other)$/.test(s) || /^(?:show|open|see|get|pull up)(?: me)? (?:(?:mail|gmail|email) and \w+|\w+ and (?:mail|gmail|email))$/.test(s)) return null;
  const gmail = /^gmail /.test(s) || /\b(?:gmail|inbox)\b/.test(s); s = s.replace(/^gmail /, '');
  const verb = /^(?:search(?: for)?|find|look for|look up|show(?: me)?|get(?: me)?|check(?: for)?|pull up|see|list|do i have|are there|is there)(?: (?:all|any|every|some|the|my|those|a|an|new))* /.exec(s); if (!verb) return null;
  // "The email Tom sent me yesterday" is an email from Tom.
  s = s.replace(/\b(e-?mails?|mails?|messages?) (?:that |which )?([\p{L}'-]+(?: [\p{L}'-]+)?) (?:has )?sent(?: (?:to )?(?:me|us))?\b/u, (all, m: string, who: string) => (/^(?:i|we|you|they|he|she|was|were|is|are|just|got)\b/.test(who) ? all : `${m} from ${who}`));
  let rest = s.slice(verb[0].length).replace(/ (?:in|on|from|inside) (?:my |the )?(?:gmail|inbox|e-?mail(?: account)?|mailbox)$/, '').replace(/^(?:my )?(?:gmail|inbox|e-?mails?|mail) for (?=.*)/, gmail || /^(?:my )?(?:e-?mails?|mail) for /.test(s.slice(verb[0].length)) ? 'mails about ' : '$&');
  if (!gmail && !new RegExp(`\\b${mails}\\b`).test(rest)) return null;
  // Writing, answering or tidying up is more than a search, and so is a question about what the mails say.
  if (/\b(?:and|then) (?:\w+ ){0,3}?(?:reply|answer|send|forward|delete|archive|move|write|mark|summari[sz]e|tell|read|count|copy|put|save|download|open|(?:e-?mail|share) (?:it|this|that|them))\b|\b(?:e-?mail|mail) (?:address|id|to|settings|account|template|app)\b|\bhow many\b|\bphone number\b/.test(rest)) return null;
  const parts: string[] = [];
  for (const [re, q] of kinds) if (re.test(rest)) { parts.push(q); rest = rest.replace(re, ' '); }
  const at = days(rest, now); if (at) { parts.push(at[1]); rest = rest.replace(at[0], ' '); }
  rest = rest.replace(/\s+/g, ' ').trim();
  const about = /\b(?:about|regarding|related to|on the subject(?: of)?|with (?:the )?(?:subject|word|words|title)|that (?:say|says|mention|mentions)|containing|saying|for) (.+?)(?= (?:from|by|to) (?!the\b)|$)/.exec(rest); if (about) rest = rest.replace(about[0], ' ');
  const from = /\b(?:from|by|sent by) (.+?)$/.exec(rest.trim()); if (from) rest = rest.trim().slice(0, -from[0].length);
  const to = /\bto (.+?)$/.exec(rest.trim()); if (to) rest = rest.trim().slice(0, -to[0].length);
  // "Amazon emails", "the invoice mail": what stands before the word is what to look for.
  const left = rest.replace(new RegExp(`\\b${mails}\\b`, 'g'), ' ').replace(/\b(?:all|any|the|my|that|which|i|got|received|have|latest|recent|new|of|with|and|a|an|me|are|is|were|was|there)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const say = (t: string) => t.trim().replace(/^(?:the|my|a|an) /, '').replace(/^(?:words?|phrase) (?=\S)/, ''), quote = (t: string) => (/\s/.test(say(t)) ? `(${say(t)})` : say(t));
  if (from && /\b(?:it|this|that|him|her|them|someone|anyone)\b/.test(from[1]!) || left.split(' ').length > 5) return null;
  if (from) parts.unshift(`from:${quote(from[1]!)}`); if (to) parts.push(`to:${quote(to[1]!)}`); if (about) parts.push(say(about[1]!)); if (left) parts.push(left);
  return parts.length ? parts.join(' ') : null;
}
export const mailUrl = (query: string) => `https://mail.google.com/mail/u/0/#search/${encodeURIComponent(query).replace(/%20/g, '+')}`;
