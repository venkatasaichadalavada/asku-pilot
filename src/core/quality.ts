/**
 * "Increase the video quality", "play it in 1080p", "set the quality to the highest": the picture quality of the video
 * in front, done through the player's own Settings menu with no model. Only what is read off the screen is pressed.
 */
import type { ScreenElement } from './types.ts';

export type QualityWant = 'highest' | 'lowest' | 'higher' | 'lower' | 'auto' | number;

const lead = /^\W*(?:(?:hey |ok(?:ay)? )?asku[, ]+)?(?:(?:please|can you|could you|would you|will you|just|now|kindly|i want you to|i want to|i need you to)[, ]+)*/i;
const thing = '(?:(?:the |this |my |its )?(?:video |videos |picture |playback |stream(?:ing)? |youtube |resolution |streaming )*(?:quality|resolution|definition))';
const size = /\b(2160|1440|1080|720|480|360|240|144)\s?p?\b|\b(4k|8k|2k|full hd|fhd|uhd|hd|sd)\b/i;

function sized(t: string): number | null {
  const m = size.exec(t); if (!m) return null;
  if (m[1]) return Number(m[1]);
  return ({ '8k': 4320, '4k': 2160, uhd: 2160, '2k': 1440, 'full hd': 1080, fhd: 1080, hd: 1080, sd: 480 } as Record<string, number>)[m[2]!.toLowerCase()] ?? null;
}

/** What they want done to the quality, or null when this is no such request. */
export function qualityAsk(words: string): QualityWant | null {
  const t = words.trim().replace(lead, '').replace(/[.!?]+$/, '').replace(/\s+(?:please|for me|now|right now|if you can|of (?:it|this|the video|this video))$/gi, '').replace(/\s+(?:please|for me|now)$/i, '').trim();
  if (!t || t.length > 90) return null;
  const about = new RegExp(`\\b${thing}\\b`, 'i').test(t), n = sized(t);
  // A question about quality is for the model: "what is the video quality", "why is the quality bad".
  if (/^(?:what|why|how come|which|is|does|do|tell me)\b/i.test(t) && !/^(?:is it possible to|how about)\b/i.test(t)) return null;
  if (about) {
    if (/\b(?:auto|automatic|default|normal)\b/i.test(t)) return 'auto';
    if (n !== null && /\b(?:to|at|in|as|into|=)\b/i.test(t)) return n;
    if (/\b(?:highest|max(?:imum)?|best|top|full|fullest|as high as (?:possible|it goes)|all the way up)\b/i.test(t)) return 'highest';
    if (/\b(?:lowest|min(?:imum)?|worst|as low as (?:possible|it goes)|all the way down|data saver)\b/i.test(t)) return 'lowest';
    if (/\b(?:increase|improve|raise|up|higher|better|boost|bump up|enhance|more|sharper|clearer)\b/i.test(t)) return 'higher';
    if (/\b(?:decrease|reduce|lower|down|drop|less|worse|save data)\b/i.test(t)) return 'lower';
    if (n !== null) return n;
    if (/^(?:change|set|switch|fix|adjust)\b/i.test(t)) return 'highest';
    return null;
  }
  // Without the word quality, only a size said with a playing verb counts: "play it in 1080p", "switch to 4K", "make it HD".
  if (n !== null && /^(?:play|watch|show|put|switch|change|set|make|go|turn)\b/i.test(t) && /\b(?:it|this|that|the video|this video|video)?\s*(?:in|to|at|on)?\s*(?:2160|1440|1080|720|480|360|240|144)\s?p\b|\b(?:in|to|at)\s+(?:4k|8k|2k|full hd|hd|sd)\b|^make (?:it|this|the video) (?:4k|8k|hd|full hd|sd)\b/i.test(t)) return n;
  if (/^(?:make|get) (?:it|this|the video|the picture) (?:clearer|sharper|less blurry|not blurry|better quality|high quality|hd)$/i.test(t)) return 'higher';
  if (/^(?:the |this )?video is (?:blurry|pixelated|low quality|bad quality)(?:[, ]+(?:fix it|make it better|improve it))?$/i.test(t)) return 'higher';
  return null;
}

