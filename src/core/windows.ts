import { repaired } from './words.ts';

/**
 * Moving windows about: smaller, bigger, full screen, one half. The words are the ones people really say, also when
 * the recognizer writes "can I" for "can you". Anything about something else returns null and goes to the model.
 */
export type How = 'minimize' | 'full' | 'leave' | 'maximize' | 'left' | 'right' | 'top' | 'bottom' | 'center' | 'restore';
export interface Wish { how: How; app: string | null; video: boolean }

const lead = /^(?:(?:hey|hi|ok|okay|so|and|then|now|also|please|kindly|just|asku|can|could|will|would|you|u|i|want|need|ask|asked|told|am asking|to|like|quickly|simply|do|one thing) )+/, moved = '(?:put|move|snap|send|keep|place|shift|take|push|shove|stick|pop|drag|slide|throw|bring|make)';
const tail = /(?: (?:please|now|for me|right now|quickly|asku|once|again|only|also|okay|ok|thanks|thank you|a bit|a little|if you can|(?:can|will|would|could) you|yaar))+$/;
/** What a window is called, and what a playing video is called. */
const window = '(?:it|this|that|this one|that one|(?:the|this|that|my|your|current|whole|entire|a)? ?(?:current |whole |entire |browser |app )?(?:window|screen|app|application|browser|tab|page|display|view))', film = '(?:the |this |that |my )?(?:video|movie|trailer|song|film|clip|player|show|episode|match)';
const thing = `(?: (?:${window}|${film}))?`;
const small = 'minimi[sz]e|minimi[sz]ing|minimum|minimi[sz]ed|mini mi[sz]e|shrink down|put away|collapse', big = 'maximi[sz]e|maximi[sz]ed|maximum|enlarge|expand|increase|extend|make bigger|bigger|widen', full = '(?:the )?(?:full|fool|whole|entire)[ -]?(?:screen|scream|size|view|window)|fullscreen';
const side: Record<string, How> = { left: 'left', right: 'right', top: 'top', upper: 'top', bottom: 'bottom', lower: 'bottom' };
const only = (s: string, re: string) => new RegExp(`^(?:${re})$`).test(s);

