import type { Quick } from './instant.ts';

/**
 * "Never open Facebook" in someone's instructions holds for every model, and for what Asku does without one. Anything
 * with a condition in it, such as "don't send without asking", takes judgment and stays with the model.
 */
const no = /\b(?:never|do not|don['’]?t|avoid|must not|mustn['’]?t|should not|shouldn['’]?t|stop|not allowed to)\b\s+(.+)$/i;
const plain = new Set(['google', 'microsoft', 'adobe', 'apple', 'browser', 'system', 'desktop', 'the', 'and', 'for', 'web', 'www', 'com']);
const letters = (t: string) => t.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const lines = (t: string) => t.split(/[\n;]+|[.!?](?=\s|$)/).map((x) => x.trim()).filter(Boolean);

/** The sentence in the instructions that rules this app or site out, if there is one. */
export function against(instructions: string, name: string): string | null {
  const all = letters(name.replace(/\b(?:19|20)\d\d\b/g, '')), own = all.filter((w) => w.length > 2 && !plain.has(w)), words = own.length ? own : all;
  if (!words.length) return null;
  return lines(instructions).find((line) => {
    const m = no.exec(line); if (!m) return false;
    const rest = m[1]!.replace(/(?:,|\bbut\b|\band\b)\s*(?:please )?(?:use|open|only|always|go|prefer|do|just|instead)\b.*$/i, '');
    if (/\b(?:unless|without|except|if|when|before|until|after|during|while|too|more than|for)\b/i.test(rest) || !/^(?:(?:ever|you) )*(?:open|use|visit|touch|launch|start|play|go (?:to|on|into)|opening|using|look at|search (?:on|in|with))\b/i.test(rest)) return false;
    const said = new Set(letters(rest)), whole = letters(rest).join('');
    return words.every((w) => said.has(w)) || (words.length > 1 && said.has(words[0]!) && words[0]!.length > 4) || (words[0]!.length > 5 && whole.includes(words.join('')));
  }) ?? null;
}
export const siteName = (url: string) => { try { const h = new URL(url).hostname.replace(/^www\./, '').split('.'); return h.length > 2 && ['mail', 'docs', 'drive', 'maps', 'calendar', 'photos', 'sheets', 'music'].includes(h[0]!) ? (h[0] === 'mail' ? 'gmail' : `google ${h[0]}`) : h.at(-2) ?? h[0]!; } catch { return ''; } };

/** Whether something they asked for in general has a say in this, so that a model should read it first. */
export function touches(instructions: string, steps: Quick[]): boolean {
  const said = new Set(letters(instructions));
  if (!said.size) return false;
  return steps.some((s) => {
    if (s.do === 'url') return ['browser', 'browsers', 'tab', 'tabs', 'website', 'websites', 'search', 'searches', 'link', 'links', 'safari', 'chrome', 'brave', 'firefox', 'edge', 'arc', 'duckduckgo', 'bing', siteName(s.url)].some((w) => said.has(w));
    return (s.do === 'app' || s.do === 'folder' || s.do === 'quit') && letters(s.name).some((w) => w.length > 2 && !plain.has(w) && said.has(w));
  });
}
