import { low } from './words.ts';

/**
 * Names that are on the screen are the likeliest ones to be said. "Avengers Stone stay" next to a video called
 * "Avengers: Doomsday" is that video. Everything here stays on this computer.
 */
const letters = (t: string) => t.match(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu) ?? [];
/** What two words have in common for an ear: t and d, m and n, b and p sound alike, vowels are hardly heard. */
const ear = (w: string) => { const t = low(w).replace(/[^a-z]/g, '').replace(/ph/g, 'f').replace(/ck|c|q|g/g, 'k').replace(/z|x/g, 's').replace(/d/g, 't').replace(/m/g, 'n').replace(/b/g, 'p').replace(/v|w/g, 'f').replace(/h|y/g, ''); return t.replace(/[aeiou]/g, '').replace(/(.)\1+/g, '$1'); };
function apart(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length]!;
}
const plain = new Set('official trailer teaser video videos song songs full movie movies final first second latest best with from this that what when where which about after before into over under official telugu hindi tamil english lyrical lyrics audio episode season part live news review reaction explained music channel search results google youtube amazon walmart page home open play close keep make show stop'.split(' '));

/** Puts right what was heard wrong right after a word that was heard well, when a title on the screen goes on that way. */
export function asOnScreen(words: string, titles: string[]): string {
  const said = words.split(/\s+/);
  for (const title of titles) {
    const t = letters(title);
    for (let i = 0; i + 1 < t.length; i++) {
      const next = t[i + 1]!, want = ear(next); if (t[i]!.length < 4 || next.length < 5 || want.length < 3 || plain.has(low(next)) || plain.has(low(t[i]!))) continue;
      const at = said.findIndex((w) => low(w.replace(/[^\p{L}\p{N}]/gu, '')) === low(t[i]!)); if (at < 0 || at + 1 >= said.length) continue;
      // It may have been heard as one word or fallen into two or three.
      let best = 0, least = Infinity;
      for (const n of [1, 2, 3]) {
        const bit = said.slice(at + 1, at + 1 + n); if (bit.length < n) break;
        const heard = bit.join(''); if (low(heard).replace(/[^\p{L}\p{N}]/gu, '') === low(next)) { best = n > 1 ? n : 0; break; }
        if (bit.some((w) => /^(?:and|then|on|in|for|from|the|to|of|with)$/i.test(w)) || Math.abs(heard.length - next.length) > 3) continue;
        const e = ear(heard), d = apart(low(heard), low(next)), share = d / Math.max(heard.length, next.length); if (share < least && e.length > 2 && apart(e, want) <= (want.length > 3 ? 1 : 0) && d <= Math.ceil(next.length * 0.65)) { best = n; least = share; }
      }
      if (best) said.splice(at + 1, best, next);
    }
  }
  return said.join(' ');
}

/** Names worth listening for, from the titles of public pages: runs of words with a capital letter. */
export function namesOn(titles: string[]): string[] {
  const all = titles.flatMap((t) => t.replace(/ - (?:YouTube|Brave|Google Chrome|Safari|Microsoft Edge).*$/i, '').split(/[|:•–—()[\]#,]| - /)).flatMap((s) => s.match(/(?:\p{Lu}[\p{L}\p{N}'’]*)(?:\s+\p{Lu}[\p{L}\p{N}'’]*){0,3}/gu) ?? []);
  return [...new Set(all.map((n) => n.trim()).filter((n) => n.length > 4 && n.length < 50 && !letters(n).every((w) => plain.has(low(w)))))].slice(0, 45);
}
