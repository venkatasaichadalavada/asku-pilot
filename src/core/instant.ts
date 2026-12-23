import { distance } from './words.ts';
import { compared } from './units.ts';
import { mailSearch, mailUrl } from './mail.ts';
import { windowWish, type How } from './windows.ts';
import { everyday } from './everyday.ts';
import { browsers, mostViewed, query, searchHere, twoThings, type Site } from './sites.ts';

/**
 * Commands that need no model at all. "Open Photoshop" has one meaning, so Asku does it the moment he hears it.
 * Anything that is not clearly one of these goes to the model: a wrong quick guess is worse than a second of thinking.
 */
export type Quick =
  | { do: 'app'; name: string } | { do: 'folder'; name: string } | { do: 'url'; url: string; name: string }
  | { do: 'keys'; keys: string; say: string; /** A letter the page itself listens to: only while YouTube is in front and no text box has the keyboard. */ page?: boolean } | { do: 'scroll'; dy: number } | { do: 'type'; text: string; enter: boolean } | { do: 'say'; text: string } | { do: 'settings' } | { do: 'quit'; name: string } | { do: 'window'; how: How; app: string | null; video: boolean };
export interface Known { apps: string[]; mac: boolean; site?: Site | null; /** The app in front, once somebody looked. */ app?: string }

