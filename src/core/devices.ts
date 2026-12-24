// "Connect my earphones", "turn off Wi-Fi", "play the sound through the speakers": what was asked, and where it is in
// System Settings. Asku opens the page and presses what a person would press. Nothing here touches the computer.
import type { ScreenElement } from './types.ts';

export type DeviceAsk =
  | { do: 'switch'; what: 'wifi' | 'bluetooth'; on: boolean }
  | { do: 'connect' | 'disconnect'; name: string }
  | { do: 'network'; name: string }
  | { do: 'output'; name: string };

const hello = /^(?:(?:hey|hi|ok|okay)[, ]+)?(?:asku[, ]+)?(?:(?:can|could|would|will) you |please |i want (?:you )?to |i need (?:you )?to )*(?:please )?/i;
const tail = /(?:[, ]+(?:please|now|for me|right now|thanks|thank you))+[.!? ]*$/i;
/** Words for something worn on or in the ears, or a speaker. With no name said, the first such device is meant. */
export const sounding = /\b(?:air ?pods?|ear ?(?:phones?|buds?|pods?)|head ?(?:phones?|sets?)|buds?|beats|speakers?|sound ?bar|jbl|bose|sony|homepod)\b/i;
const mine = /^(?:my |the |a |our )+/i;
const thing = (t: string) => t.replace(mine, '').replace(/\b(?:bluetooth|wireless|device)\b/gi, ' ').replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim();

export function deviceAsk(words: string): DeviceAsk | null {
  const t = words.trim().replace(/[\u2018\u2019]/g, "'").replace(hello, '').replace(tail, '').replace(/[.!?]+$/, '').trim(), s = t.toLowerCase();
  let m: RegExpExecArray | null;
  const net = (w: string): 'wifi' | 'bluetooth' => (/blue/.test(w) ? 'bluetooth' : 'wifi');
  if ((m = /^(?:turn|switch|put) (on|off) (?:the |my )?(wi-?fi|wi fi|wireless|bluetooth|blue tooth)$/.exec(s))) return { do: 'switch', what: net(m[2]!), on: m[1] === 'on' };
  if ((m = /^(?:turn|switch|put) (?:the |my )?(wi-?fi|wi fi|wireless|bluetooth|blue tooth) (on|off)$/.exec(s))) return { do: 'switch', what: net(m[1]!), on: m[2] === 'on' };
  if ((m = /^(enable|disable|start|stop) (?:the |my )?(wi-?fi|wi fi|wireless|bluetooth|blue tooth)$/.exec(s))) return { do: 'switch', what: net(m[2]!), on: /enable|start/.test(m[1]!) };
  // "Open Bluetooth settings and connect to my magic mouse": the page is named, so any device on it may be meant.
  if ((m = /^(?:open|go to|show)(?: the| my)? bluetooth(?: settings?| page| menu)?(?:,? and(?: then)?|,? then|,) (connect|disconnect|pair)(?: (?:to|with|from))?(?: (.{2,50}))?$/.exec(s))) return { do: m[1] === 'disconnect' ? 'disconnect' : 'connect', name: thing(m[2] ?? '') };
  if ((m = /^(connect|disconnect|pair)(?: (?:to|with|from))? (.{2,50}?) (?:on|in|from|via|over|through|using|with) bluetooth$/.exec(s))) return { do: m[1] === 'disconnect' ? 'disconnect' : 'connect', name: thing(m[2]!) };
  if ((m = /^(?:connect|pair)(?: to| with)? (?:my |the )?(.{2,50}?(?:mouse|keyboard|trackpad|controller|speaker|watch|tablet|pen))$/.exec(s))) return { do: 'connect', name: thing(m[1]!) };
  // Another network: "connect to the Home wifi", "switch wifi to Office", "join the network called Cafe".
  if ((m = /^(?:connect|join|switch|change)(?: (?:to|me to|the wi-?fi to|wi-?fi to|my wi-?fi to|the network to))? (?:the |my |a )?(?:(?:wi-?fi|wireless|network)(?: network)? (?:called |named )?(.{2,40})|(.{2,40}?) (?:wi-?fi|wireless|network|hotspot)(?: network)?)$/.exec(s))) { const n = (m[1] ?? m[2] ?? '').replace(/^(?:to |called |named )+/, '').trim(); if (n && !/^(?:different|another|other|new|the|a|my)$/.test(n)) return { do: 'network', name: n }; }
  if ((m = /^(?:disconnect|unpair from|turn off) (?:from )?(.{2,40})$/.exec(s)) && sounding.test(m[1]!)) return { do: 'disconnect', name: thing(m[1]!) };
  // "Connect my earphones, let the audio come from my earphones": the first half says it all.
  if ((m = /^(connect|pair|turn on|use)(?: to| with)? (.{2,40}?)(?:[, ]+(?:and |so |then |let |to |for |with ).*)?$/.exec(s)) && (sounding.test(m[2]!) || /^(?:connect|pair)/.test(m[1]!) && /^my /.test(m[2]!)) && !/\b(?:wi-?fi|internet|network|vpn|hotspot|printer|phone|server|account|email|calendar)\b/.test(m[2]!)) return { do: 'connect', name: thing(m[2]!) };
  if ((m = /^(?:(?:play|send|put|route|let|get|switch|change|move|set)(?: the| my)? (?:sound|audio|music|output|volume)(?: output)?(?: come| go| play)?(?: to| through| from| on| via| in| out of) )(.{2,40})$/.exec(s))) return sounding.test(m[1]!) || /\b(?:mac|laptop|computer|built)/.test(m[1]!) ? { do: 'output', name: thing(m[1]!) } : null;
  if ((m = /^(?:switch|change) (?:to|over to) (?:the |my )?(.{2,40})$/.exec(s)) && sounding.test(m[1]!)) return { do: 'output', name: thing(m[1]!) };
  return null;
}

