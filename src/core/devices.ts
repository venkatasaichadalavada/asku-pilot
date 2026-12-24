// "Connect my earphones", "turn off Wi-Fi", "play the sound through the speakers": what was asked, and where it is in
// System Settings. Asku opens the page and presses what a person would press. Nothing here touches the computer.
import { bare } from './everyday.ts';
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
/** Words that make it something else: "the speaker icon", "speaker notes", "headphones as a microphone". */
const other = /\b(?:icon|button|settings?|app|mode|volume|notes?|effects?|phone|as|instead|is|are|was|not|website|review|price|battery|case|firmware|manual|joke|poem|essay|story|meaning|socks|shoes)\b/i;
const thing = (t: string) => t.replace(mine, '').replace(/\b(?:bluetooth|wireless|device)\b/gi, ' ').replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim();

export function deviceAsk(words: string): DeviceAsk | null {
  // Said the way people say things: "do one thing, kindly turn on the blue tooth for me right now".
  const t = bare(bare(words).replace(hello, '').replace(tail, '')).replace(/[.!?]+$/, '').replace(/\bblue tooth\b/gi, 'bluetooth').replace(/\bwi[- ]fi\b|\bwify\b/gi, 'wifi').replace(/\b(air|ear|head) (pods?|phones?|buds?|sets?)\b/gi, '$1$2').trim(), s = t.toLowerCase();
  let m: RegExpExecArray | null;
  const net = (w: string): 'wifi' | 'bluetooth' => (/blue/.test(w) ? 'bluetooth' : 'wifi');
  const nets = '(wi-?fi|wi fi|wireless|bluetooth|blue tooth|internet)';
  if ((m = new RegExp(`^(?:turn|switch|put) (on|off) (?:the |my )?${nets}$`).exec(s))) return { do: 'switch', what: net(m[2]!), on: m[1] === 'on' };
  if ((m = new RegExp(`^(?:(?:turn|switch|put|keep) )?(?:the |my )?${nets} (on|off)$`).exec(s))) return { do: 'switch', what: net(m[1]!), on: m[2] === 'on' };
  if ((m = new RegExp(`^(enable|disable|start|stop|activate|deactivate) (?:the |my )?${nets}$`).exec(s))) return { do: 'switch', what: net(m[2]!), on: /enable|start|^activate/.test(m[1]!) };
  // "Disconnect from the Wi-Fi" is the switch too, and "connect to Wi-Fi" with no name turns it on.
  if (/^(?:disconnect|get off|log off)(?: from)?(?: the| my)? (?:wifi|internet|wireless)$/.test(s)) return { do: 'switch', what: 'wifi', on: false };
  if (/^(?:connect|get on|reconnect)(?: to)?(?: the| my)? (?:wifi|internet|wireless)$/.test(s)) return { do: 'switch', what: 'wifi', on: true };
  // "Connect Bluetooth": the page, and whatever is waiting there.
  if (/^(?:connect|pair)(?: to| with| via| the| my)* bluetooth(?: device)?$/.test(s)) return { do: 'connect', name: '' };
  // "Open Bluetooth settings and connect to my magic mouse": the page is named, so any device on it may be meant.
  if ((m = /^(?:open|go to|show)(?: the| my)? bluetooth(?: settings?| page| menu)?(?:,? and(?: then)?|,? then|,) (connect|disconnect|pair)(?: (?:to|with|from))?(?: (.{2,50}))?$/.exec(s))) return { do: m[1] === 'disconnect' ? 'disconnect' : 'connect', name: thing(m[2] ?? '') };
  if ((m = /^(connect|disconnect|pair)(?: (?:to|with|from))? (.{2,50}?) (?:on|in|from|via|over|through|using|with) bluetooth$/.exec(s))) return { do: m[1] === 'disconnect' ? 'disconnect' : 'connect', name: thing(m[2]!) };
  if ((m = /^(?:connect|pair)(?: to| with)? (?:my |the )?(.{2,50}?(?:mouse|keyboard|trackpad|controller|speaker|watch|tablet|pen))$/.exec(s))) return { do: 'connect', name: thing(m[1]!) };
  if ((m = /^(?:disconnect|unpair)(?: from)? (?:my |the )?(.{2,50}?(?:mouse|keyboard|trackpad|controller|speaker|watch|tablet|pen))$/.exec(s)) && !other.test(m[1]!)) return { do: 'disconnect', name: thing(m[1]!) };
  if (/^(?:disconnect|turn off|switch off)(?: all)?(?: my| the)? bluetooth(?: devices?)?$/.test(s)) return { do: 'switch', what: 'bluetooth', on: false };
  // Another network: "connect to the Home wifi", "switch wifi to Office", "join the network called Cafe".
  if ((m = /^(?:connect|join|switch|change)(?: (?:to|me to|the wi-?fi to|wi-?fi to|my wi-?fi to|the network to))? (?:the |my |a )?(?:(?:wi-?fi|wireless|network)(?: network)? (?:called |named )?(.{2,40})|(.{2,40}?) (?:wi-?fi|wireless|network|hotspot)(?: network)?)$/.exec(s))) { const n = (m[1] ?? m[2] ?? '').replace(/^(?:to |called |named )+/, '').trim(); if (n && !/^(?:different|another|other|new|the|a|my|social|neural|professional|support|sales|computer|company|mobile|cellular|local|whole|same|settings?|preferences|password|name|speed|drive|share|printer|vpn|error|issue|problem|adapter|card|icon)\b/.test(n) && !/\b(?:settings?|password|speed|name)$/.test(n)) return { do: 'network', name: n }; }
  if ((m = /^(?:disconnect|unpair|unpair from|turn off|remove) (?:from )?(.{2,40})$/.exec(s)) && sounding.test(m[1]!) && !other.test(m[1]!)) return { do: 'disconnect', name: thing(m[1]!) };
  // "Connect my earphones, let the audio come from my earphones": the first half says it all.
  if ((m = /^(connect|reconnect|pair|hook up|link|turn on|use)(?: to| with)? (.{2,40}?)((?:[, ]+(?:and |so |then |let |to |for |with ).*)?)$/.exec(s)) && (sounding.test(m[2]!) && !/\b(?:wi-?fi|internet|network|vpn|hotspot|printer|i?phone|server|account|email|calendar|tv|television|monitor)\b/.test(m[2]!) || /^(?:connect|reconnect|pair)/.test(m[1]!) && /^my /.test(m[2]!) && m[2]!.split(' ').length <= 4 && !/\b(?:wi-?fi|internet|network|vpn|hotspot|printer|i?phone|ipad|tv|television|monitor|display|projector|drive|disk|camera|server|account|email|calendar|bank|wallet|card|domain|database|repo|github|google|slack|spotify|notion|dropbox|instagram|facebook|whatsapp|telegram|discord|outlook|gmail|website|site|laptop|computer|mac)\b/.test(m[2]!)) && !other.test(m[2]!)
    // "Connect my laptop to the TV" joins two other things. "To this Mac" only says where.
    && !/^[, ]+(?:to|with) (?!(?:(?:this|the|my) )?(?:mac|macbook|laptop|computer|pc)\b|bluetooth\b|it\b)/.test(m[3]!)) return /^use/.test(m[1]!) && (/\b(?:mac|laptop|computer|built)/.test(m[2]!) || /^(?:the |my )?speakers?$/.test(m[2]!)) ? { do: 'output', name: thing(m[2]!) } : { do: 'connect', name: thing(m[2]!) };
  if ((m = /^(?:(?:play|send|put|route|let|get|switch|change|move|set|make|have)(?: the| my)? (?:sound|audio|music|output|volume)(?: output)?(?: come| go| play)?(?: to| through| from| on| via| in| out of) )(.{2,40})$/.exec(s))) return sounding.test(m[1]!) || /\b(?:mac|laptop|computer|built)/.test(m[1]!) ? { do: 'output', name: thing(m[1]!) } : null;
  if ((m = /^(?:set|make|use|choose|select|pick) (?:the |my )?(.{2,40}?) (?:(?:as|for) )?(?:the |my )?(?:default )?(?:sound |audio )?(?:output|sound device|audio device)(?: device)?$/.exec(s)) && sounding.test(m[1]!) && !other.test(m[1]!)) return { do: 'output', name: thing(m[1]!) };
  if ((m = /^(?:switch|change)(?: back)? (?:to|over to) (?:the |my )?(.{2,40})$/.exec(s)) && sounding.test(m[1]!) && !other.test(m[1]!)) return { do: 'output', name: thing(m[1]!) };
  // "Play through the laptop speakers", "I want the sound from my earphones", "audio from earphones"
  if ((m = /^(?:(?:play|output|hear)(?: it| everything| this)?|(?:i want|i need|give me|get me)(?: the| my)? (?:sound|audio|music)(?: to (?:come|play|go))?|(?:the |my )?(?:sound|audio|output)) (?:to|through|from|on|via|out of|in) (.{2,40})$/.exec(s)) && (sounding.test(m[1]!) && /(?:phones?|pods?|buds?|sets?|speakers?|bar|homepod|beats)$/.test(m[1]!) || /\b(?:mac|laptop|computer|built)[\w -]* speakers?$/.test(m[1]!)) && !other.test(m[1]!)) return { do: 'output', name: thing(m[1]!) };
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
  const texts = elements.filter((e) => e.role === 'text' && said(e));
  const state = (e: ScreenElement) => { const s = texts.find((x) => x !== e && Math.abs(x.rect[0] - e.rect[0]) < 12 && x.rect[1] > e.rect[1] && x.rect[1] - e.rect[1] < 34 && /^(?:not connected|connected|connecting)/i.test(said(x))); return s ? said(s) : ''; };
  const rows = texts.map((e) => ({ name: e, status: state(e) })).filter((r) => r.status && !/^(?:not connected|connected\b|connecting)/i.test(said(r.name)));
  return choose(rows, name);
}
/** Which of these lines was meant. Null when none fits, or when two fit equally well and he has to ask. */
function choose(rows: Row[], name: string): Row | null {
  const want = low(name).replace(/^(?:my|the) /, ''), words = want.split(' ').filter((w) => w.length > 1 && !general.test(w) && !/^(?:device|one|it|that|this)$/.test(w));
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

// ---- Windows. The same requests, in the Settings app as UI Automation gives it. Windows 10 and Windows 11 lay their
// pages out differently, so everything is found by what it is and what it is called, never by where it stands.
// There the words of a control are its name, and a switch is a button whose value is "on" or "off".

/** Pages of Settings on Windows. `devices` is the whole list of Bluetooth devices on both, `networks` the list of Wi-Fi networks in reach. */
export const winPane = { bluetooth: 'ms-settings:bluetooth', devices: 'ms-settings:connecteddevices', wifi: 'ms-settings:network-wifi', sound: 'ms-settings:sound', networks: 'ms-availablenetworks:' } as const;

const label = (e: ScreenElement) => (e.name || e.value || '').trim();
const toggles = (e: ScreenElement) => /^(?:button|checkbox)$/.test(e.role) && /^(?:on|off)$/i.test(e.value);
/** The switch for Wi-Fi or Bluetooth: the one that is called so, not "Use random hardware addresses" beside it. */
export function winSwitch(elements: ScreenElement[], what: 'wifi' | 'bluetooth'): ScreenElement | undefined {
  const all = elements.filter(toggles), is = what === 'wifi' ? /^wi-?fi$/i : /^bluetooth$/i, has = what === 'wifi' ? /\bwi-?fi\b/i : /\bbluetooth\b/i, other = /random|hardware|hotspot|discover|notif|swift|pair|metered|download|show /i;
  const texts = elements.filter((e) => e.role === 'text');
  return all.find((e) => is.test(e.name.trim()))
    ?? all.filter((e) => has.test(e.name) && !other.test(e.name)).sort((a, b) => a.rect[1] - b.rect[1])[0]
    // A switch with no name of its own, on the line that says it.
    ?? all.find((e) => !e.name.trim() && texts.some((t) => is.test(label(t)) && Math.abs(t.rect[1] + t.rect[3] / 2 - e.rect[1] - e.rect[3] / 2) < 24));
}
/** Whether Settings shows this page by now. The list of pages on the left names them all, so only a heading or the page's own controls count. */
export function winOnPage(elements: ScreenElement[], page: 'bluetooth' | 'wifi' | 'sound'): boolean {
  const heads = elements.filter((e) => e.role === 'text').map(label);
  if (page === 'sound') return heads.some((t) => /^(?:sound|output|choose where to play sound|choose your output device)$/i.test(t)) || elements.some((e) => /^(?:popup|radio|slider)$/.test(e.role) && /\b(?:output|volume)\b/i.test(e.name));
  return !!winSwitch(elements, page) || heads.some((t) => (page === 'wifi' ? /^wi-?fi$/i : /^bluetooth(?: & (?:other )?devices)?$/i).test(t));
}

const state = '(?:not connected|connected|paired|connecting|disconnecting)';
/** Every Bluetooth device on the page with what it says about itself. A line may say both at once ("Maya's Buds, Connected voice, music"), or the name stands above its state. */
export function winDevices(elements: ScreenElement[]): Row[] {
  const rows: Row[] = [], starts = new RegExp(`^${state}\\b`, 'i'), both = new RegExp(`^(.{2,60}?)[\\s,;:.·|-]+(${state}\\b.*)$`, 'i');
  for (const e of elements) {
    const t = label(e); if (!t || t.length > 110 || toggles(e) || /^(?:textfield|textarea|password|slider|tab|menuitem|menu|link)$/.test(e.role) || starts.test(t)) continue;
    const m = both.exec(t), name = m?.[1]!.trim() ?? '';
    // A sentence is not a device: "Your phone stays connected".
    if (!m || name.split(' ').length > 6 || /\b(?:is|are|be|stay|stays|when|while|get|gets|not|to|and|or|if|once)$/i.test(name)) continue;
    rows.push({ name: { ...e, name, value: '' }, status: m[2]!.trim() });
  }
  const texts = elements.filter((e) => e.role === 'text' && label(e));
  for (const e of texts) {
    const t = label(e); if (t.length > 60 || starts.test(t) || both.test(t)) continue;
    const s = texts.find((x) => x !== e && Math.abs(x.rect[0] - e.rect[0]) < 16 && x.rect[1] > e.rect[1] && x.rect[1] - e.rect[1] < 48 && starts.test(label(x)));
    // The same device once only, when its line and the words inside it are both listed.
    if (s && !rows.some((r) => low(said(r.name)) === low(t) && Math.abs(r.name.rect[1] - e.rect[1]) < 60)) rows.push({ name: e, status: label(s) });
  }
  return rows.sort((a, b) => a.name.rect[1] - b.name.rect[1] || a.name.rect[0] - b.name.rect[0]);
}
/** The device that is meant, chosen the way it is on a Mac. "Paired" is known to the computer, and not connected. */
export const winDeviceRow = (elements: ScreenElement[], name: string): Row | null => choose(winDevices(elements), name);
export const winDeviceNames = (elements: ScreenElement[]): string[] => winDevices(elements).map((r) => said(r.name));

/** The device a button belongs to: the nearest line at or above it, and of several side by side the one it stands under. */
function owner(rows: Row[], b: ScreenElement): Row | null {
  const y = b.rect[1] + b.rect[3] / 2, x = b.rect[0] + b.rect[2] / 2, above = rows.filter((r) => r.name.rect[1] - 14 <= y && y - r.name.rect[1] < 220); if (!above.length) return null;
  const line = Math.max(...above.map((r) => r.name.rect[1])), mid = (r: Row) => r.name.rect[0] + r.name.rect[2] / 2;
  return above.filter((r) => line - r.name.rect[1] < 20).sort((a, c) => Math.abs(mid(a) - x) - Math.abs(mid(c) - x))[0] ?? null;
}
/** Connect or Disconnect for this device: on its line, under it once the line is open, or in the list that "More options" opened. */
export function winLineButton(elements: ScreenElement[], row: Row, what: 'connect' | 'disconnect'): ScreenElement | undefined {
  const all = elements.filter((e) => /^(?:button|menuitem|link)$/.test(e.role) && low(e.name) === what && e.enabled), rows = winDevices(elements);
  // A list that is open belongs to the line it was opened from.
  return all.find((e) => e.role === 'menuitem') ?? all.find((e) => owner(rows, e)?.name.id === row.name.id);
}
/** The "More options" button of this device, where Windows 11 keeps Connect and Disconnect. */
export function winMore(elements: ScreenElement[], row: Row): ScreenElement | undefined {
  const rows = winDevices(elements);
  return elements.find((e) => e.role === 'button' && /^more(?: options)?\b|\bmore options\b/i.test(e.name) && owner(rows, e)?.name.id === row.name.id);
}

/** A Wi-Fi network in the list of those in reach. Its line says more than its name: "Home 5G, Secured". */
export function winNetworkRow(elements: ScreenElement[], name: string): ScreenElement | null {
  const want = low(name).split(' ').filter((w) => w.length > 1), rank = ['row', 'button', 'other', 'text'];
  const hit = elements.filter((e) => rank.includes(e.role) && !toggles(e) && label(e) && label(e).length < 90).map((e) => ({ e, own: low(label(e).split(/[,\n]/)[0]!) }))
    .filter((x) => want.length > 0 && want.every((w) => x.own.includes(w))).sort((a, b) => a.own.length - b.own.length || rank.indexOf(a.e.role) - rank.indexOf(b.e.role));
  return hit[0]?.e ?? null;
}
/** A button anywhere in view with exactly this name, such as the Connect that shows once a network is chosen. */
export const winButton = (elements: ScreenElement[], name: string): ScreenElement | undefined => elements.find((e) => e.role === 'button' && low(e.name) === name && e.enabled);
/** A box that asks for the network's password. */
export const winAsksKey = (elements: ScreenElement[]): boolean => elements.some((e) => e.role === 'password' || /^(?:textfield|textarea)$/.test(e.role) && /security key|password|passphrase|\bpin\b/i.test(e.name));

/** Where the list of microphones begins on the Sound page: nothing from there on is a place for sound to go. */
const inputFrom = (elements: ScreenElement[]) => Math.min(Infinity, ...elements.filter((e) => e.role === 'text' && /^input$/i.test(label(e))).map((e) => e.rect[1]));
/** Windows 11 lists the places sound can go as round buttons under "Choose where to play sound". */
export const winOutputs = (elements: ScreenElement[]): ScreenElement[] => { const end = inputFrom(elements); return elements.filter((e) => e.role === 'radio' && e.name.trim() && e.rect[1] < end); };
/** Windows 10 has one box for it, "Choose your output device". */
export function winOutputBox(elements: ScreenElement[]): ScreenElement | undefined {
  const end = inputFrom(elements), all = elements.filter((e) => e.role === 'popup' && e.rect[1] < end).sort((a, b) => a.rect[1] - b.rect[1]);
  return all.find((e) => /output/i.test(e.name)) ?? all.find((e) => !/input|microphone|volume|format|spatial/i.test(e.name));
}
/** The line that opens the list on Windows 11 when it is folded away. */
export const winOutputOpener = (elements: ScreenElement[]): ScreenElement | undefined => elements.find((e) => e.role === 'button' && /choose where to play sound/i.test(e.name));
/** Which of these is meant: by the name that was said, the computer's own speakers, or the first thing for the ears. Null when none fits or two do. */
export function winOutputPick(list: ScreenElement[], name: string): ScreenElement | null {
  const want = low(name).replace(/^(?:my|the) /, ''), own = /\b(?:pc|laptop|computer|built|speakers?)\b/.test(want) && !/jbl|bose|sony|sound ?bar/.test(want), ears = /head|ear|pod|bud|beats/i;
  const mic = /hands-?free|microphone/i, all = list.filter((e) => !mic.test(e.name)), one = (l: ScreenElement[]) => (l.length === 1 ? l[0]! : null);
  if (own) return one(all.filter((e) => /speaker/i.test(e.name) && !ears.test(e.name) && !/bluetooth|usb|hdmi|jbl|bose|sony/i.test(e.name))) ?? one(all.filter((e) => /speaker/i.test(e.name) && !ears.test(e.name)));
  const words = want.split(' ').filter((w) => w.length > 1 && !general.test(w));
  if (words.length) return one(all.filter((e) => words.every((w) => low(e.name).includes(w)))) ?? one(all.filter((e) => words.every((w) => low(e.name).includes(w)) && sounding.test(want) && ears.test(e.name)));
  return general.test(want) || sounding.test(want) ? one(all.filter((e) => ears.test(e.name))) : null;
}

/** "Clear all my notifications", "dismiss the notifications". */
export const noticesAsk = (words: string) => /^(?:clear|dismiss|remove|delete|close|get rid of|wipe|empty)(?: (?:all|out|away|up))*(?: of)?(?: (?:my|the|these|those))?(?: (?:all|pending|old|unread))? (?:notifications?|notification cent(?:er|re))(?: (?:away|now|please|for me|from (?:my |the )?(?:screen|mac|computer|notification cent(?:er|re))))*[.! ]*$/i.test(bare(bare(words).replace(hello, '')));
