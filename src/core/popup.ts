import type { ScreenElement } from './types.ts';

/** A small window of an app that waits for an answer: a warning, an offer, a question. Forms, open and save windows are not one. */
export interface Popup { app: string; text: string; buttons: { id: number; name: string }[] }
export type PopupAsk = 'close' | 'ok' | 'read';

const flat = (s: string) => s.replace(/\s+/g, ' ').trim();
const bare = (s: string) => flat(s).toLowerCase().replace(/[’]/g, "'").replace(/[.…!?]+$/, '');
const okay = /^(?:ok|okay|got it|continue|proceed|yes|done|understood|i understand|dismiss|close|next)$/;
const decline = /^(?:not now|later|maybe later|remind me (?:later|tomorrow)|ask me later|skip(?: (?:this|for now|tour|intro))?|no,? thanks|don't show (?:this )?again|dismiss)$/;
const away = /^(?:cancel|close|no|dismiss|not now|later|skip)$/;
/** Buttons that only explain. They are no answer. */
const explains = /^(?:help|\?|learn more|more info(?:rmation)?|details|show details|read more|what's new|copy)$/;
/** What stays the person's own decision, in auto mode as well: losing work, money, agreements, permissions, secrets, updates, sending. */
const weighty = /\b(?:delet\w*|remov\w*|eras\w*|overwrit\w*|replac\w*|los[et]|losing|discard\w*|unsaved|save (?:the |your |these )?changes|do you want to save|cannot be undone|can't be undone|reset|restart\w*|shut ?down|quit|force|pay\w*|purchas\w*|buy|subscri\w*|trial|licen[cs]e|agree\w*|accept\w*|terms|privacy|consent|permission|allow|access|password|passcode|sign(?:ed|ing)? (?:in|out)|log(?:ged|ging)? (?:in|out)|install\w*|updat\w*|upgrad\w*|send|share|upload|report|format)\b/i;

/** The prompt among what a dialog holds, or null when it is a form, asks for a secret or has nothing to press. */
export function readPopup(app: string, title: string, elements: Pick<ScreenElement, 'id' | 'role' | 'name' | 'enabled'>[]): Popup | null {
  if (elements.length > 45 || elements.some((e) => /^(?:textfield|textarea|password|slider|popup|row|cell|tab)$/.test(e.role))) return null;
  const buttons = elements.filter((e) => e.role === 'button' && e.enabled && flat(e.name)).map((e) => ({ id: e.id, name: flat(e.name) }));
  const lines = [...new Set(elements.filter((e) => e.role === 'text').map((e) => flat(e.name)).filter((t) => t.length > 1))], text = (lines.length ? lines.join(' ') : flat(title)).slice(0, 400);
  return buttons.length && buttons.length <= 5 && text ? { app, text, buttons } : null;
}

/** What he presses by himself in auto mode, or null when the person has to decide. */
export function popupAlone(p: Popup): { id: number; name: string } | null {
  const real = p.buttons.filter((b) => !explains.test(bare(b.name))), by = (r: RegExp) => real.find((b) => r.test(bare(b.name))) ?? null;
  // An offer or a tour can always be put off, whatever it offers. Nothing happens then.
  const later = by(decline); if (later && !/\b(?:unsaved|save (?:the |your )?changes|do you want to save)\b/i.test(p.text)) return later;
  // Only one way on: the message was for reading. It still waits when that one button does something, or something is about to happen.
  if (real.length === 1) return okay.test(bare(real[0]!.name)) && !/\b(?:will|going to|about to) (?:now |then )?(?:be )?(?:restart|quit|shut|delet|eras|remov|reset|overwrit|replac|install|updat|charg|sen[dt])/i.test(p.text) && !/\b(?:agree|accept|consent|terms|allow)\b/i.test(p.text) ? real[0]! : null;
  if (weighty.test(p.text) || real.some((b) => weighty.test(b.name))) return null;
  return real.length === 2 && by(away) ? by(/^(?:ok|okay|continue|proceed|yes|got it)$/) : null;
}

/** The button the person means by their answer on the card, or null to leave the prompt alone. */
export function popupChoice(p: Popup, answer: string): { id: number; name: string } | null {
  const said = bare(answer).replace(/^(?:(?:please|just|press|click|choose|say|yes,?|the)\s+)+/, '').replace(/\s+(?:please|button)$/, ''); if (!said) return null;
  const same = p.buttons.find((b) => bare(b.name) === said || bare(b.name) === bare(answer)); if (same) return same;
  return /^(?:ok|okay|yes|yeah|sure|go ahead|do it)$/.test(said) ? p.buttons.find((b) => /^(?:ok|okay|yes|continue)$/.test(bare(b.name))) ?? null : null;
}

/** "Close that prompt", "press OK on the pop-up", "what does the message say". */
export function popupAsk(words: string): PopupAsk | null {
  const s = bare(words).replace(/^(?:(?:hey|ok|okay|asku|please|can you|could you|now|just)[, ]+)+/, '').replace(/ (?:please|now)$/, ''), it = "(?:this|that|the)(?: [a-z]+)? (?:prompt|pop[- ]?up|dialog(?:ue)?(?: box)?|alert|message box|warning)(?: (?:window|box))?";
  if (new RegExp(`^(?:close|dismiss|cancel|skip|clear|get rid of) ${it}$`).test(s)) return 'close';
  if (new RegExp(`^(?:(?:press|click|say|hit|give) (?:ok|okay|yes|continue) (?:on|in|to|for) ${it}|(?:ok|okay|accept|confirm) ${it})$`).test(s)) return 'ok';
  return new RegExp(`^(?:what does ${it} say|read(?: me)? ${it}|what(?:'s| is) ${it}(?: (?:about|saying))?)$`).test(s) ? 'read' : null;
}
/** What he presses when the person asked for it in so many words. */
export function popupPress(p: Popup, ask: 'close' | 'ok'): { id: number; name: string } | null {
  const by = (r: RegExp) => p.buttons.find((b) => r.test(bare(b.name))) ?? null; if (ask === 'ok') return by(/^(?:ok|okay|yes|continue|proceed|got it)$/);
  return by(decline) ?? by(/^(?:cancel|close|no)$/) ?? (p.buttons.filter((b) => !explains.test(bare(b.name))).length === 1 ? popupAlone(p) : null);
}
export const popupSays = (p: Popup): string => `“${p.text.length > 160 ? `${p.text.slice(0, 157).trimEnd()}…` : p.text}”`;
