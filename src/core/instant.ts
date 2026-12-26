import { toThePoint } from './speech.ts';
import { distance, repaired, takenBack } from './words.ts';
import { compared } from './units.ts';
import { mailSearch, mailUrl } from './mail.ts';
import { windowWish, type How } from './windows.ts';
import { bare, everyday } from './everyday.ts';
import { asked, exchange, facts, numerals } from './facts.ts';
import { fileWish, type FileWish } from './files.ts';
import { browsers, mostViewed, query, searchHere, twoThings, type Site } from './sites.ts';

/**
 * Commands that need no model at all. "Open Photoshop" has one meaning, so Asku does it the moment he hears it.
 * Anything that is not clearly one of these goes to the model: a wrong quick guess is worse than a second of thinking.
 */
export type Quick =
  | { do: 'app'; name: string } | { do: 'folder'; name: string } | { do: 'url'; url: string; name: string }
  | { do: 'keys'; keys: string; say: string; /** A letter the page itself listens to: only while YouTube is in front and no text box has the keyboard. */ page?: boolean } | { do: 'scroll'; dy: number } | { do: 'type'; text: string; enter: boolean } | { do: 'say'; text: string } | { do: 'settings' } | { do: 'quit'; name: string } | { do: 'window'; how: How; app: string | null; video: boolean } | ({ do: 'file' } & FileWish);
export interface Known { /** The clock, for tests. */ now?: Date; apps: string[]; mac: boolean; site?: Site | null; /** The app in front, once somebody looked. */ app?: string }

