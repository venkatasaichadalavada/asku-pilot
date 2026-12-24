/** Pieces every window uses: Asku himself, the Rentuku logo, icons, and the door to the main process. */

declare global { interface Window { pilot: { call(name: string, ...args: unknown[]): Promise<{ ok?: any; error?: string; kind?: string }>; send(name: string, ...args: unknown[]): void; on(name: string, hear: (...args: any[]) => void): void } } }
export const pilot = window.pilot;

export const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;
/** Everything a person, a model or another app wrote goes through here before it becomes part of a page. */
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const svg = (d: string, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const I = {
  micoff: svg('<path d="M9 5.5V11a3 3 0 0 0 4.6 2.5M15 10.8V6a3 3 0 0 0-5.2-2M5.5 11.5a6.5 6.5 0 0 0 10.6 5M18.5 11.5c0 .9-.2 1.700-.5 2.500M12 18v3M4 3.500l16 17"/>'),
  /** Record a route: a ring with a dot. While he watches it is a square, the sign for stop. */
  rec: svg('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.6" fill="currentColor" stroke="none"/>'), recstop: svg('<circle cx="12" cy="12" r="8.5"/><rect x="8.6" y="8.6" width="6.8" height="6.8" rx="1.6" fill="currentColor" stroke="none"/>'),
  mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>'),
  up: svg('<path d="M12 19V5M6 11l6-6 6 6"/>', 2.4), screen: svg('<rect x="3" y="4" width="18" height="13" rx="2.5"/><path d="M9 21h6"/>'),
  hand: svg('<path d="M5 4l13 6-5.5 2L10 18z"/>'), chip: svg('<rect x="6" y="6" width="12" height="12" rx="2.5"/><path d="M9.5 2.5V6M14.5 2.5V6M9.5 18v3.5M14.5 18v3.5M2.5 9.5H6M2.5 14.5H6M18 9.5h3.5M18 14.5h3.5"/>'),
  gear: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>'), key: svg('<circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v3.5"/>'),
  folder: svg('<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2.5h8.5A1.5 1.5 0 0 1 21 10v7.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/>'), mail: svg('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M4 7l8 6 8-6"/>'),
  grid: svg('<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M3.5 9.5h17M9.5 4v16"/>'), globe: svg('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c5 5 5 12 0 17c-5-5-5-12 0-17"/>'), note: svg('<path d="M6 3.5h9l4 4v13H6z"/><path d="M9.5 12h6M9.5 16h4"/>'),
  pen: svg('<path d="M4 20l1-4L16.5 4.5a1.8 1.8 0 0 1 2.5 0l.5.5a1.8 1.8 0 0 1 0 2.5L8 19z"/>'), x: svg('<path d="M7 7l10 10M17 7L7 17"/>', 2.4),
};

/** Asku is a stack of pictures: body, coat (tinted to the chosen color), cap, mouth, eyes. */
export type Mood = 'idle' | 'hear' | 'work' | 'ask' | 'yay' | 'wait' | 'sad' | 'wave' | 'fly';
const moods: Record<Mood, [pose: string, eyes: string, mouth: string]> = {
  idle: ['head_rest', 'open', 'smile'], hear: ['head_tilt', 'big', 'smile'], work: ['head_rest', 'side', 'smile'], ask: ['head_tilt', 'open', 'o_small'], yay: ['head_cheer', 'arc', 'laugh'],
  wait: ['head_rest', 'closed', 'smile'], sad: ['head_rest', 'open', 'frown'], wave: ['wave', 'arc', 'open'], fly: ['cheer', 'arc', 'laugh'],
};
export function asku(mood: Mood): string {
  const [pose, eyes, mouth] = moods[mood], img = (n: string, c = '') => `<img ${c} src="asku/${n}.webp" alt="" draggable="false">`;
  return `<span class="asku${eyes === 'open' ? ' blinks' : ''}" aria-hidden="true">${img(pose)}${img(`${pose}_coat`, 'class="coat"')}${img(`${pose}_cap`)}${img(`${pose}_mouth_${mouth}`)}${img(`${pose}_eyes_${eyes}`, 'class="eyes"')}</span>`;
}

export const colors: [name: string, hex: string][] = [['Apricot', '#fb9d4a'], ['Rose', '#f69698'], ['Butter', '#f8cc5c'], ['Mint', '#7eccac'], ['Sky', '#7cb2ee'], ['Cocoa', '#9e684a'], ['Snow', '#f1efea'], ['Slate', '#6d768c']];
/** The coat keeps its light and shade: only its brightness is read, then mapped onto the new color. */
export function tint(hex: string): [number, number, number] { return [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) * 0.95 / 0.647) as [number, number, number]; }

export interface Look { color: string; surface: 'glass' | 'white' | 'dark'; dark: boolean; position: 'left' | 'center' | 'right'; platform: 'mac' | 'win'; shortcut: string; glass?: boolean; sounds?: boolean }
export function applyLook(l: Look): void {
  const b = document.body;
  b.dataset.mode = l.dark ? 'dark' : 'light'; b.dataset.surface = l.surface; b.dataset.position = l.position; b.dataset.platform = l.platform; b.toggleAttribute('data-glass', !!l.glass);
  b.toggleAttribute('data-tinted', l.color.toLowerCase() !== colors[0]![1]);
  $('#tint').setAttribute('values', `${tint(l.color).map((v) => `${0.299 * v} ${0.587 * v} ${0.114 * v} 0 0`).join(' ')} 0 0 0 1 0`);
}

