import type { Known, Quick } from './instant.ts';
import { browsers } from './sites.ts';
import { repaired } from './words.ts';

/**
 * Everyday commands, understood from what is meant and not from one exact phrase: tabs, pages, videos, volume.
 * The words around a command are taken off first. What is left has to be the whole command. One word more, and it goes to
 * the model, because that word may change everything: "close the tab" is not "close the tab with my ticket".
 */
const small = 'hey|hi|ok|okay|alright|all right|so|well|yeah|yes|and|then|also|now|um+|uh+|hmm+|er|actually|just|simply|please|pls|kindly|quickly|asku|buddy|bro|man|sir|dude|yaar|arre';
/** Ways into a request. "Can I" and "I can" are what dictation makes of "can you". "Should I" and "how do I" are real questions and stay. */
const before = new RegExp(`^(?:${small}|(?:please )?do one thing|one thing|listen|do me a favou?r(?: and)?|ask (?:you|u)(?: to)?(?= (?:to|open|close|play|pause|what|whats|what's|when|where|who|how|can|could|please|is|tell)\\b)|(?:can|could)(?: (?:just|please))* (?:you|u|i|we)|(?:will|would)(?: (?:just|please))* (?:you|u)|(?:you|u|i|we) (?:can|could)|i (?:ask|asked|told|am asking|am telling|want|need|would like)(?: you| u)?(?: to)?|i'(?:m asking|m telling|d like)(?: you)?(?: to)?|i said|try to|go ahead and|help me(?: to)?|let'?s|let us|let me)(?= )`);
const after = / (?:please|pls|now|right now|for me|quickly|fast|asap|immediately|once|only|itself|na|yaar|bro|buddy|man|sir|dude|asku|thanks|thank you|ok|okay|(?:will|can|could|would) (?:you|u)|if you can|if possible|real quick)$/;

/** An amount that was said: "10", "ten", "a", "half". */
const said = '(?:\\d+(?:\\.\\d+)?|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|forty five|fifty|sixty|seventy|eighty|ninety|hundred|half|few|couple)';
const measure = '(?:seconds?|secs?|minutes?|mins?|percent|times|steps?|notch(?:es)?)';
/**
 * Words that soften a request and change nothing: "forward a little bit, like 10 seconds" is "forward 10 seconds",
 * "kind of a lot" is "a lot". With `all`, "about 10 seconds" is "10 seconds" too, which a search must never lose.
 */
export function unhedged(s: string, all = true): string {
  return s.replace(/\b(?:like|kind of|sort of|kinda|sorta|just|maybe|only) (?=a (?:little|bit|lot|tad|touch|few|couple|notch)\b)/gi, '')
    .replace(new RegExp(`\\b(?:${all ? 'like|maybe|say|about|around|roughly|approximately|some' : 'like'}) (?=${said} (?:and a half )?(?:more )?${measure}\\b)`, 'gi'), '')
    .replace(new RegExp(`\\b(?:a (?:little bit|little|bit|tad|touch)|slightly|somewhat)(?: more)?,? (?=(?:by |for |of )?${said} (?:and a half )?${measure}\\b)`, 'gi'), '');
}

