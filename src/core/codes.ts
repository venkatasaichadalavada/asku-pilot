/**
 * One-time codes from the Messages app. They are read, shown for a yes and typed by Asku himself: no model ever gets one,
 * and neither does the logbook. A code for a payment or a transfer is always the person's to type.
 */
export interface Code { code: string; from: string; /** The message without the code in it. */ words: string }
const about = /\b(?:codes?|otp|passcode|pass code|verification|verify|one[- ]?time|2fa|two[- ]factor|sign[- ]?in|log[- ]?in|authenticat\w+)\b/i;
const money = /\b(?:pay(?:ment|ing)?|paid|transactions?|txn|transfer(?:ring)?|debit(?:ed)?|purchase|withdraw(?:al)?|beneficiary|payee|upi|net ?banking|spent|neft|imps|zelle|wire)\b|[₹$€£]\s?\d|\b(?:rs|inr|usd)\.?\s?\d|\bcard (?:ending|no|number)\b/i;

/** How old a row in the list of chats is, in minutes, from the time at its end. Null when it is not from today. */
export function minutesOld(row: string, now: Date): number | null {
  const t = row.trim().replace(/[\u200e\u200f\u2066-\u2069]/g, '').replace(/[\u202f\u00a0]/g, ' ').trim().replace(/[.,]$/, '');
  if (/(?:^|[\s,])(?:just now|now)$/i.test(t)) return 0;
  const ago = /(\d+) ?(sec(?:ond)?s?|min(?:ute)?s?)(?: ago)?$/i.exec(t); if (ago) return /^s/i.test(ago[2]!) ? 0 : Number(ago[1]);
  const m = /(\d{1,2}):(\d{2})(?: ?([ap])\.?m\.?)?$/i.exec(t); if (!m) return null;
  let h = Number(m[1]); const half = m[3]?.toLowerCase(); if (half === 'p' && h < 12) h += 12; if (half === 'a' && h === 12) h = 0;
  const old = now.getHours() * 60 + now.getMinutes() - h * 60 - Number(m[2]);
  return old >= -1 ? Math.max(0, old) : null;
}
/** The newest code that is at most ten minutes old. 'money' when the newest one is for a payment. */
export function newestCode(rows: string[], now: Date): Code | 'money' | null {
  const fresh = rows.map((r) => ({ r, old: minutesOld(r, now) })).filter((x): x is { r: string; old: number } => x.old !== null && x.old <= 10).sort((a, b) => a.old - b.old);
  for (const { r } of fresh) {
    const cut = r.indexOf(', '), from = (cut > 0 ? r.slice(0, cut) : '').trim().slice(0, 60), body = (cut > 0 ? r.slice(cut + 2) : r).replace(/,\s*[^,]*$/, '');
    if (!about.test(body)) continue;
    const all = [...body.matchAll(/(?<![\d+(/.:-])(?:[A-Z]{1,3}-)?(\d{3}[- ]\d{3}|\d{4,8})(?![\d)/:-]|\.\d)/g)].filter((m) => !/^(?:19|20)\d\d$/.test(m[1]!) || /(?:code|otp)\W{0,6}(?:is\W{0,3})?$/i.test(body.slice(0, m.index)));
    if (!all.length) continue;
    // "is 1234", "code: 1234" and "1234 is your" say which number it is. Otherwise it is the one nearest to the word.
    const word = body.search(/\b(?:code|otp|passcode)\b/i), says = (m: RegExpMatchArray) => /(?:\bis|\bcode|\botp|passcode)\W{0,4}(?:[A-Z]{1,3}-)?$/i.test(body.slice(0, m.index)) || /^\W{0,2}(?:is|as) (?:your|the)\b/i.test(body.slice(m.index! + m[0].length));
    const best = all.sort((x, y) => Number(says(y)) - Number(says(x)) || Math.abs(x.index - word) - Math.abs(y.index - word))[0]!;
    if (money.test(body)) return 'money';
    return { code: best[1]!.replace(/[- ]/g, ''), from, words: body.replace(best[1]!, '••••••').replace(/\s+/g, ' ').trim().slice(0, 220) };
  }
  return null;
}
/** What a model may read of a screen that has the code on it. */
export function withoutCode<T extends { role: string; value?: string; name: string }>(elements: T[], code: string): T[] {
  const hide = (t: string) => t.split(code).join('••••••');
  return elements.map((e) => ({ ...e, name: hide(e.name), ...(e.value === undefined ? {} : { value: /^(?:textfield|textarea|password)$/.test(e.role) && /^\d$/.test(e.value.trim()) ? '•' : hide(e.value) }) }));
}