type El = Pick<ScreenElement, 'id' | 'role' | 'name' | 'value' | 'rect' | 'enabled'>;
const said = (e: Pick<El, 'name' | 'value'>) => `${e.name} ${e.value ?? ''}`.replace(/\s+/g, ' ').trim();

/** The player's own Settings button (the gear), not the site's or the browser's. */
export function gear(elements: El[]): El | null {
  const all = elements.filter((e) => /^(?:button|popup|menu\w*)$/.test(e.role) && /^settings$/i.test(e.name.trim()));
  // The player's gear sits in the row of player buttons, next to captions, theater mode or full screen.
  const near = (e: El) => elements.some((o) => o !== e && /subtitles|closed captions|theater mode|full ?screen|miniplayer|autoplay/i.test(o.name) && Math.abs(o.rect[1] - e.rect[1]) < 40);
  return all.find(near) ?? (all.length === 1 ? all[0]! : null);
}
/** The "Quality" line in the open settings menu, with what it is set to now. */
export function qualityLine(elements: El[]): El | null {
  return elements.find((e) => /^quality\b/i.test(e.name.trim()) && /menu|button|row|option|radio|text|popup|item|checkbox|cell/i.test(e.role) && e.name.length < 60) ?? null;
}
/** The height a line of the quality list stands for, null when it is no size, 0 for Auto. Paid lines are left out. */
function lineSize(e: El): number | null {
  const t = said(e); if (/premium|enhanced bitrate|upgrade/i.test(t)) return null;
  if (/^auto\b/i.test(t)) return 0;
  const m = /^(\d{3,4})p(?:\d{2})?\b/i.exec(t); return m ? Number(m[1]) : null;
}
/** The quality the menu shows as chosen now: "Quality Auto (720p)", "Quality 1080p HD". */
export function current(line: El | null): number | null {
  const m = line ? /(\d{3,4})p/i.exec(said(line)) : null; return m ? Number(m[1]) : null;
}
/** Which line of the open quality list to press for what they asked, or why not. */
export function pickQuality(elements: El[], want: QualityWant, now: number | null): { press: El; size: number } | { problem: 'none' | 'top' | 'bottom' | 'missing'; sizes: number[] } {
  const lines = elements.map((e) => ({ e, size: lineSize(e) })).filter((x): x is { e: El; size: number } => x.size !== null && /menu|radio|option|row|button|text|popup|item|checkbox|cell/i.test(x.e.role));
  const sizes = [...new Set(lines.filter((x) => x.size > 0).map((x) => x.size))].sort((a, b) => b - a);
  if (!sizes.length) return { problem: 'none', sizes };
  const at = (size: number) => lines.find((x) => x.size === size)!;
  if (want === 'auto') { const auto = lines.find((x) => x.size === 0); return auto ? { press: auto.e, size: 0 } : { problem: 'missing', sizes }; }
  if (want === 'highest') return { press: at(sizes[0]!).e, size: sizes[0]! };
  if (want === 'lowest') return { press: at(sizes.at(-1)!).e, size: sizes.at(-1)! };
  if (want === 'higher') {
    // "Increase the quality" with nothing more means: as good as this video gets.
    if (now !== null && now >= sizes[0]!) return { problem: 'top', sizes };
    return { press: at(sizes[0]!).e, size: sizes[0]! };
  }
  if (want === 'lower') {
    const below = sizes.find((s) => now !== null ? s < now : false) ?? (now === null ? sizes[Math.min(sizes.length - 1, Math.ceil(sizes.length / 2))] : undefined);
    return below ? { press: at(below).e, size: below } : { problem: 'bottom', sizes };
  }
  if (sizes.includes(want)) return { press: at(want).e, size: want };
  return { problem: 'missing', sizes };
}
export const sizeName = (n: number) => (n === 0 ? 'Auto' : n === 2160 ? '2160p (4K)' : n === 4320 ? '4320p (8K)' : `${n}p`);