/** The address of a page in System Settings. */
export const pane = { bluetooth: 'x-apple.systempreferences:com.apple.BluetoothSettings', wifi: 'x-apple.systempreferences:com.apple.wifi-settings-extension', sound: 'x-apple.systempreferences:com.apple.Sound-Settings.extension' } as const;

const low = (s: string) => s.toLowerCase().replace(/[\u2018\u2019']/g, '').replace(/\s+/g, ' ').trim();
const said = (e: ScreenElement) => (e.value || e.name || '').trim();
/** The switch at the top of the Wi-Fi or Bluetooth page: the first one on it, to the right of the list of pages. */
export function mainSwitch(elements: ScreenElement[]): ScreenElement | undefined {
  const all = elements.filter((e) => e.role === 'checkbox' && /^(?:[01]|on|off)$/i.test(e.value)), right = Math.min(...elements.map((e) => e.rect[0])) + 200;
  return all.filter((e) => e.rect[0] > right).sort((a, b) => a.rect[1] - b.rect[1])[0];
}
export const isOn = (e: ScreenElement) => /^(?:1|on)$/i.test(e.value);

export interface Row { name: ScreenElement; status: string }
const general = /^(?:earphones?|ear ?buds?|buds?|headphones?|headsets?|ear ?pods?|speakers?)$/;
/** The line of a device: by the name that was said, else the first thing for the ears. Connected ones come first. */
export function deviceRow(elements: ScreenElement[], name: string, _o: { status?: boolean } = {}): Row | null {
  const texts = elements.filter((e) => e.role === 'text' && said(e)), want = low(name).replace(/^(?:my|the) /, ''), words = want.split(' ').filter((w) => w.length > 1 && !general.test(w) && !/^(?:device|one|it|that|this)$/.test(w));
  const state = (e: ScreenElement) => { const s = texts.find((x) => x !== e && Math.abs(x.rect[0] - e.rect[0]) < 12 && x.rect[1] > e.rect[1] && x.rect[1] - e.rect[1] < 34 && /^(?:not connected|connected|connecting)/i.test(said(x))); return s ? said(s) : ''; };
  const rows = texts.map((e) => ({ name: e, status: state(e) })).filter((r) => r.status && !/^(?:not connected|connected\b|connecting)/i.test(said(r.name)));
  const first = (list: Row[]) => [...list].sort((a, b) => Number(/^connected/i.test(b.status)) - Number(/^connected/i.test(a.status)))[0] ?? null;
  // A name heard by ear is rarely exact: "Venkat size magic mouse" is "Venkat sai's Magic Mouse". Most of its words must be there, and one that is no owner's name.
  if (words.length) {
    const score = (r: Row) => { const n = low(said(r.name)).split(/[^a-z0-9]+/); return words.filter((w) => n.some((x) => x === w || x.length > 3 && w.length > 3 && (x.startsWith(w) || w.startsWith(x)))).length; };
    const best = rows.map((r) => ({ r, n: score(r) })).filter((x) => x.n > 0 && x.n >= Math.ceil(words.length / 2)).sort((a, b) => b.n - a.n || Number(/^connected/i.test(b.r.status)) - Number(/^connected/i.test(a.r.status)));
    if (best[0] && (!best[1] || best[1].n < best[0].n || low(said(best[0].r.name)) === low(said(best[1].r.name)))) return best[0].r;
    if (best[0]) { const exact = best.filter((x) => x.n === best[0]!.n); const kind = exact.filter((x) => sounding.test(want) && sounding.test(said(x.r.name))); return kind.length === 1 ? kind[0]!.r : null; }
  }
  // "My earphones", with no name: the first thing for the ears. Connected ones come first.
  if (general.test(want) || sounding.test(want) && !words.length) return first(rows.filter((r) => /head|ear|pod|bud|beats/i.test(said(r.name))));
  return null;
}
/** The names on the page, to ask which one was meant. */
export function deviceNames(elements: ScreenElement[]): string[] {
  const texts = elements.filter((e) => e.role === 'text' && said(e));
  return texts.filter((e) => texts.some((x) => x !== e && Math.abs(x.rect[0] - e.rect[0]) < 12 && x.rect[1] > e.rect[1] && x.rect[1] - e.rect[1] < 34 && /^(?:not connected|connected|connecting)/i.test(said(x)))).map(said).filter((n) => !/^(?:not connected|connected\b)/i.test(n));
}
/** A network on the Wi-Fi page, by its name. */
export function networkRow(elements: ScreenElement[], name: string): ScreenElement | null {
  const want = low(name).split(' ').filter((w) => w.length > 1), texts = elements.filter((e) => e.role === 'text' && said(e) && said(e).length < 40);
  const hit = texts.map((e) => ({ e, n: want.filter((w) => low(said(e)).includes(w)).length })).filter((x) => x.n === want.length && want.length > 0).sort((a, b) => said(a.e).length - said(b.e).length);
  return hit[0]?.e ?? null;
}
export const connected = (r: Row) => /^connected/i.test(r.status);
/** The button that shows on a device's line when the pointer is over it. */
export function lineButton(elements: ScreenElement[], row: { name: ScreenElement }, what: 'connect' | 'disconnect'): ScreenElement | undefined {
  return elements.find((e) => e.role === 'button' && low(e.name) === what && Math.abs(e.rect[1] + e.rect[3] / 2 - (row.name.rect[1] + 16)) < 26);
}
/** Where sound can go, on the Sound page: the line with that name, or the Mac's own speakers. */
export function outputRow(elements: ScreenElement[], name: string): ScreenElement | null {
  const want = low(name), own = /\b(?:mac|laptop|computer|built|speakers?)\b/.test(want) && !/jbl|bose|sony|home ?pod|sound ?bar/.test(want);
  const kinds = elements.filter((e) => e.role === 'text' && /^(?:built-in|bluetooth|airplay|usb|hdmi|displayport|thunderbolt)/i.test(said(e)));
  const lines = kinds.map((k) => ({ kind: said(k), name: elements.filter((e) => e.role === 'text' && e !== k && Math.abs(e.rect[1] - k.rect[1]) < 10 && e.rect[0] < k.rect[0]).sort((a, b) => b.rect[0] - a.rect[0])[0] })).filter((l): l is { kind: string; name: ScreenElement } => !!l.name);
  if (own) return lines.find((l) => /built-in/i.test(l.kind) && /speaker/i.test(said(l.name)))?.name ?? lines.find((l) => /built-in/i.test(l.kind))?.name ?? null;
  const words = want.split(' ').filter((w) => w.length > 1 && !general.test(w));
  const hit = lines.find((l) => words.length > 0 && words.every((w) => low(said(l.name)).includes(w))) ?? (!words.length ? lines.find((l) => /bluetooth/i.test(l.kind) && /head|ear|pod|bud|beats/i.test(said(l.name))) ?? lines.find((l) => /bluetooth/i.test(l.kind)) : undefined);
  return hit?.name ?? null;
}

/** "Clear all my notifications", "dismiss the notifications". */
export const noticesAsk = (words: string) => /^(?:clear|dismiss|remove|delete|close|get rid of|wipe)(?: (?:all|out|away))*(?: of)?(?: (?:my|the|these|those))?(?: (?:all|pending|old))? notifications?(?: (?:away|now|please|for me|from (?:my |the )?(?:screen|mac|computer|notification cent(?:er|re))))*[.! ]*$/i.test(words.trim().replace(hello, ''));
