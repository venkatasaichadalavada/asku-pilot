/**
 * Commands that need no model at all. "Open Photoshop" has one meaning, so Asku does it the moment he hears it.
 * Anything that is not clearly one of these goes to the model: a wrong quick guess is worse than a second of thinking.
 */
export type Quick =
  | { do: 'app'; name: string } | { do: 'folder'; name: string } | { do: 'url'; url: string; name: string }
  | { do: 'keys'; keys: string; say: string } | { do: 'scroll'; dy: number } | { do: 'type'; text: string; enter: boolean } | { do: 'say'; text: string } | { do: 'settings' };
export interface Known { apps: string[]; mac: boolean }

const sites: Record<string, string> = {
  youtube: 'https://www.youtube.com', gmail: 'https://mail.google.com', google: 'https://www.google.com', facebook: 'https://www.facebook.com', instagram: 'https://www.instagram.com', twitter: 'https://x.com', x: 'https://x.com', reddit: 'https://www.reddit.com',
  linkedin: 'https://www.linkedin.com', whatsapp: 'https://web.whatsapp.com', 'whatsapp web': 'https://web.whatsapp.com', amazon: 'https://www.amazon.com', netflix: 'https://www.netflix.com', github: 'https://github.com', chatgpt: 'https://chatgpt.com', claude: 'https://claude.ai', wikipedia: 'https://www.wikipedia.org',
  'google maps': 'https://maps.google.com', maps: 'https://maps.google.com', 'google drive': 'https://drive.google.com', drive: 'https://drive.google.com', 'google docs': 'https://docs.google.com', 'google sheets': 'https://sheets.google.com', 'google calendar': 'https://calendar.google.com', 'google photos': 'https://photos.google.com', spotify: 'https://open.spotify.com', figma: 'https://www.figma.com', canva: 'https://www.canva.com', notion: 'https://www.notion.so', rentuku: 'https://www.rentuku.com',
};
const folders = new Set(['downloads', 'documents', 'desktop', 'pictures', 'music', 'videos', 'movies']);
const nicknames: Record<string, string> = { chrome: 'google chrome', brave: 'brave browser', edge: 'microsoft edge', word: 'microsoft word', excel: 'microsoft excel', powerpoint: 'microsoft powerpoint', outlook: 'microsoft outlook', teams: 'microsoft teams', 'vs code': 'visual studio code', vscode: 'visual studio code', settings: 'system settings', 'system preferences': 'system settings', 'file explorer': 'file explorer', premiere: 'adobe premiere pro', 'after effects': 'adobe after effects', photoshop: 'adobe photoshop', illustrator: 'adobe illustrator' };
const plain = (s: string) => s.toLowerCase().replace(/[“”"'’]/g, '').replace(/\.app$/, '').replace(/ (19|20)\d\d$/, '').replace(/\s+/g, ' ').trim();

/** The one app these words name. Two that fit equally well is a question for the model, not a guess. */
function appNamed(words: string, apps: string[]): string | null {
  const want = plain(words), full = nicknames[want] ?? want;
  if (!want) return null;
  const exact = apps.filter((a) => plain(a) === want || plain(a) === full);
  if (exact.length) return exact[0]!;
  if (want.length < 4) return null;
  const near = apps.filter((a) => plain(a).startsWith(`${full} `) || plain(a).endsWith(` ${full}`));
  return near.length === 1 ? near[0]! : null;
}

/** "48 times 17", "12.5% of 80" and "(3+4)*2", worked out by hand instead of with eval. */
export function sum(text: string): number | null {
  const t = text.toLowerCase().replace(/,(?=\d{3})/g, '').replace(/\b(multiplied by|times|into|x)\b|×/g, '*').replace(/\b(divided by|over)\b|÷/g, '/').replace(/\bplus\b/g, '+').replace(/\bminus\b|−/g, '-').replace(/(\d(?:\.\d+)?) ?(?:%|percent) of/g, '$1/100*').replace(/\s+/g, '');
  if (!/^[\d.+\-*/()]+$/.test(t) || !/\d[+\-*/]+\(?-?\d/.test(t) || t.length > 60) return null;
  let i = 0;
  const atom = (): number => { if (t[i] === '-') { i++; return -atom(); } if (t[i] === '(') { i++; const v = add(); if (t[i++] !== ')') throw 0; return v; } const m = /^\d+(\.\d+)?|^\.\d+/.exec(t.slice(i)); if (!m) throw 0; i += m[0].length; return Number(m[0]); };
  const mul = (): number => { let v = atom(); while (t[i] === '*' || t[i] === '/') v = t[i++] === '*' ? v * atom() : v / atom(); return v; };
  const add = (): number => { let v = mul(); while (t[i] === '+' || t[i] === '-') v = t[i++] === '+' ? v + mul() : v - mul(); return v; };
  try { const v = add(); return i === t.length && Number.isFinite(v) ? Number(v.toPrecision(12)) : null; } catch { return null; }
}

const q = encodeURIComponent;
function one(raw: string, k: Known): Quick[] | null {
  const said = raw.trim().replace(/[.!…]+$/, '').replace(/^(hey |hi |ok |okay )?(asku|also|then|and)[, ]+/i, '').replace(/^(please |can you |could you |will you |would you |i want you to |i want to |just )+/i, '').replace(/[, ]+(please|now|for me|quickly|asap)+$/i, '').trim(), s = said.toLowerCase();
  let m: RegExpExecArray | null;
  if (/^(?:(?:open|show|go to|where (?:is|are)|wheres|where's|so where is) )?(?:the |your |my )?(?:asku(?:'?s)?(?: pilot)?(?:'?s)? (?:settings|preferences)|settings (?:for|of) asku(?: pilot)?|settings icon)\??$/.exec(s)) return [{ do: 'settings' }];
  const at = (n: number) => said.slice(said.toLowerCase().indexOf(m![n]!), said.toLowerCase().indexOf(m![n]!) + m![n]!.length).trim();
  if ((m = /^(?:search|look|find) (?:on )?(?:youtube|you tube) for (.+)$/.exec(s)) || (m = /^(?:play|search for|search|look for|find|open) (.+?) (?:on|in) (?:youtube|you tube)$/.exec(s))) return [{ do: 'url', url: `https://www.youtube.com/results?search_query=${q(at(1))}`, name: 'YouTube' }];
  if ((m = /^(?:google|search (?:the web|the internet|online|google)(?: for)?|look up)\s+(.+)$/.exec(s)) && !/^(for|in|on|my|this|here|maps|docs|drive|sheets|photos|calendar)\b/.test(m[1]!)) return [{ do: 'url', url: `https://www.google.com/search?q=${q(at(1))}`, name: 'the web' }];
  if ((m = /^(?:search for|find) (.+)$/.exec(s)) && sites[m[1]!]) return [{ do: 'url', url: sites[m[1]!]!, name: m[1]! }];
  if ((m = /^(?:open|launch|start|run|go to|show|show me|switch to|bring up|take me to|visit)(?: up)? (?:the |my )?(.+?)(?: app| application| website| site| folder)?$/.exec(s))) {
    const what = m[1]!, folder = what.replace(/ folder$/, '');
    if (folders.has(folder)) return [{ do: 'folder', name: folder }];
    const app = appNamed(what, k.apps); if (app) return [{ do: 'app', name: app }];
    if (sites[what]) return [{ do: 'url', url: sites[what], name: what }];
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|org|net|in|io|ai|app|co|dev|edu|gov|uk|me|tv|so)(\/\S*)?$/.test(what)) return [{ do: 'url', url: `https://${what}`, name: what }];
    return null;
  }
  if ((m = /^scroll (up|down)(?: (a bit|a little|a lot|more|again))?$/.exec(s))) return [{ do: 'scroll', dy: (m[1] === 'up' ? -1 : 1) * (/bit|little/.test(m[2] ?? '') ? 5 : /lot/.test(m[2] ?? '') ? 30 : 12) }];
  const c = k.mac ? 'cmd' : 'ctrl', keys: Record<string, [string, string]> = {
    'new tab': [`${c}+t`, 'New tab'], 'open a new tab': [`${c}+t`, 'New tab'], 'close tab': [`${c}+w`, 'Closed the tab'], 'close the tab': [`${c}+w`, 'Closed the tab'], 'close this tab': [`${c}+w`, 'Closed the tab'], 'new window': [`${c}+n`, 'New window'],
    undo: [`${c}+z`, 'Undone'], 'undo that': [`${c}+z`, 'Undone'], redo: [k.mac ? 'cmd+shift+z' : 'ctrl+y', 'Redone'], copy: [`${c}+c`, 'Copied'], 'copy that': [`${c}+c`, 'Copied'], paste: [`${c}+v`, 'Pasted'], 'paste it': [`${c}+v`, 'Pasted'], 'select all': [`${c}+a`, 'Selected everything'],
    save: [`${c}+s`, 'Saved'], 'save it': [`${c}+s`, 'Saved'], 'save this': [`${c}+s`, 'Saved'], refresh: [`${c}+r`, 'Refreshed'], reload: [`${c}+r`, 'Refreshed'], 'reload the page': [`${c}+r`, 'Refreshed'], 'refresh the page': [`${c}+r`, 'Refreshed'], 'go back': [k.mac ? 'cmd+[' : 'alt+left', 'Went back'], 'go forward': [k.mac ? 'cmd+]' : 'alt+right', 'Went forward'], 'zoom in': [`${c}+=`, 'Zoomed in'], 'zoom out': [`${c}+-`, 'Zoomed out'],
    'press enter': ['enter', 'Pressed Return'], 'press return': ['enter', 'Pressed Return'], 'press escape': ['esc', 'Pressed Escape'], 'full screen': [k.mac ? 'ctrl+cmd+f' : 'f11', 'Full screen'],
  };
  if (keys[s]) return [{ do: 'keys', keys: keys[s][0], say: keys[s][1] }];
  if ((m = /^(?:what is|whats|what's|calculate|work out|compute|how much is|solve)?\s*(.+?)\??$/.exec(s))) { const v = sum(m[1]!); if (v !== null) return [{ do: 'say', text: `${m[1]!.trim()} = ${v.toLocaleString('en-US', { maximumFractionDigits: 10 })}` }]; }
  return null;
}

/** All of what was asked as quick steps, or null when any part of it needs thought. */
export function instant(words: string, k: Known): Quick[] | null {
  const text = words.trim();
  if (!text || text.length > 160 || /\n/.test(text)) return null;
  const whole = one(text, k); if (whole) return whole;
  const m = /^(.*?\S)(?:,? and then | then |,? and |, )(.+)$/i.exec(text); if (!m) return null;
  const first = one(m[1]!, k); if (!first) return null;
  // "Open calculator and work out 48 times 17": the sum also goes into the app they asked for.
  const work = /^(?:please )?(?:calculate|work out|compute|do|solve|type)?\s*(.+?)[.!]?$/i.exec(m[2]!.trim()), opened = first[0]!, v = work ? sum(work[1]!) : null;
  if (v !== null && opened.do === 'app' && /calculator/i.test(opened.name)) return [...first, { do: 'keys', keys: 'esc', say: '' }, { do: 'type', text: toKeys(work![1]!), enter: true }, { do: 'say', text: `${work![1]!.trim()} = ${v.toLocaleString('en-US', { maximumFractionDigits: 10 })}` }];
  // "Open Brave and search for shoes": a search right after a browser or YouTube has only one place to go.
  const find = /^(?:please )?(?:search|look|find)(?: for)?\s+(.+?)[.!?]?$/i.exec(m[2]!.trim());
  if (find && !/ (?:on|in|and|then) /i.test(` ${find[1]} `)) {
    const site = sites[find[1]!.toLowerCase()];
    if (opened.do === 'url' && opened.name === 'youtube') return [{ do: 'url', url: `https://www.youtube.com/results?search_query=${q(find[1]!)}`, name: 'YouTube' }];
    if (opened.do === 'app' && browsers.test(opened.name)) return [...first, { do: 'url', url: site ?? `https://www.google.com/search?q=${q(find[1]!)}`, name: site ? find[1]! : 'the web' }];
  }
  const rest = instant(m[2]!, k); return rest && [...first, ...rest];
}
const browsers = /^(safari|google chrome|brave browser|firefox|microsoft edge|arc|opera|vivaldi|chromium|duckduckgo)$/i;
const toKeys = (t: string) => t.toLowerCase().replace(/,(?=\d{3})/g, '').replace(/\b(multiplied by|times|into|x)\b|×/g, '*').replace(/\b(divided by|over)\b|÷/g, '/').replace(/\bplus\b/g, '+').replace(/\bminus\b/g, '-').replace(/ ?(%|percent) of/g, '%*').replace(/\s+/g, '');
