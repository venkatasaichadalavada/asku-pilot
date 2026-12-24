import type { BarMode } from './state.ts';

/** Keyboard rules of the windows, kept apart from any page so they can be tested. */

export interface Pressed { key: string; code?: string; isComposing?: boolean; keyCode?: number; ctrlKey?: boolean; altKey?: boolean; shiftKey?: boolean; metaKey?: boolean }

/** Enter sends, except the Enter that only picks a word while writing Japanese, Chinese, Korean or Telugu with an input method. */
export const enters = (e: Pressed): boolean => e.key === 'Enter' && !e.isComposing && e.keyCode !== 229;

/** What Esc does in the bar, one thing at a time and the nearest first. A question or an approval is never closed by it. */
export type EscStep = 'unsend' | 'unname' | 'clear' | 'shut' | 'close' | 'none';
export function escStep(v: { mode: BarMode; naming: boolean; draft: string; open: boolean }): EscStep {
  if (v.mode === 'soon') return 'unsend';
  if (v.naming) return 'unname';
  if (v.draft) return 'clear';
  if (v.open) return 'shut';
  return v.mode === 'type' || v.mode === 'reply' || v.mode === 'problem' ? 'close' : 'none';
}

/** Up and down walk through what was sent before. Returns the new place, -1 being the empty field. */
export const walk = (back: number, sent: number, up: boolean): number => Math.max(-1, Math.min(sent - 1, back + (up ? 1 : -1)));

/**
 * The shortcut a key press stands for, in Electron's words. '' while only Control, Option, Shift or Command are down, and
 * 'no' for keys that cannot be one: a letter, number or Space alone or with only Shift would get in the way of typing.
 */
export function shortcutOf(e: Pressed): string {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return '';
  const code = e.code ?? '', key = code === 'Space' ? 'Space' : /^Key[A-Z]$/.test(code) ? code.slice(3) : /^Digit\d$/.test(code) ? code.slice(5) : /^F\d{1,2}$/.test(code) ? code : '';
  if (!key || (!/^F\d/.test(key) && !(e.ctrlKey || e.altKey || e.metaKey))) return 'no';
  return [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Command', key].filter(Boolean).join('+');
}

/** Keys that mean one thing on a Mac and are pressed another way on Windows, with the modifiers in one order. */
const onWindows: Record<string, string> = {
  'cmd+tab': 'alt+tab', 'cmd+shift+tab': 'alt+shift+tab', 'cmd+q': 'alt+f4', 'cmd+[': 'alt+left', 'cmd+]': 'alt+right',
  'cmd+left': 'home', 'cmd+right': 'end', 'cmd+up': 'ctrl+home', 'cmd+down': 'ctrl+end', 'cmd+shift+left': 'shift+home', 'cmd+shift+right': 'shift+end', 'cmd+shift+up': 'ctrl+shift+home', 'cmd+shift+down': 'ctrl+shift+end',
  'cmd+shift+z': 'ctrl+y', 'cmd+shift+3': 'win+printscreen', 'cmd+shift+4': 'win+shift+s', 'cmd+shift+5': 'win+shift+s', 'cmd+ctrl+q': 'lock', 'cmd+ctrl+f': 'f11', 'cmd+ctrl+space': 'win+.', 'cmd+space': 'win+s',
};
/**
 * A shortcut written for a Mac, as Windows takes it. A model that knows Macs best may still say "cmd+tab"; the helper on
 * Windows reads every "cmd" as Ctrl, which is right for cmd+c and wrong for these. Anything without "cmd" stays as it is.
 */
export function winKeys(keys: string): string {
  const parts = keys.trim().toLowerCase().split('+').map((k) => k.trim()).map((k) => (k === 'command' || k === 'meta' ? 'cmd' : k === 'control' ? 'ctrl' : k === 'option' || k === 'opt' ? 'alt' : k));
  if (!parts.includes('cmd') || parts.some((k) => !k)) return keys;
  const order = ['cmd', 'ctrl', 'alt', 'shift'], held = order.filter((m) => parts.includes(m)), main = parts.filter((k) => !order.includes(k));
  if (main.length !== 1) return keys;
  return onWindows[[...held, main[0]].join('+')] ?? keys;
}