/** "Control+Shift+Space" as the keys printed on this keyboard. */
export function keyCaps(shortcut: string, mac: boolean): string {
  const names: Record<string, string> = mac ? { Control: '⌃', Alt: '⌥', Shift: '⇧', Command: '⌘', CommandOrControl: '⌘' } : { Control: 'Ctrl', CommandOrControl: 'Ctrl', Command: 'Win' };
  return shortcut.split('+').filter(Boolean).map((k) => `<kbd>${esc(names[k] ?? k)}</kbd>`).join(' ');
}

/** The Rentuku knot, from the logo file: one long strand, and three short pieces that pass over it. */
const knotPaths = {'h': ['M483 598L519 599L555 597L591 593L626 587L660 579L693 569L726 558L756 545L785 530L813 515L838 498L861 481', 'M412 390L393 418L376 446L362 475L349 505L339 536L331 569L325 604L321 641L320 680L320 720L323 761L329 802', 'M641 435L624 407L605 380L584 354L561 329L537 306L512 285L486 265L459 247L431 232L403 218L375 207L347 197'], 'f': 'M689 841L696 801L701 761L704 721L704 682L703 644L700 607L694 573L687 541L677 510L665 481L651 452L635 424L617 397L598 371L577 346L554 322L530 300L505 280L480 261L453 244L426 229L398 216L371 205L343 196L316 190L289 185L263 183L238 183L213 185L191 189L169 195L150 203L132 212L116 223L102 236L91 250L82 266L75 282L71 300L69 318L71 337L74 356L81 376L90 396L102 415L116 434L132 453L152 471L173 489L196 505L222 521L249 536L278 549L309 562L341 572L374 582L407 589L442 594L477 598L512 599L547 598L582 594L617 589L650 582L683 572L715 562L746 549L775 536L802 521L828 505L851 489L872 471L892 453L908 434L922 415L934 396L943 376L950 356L953 337L955 318L953 300L949 282L942 266L933 250L922 236L908 223L892 212L874 203L855 195L833 189L811 185L786 183L761 183L735 185L708 190L681 196L653 205L626 216L598 229L571 244L544 261L519 280L494 300L470 322L447 346L426 371L407 397L389 424L373 452L359 481L347 510L337 541L330 573L324 607L321 644L320 682L320 721L323 761L328 801L335 841', 'o': ['M451 595L482 598L513 599L544 598L575 595L605 591L635 585L665 578L693 569L721 559L748 548L773 536L798 524L820 510L842 496L861 481L879 465', 'M430 367L412 390L396 413L381 437L368 462L356 488L346 514L337 541L331 569L325 599L322 630L320 663L320 697L321 732L324 768L329 803L335 838', 'M655 461L642 436L627 411L611 388L593 365L574 343L555 323L534 303L512 285L490 268L466 252L443 238L419 225L394 214L370 205L346 197L322 191'], 't': [0.488, 0.86, 0.117]};
let knots = 0;
export function knot(size: number, how = ''): string {
  const id = `k${knots++}`, p = (d: string, w: number, x: string) => `<path d="${d}" fill="none" stroke-width="${w}" stroke-linejoin="round" ${x}/>`;
  return `<svg class="knot ${how}" viewBox="0 0 1024 1024" width="${size}" height="${size}" role="img" aria-label="Rentuku"><mask id="${id}"><rect x="-99" y="-99" width="1222" height="1222" fill="#fff"/>${knotPaths.h.map((d, i) => p(d, 192, `class="gap" stroke="#000" style="--t:${knotPaths.t[i]}"`)).join('')}</mask><g mask="url(#${id})">${p(knotPaths.f, 96, 'class="strand" pathLength="1" stroke="currentColor" stroke-linecap="round"')}</g>${knotPaths.o.map((d, i) => p(d, 96, `class="over" pathLength="1" stroke="currentColor" stroke-linecap="round" style="--t:${knotPaths.t[i]}"`)).join('')}</svg>`;
}
export const lockup = (size: number, how = '') => `<span class="lockup" style="--s:${size}px">${knot(size, how)}<b>${[...'rentuku'].map((c, i) => `<i style="--i:${i}">${c}</i>`).join('')}</b></span>`;
export const dots = '<span class="busy" aria-hidden="true"><i></i><i></i><i></i></span>';
export const seconds = (ms: number) => (ms < 950 ? 'under a second' : ms < 1500 ? '1 second' : ms < 90_000 ? `${Math.round(ms / 1000)} seconds` : `${Math.round(ms / 60_000)} minutes`);
export const money = (c: number | null) => (c === null ? '' : c === 0 ? 'free' : c < 0.01 ? 'under $0.01' : `about $${c.toFixed(2)}`);
