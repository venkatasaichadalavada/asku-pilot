// "Extend my display", "mirror my screen", "make the external monitor the main display", "change the resolution to
// 1080p", "turn on night shift": what was asked, and where it is on the Displays page of System Settings or of Windows
// Settings. Asku presses what a person would press. Nothing here touches the computer.
import { bare } from './everyday.ts';
import type { ScreenElement } from './types.ts';

export type Which = 'external' | 'internal';
export type DisplayAsk =
  | { do: 'extend' }
  | { do: 'mirror' }
  /** Only one of them shows a picture. */
  | { do: 'only'; which: Which }
  | { do: 'main'; which: Which }
  | { do: 'arrange'; /** Where the other screen stands, seen from the computer's own. */ side?: 'left' | 'right' | 'above' | 'below' }
  | { do: 'resolution'; w: number; h: number; said: string }
  | { do: 'night'; on: boolean };

const hello = /^(?:(?:hey|hi|ok|okay)[, ]+)?(?:asku[, ]+)?(?:(?:can|could|would|will) you |please |i want (?:you )?to |i need (?:you )?to |i'd like (?:you )?to )*(?:please )?/i;
const tail = /(?:[, ]+(?:please|now|for me|right now|thanks|thank you|accordingly|properly))+[.!? ]*$/i;
const screen = '(?:screens?|displays?|monitors?|desktops?)';
const outer = '(?:external|second|2nd|other|big|large|new|extra|connected|secondary|hdmi|usb-?c)';
const thing = `(?:(?:${outer} )?${screen}|tv|television|projector|${outer} one)`;
const own = '(?:laptop|macbook|mac|built-?in|internal|pc|computer|notebook|first|primary|main)';
const sizes: [RegExp, number, number][] = [[/\b(?:720p|hd ready)\b/, 1280, 720], [/\b(?:1080p|full ?hd|fhd)\b/, 1920, 1080], [/\b(?:1440p|2k|qhd|quad ?hd)\b/, 2560, 1440], [/\b(?:4k|2160p|uhd|ultra ?hd)\b/, 3840, 2160], [/\b5k\b/, 5120, 2880], [/\b8k\b/, 7680, 4320]];

export function displayAsk(words: string): DisplayAsk | null {
  const s = bare(bare(words).replace(hello, '').replace(tail, '')).replace(/[.!?]+$/, '').toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim(); let m: RegExpExecArray | null;
  if (!s || s.length > 140) return null;
  // Night Shift on a Mac, Night light on Windows: whichever word they use.
  if ((m = /^(?:turn|switch|put) (on|off) (?:the |my )?night ?(?:shift|light)(?: mode)?$/.exec(s)) || (m = /^(?:turn |switch |put )?(?:the |my )?night ?(?:shift|light)(?: mode)? (on|off)$/.exec(s))) return { do: 'night', on: m[1] === 'on' };
  if ((m = /^(enable|disable|start|stop|activate|deactivate|use) (?:the |my )?night ?(?:shift|light)(?: mode)?$/.exec(s))) return { do: 'night', on: /^(?:enable|start|activate|use)/.test(m[1]!) };

  // How sharp.
  if (/\bresolution\b/.test(s) || sizes.some(([r]) => r.test(s)) && new RegExp(`^(?:set|change|switch|make|put) (?:the |my )?${screen} to \\S+(?: \\S+)?$`).test(s)) {
    if (!/^(?:set|change|switch|make|put|lower|raise|increase|decrease|use|give me|i want)\b/.test(s) || /\b(?:photo|picture|image|video|game|camera|export|file|recording|screenshot|stream|youtube|netflix|zoom)\b/.test(s)) return null;
    const by = /\b(\d{3,4}) ?(?:x|×|by|\*) ?(\d{3,4})\b/.exec(s); if (by) return { do: 'resolution', w: Number(by[1]), h: Number(by[2]), said: `${by[1]} × ${by[2]}` };
    const named = sizes.find(([r]) => r.test(s)); if (named) return { do: 'resolution', w: named[1], h: named[2], said: named[0].exec(s)![0] };
    return null;
  }

  // The same picture on both.
  if (new RegExp(`^(?:mirror|duplicate|clone)(?: (?:my|the|this|both))? (?:${screen}|laptop|macbook|mac|pc|computer)(?: (?:to|on|onto|with) (?:the |my |both )?${thing})?$`).test(s) || new RegExp(`^copy (?:my|the|this) (?:${screen}|laptop|mac|pc) (?:to|on|onto) (?:the |my )?${thing}$`).test(s) || new RegExp(`^(?:mirror|duplicate|clone)(?: (?:it|this))? (?:to|on|onto) (?:the |my )?${thing}$`).test(s)
    || /^(?:turn on|switch on|start|enable|use) (?:screen |display )?mirroring$/.test(s) || new RegExp(`^(?:show|put|have|display) the same (?:thing|picture|image|content|screen)? ?on (?:both|all|the two|the other) ?${screen}?$`).test(s)
    || new RegExp(`^(?:set|change|switch|put|make) (?:the |my )?${screen} (?:to|on|in) (?:mirror(?:ing|ed)?|duplicate|clone)(?: mode)?$`).test(s) || new RegExp(`^(?:use|set)(?: up)? (?:the |my )?${thing} (?:as|to|for) (?:a )?(?:mirror(?:ed)?|duplicate)(?: ${screen})?$`).test(s)) return { do: 'mirror' };

  // Each its own picture.
  if (new RegExp(`^extend(?: (?:my|the|this))? (?:${screen}|laptop|macbook|mac|pc|computer)s?(?: (?:to|on|onto|across|with|over) (?:the |my |both |all )?(?:${thing}|${screen}))?(?: mode)?$`).test(s)
    || new RegExp(`^(?:use|set|set up|make|have|connect|configure|adjust|put)(?: up)? (?:the |my |this |a )?${thing} (?:(?:as|to|for|in|on|into) )?(?:an? |the |my )?(?:extended|extension|extend|separate|second)(?: ${screen})?(?: mode)?$`).test(s)
    || new RegExp(`^(?:set|change|switch|put|make|adjust) (?:the |my )?${screen} (?:mode )?(?:to|on|in|into) (?:the |an? )?(?:extend(?:ed)?)(?: ${screen})?(?: mode)?$`).test(s)
    || /^(?:turn off|switch off|stop|disable|end|no more) (?:screen |display )?mirroring$/.test(s) || new RegExp(`^(?:stop|don't) mirror(?:ing)?(?: (?:my|the))? ?${screen}?$`).test(s)
    || new RegExp(`^(?:use|set up|add) (?:the |my )?(?:${thing}|tv|ipad) as (?:a |my )?(?:second|2nd|extra|another) ${screen}$`).test(s) || new RegExp(`^(?:extended?|extension) ${screen}(?: mode)?$`).test(s)) return { do: 'extend' };

  // One of them only. `bare` takes a last "only" for a filler word, so this is read from the words as they came.
  const o = words.trim().toLowerCase().replace(hello, '').replace(tail, '').replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim();
  if (new RegExp(`^(?:use|show|display|keep)(?: (?:it|everything|the picture))? (?:only|just) (?:on )?(?:the |my )?(${thing}|${own}(?: ${screen})?)(?: only)?$`).exec(o) || new RegExp(`^(?:use |show |display )?(?:only |just )?(?:on )?(?:the |my )?(${thing}|${own}(?: ${screen})?) only$`).exec(o) || /^(pc|second|computer) screen only$/.exec(o)) {
    m = new RegExp(`(${thing}|${own}(?: ${screen})?)(?: only)?$`).exec(o.replace(/ only$/, ''));
    return { do: 'only', which: /^(?:pc|computer) screen only$/.test(o) || m && new RegExp(`^${own}\\b`).test(m[1]!) ? 'internal' : 'external' };
  }

  // Which one has the menu bar or the taskbar.
  if ((m = new RegExp(`^(?:make|set|use|choose|pick|have)(?: up)? (?:the |my |this )?(${thing}|${own}(?: ${screen})?) (?:as |to be |into |be )?(?:the |my )?(?:main|primary|default)(?: ${screen})?$`).exec(s))
    || (m = new RegExp(`^(?:make|set|change|switch|move) (?:the |my )?(?:main|primary|default) ${screen} (?:to|as|be) (?:the |my )?(${thing}|${own}(?: ${screen})?)$`).exec(s))) return { do: 'main', which: new RegExp(`^${own}\\b`).test(m[1]!) && !/^(?:first|primary|main)$/.test(m[1]!) || /^(?:laptop|macbook|built)/.test(m[1]!) ? 'internal' : 'external' };

  // Where they stand.
  if (new RegExp(`^(?:arrange|rearrange|line up|order|organi[sz]e|position|set up)(?: (?:my|the|both|these))? (?:two |2 )?${screen}(?: (side by side|next to each other|left and right|horizontally|vertically|on top of each other|stacked))?$`).test(s)) return { do: 'arrange', ...(/vertical|top of|stacked/.test(s) ? { side: 'above' as const } : /side by side|next to|left and right|horizontal/.test(s) ? { side: 'right' as const } : {}) };
  if ((m = new RegExp(`^(?:put|place|move|set|arrange|position) (?:the |my )?${thing} (?:on |to |at )?(?:the )?(left|right|above|below|top|bottom)(?: side)?(?:(?: of)? (?:the |my )?(?:${own}|${screen}|laptop screen))?(?: ${screen})?$`).exec(s))
    || (m = new RegExp(`^(?:the |my )?${thing} is (?:on |to |at )?(?:the )?(left|right|above|below|top|bottom)(?: side)?(?:(?: of)? (?:the |my )?(?:${own}|${screen}))?(?: ${screen})?$`).exec(s))) return { do: 'arrange', side: m[1] === 'top' ? 'above' : m[1] === 'bottom' ? 'below' : m[1] as 'left' };
  return null;
}

/** Pages of System Settings and of Windows Settings. */
export const displayPane = { mac: 'x-apple.systempreferences:com.apple.Displays-Settings.extension', win: 'ms-settings:display', winNight: 'ms-settings:nightlight' } as const;
/** What the tool that comes with Windows is told. Newer builds of Windows 11 take the number, older ones the word. */
export const displaySwitch = { extend: ['/extend', '3'], mirror: ['/clone', '2'], internal: ['/internal', '1'], external: ['/external', '4'] } as const;

export interface Monitor { label: string; internal: boolean; bounds: { x: number; y: number; width: number; height: number } }
/** Two monitors that show the same picture count as one place on the desktop. */
export const mirrored = (list: Monitor[]): boolean => list.length > 1 && list.every((m) => m.bounds.x === list[0]!.bounds.x && m.bounds.y === list[0]!.bounds.y);
/** The one that is not the computer's own, when there is exactly one such. */
export const otherMonitor = (list: Monitor[]): Monitor | null => { const out = list.filter((m) => !m.internal); return out.length === 1 ? out[0]! : null; };

const low = (s: string) => s.toLowerCase().replace(/[\u2018\u2019']/g, '').replace(/\s+/g, ' ').trim();
const said = (e: ScreenElement) => (e.value || e.name || '').trim(), label = (e: ScreenElement) => (e.name || e.value || '').trim();
const midY = (e: ScreenElement) => e.rect[1] + e.rect[3] / 2;

// ---- macOS: System Settings, Displays

/** The box after "Use as", which says what a display is used for. */
export function useAs(elements: ScreenElement[]): ScreenElement | undefined {
  const boxes = elements.filter((e) => /^(?:popup|combobox|menubutton)$/.test(e.role)), text = elements.find((e) => e.role === 'text' && /^use as:?$/i.test(label(e)));
  return boxes.find((e) => /^use as:?$/i.test(e.name.trim())) ?? (text ? boxes.filter((e) => Math.abs(midY(e) - midY(text)) < 18 && e.rect[0] > text.rect[0]).sort((a, b) => a.rect[0] - b.rect[0])[0] : undefined) ?? boxes.find((e) => /^(?:main display|extended display|mirror for )/i.test(said(e)));
}
/** What that box says now. */
export function usedAs(box: ScreenElement): 'main' | 'extend' | 'mirror' | '' {
  const t = low(`${box.value} ${/^use as/i.test(box.name) ? '' : box.name}`);
  return /mirror/.test(t) ? 'mirror' : /extended/.test(t) ? 'extend' : /main display/.test(t) ? 'main' : '';
}
/** A line of its list, once it is open. */
export function useAsChoice(elements: ScreenElement[], want: 'main' | 'extend' | 'mirror'): ScreenElement | undefined {
  const is = want === 'main' ? /^main display$/i : want === 'extend' ? /^extended display$/i : /^mirror (?:for )?/i;
  const all = elements.filter((e) => /^(?:menuitem|option|row|button|text)$/.test(e.role) && is.test(label(e)) && e.enabled);
  return all.find((e) => e.role === 'menuitem') ?? all.find((e) => e.role !== 'text') ?? all[0];
}
/** The picture of a display at the top of the page, by the name the Mac has for it. Pressing it shows that display's settings. */
export function displayTile(elements: ScreenElement[], name: string): ScreenElement | undefined {
  const want = low(name); if (!want) return undefined;
  const all = elements.filter((e) => /^(?:button|radio|image|cell|other|tab|checkbox)$/.test(e.role) && low(label(e)) && (low(label(e)) === want || low(label(e)).includes(want) || want.includes(low(label(e))) && low(label(e)).length > 5));
  return all.sort((a, b) => Number(low(label(b)) === want) - Number(low(label(a)) === want) || a.rect[1] - b.rect[1])[0];
}
/** A button of the page by what it is called: "Arrange…", "Night Shift…". */
export const pageButton = (elements: ScreenElement[], name: RegExp): ScreenElement | undefined => elements.find((e) => e.role === 'button' && name.test(label(e)) && e.enabled);
export const arrangeName = /^arrange(?:ment)?(?:…|\.\.\.)?$/i, nightName = /^night shift(?:…|\.\.\.)?$/i;
/** The switch in the Night Shift sheet that turns it on for now: "Turn on until tomorrow", "Turn on until sunrise". */
export function nightSwitch(elements: ScreenElement[]): ScreenElement | undefined {
  const all = elements.filter((e) => /^(?:checkbox|switch|button)$/.test(e.role) && /^(?:[01]|on|off)$/i.test(e.value)), text = elements.find((e) => e.role === 'text' && /^turn on until\b/i.test(label(e)));
  return all.find((e) => /^turn on until\b/i.test(e.name)) ?? (text ? all.filter((e) => Math.abs(midY(e) - midY(text)) < 18).sort((a, b) => b.rect[0] - a.rect[0])[0] : undefined);
}
export const switchOn = (e: ScreenElement) => /^(?:1|on)$/i.test(e.value);
/** The button that closes a sheet. */
export const doneButton = (elements: ScreenElement[]): ScreenElement | undefined => elements.find((e) => e.role === 'button' && /^done$/i.test(label(e)) && e.enabled);

/** A resolution in a list, on either system: "1920 × 1080", "1920 x 1080 (Recommended)". */
export function resolutionRow(elements: ScreenElement[], w: number, h: number): ScreenElement | undefined {
  const is = new RegExp(`(?:^|\\D)${w} ?[x×] ?${h}(?:\\D|$)`, 'i'), all = elements.filter((e) => is.test(label(e)) || is.test(e.value));
  const rank = ['menuitem', 'option', 'row', 'radio', 'cell', 'button', 'text'];
  return all.filter((e) => !/^(?:popup|combobox)$/.test(e.role)).sort((a, b) => (rank.indexOf(a.role) + 99) % 99 - (rank.indexOf(b.role) + 99) % 99)[0];
}
/** Which sizes the list offers, to say when the one asked for is not among them. */
export function resolutions(elements: ScreenElement[]): string[] {
  const seen: string[] = []; for (const e of elements) { if (/^(?:popup|combobox)$/.test(e.role)) continue; const m = /(\d{3,4}) ?[x×] ?(\d{3,4})/.exec(label(e)); if (m && !seen.includes(`${m[1]} × ${m[2]}`)) seen.push(`${m[1]} × ${m[2]}`); }
  return seen;
}

// ---- Windows: Settings, System, Display

/** The box "Display resolution". */
export const winResolutionBox = (elements: ScreenElement[]): ScreenElement | undefined => elements.find((e) => /^(?:popup|combobox|button)$/.test(e.role) && /\b(?:display )?resolution\b/i.test(e.name) && !/advanced|scale/i.test(e.name));
/** What it shows now. */
export const winResolutionNow = (box: ScreenElement): string => /(\d{3,4}) ?[x×] ?(\d{3,4})/.exec(`${box.value} ${box.name}`)?.slice(1, 3).join(' × ') ?? '';
/** "Keep changes", which Windows asks for after a new resolution and takes back by itself after 15 seconds. */
export const winKeep = (elements: ScreenElement[]): ScreenElement | undefined => elements.find((e) => e.role === 'button' && /^keep changes$/i.test(label(e)) && e.enabled);
/** The button on the Night light page: "Turn on now" or "Turn off now". `on` is how it is at this moment. */
export function winNight(elements: ScreenElement[]): { button: ScreenElement; on: boolean } | null {
  const b = elements.find((e) => e.role === 'button' && /^turn (on|off) now$/i.test(label(e)) && e.enabled); if (b) return { button: b, on: /off now$/i.test(label(b)) };
  const sw = elements.find((e) => /^(?:button|checkbox|switch)$/.test(e.role) && /^night light$/i.test(e.name.trim()) && /^(?:on|off|[01])$/i.test(e.value));
  return sw ? { button: sw, on: switchOn(sw) } : null;
}
/** "Make this my main display", a box that is ticked for the display that is chosen. */
export const winMainBox = (elements: ScreenElement[]): ScreenElement | undefined => elements.find((e) => /^(?:checkbox|button)$/.test(e.role) && /make this my main display/i.test(e.name));
/** The numbered pictures of the displays at the top: "1", "2". */
export const winTile = (elements: ScreenElement[], n: number): ScreenElement | undefined => elements.find((e) => /^(?:button|radio|other|cell|row)$/.test(e.role) && new RegExp(`^(?:display )?${n}(?:[,:].*)?$`, 'i').test(label(e)));
/** The box that says "Extend these displays" or "Duplicate these displays". */
export const winModeBox = (elements: ScreenElement[]): ScreenElement | undefined => elements.find((e) => /^(?:popup|combobox|button)$/.test(e.role) && /\b(?:extend these displays|duplicate these displays|show only on \d|multiple displays)\b/i.test(`${e.name} ${e.value}`));

// ---- What he says

export const oneScreen = (mac: boolean) => `**I see only one display.** If another one is plugged in, check its cable and that it is switched on${mac ? '' : ', then ask me again'}.`;
export function didSay(a: DisplayAsk, name: string): string {
  if (a.do === 'extend') return `**${name ? `“${name}” is` : 'Your second display is'} now an extended display.**`;
  if (a.do === 'mirror') return '**Your displays now show the same picture.**';
  if (a.do === 'main') return `**${name ? `“${name}”` : a.which === 'internal' ? 'This computer’s own screen' : 'The other display'} is now the main display.**`;
  return '';
}
