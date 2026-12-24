// "AirDrop this to my phone", "send the PDF on my desktop to my iPhone", "turn on AirDrop": what was asked, which file
// and which device are meant, and what the AirDrop window says afterwards. Nothing here touches the computer.
import { ending, type Seen } from './files.ts';
import type { ScreenElement } from './types.ts';

export type Folder = 'desktop' | 'downloads' | 'documents';
/** Which file. `this` is the one chosen in Finder, or the document open in the app in front. */
export type FileSaid = { this: true } | { this: false; /** Words its name has, or none for the newest. */ named: string; ends: string[]; where?: Folder; newest: boolean };
export type ShareAsk =
  | { do: 'send'; file: FileSaid; /** As they said it: "my phone", "maya's ipad", "iphone 16 pro max". */ to: string; /** AirDrop was named, so a person's name may be the target. */ airdrop: boolean }
  | { do: 'receive'; who: 'contacts' | 'everyone' | 'off' };

const hello = /^(?:(?:hey|hi|ok|okay)[, ]+)?(?:asku[, ]+)?(?:(?:can|could|would|will) you |please |i want (?:you )?to |i need (?:you )?to |i'd like (?:you )?to )*(?:please )?/i;
const tail = /(?:[, ]+(?:please|now|for me|right now|thanks|thank you|if you don't mind))+[.!? ]*$/i;
const kinds: [RegExp, string[]][] = [[/^pdfs?$/, ['pdf']], [/^(?:photo|picture|image|pic)s?$/, ['jpg', 'jpeg', 'png', 'heic', 'gif', 'webp', 'tif', 'tiff']], [/^screenshots?$/, ['png', 'jpg', 'jpeg']], [/^(?:video|movie|clip|recording)s?$/, ['mp4', 'mov', 'm4v']],
  [/^(?:document|doc|word (?:document|file|doc))s?$/, ['docx', 'doc', 'pages', 'odt', 'rtf', 'txt', 'md', 'pdf']], [/^(?:spreadsheet|sheet|excel(?: file| sheet)?)s?$/, ['xlsx', 'xls', 'csv', 'numbers', 'ods']], [/^(?:presentation|slides|power ?point|deck)$/, ['pptx', 'ppt', 'key', 'odp']], [/^(?:song|audio|recording)$/, ['mp3', 'm4a', 'wav']], [/^(?:file|thing|one|download)s?$/, []]];
const kindWord = '(?:pdfs?|photos?|pictures?|images?|pics?|screenshots?|videos?|movies?|clips?|documents?|docs?|word (?:document|file|doc)|spreadsheets?|sheets?|excel(?: file| sheet)?|presentation|slides|power ?point|deck|song|audio|recording|files?|downloads?)';
const endsOf = (w: string) => kinds.find(([r]) => r.test(w))?.[1] ?? [];
/** A thing that can take a file. */
const device = /\b(?:i?phones?|ipads?|ipods?|mac(?:book)?s?(?: (?:pro|air|mini|studio))?|imacs?|androids?|pixels?|galax(?:y|ies)|tablets?|laptops?|pcs?|computers?|desktops?|mobiles?|cell ?phones?|handsets?|devices?|surface)\b/i;

/** Which file is meant by words such as "this photo", "the PDF on my desktop", "my latest screenshot", "the file called budget". */
function fileSaid(said: string): FileSaid | null {
  const t = said.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim(); let m: RegExpExecArray | null;
  if (new RegExp(`^(?:this|that|it|these|the (?:open|current|selected)|this (?:open|selected)|the)(?: (?:open|current|selected))?(?: ${kindWord})?$`).test(t) && !/^the$/.test(t) && (!/^the /.test(t) || /^the (?:open |current |selected )?(?:file|document|doc)$|^the (?:open|current|selected)/.test(t))) return { this: true };
  const place = /\s(?:on|in|from) (?:my |the )?(desktop|downloads?|documents?)(?: folder)?$/.exec(t), where = place ? (/^desk/.test(place[1]!) ? 'desktop' : /^down/.test(place[1]!) ? 'downloads' : 'documents') as Folder : undefined;
  const rest = (place ? t.slice(0, place.index) : t).replace(/^(?:my|the|a|that|this) /, ''), newest = /^(?:latest|last|newest|most recent|recent) /.test(rest), core = rest.replace(/^(?:latest|last|newest|most recent|recent) /, '');
  if (new RegExp(`^${kindWord}$`).test(core)) { const shot = /^screenshots?$/.test(core); return { this: false, named: shot ? 'screenshot' : '', ends: endsOf(core), where: where ?? (shot ? 'desktop' : /^downloads?$/.test(core) ? 'downloads' : undefined), newest: true }; }
  if ((m = new RegExp(`^(${kindWord}) (?:called|named|with the name) (.{2,50})$`).exec(core))) return { this: false, named: m[2]!.trim(), ends: endsOf(m[1]!), ...(where ? { where } : {}), newest };
  if ((m = new RegExp(`^(.{2,40}?) (${kindWord})$`).exec(core)) && !/\b(?:and|then|to|for|with|about)\b/.test(m[1]!)) return { this: false, named: m[1]!.trim(), ends: endsOf(m[2]!), ...(where ? { where } : {}), newest };
  if (/^(?:resume|cv|cover letter)$/.test(core)) return { this: false, named: core, ends: ['pdf', 'docx', 'doc', 'pages'], ...(where ? { where } : {}), newest: true };
  return null;
}

export function shareAsk(words: string): ShareAsk | null {
  const s = words.trim().replace(/[’‘]/g, "'").replace(/[.!?]+$/, '').replace(hello, '').replace(tail, '').replace(/\bair ?drop/gi, 'airdrop').replace(/\s+/g, ' ').trim().toLowerCase(); let m: RegExpExecArray | null;
  if (!s || s.length > 160) return null;
  // Receiving: who may send to this computer.
  if ((m = /^(?:turn|switch|put) (on|off) airdrop(?: receiving)?(?: (?:for|to|on) (everyone|everybody|anyone|all|contacts(?: only)?|no ?one|nobody))?(?: for 10 minutes)?$/.exec(s)) || (m = /^(?:turn|switch|put) airdrop(?: receiving)? (on|off)(?: (?:for|to) (everyone|everybody|anyone|all|contacts(?: only)?|no ?one|nobody))?(?: for 10 minutes)?$/.exec(s))) return { do: 'receive', who: m[1] === 'off' || /^no/.test(m[2] ?? '') ? 'off' : /^(?:every|any|all)/.test(m[2] ?? '') ? 'everyone' : 'contacts' };
  if ((m = /^(enable|disable|activate|deactivate|open up|start|stop) airdrop(?: receiving)?(?: (?:for|to) (everyone|everybody|anyone|contacts(?: only)?))?$/.exec(s))) return { do: 'receive', who: /^(?:disable|deactivate|stop)/.test(m[1]!) ? 'off' : /^(?:every|any)/.test(m[2] ?? '') ? 'everyone' : 'contacts' };
  if ((m = /^(?:set|change|switch|make|put) airdrop(?: receiving)? (?:to|on|for|as) (everyone|everybody|anyone|all|contacts(?: only)?|no ?one|nobody|off|receiving off)(?: for 10 minutes)?$/.exec(s)) || (m = /^airdrop (?:to |for |on )?(everyone|everybody|contacts(?: only)?|no ?one|off)(?: for 10 minutes)?$/.exec(s))) return { do: 'receive', who: /^(?:no|off|receiving)/.test(m[1]!) ? 'off' : /^(?:every|any|all)/.test(m[1]!) ? 'everyone' : 'contacts' };
  if (/^(?:make|let) (?:me|this (?:mac|computer)|my (?:mac|computer)) (?:be )?(?:discoverable|visible|findable)(?: (?:on|in|for|over|by) airdrop)?(?: (?:to|for|by) (?:everyone|everybody))?$/.test(s) && /airdrop/.test(s)) return { do: 'receive', who: /every/.test(s) ? 'everyone' : 'contacts' };

  // Sending. "Turn on AirDrop and" in front says how, and nothing more.
  const how = /^(?:(?:turn|switch) on airdrop|open airdrop|use airdrop|enable airdrop)(?:,? and(?: then)?|,? then|,) /.exec(s), t = how ? s.slice(how[0].length) : s, named = !!how || /airdrop/.test(t);
  if ((m = /^(?:airdrop|send|share|transfer|move|copy|beam|push|shoot|get|put|drop) (.+)$/.exec(t))) {
    // "The PDF on my desktop to my iPhone": the last place where the words before it name a file is where the device begins.
    const body = m[1]!, cuts = [...body.matchAll(/ (?:over to|onto|to|with|on) /g)].reverse(), hit = cuts.map((c) => ({ what: body.slice(0, c.index).replace(/^me /, ''), to: body.slice(c.index + c[0].length) })).find((x) => fileSaid(x.what)); if (!hit) return null;
    const to = hit.to.replace(/ (?:via|by|using|with|through|over|on) airdrop$/, '').trim(), file = fileSaid(hit.what);
    if (!file || /^(?:get|put|move|copy|drop)\b/.test(t) && !named && !device.test(to)) return null;
    // A person with no device is a message or an email, unless AirDrop was named.
    if (!device.test(to) && !named) return null;
    if (/\b(?:email|mail|whatsapp|slack|teams|messages?|imessage|telegram|discord|group|channel|chat|folder|drive|dropbox|icloud|cloud|trash|bin|printer|desktop|downloads|documents|usb|tv|screen|display|monitor)\b/.test(to) && !/'s (?:i?phone|ipad|mac)/.test(to)) return null;
    if (to.split(' ').length > 7 || /\b(?:and|then|so that|because)\b/.test(to)) return null;
    return { do: 'send', file, to: to.replace(/^(?:the|a) /, ''), airdrop: named };
  }
  return null;
}

// ---- Which file

const parts = (t: string): string[] => t.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').match(/\p{L}+|\p{N}+/gu) ?? [];
/** Files that are never sent this way: half-finished downloads and hidden ones. */
const skip = /^[.~]|\.(?:crdownload|part|partial|download|tmp)$/i;
/** The one file that is meant, the few it could be for him to ask, or nothing. With no name said it is the newest of its kind. */
export function chooseShared(file: Exclude<FileSaid, { this: true }>, files: Seen[]): { one: Seen } | { many: Seen[] } | null {
  const want = /^(?:resume|cv)$/.test(file.named) ? ['resume', 'cv'] : parts(file.named), any = /^(?:resume|cv)$/.test(file.named);
  const fit = files.filter((f) => !skip.test(f.name) && (!file.ends.length || file.ends.includes(ending(f.name)))).filter((f) => { const has = parts(f.name.replace(/\.[a-z0-9]+$/i, '')); return !want.length || (any ? want.some((w) => has.includes(w)) : want.every((w) => has.some((h) => h === w || h.startsWith(w) && w.length > 3))); }).sort((a, b) => b.at - a.at);
  if (!fit.length) return null;
  if (fit.length === 1 || file.newest || !want.length) return { one: fit[0]! };
  return { many: fit.slice(0, 4) };
}

// ---- The AirDrop window

export type DeviceKind = 'iphone' | 'ipad' | 'mac' | 'other';
export interface Target { el: ScreenElement; /** The name it shows, with what stands under it. */ name: string; kind: DeviceKind; /** "Waiting…", "Sent", or nothing. */ status: string }
const label = (e: ScreenElement) => (e.name || e.value || '').trim();
const states = /^(?:waiting|sending|sent|declined|failed|cancell?ed|not delivered|connecting|preparing)\b/i;
const chrome = /^(?:done|cancel|close|airdrop|share|sharing|send|back|search|show more|show less|other people|people|devices|contacts|minimi[sz]e|zoom|full ?screen|toolbar|options?|learn more.*|allow me to be discovered by.*|no people found.*|looking for .*|select .*|choose .*|tap .*|click .*|drop .*|.* (?:documents?|photos?|items?|files?|images?|videos?)$|\d+ (?:documents?|photos?|items?|files?))$/i;
const kindOf = (t: string): DeviceKind => (/\biphone\b|\bphone\b/i.test(t) ? 'iphone' : /\bipad\b/i.test(t) ? 'ipad' : /\bmac|\bimac\b/i.test(t) ? 'mac' : 'other');
/** Whether the window in front is the AirDrop one. */
export const airdropOpen = (app: string, window: string, elements: ScreenElement[]): boolean => /airdrop/i.test(window) || /airdrop|sharing/i.test(app) || elements.some((e) => /^airdrop$/i.test(label(e)) && /^(?:text|window|toolbar|other)$/.test(e.role));
/** The people and devices AirDrop offers. A name may stand above the kind of device ("Maya" over "iPhone"), or say both at once. `file` is the name of what is being sent, which is no device. */
export function airdropTargets(elements: ScreenElement[], file = ''): Target[] {
  const texts = elements.filter((e) => /^(?:text|button|image|cell|row|other|group|radio)$/.test(e.role) && label(e) && label(e).length <= 60);
  const under = (e: ScreenElement, far = 64) => texts.filter((x) => x !== e && x.role === 'text' && x.rect[1] > e.rect[1] && x.rect[1] - (e.rect[1] + e.rect[3]) < far && Math.abs(x.rect[0] + x.rect[2] / 2 - (e.rect[0] + e.rect[2] / 2)) < Math.max(40, e.rect[2] / 2));
  const base = file.toLowerCase().replace(/\.[a-z0-9]+$/, ''), list: Target[] = [];
  for (const e of texts) {
    const t = label(e); if (chrome.test(t) || states.test(t) || t.split(' ').length > 6 || base && t.toLowerCase().replace(/\.[a-z0-9]+$/, '') === base) continue;
    // What stands under another name belongs to that one.
    const below = under(e), above = texts.some((x) => x !== e && !chrome.test(label(x)) && !states.test(label(x)) && under(x).includes(e)); if (above) continue;
    const sub = below.map(label).filter((x) => !states.test(x) && !chrome.test(x) && x.split(' ').length <= 4), status = [...below.map(label), ...(states.test(e.value) ? [e.value] : [])].find((x) => states.test(x)) ?? '';
    if (e.role === 'text' && !sub.length && !status && !device.test(t) && !texts.some((x) => x !== e && x.role !== 'text' && Math.abs(x.rect[0] + x.rect[2] / 2 - (e.rect[0] + e.rect[2] / 2)) < 40 && e.rect[1] - (x.rect[1] + x.rect[3]) < 30 && e.rect[1] > x.rect[1])) continue;
    const name = [t, ...sub.filter((x) => !t.toLowerCase().includes(x.toLowerCase()))].join(', ');
    if (!list.some((x) => x.name.toLowerCase() === name.toLowerCase() && Math.abs(x.el.rect[0] - e.rect[0]) < 50)) list.push({ el: e, name, kind: kindOf(name), status });
  }
  return list;
}
const low = (t: string) => t.toLowerCase().replace(/[’‘']/g, '').replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
/** The device that was meant. "My phone" is the one iPhone there is. Several when he has to ask, none when nothing fits. */
export function pickTarget(targets: Target[], said: string): { one: Target } | { many: Target[] } | null {
  if (!targets.length) return null;
  const s = low(said).replace(/^(?:my|the|our) /, ''), kind: DeviceKind | null = /\b(?:iphone|phone|mobile|cell ?phone|handset)\b/.test(s) ? 'iphone' : /\bipad\b|\btablet\b/.test(s) ? 'ipad' : /\bmac|\bimac\b|\blaptop\b|\bcomputer\b|\bdesktop\b/.test(s) ? 'mac' : null;
  const words = s.split(' ').filter((w) => w.length > 0 && !/^(?:my|the|our|own|other|new|old|phone|mobile|device|s)$/.test(w)).map((w) => w.replace(/s$/, (m) => (w.length > 3 ? '' : m)));
  const score = (t: Target) => { const n = low(t.name).split(' ').map((w) => w.replace(/s$/, (m) => (w.length > 3 ? '' : m))); return words.filter((w) => n.includes(w)).length; };
  const ofKind = kind ? targets.filter((t) => t.kind === kind) : targets, own = /^(?:phone|iphone|ipad|mac|macbook|laptop|tablet|computer|mobile)$/.test(s);
  // Only the kind was said: the one of that kind.
  if (own) return ofKind.length === 1 ? { one: ofKind[0]! } : ofKind.length ? { many: ofKind } : kind === 'iphone' && targets.length === 1 && targets[0]!.kind === 'other' ? { one: targets[0]! } : null;
  const ranked = targets.map((t) => ({ t, n: score(t) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n || Number(b.t.kind === kind) - Number(a.t.kind === kind));
  if (!ranked.length) return ofKind.length === 1 && kind ? { one: ofKind[0]! } : null;
  const best = ranked.filter((x) => x.n === ranked[0]!.n), right = kind ? best.filter((x) => x.t.kind === kind) : best, pool = right.length ? right : best;
  // Most of what was said has to be in its name: "iphone 16 pro max" is not "iPhone 15".
  if (ranked[0]!.n < Math.ceil(words.length / 2)) return ofKind.length === 1 && kind ? { one: ofKind[0]! } : null;
  return pool.length === 1 ? { one: pool[0]!.t } : { many: pool.map((x) => x.t) };
}
export type SendState = 'sent' | 'waiting' | 'sending' | 'declined' | 'failed' | 'unknown';
/** What the window says about a device after it was pressed. */
export function sendState(elements: ScreenElement[], name: string, file = ''): SendState {
  const t = airdropTargets(elements, file).find((x) => low(x.name) === low(name)) ?? airdropTargets(elements, file).find((x) => low(x.name).includes(low(name).split(' ')[0] ?? '\u0000')), s = (t?.status ?? '').toLowerCase();
  return /^sent\b/.test(s) ? 'sent' : /^(?:waiting|connecting|preparing)/.test(s) ? 'waiting' : /^sending/.test(s) ? 'sending' : /^declined/.test(s) ? 'declined' : /^(?:failed|cancel|not delivered)/.test(s) ? 'failed' : 'unknown';
}
/** One honest sentence about it. "Sent" only when the window said so. */
export function sentSays(state: SendState, file: string, device: string): string {
  if (state === 'sent') return `**Sent “${file}” to ${device}.**`;
  if (state === 'declined') return `**${device} declined “${file}”.**`;
  if (state === 'failed') return `**“${file}” didn’t go through to ${device}.** The AirDrop window is open, so you can try again there.`;
  if (state === 'sending') return `**“${file}” is on its way to ${device}.** The AirDrop window shows when it is done.`;
  return `**I chose ${device} for “${file}”. It’s waiting for ${/iphone|phone|ipad/i.test(device) ? 'it' : 'them'} to accept.**`;
}
export interface ShareCard { yes: string; title: string; detail: string; preview: string }
export const shareCard = (file: string, device: string): ShareCard => ({ yes: 'Yes, send it', title: 'Send this file with AirDrop?', detail: `To ${device}`, preview: file });

/** Where AirDrop receiving is set on a Mac. */
export const airdropPane = 'x-apple.systempreferences:com.apple.AirDrop-Handoff-Settings.extension';
/** The box "AirDrop" on that page. */
export function receiveBox(elements: ScreenElement[]): ScreenElement | undefined {
  const boxes = elements.filter((e) => /^(?:popup|combobox|menubutton)$/.test(e.role)), text = elements.find((e) => e.role === 'text' && /^airdrop:?$/i.test(label(e)));
  return boxes.find((e) => /^airdrop:?$/i.test(e.name.trim())) ?? (text ? boxes.filter((e) => Math.abs(e.rect[1] + e.rect[3] / 2 - text.rect[1] - text.rect[3] / 2) < 18 && e.rect[0] > text.rect[0])[0] : undefined) ?? boxes.find((e) => /^(?:no one|contacts only|everyone)/i.test((e.value || '').trim()));
}
const whoName = { off: /^(?:no one|receiving off|off)$/i, contacts: /^contacts only$/i, everyone: /^everyone(?: for 10 minutes)?$/i } as const;
export const receiveIs = (box: ScreenElement, who: keyof typeof whoName): boolean => whoName[who].test((box.value || '').trim());
export const receiveChoice = (elements: ScreenElement[], who: keyof typeof whoName): ScreenElement | undefined => elements.find((e) => /^(?:menuitem|option|row|button)$/.test(e.role) && whoName[who].test(label(e)) && e.enabled);
export const receiveSays = (who: keyof typeof whoName) => (who === 'off' ? '**AirDrop is off: no one can send to this Mac.**' : who === 'everyone' ? '**AirDrop is on for everyone.** Turn it back to Contacts Only when you are done.' : '**AirDrop is on for your contacts.**');

/**
 * For `osascript -l JavaScript`, with the file's path as its argument. It opens the system's own AirDrop sheet for the
 * file and keeps it open for three minutes. It sends no events to any other app, so it needs no permission.
 */
export const airdropScript = ["ObjC.import('AppKit');", 'function run(argv) {', '  var app = $.NSApplication.sharedApplication;', '  app.setActivationPolicy($.NSApplicationActivationPolicyAccessory);', '  var items = $.NSMutableArray.alloc.init;', '  for (var i = 0; i < argv.length; i++) items.addObject($.NSURL.fileURLWithPath(argv[i]));',
  '  var s = $.NSSharingService.sharingServiceNamed($.NSSharingServiceNameSendViaAirDrop);', "  if (!s || !s.canPerformWithItems(items)) return 'cannot';", '  app.activateIgnoringOtherApps(true);', '  s.performWithItems(items);', '  $.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(180));', "  return 'closed';", '}'].join('\n');
/** The files chosen in Finder, one path on each line. Needs the Automation permission for Finder. */
export const finderSelectionScript = ['tell application "Finder"', '  set out to {}', '  repeat with f in (get selection)', '    set end of out to POSIX path of (f as alias)', '  end repeat', 'end tell', "set AppleScript's text item delimiters to linefeed", 'return out as text'].join('\n');
/** What is said to a person on Windows, where there is no AirDrop. */
export const winPhoneSays = '**Windows has no AirDrop.** For a phone it has Phone Link, which I opened: once your phone is linked, choose the file’s Share button and pick your phone.';
export const winNearbySays = '**I opened Nearby sharing in Settings.** With it on for both PCs, right-click the file, choose Share, and pick the other PC.';
/** The document open in the front window of an app, as a file address. Its argument is the app's process number. Needs the Automation permission for System Events. */
export const frontDocumentScript = ['on run argv', '  tell application "System Events"', '    tell (first process whose unix id is ((item 1 of argv) as integer))', '      return value of attribute "AXDocument" of front window', '    end tell', '  end tell', 'end run'].join('\n');
/** A file address as a path, or nothing when it is not a file on this computer. */
export function pathOf(address: string): string {
  const t = address.trim(); if (!/^file:\/\//i.test(t)) return t.startsWith('/') ? t : '';
  try { const u = new URL(t); return u.hostname && u.hostname !== 'localhost' ? '' : decodeURIComponent(u.pathname); } catch { return ''; }
}
/** The name macOS has for the Wi-Fi part, from `networksetup -listallhardwareports`. */
export const wifiPort = (out: string): string => /Hardware Port: (?:Wi-Fi|AirPort)\s*\r?\nDevice: (\w+)/i.exec(out)?.[1] ?? '';
/** From `networksetup -getairportpower en0`. Null when it does not say. */
export const wifiIsOn = (out: string): boolean | null => { const m = /:\s*(on|off)\s*$/im.exec(out); return m ? m[1]!.toLowerCase() === 'on' : null; };
/** From `system_profiler SPBluetoothDataType -json`. Null when it does not say. */
export const bluetoothIsOn = (out: string): boolean | null => { const m = /"controller_state"\s*:\s*"attrib_(on|off)"/i.exec(out); return m ? m[1]!.toLowerCase() === 'on' : null; };