const sites: Record<string, string> = {
  youtube: 'https://www.youtube.com', gmail: 'https://mail.google.com', google: 'https://www.google.com', facebook: 'https://www.facebook.com', instagram: 'https://www.instagram.com', twitter: 'https://x.com', x: 'https://x.com', reddit: 'https://www.reddit.com',
  linkedin: 'https://www.linkedin.com', whatsapp: 'https://web.whatsapp.com', 'whatsapp web': 'https://web.whatsapp.com', amazon: 'https://www.amazon.com', netflix: 'https://www.netflix.com', github: 'https://github.com', chatgpt: 'https://chatgpt.com', claude: 'https://claude.ai', wikipedia: 'https://www.wikipedia.org',
  'google maps': 'https://maps.google.com', maps: 'https://maps.google.com', 'google drive': 'https://drive.google.com', drive: 'https://drive.google.com', 'google docs': 'https://docs.google.com', 'google sheets': 'https://sheets.google.com', 'google calendar': 'https://calendar.google.com', 'google photos': 'https://photos.google.com', spotify: 'https://open.spotify.com', figma: 'https://www.figma.com', canva: 'https://www.canva.com', notion: 'https://www.notion.so', rentuku: 'https://www.rentuku.com',
};
const folders = new Set(['downloads', 'documents', 'desktop', 'pictures', 'music', 'videos', 'movies']);
const nicknames: Record<string, string> = { 'claude code': 'claude', chrome: 'google chrome', brave: 'brave browser', edge: 'microsoft edge', word: 'microsoft word', excel: 'microsoft excel', powerpoint: 'microsoft powerpoint', outlook: 'microsoft outlook', teams: 'microsoft teams', 'vs code': 'visual studio code', vscode: 'visual studio code', settings: 'system settings', 'system preferences': 'system settings', 'file explorer': 'file explorer', premiere: 'adobe premiere pro', 'after effects': 'adobe after effects', photoshop: 'adobe photoshop', illustrator: 'adobe illustrator' };
const plain = (s: string) => s.toLowerCase().replace(/[“”"'’]/g, '').replace(/\.app$/, '').replace(/ (19|20)\d\d$/, '').replace(/\s+/g, ' ').trim();

/** The one app these words name. Two that fit equally well is a question for the model, not a guess. */
function appNamed(words: string, apps: string[]): string | null {
  const want = plain(words), full = nicknames[want] ?? want;
  if (!want) return null;
  const exact = apps.filter((a) => plain(a) === want || plain(a) === full);
  if (exact.length) return exact[0]!;
  const cut = want.length > 2 ? Object.keys({ ...nicknames, safari: '', whatsapp: '', firefox: '' }) .filter((n) => n !== want && (n.startsWith(want) && n.length - want.length < 3 || want.length > 4 && distance(n, want) < 2)) : [];
  if (cut.length === 1) { const name = nicknames[cut[0]!] || cut[0]!, it = apps.find((a) => plain(a) === name || plain(a).startsWith(`${name} `)); if (it) return it; }
  if (want.length < 4) return null;
  const near = apps.filter((a) => plain(a).startsWith(`${full} `) || plain(a).endsWith(` ${full}`));
  return near.length === 1 ? near[0]! : null;
}

const makers = /^(?:adobe|microsoft|google|apple|mozilla) /;
/** What the recognizer writes for a few names it does not know well. */
const misheard: Record<string, string> = { brav: 'brave', breve: 'brave', rave: 'brave', braves: 'brave', 'brave brother': 'brave', crome: 'chrome', krome: 'chrome', 'whats up': 'whatsapp', 'what sup': 'whatsapp', 'whats app': 'whatsapp', 'photo shop': 'photoshop', 'spot if i': 'spotify', spotifi: 'spotify', 'note ion': 'notion', 'fig ma': 'figma', 'tell a gram': 'telegram', 'vs coat': 'vs code' };
// Things people open that are not apps, so "open bar" never becomes Bartender.
const ordinary = new Set('act add all app art bar book box bank call cam camera cap card car cart case cat chat check code com con control day desk doc document door face file fire first folder form free game group home image info insta key last less letter light line link list local mail map mark menu message mic mini mod new next not note old one open pack page paint paper part pass pay phone photo pic picture play post present pro program quick rec record red remote safe screen script second see set share shop short show side sign site smart sound stop store sub sun system tab task team tele test text the this that tick tim time tool top trans two user video view voice watch web win window word work you'.split(' '));
/** A name that was cut short, "calcul", when only one app starts that way. */
function appBegun(words: string, apps: string[]): string | null {
  const want = plain(words), known = misheard[want]; if (known) return appNamed(known, apps);
  if (want.length < 3 || ordinary.has(want) || !/^[\p{L}\d ]+$/u.test(want) || Object.keys(sites).some((s) => s.startsWith(want) && !apps.some((a) => plain(a).includes(s)))) return null;
  const fit = apps.filter((a) => plain(a).startsWith(want) || plain(a).replace(makers, '').startsWith(want));
  return fit.length === 1 ? fit[0]! : null;
}

/** "48 times 17", "12.5% of 80" and "(3+4)*2", worked out by hand instead of with eval. */
/** "48 times 27" the way a calculator takes it. */
export const plainSum = (text: string) => text.toLowerCase().replace(/,(?=\d{3})/g, '').replace(/\b(multiplied by|times|into|x)\b|×/g, '*').replace(/\b(divided by|over)\b|÷/g, '/').replace(/\bplus\b/g, '+').replace(/\bminus\b|−/g, '-').replace(/(\d(?:\.\d+)?) ?(?:%|percent) of/g, '$1/100*').replace(/\s+/g, '');
export function sum(text: string): number | null {
  const t = plainSum(text);
  if (!/^[\d.+\-*/()]+$/.test(t) || !/\d[+\-*/]+\(?-?\d/.test(t) || t.length > 60) return null;
  let i = 0;
  const atom = (): number => { if (t[i] === '-') { i++; return -atom(); } if (t[i] === '(') { i++; const v = add(); if (t[i++] !== ')') throw 0; return v; } const m = /^\d+(\.\d+)?|^\.\d+/.exec(t.slice(i)); if (!m) throw 0; i += m[0].length; return Number(m[0]); };
  const mul = (): number => { let v = atom(); while (t[i] === '*' || t[i] === '/') v = t[i++] === '*' ? v * atom() : v / atom(); return v; };
  const add = (): number => { let v = mul(); while (t[i] === '+' || t[i] === '-') v = t[i++] === '+' ? v + mul() : v - mul(); return v; };
  try { const v = add(); return i === t.length && Number.isFinite(v) ? Number(v.toPrecision(12)) : null; } catch { return null; }
}

const q = encodeURIComponent, qs = (s: string) => q(query(s));
/** Pages inside a site that people ask for by name. */
const pages: Record<string, string> = { 'facebook marketplace': 'https://www.facebook.com/marketplace', 'linkedin jobs': 'https://www.linkedin.com/jobs', 'youtube shorts': 'https://www.youtube.com/shorts', 'youtube history': 'https://www.youtube.com/feed/history', 'youtube studio': 'https://studio.youtube.com', 'instagram messages': 'https://www.instagram.com/direct/inbox', 'instagram reels': 'https://www.instagram.com/reels', 'amazon orders': 'https://www.amazon.com/gp/css/order-history', 'google translate': 'https://translate.google.com', 'google news': 'https://news.google.com', 'google flights': 'https://www.google.com/travel/flights', 'google meet': 'https://meet.google.com', 'google keep': 'https://keep.google.com' };
const titled = (w: string) => ({ youtube: 'YouTube', linkedin: 'LinkedIn', github: 'GitHub', ebay: 'eBay', bestbuy: 'Best Buy', 'amazon.in': 'Amazon India', 'google maps': 'Google Maps', maps: 'Google Maps', 'google images': 'Google Images' } as Record<string, string>)[w] ?? w[0]!.toUpperCase() + w.slice(1);
/** Pages of the computer's own settings: what people call them, on a Mac, on Windows. */
const panes: Record<string, [string, string, string]> = {
  bluetooth: ['Bluetooth', 'com.apple.BluetoothSettings', 'bluetooth'], wifi: ['Wi-Fi', 'com.apple.wifi-settings-extension', 'network-wifi'], network: ['Network', 'com.apple.Network-Settings.extension', 'network'], sound: ['Sound', 'com.apple.Sound-Settings.extension', 'sound'],
  display: ['Display', 'com.apple.Displays-Settings.extension', 'display'], battery: ['Battery', 'com.apple.Battery-Settings.extension', 'powersleep'], notifications: ['Notifications', 'com.apple.Notifications-Settings.extension', 'notifications'], keyboard: ['Keyboard', 'com.apple.Keyboard-Settings.extension', 'typing'],
  wallpaper: ['Wallpaper', 'com.apple.Wallpaper-Settings.extension', 'personalization-background'], appearance: ['Appearance', 'com.apple.Appearance-Settings.extension', 'colors'], storage: ['Storage', 'com.apple.settings.Storage', 'storagesense'], updates: ['Update', 'com.apple.Software-Update-Settings.extension', 'windowsupdate'],
  accessibility: ['Accessibility', 'com.apple.Accessibility-Settings.extension', 'easeofaccess'], privacy: ['Privacy', 'com.apple.settings.PrivacySecurity.extension', 'privacy'],
};
const paneNames: Record<string, string> = { 'wi-fi': 'wifi', 'wi fi': 'wifi', wireless: 'wifi', internet: 'network', audio: 'sound', volume: 'sound', screen: 'display', displays: 'display', monitor: 'display', power: 'battery', notification: 'notifications', background: 'wallpaper', theme: 'appearance', 'dark mode': 'appearance', update: 'updates', 'software update': 'updates', 'windows update': 'updates', 'privacy and security': 'privacy', security: 'privacy' };
export const settingsPage = (page: string, mac: boolean): string => mac ? `x-apple.systempreferences:${panes[page]![1]}` : `ms-settings:${panes[page]![2]}`;
/** Where a site puts its own search. */
const finders: Record<string, string> = { amazon: 'https://www.amazon.com/s?k=', 'amazon.in': 'https://www.amazon.in/s?k=', flipkart: 'https://www.flipkart.com/search?q=', ebay: 'https://www.ebay.com/sch/i.html?_nkw=', walmart: 'https://www.walmart.com/search?q=', google: 'https://www.google.com/search?q=', bing: 'https://www.bing.com/search?q=', wikipedia: 'https://en.wikipedia.org/w/index.php?search=', reddit: 'https://www.reddit.com/search/?q=', github: 'https://github.com/search?q=', netflix: 'https://www.netflix.com/search?q=', spotify: 'https://open.spotify.com/search/', linkedin: 'https://www.linkedin.com/search/results/all/?keywords=', 'google maps': 'https://www.google.com/maps/search/', maps: 'https://www.google.com/maps/search/', 'google images': 'https://www.google.com/search?tbm=isch&q=', instagram: 'https://www.instagram.com/explore/search/keyword/?q=', x: 'https://x.com/search?q=', twitter: 'https://x.com/search?q=', etsy: 'https://www.etsy.com/search?q=', bestbuy: 'https://www.bestbuy.com/site/searchpage.jsp?st=', target: 'https://www.target.com/s?searchTerm=' };
const number = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 2 });
function talk(s: string): string | null {
  if (/^(?:thanks|thank you|thankyou|thx|ty|great|nice|good job|well done|perfect|awesome)(?: (?:so much|a lot|very much|asku|buddy|man|bro))*$/.test(s)) return 'You’re welcome.';
  if (/^(?:hi|hello|hey|hey there|hi there|good (?:morning|afternoon|evening))(?: asku)?$/.test(s)) return 'Hi! What shall we do?';
  if (/^(?:how are you|how are you doing|how is it going|hows it going|whats up)(?: asku)?(?: today)?$/.test(s)) return 'I’m good, thanks. What shall we do?';
  if (/^(?:help me|help|i need (?:some |your )?help|what do you do|what (?:all )?can you do|what can i (?:ask|say)(?: you)?)(?: asku)?$/.test(s)) return '**Of course. Tell me what you want done.** I can open apps, search, fill forms, write emails, design a poster, or show you how something works.';
  if (/^(?:hear me|are you there|you there|are you listening|do you hear me)(?: asku)?$/.test(s)) return 'Yes, I hear you.';
  const now = new Date();
  if (/^(?:what(?:s| is) the time|what time is it|time|tell me the time|current time|whats the time)(?: now| right now| please)?$/.test(s)) return `It’s ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}.`;
  if (/^(?:what(?:s| is) (?:the |todays )?(?:date|day)|what day is it|what(?:s| is) today|todays date|which day is it)(?: today| now)?$/.test(s)) return `It’s ${now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}.`;
  // "18% gst on 4500", "20% off 80", "15 percent tip on 64"
  const p = /^(?:calculate |what is |whats |add )?(\d+(?:\.\d+)?) ?(?:%|percent) (gst|tax|vat|tip|discount|off|interest)? ?(?:on|of|off|for|from)? ?(?:rs\.? ?|[$₹€£])?([\d,]+(?:\.\d+)?)$/.exec(s);
  if (p?.[2]) { const rate = Number(p[1]), base = Number(p[3]!.replace(/,/g, '')), part = base * rate / 100, less = /off|discount/.test(p[2]); return `${number(rate)}% of ${number(base)} is ${number(part)}. ${less ? 'You pay' : 'Together that is'} **${number(less ? base - part : base + part)}**.`; }
  return null;
}
function one(raw: string, k: Known): Quick[] | null {
  const said = raw.trim().replace(/[.!…]+$/, '').replace(/^(hey |hi |ok |okay )?(asku|also|then|and)[, ]+/i, '').replace(/^(please |can you |could you |will you |would you |i want you to |i want to |just )+/i, '').replace(/[, ]+(please|now|for me|quickly|asap)+$/i, '').trim(), s = said.toLowerCase();
  let m: RegExpExecArray | null;
  if (/^(?:(?:open|show|go to|where (?:is|are)|wheres|where's|so where is) )?(?:the |your |my )?(?:asku(?:'?s)?(?: pilot)?(?:'?s)? (?:settings|preferences)|settings (?:for|of) asku(?: pilot)?|settings icon)\??$/.exec(s)) return [{ do: 'settings' }];
  const set = /^(?:open |go to |show |show me |take me to )?(?:the |my )?(.+?) settings?(?: page)?$/.exec(s) ?? /^(?:open|go to|show|show me) (?:the |my )?settings (?:for|of) (?:the |my )?(.+)$/.exec(s), pane = set && (paneNames[set[1]!] ?? set[1]!);
  if (pane && Object.hasOwn(panes, pane)) return [{ do: 'url', url: `settings:${pane}`, name: `${panes[pane]![0]} settings` }];
  const at = (n: number) => said.slice(said.toLowerCase().indexOf(m![n]!), said.toLowerCase().indexOf(m![n]!) + m![n]!.length).trim();
  if ((m = /^(?:open|show|show me|go to|take me to) (?:the |my )?(.+?)(?: folder)? in (?:the )?(?:finder|file explorer|explorer|files)$/.exec(s)) && folders.has(m[1]!)) return [{ do: 'folder', name: m[1]! }];
  if ((m = /^(?:open|use|with|on) (?:the |my )?calculator(?: app)?,?(?: to| and| for)?(?: (?:work out|calculate|find out|find|do|get|solve|compute|type|tell me))? (?:what(?:'s| is) )?(.+?)\??$/.exec(s))) {
    const app = appNamed('calculator', k.apps), is = sum(m[1]!); if (app && is !== null) return [{ do: 'app', name: app }, { do: 'keys', keys: 'esc', say: '' }, { do: 'type', text: plainSum(m[1]!), enter: true }, { do: 'say', text: `${m[1]!.trim()} = ${Number(is.toPrecision(12)).toLocaleString('en-US', { maximumFractionDigits: 8 })}` }];
  }
  if (k.mac && (m = /^(?:(?:open|go to|use) (?:the )?maps and (?:then )?(?:search for|search|look for|look up|find|show me|show)|(?:search|look in|look on) maps for) (.+)$/.exec(s)) && !twoThings(m[1]!) && appNamed('maps', k.apps)) return [{ do: 'url', url: `maps://?q=${qs(at(1))}`, name: 'Maps' }];
  if (k.mac && (m = /^(?:open|go to) (?:the |my )?calendar and (?:then )?(?:go to|show me|show|open|move to) (?:the )?(next|previous|last) (day|week|month|year)$/.exec(s))) {
    const app = appNamed('calendar', k.apps), kind = m[2]!; if (app) return [{ do: 'app', name: app }, { do: 'keys', keys: 'cmd+t', say: '' }, { do: 'keys', keys: `cmd+${['day', 'week', 'month', 'year'].indexOf(kind) + 1}`, say: '' }, { do: 'keys', keys: m[1] === 'next' ? 'cmd+right' : 'cmd+left', say: `Calendar shows the ${m[1]} ${kind}.` }];
  }
  const mail = mailSearch(said, new Date()); if (mail) return [{ do: 'url', url: mailUrl(mail), name: 'Gmail' }];
  const wish = windowWish(raw, (n) => appNamed(n, k.apps)); if (wish) return wish.map((w) => ({ do: 'window', ...w }));
  // One whole command, however politely said ("do one thing, close the tab"). Before "open", which would take "open another tab" for the name of an app.
  const daily = everyday(raw, k); if (daily) return daily;
  // Two requests in one: instant() takes them apart, and what it cannot take apart is for the model.
  if (twoThings(s.replace(/^(?:open|go to) (?:the )?[\w. ]+? and (?:then )?(?=(?:search|look|find)\b)/, ''))) return null;
  if ((m = /^(?:search|look|find) (?:on )?(?:youtube|you tube) for (.+)$/.exec(s)) || (m = /^(?:search for|search|look for|find) (?!.*\bchannel\b)(.+?) (?:on|in) (?:youtube|you tube)$/.exec(s))) return [{ do: 'url', url: `https://www.youtube.com/results?search_query=${qs(at(1))}`, name: 'YouTube' }];
  if ((m = /^(?:search for|search|look for|find|show me|look up) (.+?) (?:on|in|from) (amazon(?:\.in| india)?|flipkart|ebay|walmart|google|bing|wikipedia|reddit|github|netflix|spotify|linkedin|google maps|maps|google images|instagram|x|twitter|etsy|best ?buy|target)$/.exec(s)) || (m = /^(?:search|look on) (amazon(?:\.in| india)?|flipkart|ebay|walmart|wikipedia|reddit|github|spotify|linkedin|etsy|best ?buy|target) for (.+)$/.exec(s))) {
    const first = m[1]! in finders || /^amazon/.test(m[1]!), where = (first && !(m[2]! in finders) ? m[1]! : m[2]!).replace('best buy', 'bestbuy').replace('amazon india', 'amazon.in'), what = first && !(m[2]! in finders) ? at(2) : at(1);
    if (finders[where]) return [{ do: 'url', url: finders[where] + qs(what), name: titled(where) }];
  }
  if ((m = /^(?:open|go to) (amazon(?:\.in| india)?|flipkart|ebay|walmart|google|bing|wikipedia|reddit|github|netflix|spotify|linkedin|youtube|google maps|maps|etsy|best ?buy|target) and (?:then )?(?:search for|search|look for|look up|find) (.+)$/.exec(s)) && !/ (?:and|then) /.test(m[2]!)) {
    const where = m[1]!.replace('best buy', 'bestbuy').replace('amazon india', 'amazon.in'), to = where === 'youtube' ? 'https://www.youtube.com/results?search_query=' : finders[where];
    if (to) return [{ do: 'url', url: to + qs(at(2)), name: titled(where) }];
  }
  if ((m = /^(?:google|search (?:the web|the internet|online|google)(?: for)?|look up)\s+(.+)$/.exec(s)) && !/^(for|in|on|my|this|here|maps|docs|drive|sheets|photos|calendar)\b/.test(m[1]!)) return [{ do: 'url', url: `https://www.google.com/search?q=${qs(at(1))}`, name: 'the web' }];
  if ((m = /^(?:search for|find) (.+)$/.exec(s)) && sites[m[1]!]) return [{ do: 'url', url: sites[m[1]!]!, name: titled(m[1]!) }];
  // On YouTube, "search for" means on YouTube.
  const here = searchHere(said, k.site ?? null), finder = k.site === 'youtube' ? 'https://www.youtube.com/results?search_query=' : k.site === 'web' ? finders.google : finders[k.site ?? ''];
  if (here && finder) return [{ do: 'url', url: finder + q(here), name: k.site === 'web' ? 'the web' : titled(k.site!) }];
  if ((m = /^(?:go|scroll|jump) to (?:the )?(top|bottom|end)(?: of the page)?$/.exec(s))) { const up = m[1] === 'top'; return [{ do: 'keys', keys: k.mac ? (up ? 'cmd+up' : 'cmd+down') : up ? 'ctrl+home' : 'ctrl+end', say: up ? 'At the top' : 'At the bottom' }]; }
  if ((m = /^(?:open|launch|start|run|go to|show|show me|switch to|bring up|take me to|visit)(?: up)? (?:the |my )?(.+?)(?: app| application| website| site| folder)?$/.exec(s))) {
    const what = m[1]!, folder = what.replace(/ folder$/, '');
    if (folders.has(folder)) return [{ do: 'folder', name: folder }];
    const app = appNamed(what, k.apps); if (app) return [{ do: 'app', name: app }];
    if (/^(?:file manager|file explorer|files|explorer|my files)$/.test(what)) return [{ do: 'folder', name: 'documents' }];
    if (pages[what]) return [{ do: 'url', url: pages[what], name: what }];
    if (sites[what]) return [{ do: 'url', url: sites[what], name: titled(what) }];
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|org|net|in|io|ai|app|co|dev|edu|gov|uk|me|tv|so)(\/\S*)?$/.test(what)) return [{ do: 'url', url: `https://${what}`, name: what }];
    const begun = /^(?:open|launch)\b/.test(s) ? appBegun(what, k.apps) : null; if (begun) return [{ do: 'app', name: begun }];
    return null;
  }
  const which = compared(said); if (which) return [{ do: 'say', text: which }];
  const answer = talk(s.replace(/['’?]/g, '')); if (answer) return [{ do: 'say', text: answer }];
  if ((m = /^(?:find|search|search for|look for|show|show me|where is|where are|any)?\s*(?:the |a |some )?(?:best |nearest |closest |good )*(.+?) (?:near|around|close to) (?:me|here|my place)$/.exec(s))) return [{ do: 'url', url: `https://www.google.com/maps/search/${q(m[1]!)}`, name: 'Maps' }];
  if (/^(?:what(?:s| is|'s|’s) |hows |how is |how's |find me |find |show me |show |check |tell me |get me )?(?:the )?(?:weather|temperature|forecast)(?: (?:in|for|at|today|tomorrow|now|this|on|like)\b.*)?\??$/.test(s)) return [{ do: 'url', url: `https://www.google.com/search?q=${q(said.replace(/^(?:what(?:s| is|'s|’s)|hows|how is|how's|find me|find|show me|show|check|tell me|get me) (?:the )?/i, '').replace(/\?$/, ''))}`, name: 'the weather' }];
  if ((m = /^(?:get |show |show me |give me |find )?(?:the )?(?:directions|route|way) to (.+)$/.exec(s)) || (m = /^(?:navigate|take me) to (.+)$/.exec(s))) return [{ do: 'url', url: `https://www.google.com/maps/dir/?api=1&destination=${q(at(1))}`, name: 'Maps' }];
  if (k.mac && (m = /^(?:close|quit|exit|kill)(?: the| my)? (.+?)(?: app| application| browser)?$/.exec(s))) { const app = appNamed(m[1]!, k.apps); if (app) return [{ do: 'quit', name: app }]; }
  if ((m = /^scroll (up|down)(?: (a bit|a little|a lot|more|again))?$/.exec(s))) return [{ do: 'scroll', dy: (m[1] === 'up' ? -1 : 1) * (/bit|little/.test(m[2] ?? '') ? 5 : /lot/.test(m[2] ?? '') ? 30 : 12) }];
  const c = k.mac ? 'cmd' : 'ctrl', keys: Record<string, [string, string]> = {
    'new tab': [`${c}+t`, 'New tab'], 'open a new tab': [`${c}+t`, 'New tab'], 'close tab': [`${c}+w`, 'Closed the tab'], 'close the tab': [`${c}+w`, 'Closed the tab'], 'close this tab': [`${c}+w`, 'Closed the tab'], 'new window': [`${c}+n`, 'New window'],
    undo: [`${c}+z`, 'Undone'], 'undo that': [`${c}+z`, 'Undone'], redo: [k.mac ? 'cmd+shift+z' : 'ctrl+y', 'Redone'], copy: [`${c}+c`, 'Copied'], 'copy that': [`${c}+c`, 'Copied'], paste: [`${c}+v`, 'Pasted'], 'paste it': [`${c}+v`, 'Pasted'], 'select all': [`${c}+a`, 'Selected everything'],
    save: [`${c}+s`, 'Saved'], 'save it': [`${c}+s`, 'Saved'], 'save this': [`${c}+s`, 'Saved'], refresh: [`${c}+r`, 'Refreshed'], reload: [`${c}+r`, 'Refreshed'], 'reload the page': [`${c}+r`, 'Refreshed'], 'refresh the page': [`${c}+r`, 'Refreshed'], 'go back': [k.mac ? 'cmd+[' : 'alt+left', 'Went back'], 'go forward': [k.mac ? 'cmd+]' : 'alt+right', 'Went forward'], 'zoom in': [`${c}+=`, 'Zoomed in'], 'zoom out': [`${c}+-`, 'Zoomed out'],
    'press enter': ['enter', 'Pressed Return'], 'press return': ['enter', 'Pressed Return'], 'press escape': ['esc', 'Pressed Escape'], 'next tab': ['ctrl+tab', 'Next tab'], 'previous tab': ['ctrl+shift+tab', 'Previous tab'], 'last tab': ['ctrl+shift+tab', 'Previous tab'], 'reopen closed tab': [`${c}+shift+t`, 'Opened it again'], 'reopen the closed tab': [`${c}+shift+t`, 'Opened it again'], 'reopen the last tab': [`${c}+shift+t`, 'Opened it again'],
    'take a screenshot': [k.mac ? 'cmd+shift+3' : 'win+printscreen', k.mac ? 'The screenshot is on your desktop' : 'The screenshot is in Pictures, Screenshots'], 'take screenshot': [k.mac ? 'cmd+shift+3' : 'win+printscreen', k.mac ? 'The screenshot is on your desktop' : 'The screenshot is in Pictures, Screenshots'], screenshot: [k.mac ? 'cmd+shift+3' : 'win+printscreen', k.mac ? 'The screenshot is on your desktop' : 'The screenshot is in Pictures, Screenshots'],
    'save this file': [`${c}+s`, 'Saved'], 'save the file': [`${c}+s`, 'Saved'], 'print this': [`${c}+p`, 'Ready to print'], print: [`${c}+p`, 'Ready to print'],
    ...Object.fromEntries(['mute', 'unmute', 'mute it', 'mute the sound', 'mute the volume', 'turn off the sound'].map((w) => [w, [w === 'unmute' ? 'volumeup' : 'mute', w === 'unmute' ? 'Sound on' : 'Muted']])),
    ...Object.fromEntries(['play', 'pause', 'pause it', 'resume', 'play it', 'pause the music', 'play the music', 'pause the song', 'pause the video', 'play the video', 'resume the music', 'stop the music', 'stop the song'].map((w) => [w, ['playpause', /^(pause|stop)/.test(s) ? 'Paused' : 'Playing']])),
    ...Object.fromEntries(['next song', 'next track', 'skip this song', 'skip the song', 'play the next song', 'next video'].map((w) => [w, ['nexttrack', 'Next']])), ...Object.fromEntries(['previous song', 'previous track', 'last song', 'play the previous song'].map((w) => [w, ['prevtrack', 'Previous']])),
    ...Object.fromEntries(['lock my mac', 'lock the screen', 'lock screen', 'lock my screen', 'lock my computer', 'lock my laptop', 'lock the computer', 'lock my pc'].map((w) => [w, [k.mac ? 'ctrl+cmd+q' : 'lock', 'Locked']])),
  };
  if (keys[s]) return [{ do: 'keys', keys: keys[s][0], say: keys[s][1] }];
  // Louder, quieter, brighter: a few taps each, more for "a lot".
  const level = /^(?:turn (?:up|down)|(?:increase|raise|decrease|lower|reduce)) (?:the |my )?(volume|sound|brightness)( a lot)?$|^(volume|sound|brightness) (?:up|down)( a lot)?$|^turn (?:the |my )?(volume|sound|brightness) (?:up|down)( a lot)?$|^(?:make it |a (?:bit|little) )?(?:louder|quieter|brighter|dimmer)$/.exec(s);
  if (level) { const light = /bright|dimm/.test(s), up = /\bup\b|increase|raise|louder|brighter/.test(s); if (!light || k.mac) return Array.from({ length: /a lot/.test(s) ? 6 : light ? 3 : 2 }, () => ({ do: 'keys', keys: light ? (up ? 'brightnessup' : 'brightnessdown') : up ? 'volumeup' : 'volumedown', say: light ? (up ? 'Brighter' : 'Dimmer') : up ? 'Louder' : 'Quieter' }) as const); }
  if ((m = /^(?:what is|whats|what's|calculate|work out|compute|how much is|solve)?\s*(.+?)\??$/.exec(s))) { const v = sum(m[1]!); if (v !== null) return [{ do: 'say', text: `${m[1]!.trim()} = ${v.toLocaleString('en-US', { maximumFractionDigits: 10 })}` }]; }
  return null;
}

/** All of what was asked as quick steps, or null when any part of it needs thought. No part is ever left out. */
export function instant(words: string, k: Known): Quick[] | null {
  const text = words.trim();
  if (!text || text.length > 160 || /\n/.test(text)) return null;
  // "Search for the most viewed song and play it" has to compare the results first.
  if (mostViewed(text, k.site ?? null) !== null) return null;
  const whole = one(text, k); if (whole) return whole;
  const m = /^(.*?\S)(?:,? and then | then |,? and |, |[.;] )(.+)$/i.exec(text); if (!m) return null;
  const first = one(m[1]!, k); if (!first) return null;
  // "Open calculator and work out 48 times 17": the sum also goes into the app they asked for.
  const work = /^(?:please )?(?:calculate|work out|compute|do|solve|type)?\s*(.+?)[.!]?$/i.exec(m[2]!.trim()), opened = first[0]!, v = work ? sum(work[1]!) : null;
  if (v !== null && opened.do === 'app' && /calculator/i.test(opened.name)) return [...first, { do: 'keys', keys: 'esc', say: '' }, { do: 'type', text: toKeys(work![1]!), enter: true }, { do: 'say', text: `${work![1]!.trim()} = ${v.toLocaleString('en-US', { maximumFractionDigits: 10 })}` }];
  // "Open WhatsApp and Photoshop"
  const also = one(`open ${m[2]!}`, k); if (also && /^(?:please |can you |could you |hey asku |asku )*(?:open|launch|start)\b/i.test(m[1]!) && !/^(?:open|go|search|play|type|write|send|make|create|find|close|show)\b/i.test(m[2]!)) return [...first, ...also];
  // "Open Brave and search for YouTube and search for songs": each search goes to what the part before it opened.
  const last = first.at(-1)!, home = last.do === 'url' ? starts[last.url] : undefined, site: Site | null = last.do === 'app' ? (browsers.test(last.name) ? 'web' : null) : last.do === 'url' ? home ?? null : k.site ?? null;
  // "Search for a film and play it": "it" is what the search finds, not the player's own key.
  if (last.do === 'url' && /[?&](?:search_query|q|k|_nkw)=/.test(last.url) && /^(?:(?:play|open|watch|start|put on) (?:it|that|this)|(?:put|turn) (?:it|that) on|(?:keep|make|put) (?:it|that) .*full)\b/i.test(m[2]!)) return null;
  const rest = instant(m[2]!, { ...k, site, app: last.do === 'app' ? last.name : k.app }); if (!rest) return null;
  const next = rest[0]!, same = home && next.do === 'url' && next.name === (last as { name: string }).name && next.url !== (last as { url: string }).url;
  return [...(same ? first.slice(0, -1) : first), ...rest];
}
/** Front pages that a search on the same site takes the place of. */
const starts: Record<string, Site> = { 'https://www.youtube.com': 'youtube', 'https://www.google.com': 'web', 'https://www.amazon.com': 'amazon', 'https://www.wikipedia.org': 'wikipedia', 'https://www.reddit.com': 'reddit', 'https://www.linkedin.com': 'linkedin', 'https://www.netflix.com': 'netflix' };
const toKeys = (t: string) => t.toLowerCase().replace(/,(?=\d{3})/g, '').replace(/\b(multiplied by|times|into|x)\b|×/g, '*').replace(/\b(divided by|over)\b|÷/g, '/').replace(/\bplus\b/g, '+').replace(/\bminus\b/g, '-').replace(/ ?(%|percent) of/g, '%*').replace(/\s+/g, '');

/** "Open Blender": an app that is not on the list of known ones may still be somewhere on this computer. */
export function maybeApp(words: string): { name: string; sure: boolean } | null {
  const m = /^(?:(?:please|can you|could you|now|just|hey asku|asku)[, ]+)*(?:open|launch|start|run)(?: up)? (?:the |my )?(.{2,40}?)( app| application| program| software)?(?:,? (?:please|for me|now))*[.!?]*$/i.exec(words.trim()); if (!m) return null;
  const name = m[1]!.trim(); if (twoThings(words) || name.split(/\s+/).length > (m[2] ? 5 : 3)) return null;
  // "Open the app" or "open box" would otherwise open the App Store or Dropbox.
  if (!m[2] && ordinary.has(name.toLowerCase())) return null;
  if (/\b(?:it|this|that|these|those|them|one|first|second|third|last|next|new|tab|tabs|window|file|folder|document|link|page|website|site|video|song|email|mail from|message|chat|channel|settings?|results?|again|playing|recording|timer|over|and|in|on|with|from|to|for|of|a|an|another)\b/i.test(name)) return null;
  return { name, sure: !!m[2] };
}