/** The command itself, without greetings, politeness and fillers, in small letters and American spelling. */
export function core(words: string): string {
  let s = repaired(words).toLowerCase().replace(/[’‘]/g, "'").replace(/%/g, ' percent').replace(/[.,!?…;:"“”]+(?=\s|$)/g, ' ').replace(/(m(?:in|ax)im)ise/g, '$1ize').replace(/\bcentre\b/g, 'center').replace(/\s+/g, ' ').trim();
  for (let was = ''; was !== s; ) { was = s; s = s.replace(before, '').replace(after, '').trim(); }
  return unhedged(s).replace(/\s+/g, ' ').trim();
}

const beforeKept = new RegExp(`${before.source.replace(/\(\?= \)$/, '')}[,:]? +`, 'i'), afterKept = new RegExp(`[, ]+${after.source.replace(/^ /, '').replace(/\$$/, '')}[.!?…]*$`, 'i');
/**
 * The request with its own letters and marks, without the words people say around it: "Do one thing, open YouTube
 * right now only" is "open YouTube". For the files that read names, searches and sums, which core() would spoil.
 */
export function bare(words: string): string {
  const text = repaired(words).replace(/[’‘]/g, "'").trim();
  // "Can I open an account without a card" is a real question.
  if (/^(?:can|could|will|would) (?:i|we)\b/i.test(text) && /\b(?:without|legally|if|or|when|while|offline|still|safely|ever|online)\b/i.test(text)) return text;
  let s = text.replace(/[.!?…]+$/, '');
  for (let was = ''; was !== s; ) { was = s; s = s.replace(beforeKept, '').replace(afterKept, '').trim(); }
  return unhedged(s, false).replace(/\s+/g, ' ').trim();
}

const verbs = /^(?:open|close|play|pause|stop|resume|continue|rewind|skip|forward|mute|unmute|minimize|maximize|enlarge|shrink|scroll|click|press|tap|hit|type|fill|send|add|delete|remove|rename|move|copy|paste|cut|save|print|undo|redo|turn|set|switch|go|refresh|reload|zoom|lock|quit|exit|launch|start|restart|increase|decrease|raise|lower|download|upload|make (?:it|this|the \w+) (?:full|big|small|loud|quiet|bright|dim|fast|slow)\w*|put (?:it|this|the \w+) (?:in|on|to)|take (?:a )?screenshot|full ?screen|new tab)\b/;
const things = /\b(?:tabs?|windows?|full ?screen|screen|videos?|trailer|movie|song|music|volume|sound|brightness|page|app|browser|captions|subtitles|youtube|chrome|safari|brave|screenshot)\b/;
/** Whether the words want something done on the computer, so that words alone are no answer. */
export function wantsDoing(words: string): boolean {
  const s = core(words); if (!verbs.test(s)) return false;
  // "Can I open an account online" is a question. "Can I minimize the screen" is "can you", misheard.
  return !/\b(?:can|could) (?:i|we)\b/i.test(words) || things.test(s) && s.split(' ').length <= 8 && !/\b(?:without|offline|legally|if|or|when|while|online|on my (?:phone|tv|ipad))\b/.test(s);
}

const names: [RegExp, RegExp][] = [
  [/^(?:brave?|breve|rave|bre?a?k ?out|brake ?out)$/, /^brave/i], [/^(?:google )?(?:chrome|crome|krome)$/, /^google chrome$/i], [/^safari$/, /^safari$/i], [/^firefox$/, /firefox$/i], [/^(?:microsoft )?edge$/, /^microsoft edge$/i], [/^arc$/, /^arc$/i],
];
const named = '(?:brave?|breve|rave|bre?a?k ?out|brake ?out|google chrome|chrome|crome|krome|safari|firefox|microsoft edge|edge|arc)';
const count: Record<string, number> = { one: 1, first: 1, '1st': 1, two: 2, second: 2, '2nd': 2, to: 2, too: 2, three: 3, third: 3, '3rd': 3, four: 4, fourth: 4, '4th': 4, for: 4, five: 5, fifth: 5, '5th': 5, six: 6, sixth: 6, '6th': 6, seven: 7, seventh: 7, '7th': 7, eight: 8, eighth: 8, '8th': 8 };
const tens: Record<string, number> = { ten: 10, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100 };
const num = (w: string) => (/^\d+$/.test(w) ? Number(w) : count[w] ?? tens[w] ?? NaN);
const tubeOf = (k: Known) => k.site === 'youtube';
const film = '(?:video|trailer|movie|film|clip|song|episode|teaser|short)';

const ones = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
/** A number as it was said: "45", "ten", "twenty five". */
const heardNumber = (w: string): number => { if (/^\d+$/.test(w)) return Number(w); const [a, b] = w.split(/[ -]/); return ones.includes(a!) && !b ? ones.indexOf(a!) : tens[a!] && !b ? tens[a!]! : tens[a!] && ones.indexOf(b!) > 0 && ones.indexOf(b!) < 10 ? tens[a!]! + ones.indexOf(b!) : NaN; };
const digitsOr = '(?:\\d+|[a-z]+(?:[ -][a-z]+)?)';
/** How far to go in a video, once "a", "an" and "the" are gone: "10 seconds", "minute and half", "few seconds", "bit". */
const much = `(?:${digitsOr} (?:seconds?|secs?)|\\d+s|(?:${digitsOr} )?(?:and half )?(?:minutes?|mins?)(?: and half)?(?: (?:and )?${digitsOr} (?:seconds?|secs?))?|half minute|(?:very |tiny )?(?:little bit|little|bit|few seconds|some seconds|few secs|couple of seconds|couple seconds)(?: more)?)`;
/** The seconds in it, or null when it is no length of time. */
function span(text: string): number | null {
  let m: RegExpExecArray | null;
  if (/^(?:very |tiny )?(?:little bit|little|bit|few seconds|some seconds|few secs|couple of seconds|couple seconds)(?: more)?$/.test(text)) return 10;
  if (text === 'half minute') return 30;
  if ((m = /^(\d+)s$/.exec(text)) || (m = new RegExp(`^(${digitsOr}) (?:seconds?|secs?)$`).exec(text))) { const n = heardNumber(m[1]!); return Number.isFinite(n) ? n : null; }
  if ((m = new RegExp(`^(?:(${digitsOr}) )??(and half )?(?:minutes?|mins?)( and half)?(?: (?:and )?(${digitsOr}) (?:seconds?|secs?))?$`).exec(text))) {
    const n = m[1] ? heardNumber(m[1]) : 1, more = m[4] ? heardNumber(m[4]) : 0; if (m[1] === 'half' && !m[2] && !m[3] && !m[4]) return 30;
    return Number.isFinite(n) && Number.isFinite(more) && !(m[2] && m[3]) ? n * 60 + (m[2] || m[3] ? 30 : 0) + more : null;
  }
  return null;
}

export function everyday(words: string, k: Known): Quick[] | null {
  if (words.length > 120) return null;
  const s = core(words), t = s.replace(/\b(?:the|this|that|my|a|an|current)\b/g, ' ').replace(/\s+/g, ' ').trim();   // t: without the little words that change nothing
  const c = k.mac ? 'cmd' : 'ctrl', key = (keys: string, say: string, times = 1): Quick[] => Array.from({ length: times }, () => ({ do: 'keys', keys, say }));
  let m: RegExpExecArray | null;
  const inBrowser = browsers.test(k.app ?? ''), firefox = (a: string) => /firefox/i.test(a);
  /** Keys for a browser: the one they named, or the one in front. Null when it is not known to be one. */
  const inThe = (name: string | undefined, keys: (app: string) => string, say: string, always: boolean): Quick[] | null => {
    if (!name) return always || inBrowser ? key(keys(k.app ?? ''), say) : null;
    const it = names.find(([heard]) => heard.test(name))?.[1], app = it && k.apps.find((a) => it.test(a)); if (!app) return null;
    return [...(k.app === app ? [] : [{ do: 'app', name: app } as const]), ...key(keys(app), say)];
  };

  // Tabs and windows
  const make = '(?:(?:open|create|start|make|get|give|add|launch|show)(?: up)?(?: me)? )?', fresh = '(?:brand )?(?:new|another|one more|one new|fresh|extra|blank|empty)';
  if ((m = new RegExp(`^${make}${fresh}(?: (${named}))?(?: browser)? (tab|window)(?: (?:in|on) (?:(${named})|browser))?$`).exec(t))) return inThe(m[1] ?? m[3], () => `${c}+${m![2] === 'tab' ? 't' : 'n'}`, m[2] === 'tab' ? 'New tab' : 'New window', true);
  if (/^(?:open|create|add) (?:up )?(?:one )?tab$/.test(t)) return key(`${c}+t`, 'New tab');
  if ((m = new RegExp(`^(?:go |switch to |${make})(?:${fresh} )?(?:(${named}) )?(?:private|incognito|in ?private)(?: browsing)?(?: (?:window|tab|mode))?(?: (?:in|on) (${named}))?$`).exec(t)) && /window|tab|mode|browsing|incognito/.test(t)) return inThe(m[1] ?? m[2], (a) => `${c}+shift+${firefox(a) ? 'p' : 'n'}`, 'New private window', false);
  if (/^(?:close|shut)(?: down)? (?:one )?tab$/.test(t)) return key(`${c}+w`, 'Closed the tab');
  if ((m = /^(?:close|shut)(?: down)? (?:all )?(?:of )?(?:(?:the )?other tabs|(?:the )?tabs (?:except|except for|but|other than|apart from) (.+))$/.exec(s)) || /^(?:keep only|only keep) (?:this|the current) tab(?: open)?$/.test(s)) {
    // Only Safari has a key for it. "Except the YouTube" is this tab only while YouTube is in front.
    const keep = (m?.[1] ?? '').replace(/^(?:the|this|my) /, '').replace(/ (?:tab|one|page)$/, '');
    return k.mac && k.app === 'Safari' && (/^(?:|this|one|current|tab)$/.test(keep) || keep === k.site || keep === 'you tube' && k.site === 'youtube') ? key('alt+cmd+w', 'Closed the other tabs') : null;
  }
  if (/^(?:(?:re-?open|bring back|restore|get back|undo close) (?:(?:last|recently|just|previous|recent) )*(?:closed )?tab(?: (?:again|back|i (?:just )?closed))?|open (?:(?:last|recently|just|previous) )*closed tab(?: again| back)?|(?:open|bring|get) (?:(?:last|closed|previous) )*tab (?:back|i (?:just )?closed|again i closed)(?: again)?)$/.test(t)) return key(`${c}+shift+t`, 'Opened it again');
  const go = '(?:(?:go|move|switch|change|jump|shift|get)(?: back)?(?: over)? to |show(?: me)? |open )?';
  if (new RegExp(`^(?:${go}(?:next|right) tab|${go}tab (?:on|to) (?:right|right side)|switch tabs?|change tabs?|(?:go|switch|move|change) to (?:another|other|different) tab)$`).test(t)) return key('ctrl+tab', 'Next tab');
  if (new RegExp(`^(?:${go}(?:previous|left|prior) tab|${go}tab (?:before|(?:on|to) (?:left|left side)))$`).test(t)) return key('ctrl+shift+tab', 'Previous tab');
  if (inBrowser && ((m = /^(?:(?:go|move|switch|change|jump) to |open |show(?: me)? )tab (?:number |no )?(\w+)$/.exec(t)) || (m = /^(?:(?:go|move|switch|change|jump) to |open |show(?: me)? )?(\w+) tab$/.exec(t)) || (m = /^tab (?:number |no )?(\d)$/.exec(t)))) { const n = num(m[1]!); if (n >= 1 && n <= 8) return key(`${c}+${n}`, `Tab ${n}`); }

  // The page
  if (/^(?:(?:go|move|take me|take) (?:one )?(?:page )?back(?: (?:(?:one |to (?:previous|last) )?page))?|(?:go to )?previous page|one page back)$/.test(t)) return key(k.mac ? 'cmd+[' : 'alt+left', 'Went back');
  if (/^(?:go|move|take me) (?:one page )?forward(?: one page)?$/.test(t)) return key(k.mac ? 'cmd+]' : 'alt+right', 'Went forward');
  if (/^(?:hard|force|full) (?:refresh|reload)(?: (?:it|page|tab|website|site))?$/.test(t) && inBrowser) return key(`${c}+shift+r`, 'Refreshed');
  if (/^(?:refresh|reload)(?: (?:it|page|tab|website|web page|webpage|site|browser))?(?: again)?$/.test(t)) return key(`${c}+r`, 'Refreshed');
  if ((m = /^(?:(?:go|scroll|jump|move|take me|get)(?: all way)?(?: back)?(?: (?:up|down))? to (?:very )?)?(top|bottom|end)(?: of (?:page|screen|website|site|article|document))?$/.exec(t)) && t.includes(' ')) { const up = m[1] === 'top'; return key(k.mac ? (up ? 'cmd+up' : 'cmd+down') : up ? 'ctrl+home' : 'ctrl+end', up ? 'At the top' : 'At the bottom'); }
  if ((m = /^(?:scroll|go) all way (up|down)$/.exec(t))) return key(k.mac ? `cmd+${m[1]}` : m[1] === 'up' ? 'ctrl+home' : 'ctrl+end', m[1] === 'up' ? 'At the top' : 'At the bottom');
  if ((m = /^page (up|down)$/.exec(t)) || (m = /^(?:(?:scroll|move|go)(?: back)?) (?:(?:page|little|bit|little bit|further|slowly|slightly) )?(up|down)(?: page)?(?: (?:little|bit|little bit|some|more|further|lot|slowly|slightly|again|(?:\w+) times|twice|once))*$/.exec(t)) || (m = /^(?:scroll|scroll page|keep scrolling|keep on scrolling|continue scrolling|scroll on)()(?: (?:little|bit|little bit|some|more|further|lot|slowly|down))*$/.exec(t))) {
    const times = /\btwice\b/.test(t) ? 2 : num(/(\w+) times$/.exec(t)?.[1] ?? 'one'); if (!(times >= 1 && times <= 5)) return null;
    return [{ do: 'scroll', dy: (m[1] === 'up' ? -1 : 1) * (/\b(?:little|bit|slowly|slightly)\b/.test(t) ? 5 : /\blot\b/.test(t) ? 30 : 12) * times }];
  }
  if ((m = /^zoom (?:(?:page|screen|it) )?(in|out)(?: (?:on )?(?:page|screen|it))?(?: (?:little|bit|little bit|more|again))*$/.exec(t))) return /excel/i.test(k.app ?? '') ? null : key(m[1] === 'in' ? `${c}+=` : `${c}+-`, m[1] === 'in' ? 'Zoomed in' : 'Zoomed out');
  if (/^(?:make|do) (?:it|text|letters|page|font|words) (?:bit |little |little bit )?(?:bigger|larger)$/.test(t) && inBrowser && !/ it /.test(t)) return key(`${c}+=`, 'Zoomed in');
  if (/^(?:make|do) (?:text|letters|page|font|words) (?:bit |little |little bit )?smaller$/.test(t) && inBrowser) return key(`${c}+-`, 'Zoomed out');
  if (/^(?:reset (?:zoom|page zoom|zoom level)|(?:go back to |set |make )?(?:normal|default|actual|original) (?:zoom|page size)|zoom (?:back )?to (?:normal|100 percent|100|default)|(?:set )?zoom (?:to |at )?100(?: percent)?|undo zoom)$/.test(t)) return key(`${c}+0`, 'Normal size');
  if ((m = /^(?:find|search for|search|look for) (.{1,60}?) (?:on|in) (?:this|the|that|current) (?:page|web ?page|article)$/.exec(s)) && !/^(?:it|this|that|them|something|anything|(?:out|where|when|how|what|who|if|whether) .*)$|\b(?:ones?|cheapest|best|biggest|smallest|highest|lowest|mistakes?|errors?|typos?|answers?|difference|main|important)\b/.test(m[1]!) && !/ (?:and|then) /.test(m[1]!)) {
    const at = words.toLowerCase().lastIndexOf(m[1]!), what = at < 0 ? m[1]! : words.slice(at, at + m[1]!.length); return [...key(`${c}+f`, ''), { do: 'type', text: what.replace(/^(?:the )?word (?=\S)/i, '').replace(/^["“]|["”]$/g, ''), enter: false }];
  }

  if (inBrowser) {
    const chromium = /chrome|brave|edge/i.test(k.app!), safari = k.app === 'Safari';
    if (/^(?:bookmark (?:page|site|website|it|tab)|(?:add|save) (?:page|site|website|it|tab) (?:to|in) (?:bookmarks|favou?rites))$/.test(t)) return key(`${c}+d`, 'The bookmark box is open');
    if (/^(?:open|show|show me|go to) (?:browsing |browser |search |web )?history$/.test(t) && !tubeOf(k) && (chromium || safari && k.mac)) return key(k.mac ? 'cmd+y' : 'ctrl+h', 'Your history');
    if (/^(?:open|show|show me) downloads (?:in|on) (?:browser|chrome|brave|edge|safari)$/.test(t) && (chromium || safari && k.mac)) return key(!k.mac ? 'ctrl+j' : safari ? 'alt+cmd+l' : 'cmd+shift+j', 'Your downloads');
  }
  // A window with several tabs has its own key. On Windows only browsers are sure to have one that asks nothing else of the computer.
  if (/^close (?:whole |entire )?(?:browser )?window$/.test(t) && k.app && (inBrowser || !/browser/.test(t)) && (k.mac || inBrowser)) return key(k.mac ? (inBrowser ? 'cmd+shift+w' : 'cmd+w') : 'ctrl+shift+w', 'Closed the window');

  // Videos on YouTube, through its own keys. They are letters, so they only go in while nothing is being written.
  const seen = k.app !== undefined, tube = k.site === 'youtube', on = (keys: string, say: string, times = 1): Quick[] => key(keys, say, times).map((q) => ({ ...q, page: true }) as Quick), it = `(?:it|${film})`;
  if (tube) {
    if (new RegExp(`^(?:(?:go|jump|skip|move|take(?: me)?|take it|seek|put it|play)(?: ${it})? (?:to|from|in|at) )?(?:exact )?(?:middle|center|half|half ?way|half way point|mid|50 percent)(?: (?:of|in) ${it})?$`).test(t) || /^(?:go|jump|skip) half ?way(?: through (?:it|video|trailer|movie))?$/.test(t)) return on('5', 'In the middle');
    if ((m = new RegExp(`^(?:go|jump|skip|seek) to ([1-9])0 percent(?: of ${it})?$`).exec(t))) return on(m[1]!, `At ${m[1]}0 percent`);
    if (new RegExp(`^(?:(?:go|jump|skip|move|take(?: me)?|take it)(?: back)? to (?:very )?(?:start|starting|beginning|begining)(?: of ${it})?|(?:play|start|run)(?: ${it})? (?:again )?from (?:(?:very )?(?:start|starting|beginning|begining)|first)|(?:restart|replay)(?: ${it})?|(?:play|start) ${it} (?:again|over|all over again)|start ${film} over|start (?:all )?over(?: again)?|(?:play|start) (?:all over )?again|from (?:very )?(?:start|beginning)|once more from (?:start|beginning))$`).test(t)) return on('0', 'From the start');
    // "Forward 10 seconds", "skip ten seconds ahead", "go a bit back", "forward a minute and a half". Five seconds is an arrow key, ten a letter.
    const mover = `(?:(?:go|skip|jump|move|take|play|bring|push|seek|scrub|wind|put|fast)(?: ${it})? )?`, way = '(back|backwards?|forwards?|ahead|rewind)', by = '(?:(?:by|for) )?';
    // "Again", "or so" and "in the video" change nothing. "More" does: "forward more" is no page of the browser.
    const again = t.replace(/^(?:again|once more|once again) /, '').replace(/ (?:again|or so|once more|once again)$/, '').replace(new RegExp(` (?:in|of|on) ${it}$`), ''), v = again.replace(/ (?:some more|bit more|little more|more)$/, '').replace(/\b(?:another|one more) (?=\S+ (?:seconds?|secs?|minutes?|mins?)\b)/, '').replace(/\b(\w+) more (seconds?|secs?|minutes?|mins?)\b/, '$1 $2');
    if ((m = new RegExp(`^${mover}(?:fast )?${way}(?: ${it})?(?: ${by}(${much}))?$`).exec(v)) && !/^(?:go|move|take|bring|put|push|play|wind|seek|scrub)?(?: it)? ?(?:back|forward|ahead)$/.test(again) || (m = new RegExp(`^${mover}${by}(${much}) ${way}$`).exec(v)) && (m = [m[0], m[2]!, m[1]!] as unknown as RegExpExecArray) || (m = new RegExp(`^(skip|jump)(?: ahead| forward)? (${much})$`).exec(v))
      // "Forward 20": after these two words a bare number is seconds.
      || (m = new RegExp(`^(?:fast )?(forward|rewind)(?: ${it})?(?: by)? (\\d+)$`).exec(v)) && (m = [m[0], m[1]!, `${m[2]} seconds`] as unknown as RegExpExecArray)) {
      const back = /back|rewind/.test(m[1]!), n = m[2] ? span(m[2]) : 10, tens = n === null ? 0 : Math.floor(n / 10);
      if (n === null || n < 5 || n > 120 || n % 5) return null;
      const say = `${back ? 'Back' : 'Forward'} ${n < 60 ? `${n} seconds` : `${Math.floor(n / 60)} minute${n < 120 ? '' : 's'}${n % 60 ? ` ${n % 60} seconds` : ''}`}`;
      return [...on(back ? 'j' : 'l', say, tens), ...(n % 10 ? on(back ? 'left' : 'right', say) : [])];
    }
    if (/^(?:faster|speed (?:it )?up|speed up (?:video|trailer|movie)|speed (?:video|trailer|movie) up|(?:play|make|run) (?:it|video|trailer|movie) (?:bit |little |little bit )?faster|(?:increase|raise) (?:playback |video )?speed)(?: (?:little bit|little|bit|more|slightly))*$/.test(t)) return on('shift+.', 'Faster');
    if (/^(?:slower|slow (?:it )?down|slow down (?:video|trailer|movie)|slow (?:video|trailer|movie) down|(?:play|make|run) (?:it|video|trailer|movie) (?:bit |little |little bit )?slower|(?:decrease|reduce|lower) (?:playback |video )?speed)(?: (?:little bit|little|bit|more|slightly))*$/.test(t)) return on('shift+,', 'Slower');
    if (/^(?:(?:turn on|turn off|switch to|go to|open|enter|exit|leave|use|put it in|play in) )?(?:theater|theatre|cinema) mode(?: (?:on|off))?$/.test(t)) return on('t', 'Switched theater mode');
    if (/^(?:(?:turn|switch|put) (?:on|off) (?:captions?|subtitles?|sub titles|cc|closed captions?)|(?:turn|switch|put) (?:captions?|subtitles?|sub titles|cc|closed captions?) (?:on|off)|(?:show|hide|enable|disable|add|remove)(?: me)? (?:captions?|subtitles?|sub titles|cc)|captions?|subtitles?|(?:captions?|subtitles?) (?:on|off))$/.test(t)) return on('c', 'Switched the captions');
    if (new RegExp(`^(?:un)?mute ${film}$`).test(t)) return on('m', t.startsWith('un') ? 'Sound on' : 'Muted');
    if (new RegExp(`^(?:continue|resume|(?:continue|resume|keep) (?:playing|watching|${it})(?: ${it})?)$`).test(t)) return on('k', 'Playing');
    if (/^(?:play |go to |skip to |show |open )?next (?:video|one|song|trailer|short)$/.test(t) && !/short|one/.test(t) || /^skip (?:video|song|trailer)$/.test(t)) return on('shift+n', 'Next');
    if (/^(?:play |go to |go back to )?previous (?:video|song)$/.test(t)) return on('shift+p', 'Previous');
  }
  // Music and videos anywhere, with the keys every player listens to.
  const tune = `(?:${film}|music|songs|audio|track|playback)`;
  if (new RegExp(`^(?:pause(?: (?:it|${tune}))?|(?:stop|hold)(?: playing)? ${tune})(?: for (?:second|sec|moment|minute|bit|while|one second|one minute|few seconds))?$`).test(t)) return key('playpause', 'Paused');
  if (/^(?:play|play it)$/.test(s) || new RegExp(`^(?:resume|unpause|un pause|continue)(?: playing)? (?:it|${tune})$|^(?:play|start|put on) (?:some )?(?:music|video)$|^(?:resume|unpause)$|^continue playing$`).test(t)) return seen || !/^(?:continue|resume)/.test(t) || /music|song/.test(t) || t === 'resume' ? key('playpause', 'Playing') : null;
  if (/^(?:(?:play|go to|skip to|change to) )?next (?:song|track|music)$|^skip (?:song|track|music)$|^change song$/.test(t)) return key('nexttrack', 'Next');
  if (/^(?:(?:play|go to|go back to) )?(?:previous|last) (?:song|track)(?: again)?$/.test(t)) return key('prevtrack', 'Previous');

  // Sound and light
  const snd = '(?:volume|sound|audio|music)', bit = '(?: (?:by )?(?:lot|bit|touch|notch|little|little bit|tiny bit|tad|some|more|slightly|again))*';
  // A video may have its own switch, so the page in front is looked at first.
  if (new RegExp(`^(?:mute(?: (?:it|${snd}|computer|laptop|mac|pc|system))?|turn off ${snd}|turn ${snd} off|(?:sound|volume) off|(?:make it )?silent|silence)$`).test(t) || seen && new RegExp(`^mute ${film}$`).test(t)) return key('mute', 'Muted');
  if (new RegExp(`^(?:unmute(?: (?:it|${snd}|computer|laptop|mac|pc))?|un mute|turn on (?:volume|sound|audio)|turn (?:volume|sound|audio) (?:back )?on|(?:sound|volume) (?:back )?on)$`).test(t)) return key('volumeup', 'Sound on');
  const lot = /\b(?:lot|way)\b/.test(t) ? 6 : 2;
  if (new RegExp(`^(?:(?:turn|crank|put|bump|pump|push|bring|take) up ${snd}${bit}|(?:turn|crank|bring|put|bump|nudge|push) (?:it|${snd}) (?:way |right )?up${bit}|(?:it's|it is|its|${snd} is) too (?:quiet|low)|(?:increase|raise|boost|up) ${snd}${bit}|${snd} (?:up|increase|high|higher)${bit}|(?:make it |(?:play )?it |bit |little |little bit |more )*(?:louder)${bit}|(?:more|bit more|little more) volume)$`).test(t)) return key('volumeup', 'Louder', lot);
  if (new RegExp(`^(?:(?:turn|bring|take|put|tone) down ${snd}${bit}|(?:turn|bring|put|knock|nudge) (?:it|${snd}) (?:way |right )?down${bit}|(?:decrease|lower|reduce|down|less) ${snd}${bit}|${snd} (?:down|decrease|low|lower|less)${bit}|(?:make it |bit |little |little bit |more )*(?:quieter|softer)${bit}|(?:it's|it is|its|${snd} is) too loud)$`).test(t)) return key('volumedown', 'Quieter', lot);
  // Sixteen presses go all the way on a Mac, so any level can be reached by going down first and then up.
  if (k.mac && (m = /^(?:(?:set|put|make|turn|change|keep|increase|decrease|reduce|raise|lower|bring)(?: up| down)? (?=.* (?:to|at) |.*(?:full|max|half))|(?:set|put|make|keep) )?(?:volume|sound)(?: up| down)?(?: level)? (?:to |at )?(?:(\d{1,3}|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)(?: percent)|(half|full|max|maximum))$/.exec(t) ?? /^(full|max|maximum|half) volume$/.exec(t) ?? /^(?:set|put|turn|change|keep|bring|make) (?:volume|sound)(?: up| down)? (?:to|at) ([1-9]\d|100)$/.exec(t) ?? /^(?:volume|sound) ([1-9]\d|100)$/.exec(t))) {
    const w = m[1] && !/^(?:max|full|half)/.test(m[1]) ? num(m[1]) : (m[2] ?? m[1]) === 'half' ? 50 : 100, ups = Math.round(w * 16 / 100); if (w > 100) return null;
    return w === 100 ? key('volumeup', 'As loud as it goes', 16) : [...key('volumedown', 'Volume at the lowest', 16), ...key('volumeup', `Volume at about ${w} percent`, ups)];
  }
  if (k.mac) {
    const lit = '(?:brightness|screen brightness|display brightness)', shown = '(?:it|screen|display)', by = /\blot\b/.test(t) ? 6 : 3;
    // Sixteen steps here too, so a level is reached from the bottom.
    if ((m = new RegExp(`^(?:(?:set|put|make|turn|change|keep|bring|increase|decrease|reduce|raise|lower) )?${lit}(?: up| down)?(?: level)? (?:to |at )?(?:(\\d{1,3}|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred) percent|(half|full|max|maximum))$`).exec(t) ?? new RegExp(`^(full|max|maximum|half) ${lit}$`).exec(t))) {
      const w = m[1] && !/^(?:max|full|half)/.test(m[1]) ? num(m[1]) : (m[2] ?? m[1]) === 'half' ? 50 : 100; if (!(w >= 0 && w <= 100)) return null;
      return w === 100 ? key('brightnessup', 'As bright as it goes', 16) : [...key('brightnessdown', 'Brightness at the lowest', 16), ...key('brightnessup', `Brightness at about ${w} percent`, Math.round(w * 16 / 100))];
    }
    if (new RegExp(`^(?:(?:turn|bring|take|put|bump) up ${lit}${bit}|turn ${lit} up${bit}|(?:increase|raise|up) ${lit}${bit}|${lit} (?:up|increase|higher|high)${bit}|(?:make ${shown} )?(?:bit |little |little bit )?brighter${bit}|(?:${shown} is |its |it's |it’s )?too (?:dark|dim))$`).test(t)) return key('brightnessup', 'Brighter', by);
    if (new RegExp(`^(?:(?:turn|bring|take|tone) down ${lit}${bit}|turn ${lit} (?:right |way )?down${bit}|(?:decrease|lower|reduce|down|dim|less) (?:${lit}|screen|display)${bit}|${lit} (?:down|decrease|lower|low)${bit}|(?:make ${shown} )?(?:bit |little |little bit )?(?:dimmer|darker)${bit}|(?:${shown} is |its |it's |it’s )?too bright)$`).test(t)) return key('brightnessdown', 'Dimmer', by);
  }

  // The computer
  if (/^(?:(?:take|grab|capture|get|click)(?: me)? (?:one )?(?:full )?(?:screenshot|screen ?shot|screen shot|screen capture)(?: of(?: (?:screen|it|page|whole screen|entire screen))?)?|(?:screenshot|screen shot)(?: (?:it|screen|page))?|capture (?:whole |entire )?screen)$/.test(t)) return key(k.mac ? 'cmd+shift+3' : 'win+printscreen', k.mac ? 'The screenshot is on your desktop' : 'The screenshot is in Pictures, Screenshots');
  if (/^(?:(?:take|grab|capture) )?(?:partial screenshot|(?:screenshot|screen shot|capture) (?:of )?(?:just |only )?(?:part|section|area|portion)(?: of(?: (?:screen|page))?)?|(?:screenshot|screen shot) of (?:just |only )?(?:part|section|area|portion)(?: of(?: (?:screen|page))?)?|part of (?:screen|page))$/.test(t) && /screen|capture/.test(t)) return key(k.mac ? 'cmd+shift+4' : 'win+shift+s', k.mac ? 'Drag over the part you want. The picture goes to your desktop' : 'Drag over the part you want');
  if (k.mac && /^(?:record (?:screen|computer screen|mac screen)|(?:start|do|make|take) screen ?recording|screen ?record(?:ing)?)$/.test(t)) return key('cmd+shift+5', 'Choose what to record, then press Record');
  if (/^(?:open|show|bring up)(?: me)? (?:emojis?|emoji (?:panel|picker|keyboard|menu))$/.test(t)) return key(k.mac ? 'ctrl+cmd+space' : 'win+.', 'Pick an emoji');
  if (/^(?:undo(?: (?:it|last (?:thing|step|change|action|one)|what you (?:just )?did))?|take it back)$/.test(t)) return key(`${c}+z`, 'Undone');
  if (/^redo(?: (?:it|last (?:thing|step|change)))?$/.test(t)) return key(k.mac ? 'cmd+shift+z' : 'ctrl+y', 'Redone');
  if (/^copy(?: (?:it|text|selected text|selection|selected))?$/.test(t)) return key(`${c}+c`, 'Copied');
  if (/^paste(?: (?:it|text))?(?: (?:here|there|in here))?$/.test(t)) return key(`${c}+v`, 'Pasted');
  if (/^cut(?: (?:it|text|selected text|selection))$/.test(t)) return key(`${c}+x`, 'Cut');
  if (/^(?:select|highlight|mark) (?:all|everything|all (?:of )?(?:it|text)|whole (?:text|page|thing)|entire (?:text|page))(?: (?:here|on page))?$/.test(t)) return key(`${c}+a`, 'Selected everything');
  if (/^(?:save(?: (?:it|file|document|changes|work))?)$/.test(t)) return key(`${c}+s`, 'Saved');
  if (/^(?:print(?: (?:it|page|document|file|out|it out))?|take print ?out(?: of(?: (?:it|page|document))?)?)$/.test(t)) return key(`${c}+p`, 'Ready to print');
  if (/^lock(?: up)? (?:it|screen|computer|laptop|mac|mac ?book|pc|system|desktop)$/.test(t)) return key(k.mac ? 'ctrl+cmd+q' : 'lock', 'Locked');
  // A Mac has no sure key for these two.
  if (!k.mac && /^(?:show(?: me)? desktop|go to desktop|minimize (?:everything|all windows|all))$/.test(t)) return key('win+d', 'The desktop');
  if (!k.mac && /^(?:(?:go|switch|move)(?: back)? to (?:last|previous|other) (?:app|application|window|program)|switch (?:apps?|windows?|applications?))$/.test(t)) return key('alt+tab', 'Switched');
  return null;
}