const sites: Record<string, string> = {
  youtube: 'https://www.youtube.com', gmail: 'https://mail.google.com', google: 'https://www.google.com', facebook: 'https://www.facebook.com', instagram: 'https://www.instagram.com', twitter: 'https://x.com', x: 'https://x.com', reddit: 'https://www.reddit.com',
  linkedin: 'https://www.linkedin.com', whatsapp: 'https://web.whatsapp.com', 'whatsapp web': 'https://web.whatsapp.com', amazon: 'https://www.amazon.com', netflix: 'https://www.netflix.com', github: 'https://github.com', chatgpt: 'https://chatgpt.com', claude: 'https://claude.ai', wikipedia: 'https://www.wikipedia.org',
  'google maps': 'https://maps.google.com', maps: 'https://maps.google.com', 'google drive': 'https://drive.google.com', drive: 'https://drive.google.com', 'google docs': 'https://docs.google.com', 'google sheets': 'https://sheets.google.com', 'google calendar': 'https://calendar.google.com', 'google photos': 'https://photos.google.com', spotify: 'https://open.spotify.com', figma: 'https://www.figma.com', canva: 'https://www.canva.com', notion: 'https://www.notion.so', rentuku: 'https://www.rentuku.com',
  'yahoo mail': 'https://mail.yahoo.com', yahoo: 'https://www.yahoo.com', bing: 'https://www.bing.com', 'google classroom': 'https://classroom.google.com', 'google slides': 'https://slides.google.com', 'google forms': 'https://forms.google.com', gemini: 'https://gemini.google.com', perplexity: 'https://www.perplexity.ai', 'stack overflow': 'https://stackoverflow.com', quora: 'https://www.quora.com', pinterest: 'https://www.pinterest.com', twitch: 'https://www.twitch.tv', tiktok: 'https://www.tiktok.com',
  flipkart: 'https://www.flipkart.com', myntra: 'https://www.myntra.com', ebay: 'https://www.ebay.com', walmart: 'https://www.walmart.com', 'best buy': 'https://www.bestbuy.com', bestbuy: 'https://www.bestbuy.com', target: 'https://www.target.com', costco: 'https://www.costco.com', nike: 'https://www.nike.com', adidas: 'https://www.adidas.com', 'home depot': 'https://www.homedepot.com', wayfair: 'https://www.wayfair.com', newegg: 'https://www.newegg.com', sephora: 'https://www.sephora.com', ajio: 'https://www.ajio.com', meesho: 'https://www.meesho.com', nykaa: 'https://www.nykaa.com', croma: 'https://www.croma.com', etsy: 'https://www.etsy.com', ikea: 'https://www.ikea.com', zomato: 'https://www.zomato.com', swiggy: 'https://www.swiggy.com', airbnb: 'https://www.airbnb.com', makemytrip: 'https://www.makemytrip.com', irctc: 'https://www.irctc.co.in', hotstar: 'https://www.hotstar.com', 'prime video': 'https://www.primevideo.com', hulu: 'https://www.hulu.com', 'disney plus': 'https://www.disneyplus.com',
  cricbuzz: 'https://www.cricbuzz.com', espn: 'https://www.espn.com', bbc: 'https://www.bbc.com', cnn: 'https://www.cnn.com', imdb: 'https://www.imdb.com', 'khan academy': 'https://www.khanacademy.org', coursera: 'https://www.coursera.org', duolingo: 'https://www.duolingo.com', naukri: 'https://www.naukri.com',
};
const folders = new Set(['downloads', 'documents', 'desktop', 'pictures', 'music', 'videos', 'movies']);
const nicknames: Record<string, string> = { 'claude code': 'claude', chrome: 'google chrome', brave: 'brave browser', edge: 'microsoft edge', word: 'microsoft word', excel: 'microsoft excel', powerpoint: 'microsoft powerpoint', outlook: 'microsoft outlook', teams: 'microsoft teams', 'vs code': 'visual studio code', vscode: 'visual studio code', settings: 'system settings', 'system preferences': 'system settings', 'file explorer': 'file explorer', premiere: 'adobe premiere pro', 'after effects': 'adobe after effects', photoshop: 'adobe photoshop', illustrator: 'adobe illustrator' };
const makers = /^(?:adobe|microsoft|google|apple|mozilla) /;
const plain = (s: string) => s.toLowerCase().replace(/[“”"'’]/g, '').replace(/\.app$/, '').replace(/ (19|20)\d\d$/, '').replace(/\s+/g, ' ').trim();

/** The one app these words name. Two that fit equally well is a question for the model, not a guess. */
function appNamed(words: string, apps: string[]): string | null {
  const want = plain(words), full = nicknames[want] ?? want;
  if (!want) return null;
  const exact = apps.filter((a) => plain(a) === want || plain(a) === full);
  if (exact.length) return exact[0]!;
  // Office on Windows is listed as "Word" and "Excel", and people still say "Microsoft Word".
  if (/^microsoft \S/.test(want)) { const short = apps.filter((a) => plain(a) === want.slice(10)); if (short.length === 1) return short[0]!; }
  const cut = want.length > 2 ? Object.keys({ ...nicknames, safari: '', whatsapp: '', firefox: '' }) .filter((n) => n !== want && (n.startsWith(want) && n.length - want.length < 3 || want.length > 4 && distance(n, want) < 2)) : [];
  if (cut.length === 1) { const name = nicknames[cut[0]!] || cut[0]!, it = apps.find((a) => plain(a) === name || plain(a).startsWith(`${name} `)); if (it) return it; }
  if (want.length < 4 || want === 'google') return null;
  const near = apps.filter((a) => plain(a).startsWith(`${full} `) || plain(a).endsWith(` ${full}`));
  return near.length === 1 ? near[0]! : null;
}

/**
 * Whether the app in front is the one that was asked for. Windows shows a running app by the description of its program
 * and lists it under the name of its shortcut, so Word is "Word" on one list and "Microsoft Word" on the other.
 */
export function sameApp(shown: string, asked: string): boolean {
  const a = plain(shown).replace(makers, ''), b = plain(asked).replace(makers, ''); if (!a || !b) return false;
  const within = (whole: string, part: string) => ` ${whole} `.includes(` ${part} `);
  return a === b || within(a, b) || within(b, a);
}
/** Site names the way dictation writes them. */
const heardSite: Record<string, string> = { 'chat gpt': 'chatgpt', 'chat gbt': 'chatgpt', 'chat gpd': 'chatgpt', 'git hub': 'github', 'linked in': 'linkedin', 'insta gram': 'instagram', 'face book': 'facebook', 'net flix': 'netflix', 'you tube': 'youtube', 'flip kart': 'flipkart', stackoverflow: 'stack overflow', 'disney +': 'disney plus', 'amazon prime video': 'prime video' };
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
const pages: Record<string, string> = { 'facebook marketplace': 'https://www.facebook.com/marketplace', 'linkedin jobs': 'https://www.linkedin.com/jobs', 'youtube shorts': 'https://www.youtube.com/shorts', 'youtube history': 'https://www.youtube.com/feed/history', 'youtube studio': 'https://studio.youtube.com', 'instagram messages': 'https://www.instagram.com/direct/inbox', 'instagram reels': 'https://www.instagram.com/reels', 'amazon orders': 'https://www.amazon.com/gp/css/order-history', 'google translate': 'https://translate.google.com', 'google news': 'https://news.google.com', 'google flights': 'https://www.google.com/travel/flights', 'google meet': 'https://meet.google.com', 'google keep': 'https://keep.google.com', 'youtube subscriptions': 'https://www.youtube.com/feed/subscriptions', 'youtube watch later': 'https://www.youtube.com/playlist?list=WL' };
const fresh: Record<string, [string, string]> = { doc: ['https://docs.new', 'a new document'], docs: ['https://docs.new', 'a new document'], document: ['https://docs.new', 'a new document'], sheet: ['https://sheets.new', 'a new sheet'], sheets: ['https://sheets.new', 'a new sheet'], spreadsheet: ['https://sheets.new', 'a new sheet'], slides: ['https://slides.new', 'new slides'], slide: ['https://slides.new', 'new slides'], form: ['https://forms.new', 'a new form'], meet: ['https://meet.new', 'a new meeting'] };
const titled = (w: string) => ({ youtube: 'YouTube', linkedin: 'LinkedIn', github: 'GitHub', ebay: 'eBay', bestbuy: 'Best Buy', 'best buy': 'Best Buy', 'home depot': 'Home Depot', 'amazon.in': 'Amazon India', 'google maps': 'Google Maps', maps: 'Google Maps', 'google images': 'Google Images' } as Record<string, string>)[w] ?? w[0]!.toUpperCase() + w.slice(1);
/** Pages of the computer's own settings: what people call them, on a Mac, on Windows. */
const panes: Record<string, [string, string, string]> = {
  bluetooth: ['Bluetooth', 'com.apple.BluetoothSettings', 'bluetooth'], wifi: ['Wi-Fi', 'com.apple.wifi-settings-extension', 'network-wifi'], network: ['Network', 'com.apple.Network-Settings.extension', 'network'], sound: ['Sound', 'com.apple.Sound-Settings.extension', 'sound'],
  display: ['Display', 'com.apple.Displays-Settings.extension', 'display'], battery: ['Battery', 'com.apple.Battery-Settings.extension', 'powersleep'], notifications: ['Notifications', 'com.apple.Notifications-Settings.extension', 'notifications'], keyboard: ['Keyboard', 'com.apple.Keyboard-Settings.extension', 'typing'],
  wallpaper: ['Wallpaper', 'com.apple.Wallpaper-Settings.extension', 'personalization-background'], appearance: ['Appearance', 'com.apple.Appearance-Settings.extension', 'colors'], storage: ['Storage', 'com.apple.settings.Storage', 'storagesense'], updates: ['Update', 'com.apple.Software-Update-Settings.extension', 'windowsupdate'],
  home: ['Settings', '', ''], mouse: ['Mouse', 'com.apple.Mouse-Settings.extension', 'mousetouchpad'], trackpad: ['Trackpad', 'com.apple.Trackpad-Settings.extension', 'devices-touchpad'], printers: ['Printer', 'com.apple.Print-Scan-Settings.extension', 'printers'], focus: ['Focus', 'com.apple.Focus-Settings.extension', 'quiethours'], date: ['Date and time', 'com.apple.Date-Time-Settings.extension', 'dateandtime'], language: ['Language', 'com.apple.Localization-Settings.extension', 'regionlanguage'],
  accessibility: ['Accessibility', 'com.apple.Accessibility-Settings.extension', 'easeofaccess'], privacy: ['Privacy', 'com.apple.settings.PrivacySecurity.extension', 'privacy'],
};
const paneNames: Record<string, string> = { 'blue tooth': 'bluetooth', 'wi-fi': 'wifi', 'wi fi': 'wifi', wireless: 'wifi', internet: 'network', audio: 'sound', volume: 'sound', screen: 'display', displays: 'display', monitor: 'display', power: 'battery', notification: 'notifications', background: 'wallpaper', theme: 'appearance', 'dark mode': 'appearance', update: 'updates', 'software update': 'updates', 'windows update': 'updates', 'privacy and security': 'privacy', security: 'privacy', touchpad: 'trackpad', printer: 'printers', 'do not disturb': 'focus', 'date and time': 'date', time: 'date', 'time zone': 'date' };
export const settingsPage = (page: string, mac: boolean): string => mac ? `x-apple.systempreferences:${panes[page]![1]}` : `ms-settings:${panes[page]![2]}`;
/** Where a site puts its own search. */
const finders: Record<string, string> = { amazon: 'https://www.amazon.com/s?k=', 'amazon.in': 'https://www.amazon.in/s?k=', flipkart: 'https://www.flipkart.com/search?q=', ebay: 'https://www.ebay.com/sch/i.html?_nkw=', walmart: 'https://www.walmart.com/search?q=', google: 'https://www.google.com/search?q=', bing: 'https://www.bing.com/search?q=', wikipedia: 'https://en.wikipedia.org/w/index.php?search=', reddit: 'https://www.reddit.com/search/?q=', github: 'https://github.com/search?q=', netflix: 'https://www.netflix.com/search?q=', spotify: 'https://open.spotify.com/search/', linkedin: 'https://www.linkedin.com/search/results/all/?keywords=', 'google maps': 'https://www.google.com/maps/search/', maps: 'https://www.google.com/maps/search/', 'google images': 'https://www.google.com/search?tbm=isch&q=', instagram: 'https://www.instagram.com/explore/search/keyword/?q=', x: 'https://x.com/search?q=', twitter: 'https://x.com/search?q=', etsy: 'https://www.etsy.com/search?q=', bestbuy: 'https://www.bestbuy.com/site/searchpage.jsp?st=', target: 'https://www.target.com/s?searchTerm=' };
const number = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 2 });
function talk(s: string, now: Date): string | null {
  if (/^(?:thanks|thank you|thankyou|thx|ty|great|nice|good job|well done|perfect|awesome)(?: (?:so much|a lot|very much|asku|buddy|man|bro))*$/.test(s)) return 'You’re welcome.';
  if (/^(?:hi|hello|hey|hey there|hi there|good (?:morning|afternoon|evening))(?: asku)?$/.test(s)) return 'Hi! What shall we do?';
  if (/^(?:how are you|how are you doing|how is it going|hows it going|whats up)(?: asku)?(?: today)?$/.test(s)) return 'I’m good, thanks. What shall we do?';
  if (/^(?:help me|help|i need (?:some |your )?help|what do you do|what (?:all )?can you do|what can i (?:ask|say)(?: you)?)(?: asku)?$/.test(s)) return '**Of course. Tell me what you want done.** I can open apps, search, fill forms, write emails, design a poster, or show you how something works.';
  if (/^(?:hear me|are you there|you there|are you listening|do you hear me)(?: asku)?$/.test(s)) return 'Yes, I hear you.';
  if (/^(?:what(?:s| is) the (?:current |exact |local )?time|what time (?:is it|it is|is it here)|(?:the )?(?:current |exact )?time|tell me the time|whats the time|(?:do you )?have the time|what is the time|time (?:is it|it is))(?: now| right now| please| here| exactly| currently| at the moment| today)*$/.test(s)) return `It’s ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}.`;
  if (/^(?:(?:what|which)(?:s| is)? (?:the |todays )?(?:date|day)(?: is it| it is| is today| today is| is this| are we)?|what(?:s| is) today|(?:the |todays )(?:date|day)|(?:date|day) today|today is (?:what|which) (?:date|day)|(?:the |todays )?(?:date and day|day and date)|what(?:s| is) (?:the |todays )?(?:date and day|day and date))(?: today| now| right now| please| here)*$/.test(s)) return `It’s ${now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}.`;
  if (/^(?:what(?:s| is) )?(?:the )?(?:(?:current |exact )?time and (?:the )?(?:date|day)|(?:date|day) and (?:the )?(?:current )?time)(?: today| now| right now| please)*$/.test(s)) return `It’s ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} on ${now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}.`;
  const span = /^(?:what|which) (month|year) (?:is it|is this|is it now|are we in|is going on)(?: now| right now)?$|^what(?:s| is) the (?:current )?(month|year)(?: now| right now)?$/.exec(s);
  if (span) return (span[1] ?? span[2]) === 'year' ? `It’s ${now.getFullYear()}.` : `It’s ${now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}.`;
  // "18% gst on 4500", "20% off 80", "15 percent tip on 64"
  const p = /^(?:calculate |what is |whats |add )?(\d+(?:\.\d+)?) ?(?:%|percent) (gst|tax|vat|tip|discount|off|interest)? ?(?:on|of|off|for|from)? ?(?:rs\.? ?|[$₹€£])?([\d,]+(?:\.\d+)?)$/.exec(s);
  if (p?.[2]) { const rate = Number(p[1]), base = Number(p[3]!.replace(/,/g, '')), part = base * rate / 100, less = /off|discount/.test(p[2]); return `${number(rate)}% of ${number(base)} is ${number(part)}. ${less ? 'You pay' : 'Together that is'} **${number(less ? base - part : base + part)}**.`; }
  return null;
}
const web = (what: string, name: string): Quick[] => [{ do: 'url', url: `https://www.google.com/search?q=${q(what)}`, name }];
/** The request without what people say around it, letters kept as they were: "um can I open the open chrome real quick". */
export function polite(text: string): string {
  const front = /^(?:(?:hey|hi|ok|okay|alright|so|yeah|basically|like|um+|uh+|hmm+|and|then|also|now|well|please|kindly|actually|just|quickly|maybe|asku)[, ]+|(?:no[, ]+)?i said |(?:can|could|will|would) (?:you|u|i|we) |i (?:want|need|would like)(?: you)? to |i (?:wanna|gotta) |i['’]?d like(?: you)? to |go ahead and |let['’]?s |let me )/i, end = /[, ]+(?:please|for me|real quick|quickly|right away|asap|thanks|thank you|if you can|yaar|bro|mate|yeah)[.!?]*$/i;
  // "Can I open an account without a card" is a real question.
  if (/^(?:can|could|will|would) (?:i|we)\b/i.test(text.trim()) && /\b(?:without|legally|if|or|when|while|offline|still|safely|ever)\b/i.test(text)) return text;
  let s = text.trim().replace(/[, ]+(?:um+|uh+|you know)(?=[, ])/gi, '');
  for (let was = ''; was !== s; ) { was = s; s = s.replace(front, '').replace(end, ''); }
  // A false start, "open the open Chrome", and an end that was cut off, "open YouTube and keep".
  return s.replace(/^(open|play|search|close|show|go to)(?: the| my| up)?,? (?=\1\b)/i, '').replace(/ (?:and then|and|then)(?: (?:then|also|keep|put|just))*[.!?]*$/i, '').trim();
}
function one(raw: string, k: Known): Quick[] | null {
  const office = blank(raw, k); if (office) return office;
  if (/\bexcel\b/i.test(k.app ?? '') && /^(?:(?:please|can you|could you|now|and|then) )*(?:make|create|start|open|begin)(?: me)? (?:an? )?(?:(?:new|blank|empty) )+(?:workbook|spreadsheet|excel(?: file| sheet)?|file|book)[.!]?$/i.test(raw.trim())) return [{ do: 'keys', keys: k.mac ? 'cmd+n' : 'ctrl+n', say: newBook }];
  // In Excel these keys take cells away, and "make it bigger" in a page or a picture is about what is chosen there.
  if (/\bexcel\b/i.test(k.app ?? '') && /^(?:please )?zoom (?:in|out)\b/i.test(raw.trim()) || /\b(?:excel|word|powerpoint|photoshop|illustrator|figma|canva|pages|keynote|numbers|textedit|notes)\b/i.test(k.app ?? '') && /^(?:(?:please|can you|could you|now) )*make (?:it|this|that) (?:a (?:bit|little) )?(?:bigger|larger|big|large)\b/i.test(raw.trim())) return null;
  const said = raw.trim().replace(/[.!…]+$/, '').replace(/^(hey |hi |ok |okay )?(asku|also|then|and)[, ]+/i, '').replace(/^(please |can you |could you |will you |would you |i want you to |i want to |just )+/i, '').replace(/[, ]+(please|now|for me|quickly|asap)+$/i, '').replace(/^search up (?!(?:to|on|in|for|the web|online)\b)(?=\S)/i, 'search for ').trim(), s = said.toLowerCase();
  let m: RegExpExecArray | null;
  if (/^(?:(?:open|show|go to|where (?:is|are)|wheres|where's|so where is) )?(?:the |your |my )?(?:asku(?:'?s)?(?: pilot)?(?:'?s)? (?:own )?(?:settings|preferences)|settings (?:for|of) asku(?: pilot)?|settings icon)\??$/.exec(s) || /^(?:open|show|show me|go to|bring up|pull up) your (?:own )?(?:settings|preferences)(?: page| window)?$/.test(s)) return [{ do: 'settings' }];
  const set = /^(?:open |go to |show me |show |take me to )?(?:the |my )?(.+?) settings?(?: page)?$/.exec(s) ?? /^(?:open|go to|show|show me) (?:the |my )?settings (?:for|of) (?:the |my )?(.+)$/.exec(s), pane = set && (paneNames[set[1]!] ?? set[1]!);
  if (pane && pane !== 'home' && Object.hasOwn(panes, pane)) return [{ do: 'url', url: `settings:${pane}`, name: `${panes[pane]![0]} settings` }];
  // "Open Bluetooth", "go to Wi-Fi in settings", "open settings and go to Bluetooth": the same pages.
  const inSet = /^(?:open|go to|show|show me|take me to) (?:the |my )?(.+?)(?: page| section| pane| menu)? (?:in|on|from|under|inside) (?:the |my )?(?:system |computer |mac |windows )?(?:settings|preferences)$/.exec(s) ?? /^(?:open|go to|show) (?:the |my )?(?:system |computer )?settings(?:,? and(?: then)?|,? then|,) (?:go to|open|show|show me|click(?: on)?|select|choose|take me to)(?: the| my)? (.+?)(?: page| section| pane| menu| settings?)?$/.exec(s) ?? /^(?:open|go to|show|show me|take me to) (?:the |my )?(bluetooth|blue tooth|wi-?fi|wi fi)(?: page| menu| preferences)?$/.exec(s), named = inSet && (paneNames[inSet[1]!] ?? inSet[1]!);
  if (named && named !== 'home' && Object.hasOwn(panes, named)) return [{ do: 'url', url: `settings:${named}`, name: `${panes[named]![0]} settings` }];
  const at = (n: number) => said.slice(said.toLowerCase().indexOf(m![n]!), said.toLowerCase().indexOf(m![n]!) + m![n]!.length).trim();
  if ((m = /^(?:open|show|show me|go to|take me to) (?:the |my )?(.+?)(?: folder)? in (?:the )?(?:finder|file explorer|explorer|files)$/.exec(s)) && folders.has(m[1]!)) return [{ do: 'folder', name: m[1]! }];
  if ((m = /^(?:open|use|with|on) (?:the |my )?calculator(?: app)?,?(?: to| and| for)?(?: (?:work out|calculate|find out|find|do|get|solve|compute|type|tell me))? (?:what(?:'s| is) )?(.+?)\??$/.exec(s))) {
    const app = appNamed('calculator', k.apps), is = sum(m[1]!); if (app && is !== null) return [{ do: 'app', name: app }, { do: 'keys', keys: 'esc', say: '' }, { do: 'type', text: plainSum(m[1]!), enter: true }, { do: 'say', text: `${m[1]!.trim()} = ${Number(is.toPrecision(12)).toLocaleString('en-US', { maximumFractionDigits: 8 })}` }];
  }
  if (k.mac && (m = /^(?:(?:open|go to|use) (?:the )?maps and (?:then )?(?:search for|search|look for|look up|find|show me|show)|(?:search|look in|look on) maps for) (.+)$/.exec(s)) && !twoThings(m[1]!) && appNamed('maps', k.apps)) return [{ do: 'url', url: `maps://?q=${qs(at(1))}`, name: 'Maps' }];
  if (k.mac && (m = /^(?:open|go to) (?:the |my )?calendar and (?:then )?(?:go to|show me|show|open|move to) (?:the )?(next|previous|last) (day|week|month|year)$/.exec(s))) {
    const app = appNamed('calendar', k.apps), kind = m[2]!; if (app) return [{ do: 'app', name: app }, { do: 'keys', keys: 'cmd+t', say: '' }, { do: 'keys', keys: `cmd+${['day', 'week', 'month', 'year'].indexOf(kind) + 1}`, say: '' }, { do: 'keys', keys: m[1] === 'next' ? 'cmd+right' : 'cmd+left', say: `Calendar shows the ${m[1]} ${kind}.` }];
  }
  // The files, the pages for something new, and the few settings that are a page and not a switch.
  const file = fileWish(said); if (file) return [{ do: 'file', ...file }];
  if ((m = /^(?:open|create|make|start|new)(?: me)? (?:a )?(?:new |blank |fresh )*google (docs?|document|sheets?|spreadsheet|slides?|form|meet)(?: presentation| document| meeting| file)?$/.exec(s)) && /^(?:create|make|start|new)|\b(?:new|blank|fresh)\b/.test(s)) return [{ do: 'url', url: fresh[m[1]!]![0], name: fresh[m[1]!]![1] }];
  // "Open Google Sheets and start a new sheet", "go to Google Docs and make a new document"
  if ((m = /^(?:(?:open|go to|launch|start) )?(?:the )?google (docs?|sheets?|slides?|forms?|meet)(?: and| then| and then) (?:make|create|start|open|begin)(?: me)? (?:a |an )?(?:(?:new|blank|empty|fresh) )+(?:one|sheet|spreadsheet|document|doc|file|page|presentation|slides?|form|meeting)$/.exec(s))) { const it = fresh[m[1]!.replace(/^form$|^forms$/, 'form')]!; return [{ do: 'url', url: it[0], name: it[1] }]; }
  if (/^(?:compose|start|create|open|write) (?:a )?(?:new |blank )(?:e-?mail|mail)$/.test(s)) return [{ do: 'url', url: 'https://mail.google.com/mail/?view=cm&fs=1', name: 'a new email in Gmail' }];
  if (/^(?:change|set) (?:the |my )?(?:desktop )?(?:wallpaper|desktop background|desktop picture)$/.test(s)) return [{ do: 'url', url: 'settings:wallpaper', name: 'Wallpaper settings' }];
  if (/^check for (?:(?:any|new|mac|macos|windows|software|system) )*updates?$/.test(s)) return [{ do: 'url', url: 'settings:updates', name: 'Update settings' }];
  if (k.site === 'youtube' && (m = /^(?:open|show|show me|go to|take me to) my (subscriptions|history|watch later|watch history)$/.exec(s))) return [{ do: 'url', url: pages[`youtube ${m[1]!.replace('watch history', 'history')}`]!, name: `your ${m[1]}` }];
  const mail = mailSearch(said, k.now ?? new Date()); if (mail) return [{ do: 'url', url: mailUrl(mail), name: 'Gmail' }];
  // The camera on a Mac is Photo Booth, and nobody calls it that.
  const wish = windowWish(raw, (n) => appNamed(n, k.apps) ?? (k.mac && /^(?:the |my )?(?:camera|webcam)$/i.test(n.trim()) ? appNamed('photo booth', k.apps) : null)); if (wish) return wish.map((w) => ({ do: 'window', ...w }));
  // One whole command, however politely said ("do one thing, close the tab"). Before "open", which would take "open another tab" for the name of an app.
  const daily = everyday(raw, k); if (daily) return daily;
  // Two requests in one: instant() takes them apart, and what it cannot take apart is for the model.
  if (twoThings(s.replace(/^(?:open|go to) (?:the )?[\w. ]+? and (?:then )?(?=(?:search|look|find)\b)/, ''))) return null;
  if ((m = /^search (?:on )?(google|spotify|linkedin|netflix|google maps|instagram|bing) for (.+)$/.exec(s))) return [{ do: 'url', url: finders[m[1]!] + qs(at(2)), name: m[1] === 'google' ? 'the web' : titled(m[1]!) }];
  if ((m = /^(?:show me|show|find|find me|get me|search for) (?:some |a few )?(?:pictures?|images?|photos?|pics?) of (.+)$/.exec(s)) && !/\b(?:my|me|us|our|this|that|it|him|her|them)\b/.test(m[1]!) && !/ (?:in|on|from) \S+$/.test(m[1]!) && !twoThings(m[1]!)) return [{ do: 'url', url: finders['google images']! + qs(at(1)), name: 'Google Images' }];
  if ((m = /^(?:show me |show |get me |what(?:'s|s| is) |give me |tell me )?(?:the )?(?:(?:latest|top|today'?s?|todays|recent|breaking) )*(?:news|headlines)(?: (?:today|right now|now))?(?: (?:about|on) (.+?))?(?: (?:today|right now|now))?$/.exec(s)) && !/^(?:it|this|that|these|my|the (?:page|screen)|screen|youtube|hold)\b/.test(m[1] ?? '') || /^what(?:'s|s| is) (?:in|on) the news(?: today| right now| now)?$/.test(s)) return [{ do: 'url', url: m?.[1] ? `https://news.google.com/search?q=${qs(at(1))}` : 'https://news.google.com', name: 'the news' }];
  if (/^(?:what(?:'s|s| is) |show me |check |tell me )?(?:the )?(?:(?:live )?(?:cricket|football|nba|nfl|ipl|match) score(?:s|card)?|(?:live )?score of (?:the )?[a-z ]{2,40}(?:match|game)|(?:gold|silver|petrol|diesel|gas|bitcoin|crude oil) (?:price|rate)|[a-z&. ]{2,30} (?:stock|share) price)(?: today| now| right now)?\??$/.test(s)) return web(said.replace(/^(?:what(?:'s|s| is|’s)|show me|check|tell me) (?:the )?/i, '').replace(/\?$/, ''), 'the web');
  if ((m = /^(?:search|look|find) (?:on )?(?:youtube|you tube) for (.+)$/.exec(s)) || (m = /^(?:search )?you ?tube (how to .+)$/.exec(s)) || (m = /^you ?tube search (?:for )?(.+)$/.exec(s)) || (m = /^(?:search for|search|look for|find) (?!.*\bchannel\b)(.+?) (?:on|in) (?:youtube|you tube)$/.exec(s))) return [{ do: 'url', url: `https://www.youtube.com/results?search_query=${qs(at(1))}`, name: 'YouTube' }];
  if ((m = /^(?:search for|search|look for|find|show me|look up) (.+?) (?:on|in|from) (amazon(?:\.in| india)?|flipkart|ebay|walmart|google|bing|wikipedia|reddit|github|netflix|spotify|linkedin|google maps|maps|google images|instagram|x|twitter|etsy|best ?buy|target)$/.exec(s)) || (m = /^(?:search|look on) (amazon(?:\.in| india)?|flipkart|ebay|walmart|wikipedia|reddit|github|spotify|linkedin|etsy|best ?buy|target) for (.+)$/.exec(s))) {
    const first = m[1]!.replace('best buy', 'bestbuy') in finders || /^amazon/.test(m[1]!), where = (first && !(m[2]! in finders) ? m[1]! : m[2]!).replace('best buy', 'bestbuy').replace('amazon india', 'amazon.in'), what = first && !(m[2]! in finders) ? at(2) : at(1);
    if (/^(?:it|this|that|them|these|those|one|something)$/i.test(what)) return null;
    if (finders[where]) return [{ do: 'url', url: finders[where] + qs(what), name: titled(where) }];
  }
  if ((m = /^(?:open|go to) (amazon(?:\.in| india)?|flipkart|ebay|walmart|google|bing|wikipedia|reddit|github|netflix|spotify|linkedin|youtube|google maps|maps|etsy|best ?buy|target) and (?:then )?(?:search for|search|look for|look up|find) (.+)$/.exec(s)) && !/ (?:and|then) /.test(m[2]!)) {
    const where = m[1]!.replace('best buy', 'bestbuy').replace('amazon india', 'amazon.in'), to = where === 'youtube' ? 'https://www.youtube.com/results?search_query=' : finders[where];
    if (to) return [{ do: 'url', url: to + qs(at(2)), name: titled(where) }];
  }
  if (pages[s]) return [{ do: 'url', url: pages[s], name: s }];
  // "Go home", "go to the YouTube home page": the front page of the site in front. With no site known it could be a folder, so it is left alone.
  if ((m = /^(?:(?:go|get|take me|head|move|navigate)(?: back)?(?: to)?|open|show|show me|back to) (?:the |my )?(?:(youtube|amazon|flipkart|ebay|walmart|wikipedia|reddit|linkedin|netflix|google) )?(?:home|home ?page|main page|front page|start page|home screen|home feed)(?: (?:of|on|in) (?:the |this )?(?:(youtube|amazon|flipkart|ebay|walmart|wikipedia|reddit|linkedin|netflix|google)|site|website|page))?$/.exec(s))) {
    const named = m[1] ?? m[2], site = named ?? (k.site && k.site !== 'web' && k.site !== 'new tab' ? k.site : null), home = site && (site === 'amazon.in' ? 'https://www.amazon.in' : sites[site] ?? Object.keys(starts).find((u) => starts[u] === site));
    if (home && (named || !/^(?:open|show)/.test(s) || /page|feed|screen/.test(s))) return [{ do: 'url', url: home, name: `${titled(site!)} home` }];
  }
  if ((m = /^(?:google|search (?:the web|the internet|online|google)(?: for)?|look up)\s+(.+)$/.exec(s)) && !/^(for|in|on|from|at|to|and|it|that|them|him|her|my|this|here|maps|docs|drive|sheets|photos|calendar)\b/.test(m[1]!)) return [{ do: 'url', url: `https://www.google.com/search?q=${qs(at(1))}`, name: 'the web' }];
  if ((m = /^(?:search for|find) (.+)$/.exec(s)) && sites[m[1]!]) return [{ do: 'url', url: sites[m[1]!]!, name: titled(m[1]!) }];
  // On YouTube, "search for" means on YouTube.
  const here = searchHere(said, k.site ?? null) ?? (!k.site && k.app && browsers.test(k.app) ? searchHere(said, 'web') : null), finder = !k.site ? finders.google : k.site === 'youtube' ? 'https://www.youtube.com/results?search_query=' : k.site === 'web' ? finders.google : finders[k.site ?? ''];
  if (here && finder) return [{ do: 'url', url: finder + q(here), name: !k.site || k.site === 'web' ? 'the web' : titled(k.site) }];
  if ((m = /^(?:go|scroll|jump) to (?:the )?(top|bottom|end)(?: of the page)?$/.exec(s))) { const up = m[1] === 'top'; return [{ do: 'keys', keys: k.mac ? (up ? 'cmd+up' : 'cmd+down') : up ? 'ctrl+home' : 'ctrl+end', say: up ? 'At the top' : 'At the bottom' }]; }
  if ((m = /^(?:open|launch|start|run|fire up|pull up|boot up|go to|show me|show|switch to|bring up|take me to|visit)(?: up)? (?:the |my )?(.+?)(?: app| application| website| site| folder)?$/.exec(s))) {
    // "Whats app" ends in "app" and is no app called "whats".
    const whole = s.slice(s.indexOf(m[1]!)), heardAs = misheard[whole] ?? heardSite[whole] ?? heardSite[m[1]!] ?? m[1]!;
    const what = heardAs.replace(/ dot (com|org|net|in|co|io|uk|edu|gov|ai|co dot uk|co dot in)$/, (x) => x.replace(/ dot /g, '.')).replace(/ in (?:a |the )?new tab$/, ''), folder = what.replace(/ folder$/, '');
    if (folders.has(folder)) return [{ do: 'folder', name: folder }];
    if (!k.mac && /^(?:the )?(?:computer |windows |pc |system )?(?:settings|preferences)$/.test(what) && !appNamed('settings', k.apps)) return [{ do: 'url', url: 'settings:home', name: 'Settings' }];
    const app = appNamed(what, k.apps) ?? (/ browser$/.test(what) ? appNamed(what.replace(/ browser$/, ''), k.apps) : null); if (app) return [{ do: 'app', name: app }];
    if (/^(?:file manager|file explorer|files|explorer|my files)$/.test(what)) return [{ do: 'folder', name: 'documents' }];
    if (pages[what]) return [{ do: 'url', url: pages[what], name: what }];
    if (sites[what]) return [{ do: 'url', url: sites[what], name: titled(what) }];
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|org|net|in|io|ai|app|co|dev|edu|gov|uk|me|tv|so)(\/\S*)?$/.test(what)) { const at = said.toLowerCase().lastIndexOf(what), kept = at >= 0 ? said.slice(at, at + what.length) : what, slash = kept.indexOf('/'), address = slash < 0 ? what : what.slice(0, slash) + kept.slice(slash); return [{ do: 'url', url: `https://${address}`, name: address }]; }
    if (/^take me to\b/.test(s) && /^(?:nearest .*|.*\b(?:airport|(?:train|railway|bus|metro|petrol|gas) station|hospital|mall|downtown|city cent(?:er|re)|beach))$/.test(what)) return [{ do: 'url', url: `https://www.google.com/maps/dir/?api=1&destination=${q(at(1))}`, name: 'Maps' }];
    const begun = /^(?:open|launch)\b/.test(s) ? appBegun(what, k.apps) : null; if (begun) return [{ do: 'app', name: begun }];
    // One letter wrong in a long name, "calender", "calculater", "youtub": the only app or site that close.
    if (/^(?:open|launch)\b/.test(s) && what.length > 5 && /^[a-z ]+$/.test(what) && !ordinary.has(what)) {
      // The first letter is right and it is no plural: "credit" is not Reddit, "targets" not Target.
      const slip = (n: string) => n.length > 5 && n[0] === what[0] && what !== `${n}s` && distance(n, what) === 1, near = k.apps.filter((n) => slip(plain(n))), web = Object.keys(sites).filter(slip);
      if (near.length === 1) return [{ do: 'app', name: near[0]! }];
      if (web.length === 1 && !near.length) return [{ do: 'url', url: sites[web[0]!]!, name: titled(web[0]!) }];
    }
    // "Show me the way to the airport" and "show the weather" are asked further down. "Open" something unknown is not.
    if (!/^(?:show me|show|bring up|pull up) /.test(s)) return null;
  }
  if ((m = /^(?:bring|get|put) (?:the |my )?(.+?)(?: app| window)? (?:to (?:the )?front|forward|up front|in front|on top)$/.exec(s))) { const app = appNamed(m[1]!, k.apps); if (app) return [{ do: 'app', name: app }]; }
  const which = compared(said); if (which) return [{ do: 'say', text: which }];
  const now = k.now ?? new Date(), rate = exchange(said); if (rate) return [...web(rate.search, 'today’s rate'), { do: 'say', text: rate.say }];
  const fact = facts(said, now); if (fact) return [{ do: 'say', text: fact }];
  const answer = talk(s.replace(/['’?]/g, ''), now); if (answer) return [{ do: 'say', text: answer }];
  if ((m = /^(?:where(?:'s|s| is) |what(?:'s|s| is) |find(?: me)? |show me |show )?the (?:nearest|closest) ([a-z ]{3,40})$/.exec(s) ?? /^(?:nearest|closest) ([a-z ]{3,40})$/.exec(s)) && !/\b(?:to|of|star|planet|and|then|tab|window|button|friend|value|number|neighbou?rs?|algorithm|integer|multiple|prime|ten|hundred|thousand|dollar|rupee|cent|match|relative|competitor)\b/.test(m[1]!)) return [{ do: 'url', url: `https://www.google.com/maps/search/${q(m[1]!)}`, name: 'Maps' }];
  // "Order a pizza for me": no shop was named, so the places that deliver it nearby are shown, and the person picks one.
  if ((m = /^(?:(?:can|could) you )?(?:please )?(?:order|get|buy|i want|i need|i(?:'d| would) like|i feel like(?: having| eating)?|let(?:'s| us) (?:order|get|have)|(?:can|shall) we (?:order|get))(?: me| us)?(?: to (?:order|eat|have|get))? (?:a |an |some |one |two |\d+ )?(?:large |small |medium |regular |hot |cold |iced |fresh |spicy |plain |double |veg(?:etarian)? |chicken |mutton |egg |paneer |butter |masala |cheese |pepperoni |margherita )*(pizzas?|burgers?|biryani|sushi|tacos?|burritos?|sandwich(?:es)?|noodles|ramen|pasta|fried chicken|wings|dosas?|samosas?|kebabs?|shawarma|momos|fries|ice cream|coffee|boba|lunch|dinner|breakfast|food|something to eat|something)(?: for (?:me|us|lunch|dinner|tonight|today))*(?: (?:please|now|tonight|today))?$/.exec((/^(?:eat|have|grab) /.test(s) && /\bi (?:want|wanna|would like|need)\b|\bi'd like\b/i.test(raw) ? s.replace(/^\w+ /, 'order ') : s).replace(/^i(?:'m| am) (?:so |very |really )?hungry,? (?:so )?(?:(?:can|could) you )?(?:please )?(?=order |get )/, ''))) && !(m[1] === 'something' && !/^(?:order|i(?:'m| am))/.test(s)) || (m = /^i(?:'m| am) (?:so |very |really )?(hungry)$/.exec(s))) { const f = m[1]!.replace(/^(?:lunch|dinner|breakfast|food|something to eat|something|hungry)$/, 'food'); return [{ do: 'url', url: `https://www.google.com/maps/search/${q(`${f} delivery near me`)}`, name: `places that deliver ${f} near you. Tell me which one and what you want, and I’ll put it in the cart` }]; }
  if ((m = /^how far is (.{3,40}?) from (.{3,40}?)( by (?:car|road))?\??$/.exec(s)) && !/\b(?:moon|sun|earth|mars|venus|jupiter|saturn|pluto|star|here|this|that|it|my|the (?:top|edge|wall))\b/.test(`${m[1]} ${m[2]}`)) return [{ do: 'url', url: `https://www.google.com/maps/dir/?api=1&origin=${q(at(2))}&destination=${q(at(1))}`, name: 'Maps' }];
  if ((m = /^how long (?:does|will|would) it take to drive to (.{3,50}?)(?: from (?:here|home))?\??$/.exec(s)) && !/\bfrom\b/.test(m[1]!)) return [{ do: 'url', url: `https://www.google.com/maps/dir/?api=1&destination=${q(at(1))}&travelmode=driving`, name: 'Maps' }];
  if ((m = /^(?:find|search|search for|look for|show|show me|where is|where are|any)?\b\s*(?:me |us )?(?:the |a |some )?(?:best |nearest |closest |good )*(.+?) (?:near|around|close to) (?:me|here|my place)( open(?: now)?| that (?:is|are) open(?: now)?)?$/.exec(s)) && !/^(?:where|can|could|do|does|did|has|have|nobody|nothing|everyone|someone|i|open|buy|call|book|order|text|message|is|are|why|how|what|who|when|if|write|make|create|remind|tell|play)\b/.test(m[1]!)) { if (m[2]) m[1] += ' open now'; return [{ do: 'url', url: `https://www.google.com/maps/search/${q(m[1]!)}`, name: 'Maps' }]; }
  if (/^(?:will it|is it going to|is it gonna) (?:rain|snow|be (?:hot|cold|sunny|windy))(?: (?:today|tonight|tomorrow|this weekend|this evening))?(?: in [a-z ]{2,30})?\??$|^(?:do|will) i need (?:an umbrella|a jacket|a coat)(?: today| tomorrow| tonight)?\??$|^how (?:hot|cold|warm) is it(?: outside)?(?: today| right now| now)?(?: in [a-z ]{2,30})?\??$/.test(s)) { const when = /\b(?:today|tonight|tomorrow|this weekend|this evening)\b/.exec(s)?.[0], where = /\bin ([a-z ]{2,30}?)(?= today| tomorrow| tonight|\??$)/.exec(s)?.[0]; return web(['weather', where, when].filter(Boolean).join(' '), 'the weather'); }
  if (/^(?:what(?:s| is|'s|’s) |hows |how is |how's |find me |find |show me |show |check |tell me |get me )?(?:the )?(?:weather|temperature|forecast)(?: (?:in|for|at|today|tomorrow|now|this|on|like|outside)\b.*)?\??$/.test(s)) return [{ do: 'url', url: `https://www.google.com/search?q=${q(said.replace(/^(?:what(?:s| is|'s|’s)|hows|how is|how's|find me|find|show me|show|check|tell me|get me) (?:the )?/i, '').replace(/\?$/, '').replace(/^((?:weather|temperature|forecast)) (?:be )?like\b/i, '$1'))}`, name: 'the weather' }];
  const by = /^(?:directions|route|get|show|give|find|the way|way|navigate|take me|i (?:need|want)|what|how)\b/.test(s) ? / (?:by (train|bus|metro|subway|public transport|transit|tram|bike|bicycle|cycle|foot|walk(?:ing)?)|on (foot|(?:a )?bike)|(walking|cycling))$/.exec(s) : null, mode = by ? (/foot|walk/.test(by[0]) ? 'walking' : /bi|cycl/.test(by[0]) ? 'bicycling' : 'transit') : '', trip = by ? s.slice(0, by.index) : s, upTo = (i: number) => { const t = at(i); return by && t.toLowerCase().endsWith(by[0]) ? t.slice(0, -by[0].length) : t; }, travel = mode && `&travelmode=${mode}`;
  if ((m = /^(?:(?:get|show|show me|give me|find|open|what are|whats|what is|how is)(?: the)? )?(?:the |driving )?(?:directions|route|way|road)(?: to go)? from (.+?) to (.+?)(?: (?:by|on) (?:car|road|google maps|maps))?$/.exec(trip)) && !twoThings(s)) return [{ do: 'url', url: `https://www.google.com/maps/dir/?api=1&origin=${q(upTo(1))}&destination=${q(upTo(2))}${travel}`, name: 'Maps' }];
  if ((m = /^(?:(?:get |get me |show |show me |give me |find |find me |i need |i want )?(?:the )?(?:directions|route)|(?:get |get me |show |show me |find |find me )(?:the )?way) to (?!(?:make|use|cook|play|go|do|get|be|become|fix|build|win|solve|learn|say|write|ask|tell|install|set|reset|change|update|remove|delete|add|create|open|close|start|stop|turn|connect|know|understand|study|apply|earn|save|pay|buy|sell|lose|pass|improve|handle|deal|success|happiness|heaven)\b)(?!.*\b(?:songs?|lyrics|video|movie|film|trailer|album|chords|karaoke|remix|meaning|quotes?)$)(.+)$/.exec(trip)) || (m = /^(?:navigate|take me) to (.+)$/.exec(trip))) return [{ do: 'url', url: `https://www.google.com/maps/dir/?api=1&destination=${q(upTo(1))}${travel}`, name: 'Maps' }];
  // Both helpers ask the app to close the polite way, so unsaved work still gets its question.
  if ((m = /^(?:close|quit|exit|kill)(?: the| my)? (.+?)(?: app| application| browser)?$/.exec(s))) { const app = appNamed(m[1]!, k.apps); if (app) return [{ do: 'quit', name: app }]; }
  if ((m = /^scroll (up|down)(?: (a bit|a little|a lot|more|again))?$/.exec(s))) return [{ do: 'scroll', dy: (m[1] === 'up' ? -1 : 1) * (/bit|little/.test(m[2] ?? '') ? 5 : /lot/.test(m[2] ?? '') ? 30 : 12) }];
  const c = k.mac ? 'cmd' : 'ctrl', keys: Record<string, [string, string]> = {
    'new tab': [`${c}+t`, 'New tab'], 'open a new tab': [`${c}+t`, 'New tab'], 'close tab': [`${c}+w`, 'Closed the tab'], 'close the tab': [`${c}+w`, 'Closed the tab'], 'close this tab': [`${c}+w`, 'Closed the tab'], 'new window': [`${c}+n`, 'New window'],
    undo: [`${c}+z`, 'Undone'], 'undo that': [`${c}+z`, 'Undone'], redo: [k.mac ? 'cmd+shift+z' : 'ctrl+y', 'Redone'], copy: [`${c}+c`, 'Copied'], 'copy that': [`${c}+c`, 'Copied'], paste: [`${c}+v`, 'Pasted'], 'paste it': [`${c}+v`, 'Pasted'], 'select all': [`${c}+a`, 'Selected everything'],
    save: [`${c}+s`, 'Saved'], 'save it': [`${c}+s`, 'Saved'], 'save this': [`${c}+s`, 'Saved'], refresh: [`${c}+r`, 'Refreshed'], reload: [`${c}+r`, 'Refreshed'], 'reload the page': [`${c}+r`, 'Refreshed'], 'refresh the page': [`${c}+r`, 'Refreshed'], 'go back': [k.mac ? 'cmd+[' : 'alt+left', 'Went back'], 'go forward': [k.mac ? 'cmd+]' : 'alt+right', 'Went forward'], 'zoom in': [`${c}+=`, 'Zoomed in'], 'zoom out': [`${c}+-`, 'Zoomed out'],
    ...Object.fromEntries([['enter', 'enter', 'Pressed Return'], ['return', 'enter', 'Pressed Return'], ['escape', 'esc', 'Pressed Escape'], ['space', 'space', 'Pressed Space'], ['space bar', 'space', 'Pressed Space'], ['spacebar', 'space', 'Pressed Space'], ['backspace', 'backspace', 'Pressed Backspace'], ['tab', 'tab', 'Pressed Tab']].flatMap(([w, keys, say]) => ['hit ', 'press ', 'hit the ', 'press the ', ...(w === 'tab' ? [] : [''])].map((v) => [v + w, [keys!, say!]]))),
    'press enter': ['enter', k.mac ? 'Pressed Return' : 'Pressed Enter'], 'press return': ['enter', k.mac ? 'Pressed Return' : 'Pressed Enter'], 'press escape': ['esc', 'Pressed Escape'], 'next tab': ['ctrl+tab', 'Next tab'], 'previous tab': ['ctrl+shift+tab', 'Previous tab'], 'last tab': ['ctrl+shift+tab', 'Previous tab'], 'reopen closed tab': [`${c}+shift+t`, 'Opened it again'], 'reopen the closed tab': [`${c}+shift+t`, 'Opened it again'], 'reopen the last tab': [`${c}+shift+t`, 'Opened it again'],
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
  if ((m = /^(?:what is|whats|what's|what will be|what would be|what does|what|calculate|work out|compute|how much is|how much|solve|find)?\s*(.+?)(?: (?:equals?|is equal to|equal to|is|makes|comes to|gives)(?: what| how much| to what)?)?\??$/.exec(s))) { const v = sum(m[1]!) ?? sum(numerals(m[1]!)); if (v !== null) return [{ do: 'say', text: `${m[1]!.trim()} = ${v.toLocaleString('en-US', { maximumFractionDigits: 10 })}` }]; }
  return null;
}
export const newBook = 'A new workbook is open';
const blanks: Record<string, string> = { excel: newBook, word: 'A new document is open', powerpoint: 'A new presentation is open' };
/** What he says once a new file of an Office app is really there, and so what has to be checked first. */
export const newFile = (say: string) => Object.values(blanks).includes(say);
/** "Open Word and start a blank document", "a new PowerPoint presentation": the app, then its own keys for a new file. */
function blank(raw: string, k: Known): Quick[] | null {
  const s = raw.trim().toLowerCase().replace(/[.!]+$/, '').replace(/^(?:(?:hey|ok|okay|asku|now|please|can you|could you|i want to|i need to) )+/, '').replace(/ (?:please|for me)$/, ''), file = '(?:document|doc|file|page|workbook|spreadsheet|sheet|book|presentation|deck|slide ?show|one)', app = '(?:the )?(?:microsoft |ms )?(word|excel|power ?point)(?: app)?';
  const m = new RegExp(`^(?:open|start|launch|go to)(?: up)? ${app}(?:,| and| then|,? and then| with)? (?:(?:start|create|make|open|begin|give me) )?(?:an? |the )?(?:(?:new|blank|empty|fresh) )+${file}$`).exec(s) ?? new RegExp(`^(?:open|start|create|make|give me|begin)(?: me)? (?:an? )?(?:(?:new|blank|empty|fresh) )+${app} ${file}$`).exec(s) ?? new RegExp(`^(?:open|start|create|make|give me|begin)(?: me)? (?:an? )?(?:(?:new|blank|empty|fresh) )+${file} in ${app}$`).exec(s);
  const which = m?.[1]!.replace(' ', ''), name = which ? appNamed(which, k.apps) : null;
  return which && name ? [{ do: 'app', name }, { do: 'keys', keys: k.mac ? 'cmd+n' : 'ctrl+n', say: blanks[which]! }] : null;
}

/** All of what was asked as quick steps, or null when any part of it needs thought. No part is ever left out. */
export function instant(words: string, k: Known): Quick[] | null {
  // "Go home and scroll, I'll select the video": the end only says who does the rest.
  let text = repaired(toThePoint(words).text).trim().replace(/[,.;]? +(?:and |then |so |so that |because )?(?:i['’]?ll|i will|i can|i would|let me|i want to) (?:select|pick|choose|find|click|tap|open|take|see|look|do|tell|handle|decide)\b[^.!?]{0,60}[.!?]*$/i, (end, at: number) => (at > 3 ? '' : end)).trim();
  if (!text || text.length > 160 || /\n/.test(text)) return null;
  // "Avengers Endgame trailer you can search", "Best Buy on Brave": the thing first.
  const turned = /^(?!(?:how|what|which|where|who|why|when|is|are|if|that|this|it|places?|things?|sites?|apps?|ways?)\b)(.{3,80}?),? (?:you|u) can (search|search for|open|play|close)(?: (?:it|that|for it))?[.!]?$/i.exec(polite(text)); if (turned && !commands.test(turned[1]!)) return instant(`${/^search/i.test(turned[2]!) ? 'search for' : turned[2]} ${turned[1]}`, k);
  const on = /^(?:(?:open|go to|launch|show|show me|pull up|visit) (?:the |my )?)?(.{2,30}?)(?: website| site)? (?:on|in|using|with) (?:the |my )?(brave|chrome|google chrome|safari|firefox|edge)(?: browser)?[.!]?$/i.exec(bare(text)); if (on && Object.hasOwn(sites, on[1]!.toLowerCase())) return one(`open ${on[1]}`, k);
  // "Open Chrome, no sorry, Safari": only what they changed it to is done, never the half they took back.
  const back = takenBack(text);
  if (back && commands.test(polite(back.before)) && !/^(?:type|write|say|send|tell|text|message|play)\b/i.test(polite(back.before))) {
    const again = polite(back.after), seeks = /^(?:search|google|look|find|youtube)\b/i.test(polite(back.before)), verb = /^(?:open|close|quit|launch|start|go to|minimi[sz]e|maximi[sz]e)\b/i.exec(polite(back.before))?.[0];
    if (commands.test(again) && (!seeks || /^(?:search|google|look|find|youtube|open|close)\b/i.test(again))) return instant(again, k);
    if (verb && (back.sure || [back.before, `${verb} ${again}`].every((w) => /^(?:app|quit|url)$/.test(one(polite(w), k)?.[0]?.do ?? '')))) return instant(`${verb} ${again}`, k);
    if (!seeks || back.sure) return null;
  }
  // "Search for the most viewed song and play it" has to compare the results first.
  if (mostViewed(text, k.site ?? null) !== null) return null;
  const list = several(polite(text), k); if (list) return list;
  // The words around a request come off a little at a time: what people say first, then every filler, then how a question is put.
  const kind = polite(text), plain = bare(text), put = asked(plain);
  const whole = one(text, k) ?? (kind && kind !== text ? one(kind, k) : null) ?? (plain && plain !== text && plain !== kind ? one(plain, k) : null) ?? (put && put !== plain ? answered(one(put, k), put) : null); if (whole) return whole;
  const m = /^(.*?\S)(?:,? and then | then |,? and |, |[.;] )(.+)$/i.exec(text) ?? unsaid(text, k); if (!m) return null;
  const first = one(m[1]!, k); if (!first) return null;
  // "Open calculator and work out 48 times 17": the sum also goes into the app they asked for.
  const work = /^(?:please )?(?:calculate|work out|compute|do|solve|type)?\s*(.+?)[.!]?$/i.exec(m[2]!.trim()), opened = first[0]!, v = work ? sum(work[1]!) : null;
  if (v !== null && opened.do === 'app' && /calculator/i.test(opened.name)) return [...first, { do: 'keys', keys: 'esc', say: '' }, { do: 'type', text: toKeys(work![1]!), enter: true }, { do: 'say', text: `${work![1]!.trim()} = ${v.toLocaleString('en-US', { maximumFractionDigits: 10 })}` }];
  // "Open WhatsApp and Photoshop"
  const also = one(`open ${m[2]!}`, k); if (also && /^(?:please |can you |could you |hey asku |asku )*(?:open|launch|start)\b/i.test(m[1]!) && !/^(?:open|go|search|play|type|write|send|make|create|find|close|show)\b/i.test(m[2]!)) return [...first, ...also];
  // "Open Brave and search for YouTube and search for songs": each search goes to what the part before it opened.
  const last = first.at(-1)!, home = last.do === 'url' ? starts[last.url] : undefined, site: Site | null = last.do === 'app' ? (browsers.test(last.name) ? 'web' : null) : last.do === 'url' ? home ?? null : last.do === 'keys' && /^(?:cmd|ctrl)\+[tn]$/.test(last.keys) && /tab|window/i.test(last.say) ? 'web' : k.site ?? null;
  // "Search for a film and play it": "it" is what the search finds, not the player's own key.
  if (last.do === 'url' && /[?&](?:search_query|q|k|_nkw)=/.test(last.url) && /^(?:(?:play|open|watch|start|put on) (?:it|that|this)|(?:put|turn) (?:it|that) on|(?:keep|make|put) (?:it|that) .*full)\b/i.test(m[2]!)) return null;
  const rest = instant(m[2]!, { ...k, site, app: last.do === 'app' ? last.name : k.app }); if (!rest) return null;
  // "Open Instagram and show my messages": the ones there, not another app.
  if (last.do === 'url' && rest[0]!.do === 'app' && /^(?:(?:and|then|please) )*(?:(?:show|open|check|read|see|go to)(?: me)? )?(?:my |the )?(?:messages|settings|photos|reminders|music|notes)\W*$/i.test(m[2]!)) return null;
  const next = rest[0]!, same = home && next.do === 'url' && /^https:/.test(next.url) && new URL(next.url).host === new URL((last as { url: string }).url).host && next.url !== (last as { url: string }).url;
  return [...(same ? first.slice(0, -1) : first), ...rest];
}
/** "Do you know …", "tell me …": only what answers a question, in words or with a page that shows it. "Do you know YouTube Shorts" opens nothing. */
const answered = (q: Quick[] | null, put: string): Quick[] | null => (q && q.every((x) => x.do === 'say' || x.do === 'url' && !/^settings:/.test(x.url)) && !pages[put.toLowerCase()] ? q : null);
/** How a request for something to be done begins. */
const commands = /^(?:open|close|quit|exit|launch|start|go (?:to|back)|switch|search|google|look (?:for|up)|find|play|pause|put|make|turn|mute|unmute|set|volume|scroll|zoom|minimi[sz]e|maximi[sz]e|full ?screen|take a|show|new tab|refresh|undo|save|print|lock|youtube|move|snap)\b/i;
/** "Open WhatsApp, Spotify and Notes": one verb for all of them. Every single name has to be known. */
function several(text: string, k: Known): Quick[] | null {
  const m = /^(open|launch|start|close|quit)(?: up)? (.+?)[.!]*$/i.exec(text), names = m?.[2]!.split(/,? and |, ?/i).map((n) => n.trim()) ?? []; if (!m || names.length < 2 || names.length > 5 || names.some((n) => !n || commands.test(n))) return null;
  const all = names.map((n) => one(`${m[1]} ${n}`, k)); return all.every((x) => x?.length === 1 && /^(?:app|quit|url|folder)$/.test(x[0]!.do)) ? all.flat() as Quick[] : null;
}
/** "Open Chrome search for shoes": dictation leaves out the "and". Only where the first part by itself opens or closes something known. */
function unsaid(text: string, k: Known): [string, string, string] | null {
  if (!/^(?:\W*\w+ ){0,3}?(?:open|launch|start|close|quit|go to)\b/i.test(text)) return null;
  for (const m of text.matchAll(/ (?=(?:open|close|go to|search|look for|play|mute|turn (?:up|down|the)|full ?screen|make (?:it|the)|put (?:it|the)|scroll)\b)/gi)) {
    const before = text.slice(0, m.index), first = one(before, k) ?? one(polite(before), k); if (first && /^(?:app|quit|url|folder)$/.test(first.at(-1)!.do)) return [text, before, text.slice(m.index + 1)];
  }
  return null;
}
/** Front pages that a search on the same site takes the place of. */
const starts: Record<string, Site> = { 'https://www.youtube.com': 'youtube', 'https://www.google.com': 'web', 'https://www.amazon.com': 'amazon', 'https://www.wikipedia.org': 'wikipedia', 'https://www.reddit.com': 'reddit', 'https://www.linkedin.com': 'linkedin', 'https://www.netflix.com': 'netflix' };
const toKeys = (t: string) => t.toLowerCase().replace(/,(?=\d{3})/g, '').replace(/\b(multiplied by|times|into|x)\b|×/g, '*').replace(/\b(divided by|over)\b|÷/g, '/').replace(/\bplus\b/g, '+').replace(/\bminus\b/g, '-').replace(/ ?(%|percent) of/g, '%*').replace(/\s+/g, '');

const phrase = /^up$|\b(?:sheets?|extensions?|ideas?|tips|advice|questions?|answers?|plan|meaning|template|lyrics|recipes?|scene|doors?|computer|laptop|pc|mac|playlist|files?|faster|slower|better|recent|about|your|his|her|their|our|me|us|you|at|by|as|is|are|bracket|air|position|account|email|hours|day|date|party|business|strategy|discussion|story|speech|feelings|letter|jar|bottle|curtains?)\b/i;
/** "Open Blender": an app that is not on the list of known ones may still be somewhere on this computer. */
export function maybeApp(words: string): { name: string; sure: boolean } | null {
  const m = /^(?:(?:please|can you|could you|now|just|hey asku|asku)[, ]+)*(?:open|launch|start|run)(?: up)? (?:the |my )?(.{2,40}?)( app| application| program| software)?(?:,? (?:please|for me|now))*[.!?]*$/i.exec(polite(words)); if (!m) return null;
  const name = m[1]!.trim(); if (twoThings(words) || name.split(/\s+/).length > (m[2] ? 5 : /^(?:\W*\w+ )*?(?:open|launch)(?: up)? the /i.test(words) ? 2 : 3)) return null;
  // What people say about other things: "open relationship advice", "start my computer faster".
  if (!m[2] && (phrase.test(name) || / dot (?:\w+)$/i.test(name))) return null;
  // "Open the app" or "open box" would otherwise open the App Store or Dropbox.
  if (!m[2] && ordinary.has(name.toLowerCase())) return null;
  if (/\b(?:it|this|that|these|those|them|one|first|second|third|last|next|new|tab|tabs|window|file|folder|document|link|page|website|site|video|song|email|mail from|message|chat|channel|settings?|results?|again|playing|recording|timer|over|and|in|on|with|from|to|for|of|a|an|another)\b/i.test(name)) return null;
  return { name, sure: !!m[2] };
}