/** `apps` turns a spoken name into the name of an app on this computer, or null. */
export function windowWish(words: string, app: (name: string) => string | null): Wish[] | null {
  let s = repaired(words).toLowerCase().replace(/[“”"'’]/g, '').replace(/[.,!?…]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s || s.length > 110 || /^(?:how|why|what|when|where|who|is|are|does|did|dont|do not|never|tell me)\b/.test(s)) return null;
  s = s.replace(lead, '').replace(tail, '').replace(tail, '').trim();
  const video = new RegExp(`\\b${film}\\b`).test(s), one = (how: How, name: string | null = null): Wish[] => [{ how, app: name, video }];
  // "Put Safari on the left and Word on the right"
  const two = /^(?:put|keep|place|move|set|open|show) (.+?) (?:on|to|in|at) (?:the |my )?(left|right)(?: half| side)?(?: side)?(?: of (?:the |my )?screen)? and (?:put |keep |place |move )?(.+?) (?:on|to|in|at) (?:the |my )?(left|right)(?: half| side)?(?: side)?(?: of (?:the |my )?screen)?$/.exec(s);
  if (two) { const a = app(two[1]!), b = app(two[3]!); return a && b && two[2] !== two[4] ? [{ how: side[two[2]!]!, app: a, video: false }, { how: side[two[4]!]!, app: b, video: false }] : null; }
  s = s.replace(/^(?:press|click|hit|tap|select|choose|push)(?: on)? (?:the |on )?(?=(?:full|fool|mini|maxi|exit))/, '').replace(/^(?:full|fool)[ -]?(?:screen|scream) (?:button|icon|option|mode|on)$/, 'full screen').replace(new RegExp(`^(?:open|show|play|do|get) (?:the )?((?:full)[ -]?screen) (?:of|for|on|with) (${film})$`), '$1 $2').replace(/^(?:minimi[sz]e|maximi[sz]e) (?:button|icon)$/, (x) => x.split(' ')[0]!);
  // Leaving full screen comes before entering it: "exit full screen" has both words in it.
  if (only(s, `(?:exit|leave|close|stop|quit|get out of|come out of|go out of|turn off|remove|undo|cancel|end)(?: from)? (?:${full})(?: mode)?|(?:make|bring|put|take)${thing} out of (?:${full})(?: mode)?|(?:exit|come out)${thing} from (?:${full})(?: mode)?|not (?:${full})`)) return one('leave');
  // Both halves of "minimise and keep it to half of the screen" mean one thing: half of the screen.
  const half = new RegExp(`^(?:(?:${small}|resize|reduce)${thing} (?:and|to|then) )?(?:(?:make|keep|put|move|set|snap|place|send|take|bring|show|resize|reduce|open|get) )?(?:${window} |${film} )?(?:only )?(?:is |be )?(?:on|to|in|at|into|for)? ?(?:the |a |my )?(?:(left|right|top|bottom|upper|lower) )?(?:side )?(?:half|1/2)(?: (left|right|top|bottom))?(?: side)?(?: of)?(?: the| my| this)?(?: screen| display| window| page)?(?: (?:on|to|at) (?:the )?(left|right|top|bottom)(?: side)?)?$`).exec(s);
  if (half) return one(side[half[1] ?? half[2] ?? half[3] ?? 'left']!);
  let m = new RegExp(`^${moved} (.+?) (?:on|to|at) (?:the |my )?(left|right)(?: hand)?(?: half)?(?: side)?(?: of)?(?: the| my)?(?: screen| display)?$`).exec(s);
  if (m) { if (only(m[1]!, window) || only(m[1]!, film)) return one(side[m[2]!]!); const a = app(m[1]!); return a ? one(side[m[2]!]!, a) : null; }
  if (only(s, `(?:put|move|bring|keep|place|send)${thing} (?:to|in|at|on) (?:the )?(?:cent(?:er|re)|middle)(?: of)?(?: the| my)?(?: screen)?|cent(?:er|re)(?: the| this)? window|${window} (?:in|to|at) the (?:cent(?:er|re)|middle)(?: of the screen)?`)) return one('center');
  if (only(s, `(?:${small})(?:${thing})(?: down)?|(?:make|get|put|keep|turn)${thing} (?:${small})|(?:hide|put away|send away) (?:the |this )?(?:window|app)|(?:make|put|send|bring|take)${thing} (?:to |in |into )?(?:the )?(?:dock|taskbar)`)) return one('minimize');
  if (only(s, `(?:${full})(?: mode)?${thing}|(?:make|put|keep|turn|set|get|bring|open|show|play|watch|view|use|take|see|go|go to|switch to|enter|change|turn on|do|give me|want|display|increase|maximi[sz]e|expand)${thing}(?: (?:on|in|to|into|as|at|is|the))* (?:${full})(?: mode)?|(?:make|put|play|show|open)${thing} full|full|${film} (?:in |on |to )?(?:${full})`)) return s === 'full' && !/\bask|\b(?:make|go|you)\b/.test(words.toLowerCase()) ? null : one('full');
  if (only(s, `(?:${big})(?: the size of| size of)?${thing}(?: size)?|(?:make|get|keep|turn)${thing} (?:a (?:bit|little) )?(?:${big}|big|larger|large|wider)|(?:(?:make|let|have)${thing} )?(?:fill|cover|use|take)(?: up)? the (?:whole |entire |full )?screen(?: with (?:it|this))?`)) return one('maximize');
  if (only(s, `(?:restore|unminimi[sz]e|bring back|get back|reopen|open back)(?: the| this| that)? (?:last |minimi[sz]ed )?(?:window|size|app)|(?:make|put|bring)${thing} (?:back )?(?:to )?(?:the )?(?:normal|original|previous|old)(?: size)?|(?:normal|original|previous) size`)) return one('restore');
  // The same with the name of an app: "minimise Brave", "make Excel full screen".
  m = new RegExp(`^(?:(${small}|hide)|(${big})) (?:the |my )?(.+?)(?: app| window| browser)?$`).exec(s) ?? null;
  if (m) { const a = app(m[3]!); return a ? one(m[1] ? 'minimize' : 'maximize', a) : null; }
  m = new RegExp(`^(?:make|put|open|show|take|turn|keep|set) (?:the |my )?(.+?)(?: app| window| browser)? (?:in |to |into |on |as )?(?:(${full})(?: mode)?|(bigger|larger)|(${small}))$`).exec(s);
  if (m) { const a = app(m[1]!); return a ? one(m[2] ? 'full' : m[3] ? 'maximize' : 'minimize', a) : null; }
  return null;
}

export const windowSays: Record<How, string> = { minimize: 'Minimized', full: 'Full screen', leave: 'Out of full screen', maximize: 'Made it bigger', left: 'On the left half', right: 'On the right half', top: 'On the top half', bottom: 'On the bottom half', center: 'In the middle', restore: 'Back as it was' };
