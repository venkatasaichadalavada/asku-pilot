// "Turn off my lights", "set the thermostat to 70", "is the front door locked": home commands. No one system reaches
// every home, so Asku uses what there is, most dependable first: a Shortcut with a name that says the same (that is how
// Apple Home is used without a window), a command the person saved in Settings (a Shortcut, a web address, or a route),
// and only then the Home app or the Alexa site with a model. Nothing here touches the computer.
import { bare } from './everyday.ts';

export type HomeDo = 'on' | 'off' | 'toggle' | 'set' | 'dim' | 'brighten' | 'lock' | 'unlock' | 'open' | 'close' | 'ask' | 'scene';
export interface HomeAsk {
  do: HomeDo; /** One thing, in the singular: "light", "desk lamp", "front door", or "everything". */ thing: string; /** "bedroom", or nothing. */ room: string; /** "All the lights". */ all: boolean;
  value?: number; unit?: 'percent' | 'degrees'; /** For a question: what is asked about it. */ about?: 'on' | 'off' | 'locked' | 'unlocked' | 'open' | 'closed' | 'value';
}

const hello = /^(?:(?:hey|hi|ok|okay)[, ]+)?(?:asku[, ]+)?(?:(?:can|could|would|will) you |please |i want (?:you )?to |i need (?:you )?to |i'd like (?:you )?to |go ahead and )*(?:please )?/i;
const tail = /(?:[, ]+(?:please|now|for me|right now|thanks|thank you))+[.!? ]*$/i;
const rooms = 'bedroom|master bedroom|guest room|guest bedroom|living room|lounge|kitchen|bathroom|office|study|hallway|hall|garage|basement|attic|dining room|kids room|nursery|porch|patio|garden|backyard|front yard|balcony|upstairs|downstairs|entrance|entryway|laundry room|closet|den|outside|outdoor';
/** What can be in a home. The word a thing ends in decides: "desk lamp", "ceiling fan", "front door". */
const nouns = 'lights?|lamps?|bulbs?|led strips?|light strips?|fans?|thermostats?|heating|heaters?|heat|radiators?|ac|a\\.c\\.|a/c|air ?con(?:ditioner|ditioning)?|coolers?|plugs?|outlets?|sockets?|doors?|locks?|garage|gates?|blinds|shades|shutters|curtains|tv|television|vacuum|roomba|robot vacuum|sprinklers?|humidifier|dehumidifier|purifier|kettle|coffee (?:maker|machine)|speakers?|alarm system|security system|cameras?|water heater|geyser|everything|all';
const thingEnd = new RegExp(`\\b(?:${nouns})$`, 'i');
/** Words that make it about the computer or about something else. */
const notHome = /\b(?:wi-?fi|bluetooth|volume|sound|music|song|mic(?:rophone)?|webcam|screen|display|monitor|brightness|keyboard|backlight|flash ?light|torch|night ?(?:light|shift)|dark mode|light mode|light theme|theme|do not disturb|focus|notifications?|air ?drop|hotspot|vpn|location|caps lock|num lock|screen lock|lock screen|app|tab|window|file|folder|email|website|page|video|movie|game|timer|alarm clock|reminder|computer|laptop|mac|macbook|pc|phone|iphone|ipad|printer|mouse|trackpad|subtitles|captions|autoplay|sync|backup|firewall|airplane mode|flight mode|low power|battery saver|mirroring|dictation|siri|cortana|zoom|camera app|car|engine|trunk|fridge door of|photo|picture|image|document|sheet|menu|browser|chrome|safari|terminal|garage ?band|light ?room)\b/i;
const single = (w: string) => w.replace(/^(lights|lamps|bulbs|fans|plugs|outlets|sockets|doors|locks|gates|heaters|radiators|speakers|cameras|sprinklers|thermostats|coolers|led strips|light strips)$/, (m) => m.slice(0, -1));

/** A thing and its room from words such as "the bedroom lamp", "all the lights in the kitchen", "my desk lamp". */
function thingOf(said: string): { thing: string; room: string; all: boolean } | null {
  let t = said.toLowerCase().replace(/[.!?]+$/, '').replace(/\b(?:a\.c\.|a\/c|air ?con(?:ditioner|ditioning)?)(?=\s|$)/g, 'ac').replace(/\btelevision\b/g, 'tv').replace(/\s+/g, ' ').trim();
  const all = /^(?:all|every|each)\b|\ball (?:the|my|of)\b|^everything\b/.test(t);
  t = t.replace(/^(?:all (?:of )?(?:the |my )?|every |each |both )/, '').replace(/^(?:the|my|our|that|this|those|these) /, '');
  let room = ''; const where = new RegExp(`\\s(?:in|at|of|for|on) (?:the |my |our )?(${rooms})$`).exec(t); if (where) { room = where[1]!; t = t.slice(0, where.index); }
  if (/^garage doors?$/.test(t)) return { thing: 'garage door', room, all };
  const lead = new RegExp(`^(${rooms})(?:'s)? (.+)$`).exec(t); if (lead && !room && thingEnd.test(lead[2]!)) { room = lead[1]!; t = lead[2]!; }
  if (!t || t.split(' ').length > 4 || !thingEnd.test(t) || notHome.test(t)) return null;
  const words = t.split(' '), last = single(words.at(-1)!), thing = [...words.slice(0, -1), last].join(' ').replace(/^(?:all|everything)$/, 'everything');
  if (thing === 'garage' && !room) return { thing: 'garage door', room: '', all };
  return { thing, room: room.replace(/^lounge$/, 'living room').replace(/^hall$/, 'hallway'), all: all || thing === 'everything' };
}

/** What is asked of the home. `'computer'` for "turn on the computer", which he can only answer. Null for everything else. */
export function homeAsk(words: string): HomeAsk | 'computer' | null {
  const s = bare(bare(words).replace(hello, '').replace(tail, '')).replace(/[.!?]+$/, '').toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim(); let m: RegExpExecArray | null;
  if (!s || s.length > 120) return null;
  if (/^(?:turn on|switch on|power on|start|boot|boot up|wake|wake up|power up) (?:the |my |this )?(?:computer|pc|mac|macbook|laptop|desktop|machine)$/.test(s) || /^(?:turn|switch|power) (?:the |my |this )?(?:computer|pc|mac|macbook|laptop|desktop) on$/.test(s)) return 'computer';
  const of = (t: string, more: Omit<HomeAsk, 'thing' | 'room' | 'all'>): HomeAsk | null => { const it = thingOf(t); return it ? { ...it, ...more } : null; };
  const value = (n: string, unit: string | undefined, thing: string): Pick<HomeAsk, 'value' | 'unit'> => ({ value: Number(n), unit: /%|percent/.test(unit ?? '') ? 'percent' : /deg|°|[cf]\b/.test(unit ?? '') ? 'degrees' : /thermostat|heat|ac\b|temperature|cool/.test(thing) ? 'degrees' : 'percent' });

  // A scene by its name: "run my good night scene", "movie time scene".
  if ((m = /^(?:run|start|activate|trigger|turn on)(?: (?:my|the|our))? (.{2,40}?) (?:scene|routine)$/.exec(s)) && !/\b(?:fight|chase|battle|love|opening|ending|crime|deleted|explosion|post-?credits?|next|first|last|final)\b/.test(m[1]!) || (m = /^(?:run|start|activate|trigger)(?: (?:my|the|our))? (.{2,40}?) (?:home )?shortcut$/.exec(s))) return { do: 'scene', thing: m[1]!.replace(/^(?:my|the) /, ''), room: '', all: false };

  // Questions.
  if ((m = /^(?:is|are) (.+?) (?:still )?(on|off|locked|unlocked|open|closed|shut|running)$/.exec(s))) return of(m[1]!, { do: 'ask', about: m[2] === 'shut' ? 'closed' : m[2] === 'running' ? 'on' : m[2] as 'on' });
  if ((m = /^did i (?:leave|forget to (?:turn off|switch off|close|lock)) (.+?)(?: (on|open|unlocked))?$/.exec(s))) return of(m[1]!, { do: 'ask', about: /lock/.test(s) ? 'locked' : /close|open/.test(s) ? 'open' : 'on' });
  if ((m = /^what(?:'s| is) (.+?) (?:set (?:to|at)|at|on)$/.exec(s)) || (m = /^what(?:'s| is) the (?:temperature|temp|setting|level|brightness) (?:of|on|in|for) (.+)$/.exec(s)) || (m = /^what temperature is (.+?)(?: set (?:to|at))?$/.exec(s))) return of(m[1]!, { do: 'ask', about: 'value' });

  // A value: "set the thermostat to 70", "dim the bedroom lamp to 30 percent", "lights at 50%".
  const unit = '(%| ?percent| ?degrees?(?: ?[cf])?| ?°(?: ?[cf])?)?';
  if ((m = new RegExp(`^(?:set|change|make) (?:the |my )?(?:temperature|temp|heat|heating) (?:(?:in|of|for) (?:the |my )?(${rooms}) )?(?:to|at) (\\d{1,3})${unit}$`).exec(s))) return { do: 'set', thing: 'thermostat', room: m[1] ?? '', all: false, value: Number(m[2]), unit: 'degrees' };
  if ((m = new RegExp(`^(?:set|change|put|make|turn|adjust|raise|lower|dim|brighten|bring|get|keep|have) (.+?)(?: (?:up|down))? (?:to|at) (\\d{1,3})${unit}$`).exec(s)) || (m = new RegExp(`^(.+?) (?:to|at) (\\d{1,3})${unit}$`).exec(s))) return of(m[1]!, { do: 'set', ...value(m[2]!, m[3], m[1]!) });
  if ((m = /^(dim|brighten) (.+)$/.exec(s))) return of(m[2]!, { do: m[1] as 'dim' });

  // On and off.
  if ((m = /^(?:turn|switch|put|flip|power|shut|get) (on|off) (.+)$/.exec(s)) || (m = /^(?:turn|switch|put|flip|power|shut) (.+) (on|off)$/.exec(s)) && (m = [m[0], m[2], m[1]] as unknown as RegExpExecArray)) return of(m[2]!, { do: m[1] as 'on' });
  if ((m = /^(.+) (on|off|out)$/.exec(s)) && !/^(?:is|are|was|were|what|why|how|when|the|a|keep|leave|left)\b.* (?:is|are|was)\b/.test(s) && !/^(?:is|are|what|why|how|when|who|which)\b/.test(s)) return of(m[1]!, { do: m[2] === 'on' ? 'on' : 'off' });
  if ((m = /^(?:kill|cut|shut down|shut) (.+)$/.exec(s)) && !(/^shut /.test(s) && /door|garage|gate|blinds|shades|shutters|curtains/.test(m[1]!))) return of(m[1]!, { do: 'off' });
  if ((m = /^toggle (.+)$/.exec(s))) return of(m[1]!, { do: 'toggle' });
  if ((m = /^(lock|unlock|open|close|shut|raise|lower) (.+)$/.exec(s))) { const it = of(m[2]!, { do: m[1] === 'shut' || m[1] === 'lower' ? 'close' : m[1] === 'raise' ? 'open' : m[1] as 'lock' }); return it && /door|lock|garage|gate|blinds|shades|shutters|curtains/.test(it.thing) && (!/^(?:raise|lower)$/.test(m[1]!) || /blinds|shades|shutters|curtains/.test(it.thing)) ? it : null; }
  return null;
}

/** The same request in one line, whatever the order of the words: "turn off my lights" and "lights off" are both "off||light|". */
export const homeKey = (a: HomeAsk): string => [a.do === 'ask' ? `ask:${a.about ?? ''}` : a.do, a.room, a.thing, a.value ?? ''].join('|');
const plain = (t: string) => t.toLowerCase().replace(/[’‘']/g, '').replace(/[^\p{L}\p{N}% ]+/gu, ' ').replace(/\b(?:please|my|the|our|a|an)\b/g, ' ').replace(/\s+/g, ' ').trim();
/** A saved phrase or the name of a Shortcut, as a key when it reads as a home request and as plain words when it does not ("Movie time"). */
function keyOf(text: string): { key: string | null; words: string } {
  const a = homeAsk(text); return { key: a && a !== 'computer' ? homeKey(a) : null, words: plain(text).replace(/ (?:scene|routine|shortcut)$/, '') };
}

// ---- Saved commands

export interface HomeCommand {
  id: string; /** What the person says: "my lights off". */ phrase: string; kind: 'shortcut' | 'web' | 'route';
  /** The Shortcut's name, the address, or the route's name. */ target: string; /** For an address. */ method: 'GET' | 'POST';
  /** It has been run once with their yes, so it no longer shows what it will do first. */ tried: boolean;
}
/** Why an address is not taken, or nothing when it is fine. Only http and https, and no name and password inside it. */
export function addressProblem(url: string): string {
  let u: URL; try { u = new URL(url.trim()); } catch { return 'That is not a web address. It starts with http:// or https://'; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return 'The address has to start with http:// or https://';
  if (u.username || u.password) return 'An address with a name and password in it is not taken. Use the address your hub gives for this.';
  return url.trim().length > 600 ? 'That address is too long.' : '';
}
/** Why a command is not taken, or nothing. */
export function commandProblem(c: Pick<HomeCommand, 'phrase' | 'kind' | 'target'>): string {
  if (plain(c.phrase).split(' ').filter(Boolean).length < 1 || c.phrase.trim().length < 3) return 'Write what you will say, such as “my lights off”.';
  if (c.phrase.trim().length > 80) return 'Keep what you say under 80 letters.';
  if (!c.target.trim()) return c.kind === 'shortcut' ? 'Write the name of the Shortcut.' : c.kind === 'web' ? 'Write the web address.' : 'Choose a route.';
  return c.kind === 'web' ? addressProblem(c.target) : '';
}
/** Takes only what is well formed, so an edited file can never make him call something odd. */
export function readHomeCommands(raw: unknown): HomeCommand[] {
  if (!Array.isArray(raw)) return [];
  const list: HomeCommand[] = [];
  for (const c of raw) {
    if (!c || typeof c.id !== 'string' || typeof c.phrase !== 'string' || typeof c.target !== 'string' || !['shortcut', 'web', 'route'].includes(c.kind)) continue;
    const it: HomeCommand = { id: c.id.slice(0, 60), phrase: c.phrase.trim().slice(0, 80), kind: c.kind, target: c.target.trim().slice(0, 600), method: c.method === 'POST' ? 'POST' : 'GET', tried: c.tried === true };
    if (!commandProblem(it) && !list.some((x) => plain(x.phrase) === plain(it.phrase))) list.push(it);
  }
  return list.slice(-60);
}
/** The saved command for what was said. The words may come in another order: "turn off my lights" finds "my lights off". */
export function findCommand(commands: HomeCommand[], words: string): HomeCommand | null {
  const said = keyOf(bare(words.replace(hello, '').replace(tail, '')));
  const short = said.words.replace(/^(?:run|start|do|activate|trigger|set) /, '');
  return commands.find((c) => { const k = keyOf(c.phrase); return k.key && said.key ? k.key === said.key : k.words === said.words || k.words === short; }) ?? null;
}

// ---- Shortcuts on a Mac

/** What `shortcuts list` prints: one name on each line. */
export const parseShortcuts = (out: string): string[] => out.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && l.length <= 120);
/** The Shortcut whose name says what was asked: "Lights Off", "Turn off the lights", "Bedroom lamp on", "Good night". Null when none does, or when two do. */
export function findShortcut(names: string[], a: HomeAsk): string | null {
  const want = a.do === 'scene' ? null : homeKey(a), scene = a.do === 'scene' ? plain(a.thing) : null;
  const hits = names.filter((n) => { const k = keyOf(n); return scene !== null ? k.words === scene || k.words === `${scene} scene` : k.key === want; });
  // "Everything off" also goes by "All off".
  return hits.length === 1 ? hits[0]! : hits.find((n) => plain(n) === plain(hits[0]!) && hits.every((h) => plain(h) === plain(n))) ?? null;
}

// ---- What he says and shows

const sayThing = (a: HomeAsk) => `${a.all && a.thing !== 'everything' ? 'all the ' : ''}${a.room ? `${a.room} ` : ''}${a.thing}${a.all && a.thing !== 'everything' && !/s$/.test(a.thing) ? 's' : ''}`;
/** The request in a few words, for a card and for the answer: "the bedroom lamp on", "thermostat to 70 degrees". */
export function askSays(a: HomeAsk): string {
  const t = sayThing(a);
  if (a.do === 'set') return `${t} to ${a.value}${a.unit === 'percent' ? '%' : ' degrees'}`;
  if (a.do === 'ask') return a.about === 'value' ? `what ${t} is set to` : `whether ${t} is ${a.about}`;
  if (a.do === 'scene') return `the scene “${a.thing}”`;
  return a.do === 'on' || a.do === 'off' ? `${t} ${a.do}` : `${a.do} ${t}`;
}
export interface HomeCard { yes: string; title: string; detail: string; preview: string }
/** Shown before a command runs for the first time: what it is and what it will do, the address in full. */
export function firstRunCard(c: Pick<HomeCommand, 'phrase' | 'kind' | 'target' | 'method'>): HomeCard {
  const what = c.kind === 'shortcut' ? `Run the Shortcut “${c.target}”` : c.kind === 'route' ? `Run your route “${c.target}”` : `Call this address (${c.method}), with nothing added:\n${c.target}`;
  return { yes: 'Yes, run it', title: 'Run this home command?', detail: `For “${c.phrase}”`, preview: `${what}\nI ask only this first time.` };
}
/** After a Shortcut ran. He says what he did, never that a light changed, because he cannot see it. */
export function shortcutSays(name: string, ok: boolean, output: string): string {
  const out = output.trim().split(/\r?\n/).filter(Boolean).slice(0, 3).join(' ').slice(0, 200);
  if (!ok) return `**The Shortcut “${name}” didn’t finish.**${out ? ` It said: ${out}` : ' Open it in Shortcuts to see what it needs.'}`;
  return `**I ran your Shortcut “${name}”.**${out ? ` It answered: ${out}` : ''}`;
}
/** After an address was called. */
export function webSays(phrase: string, status: number, problem = ''): string {
  if (problem) return `**The address for “${phrase}” didn’t answer.** ${problem}`;
  return status >= 200 && status < 300 ? `**I called the address for “${phrase}”, and it answered OK.**` : `**I called the address for “${phrase}”, but it answered with an error (${status}).**`;
}
export const computerSays = '**I can’t turn the computer on: I run on it, so when it is off, so am I.** It wakes when you press a key or its power button.';
/** In Settings, how a scene is made reachable. */
export const shortcutHint = 'In the Shortcuts app, make one Shortcut for each thing you want, such as “Lights off” with the Home action “Control My Home”, and name it the way you will say it.';
/** For the model, when nothing is saved: where to look and what never to do. */
export function homeNote(a: HomeAsk, mac: boolean): string {
  return `\n\n(This is about a device in their home: ${askSays(a)}. ${mac ? 'The Home app is opening' : 'The Alexa site is opening in the browser'}. Find that device or scene there and press its switch once. If it is not there, or the app asks to sign in, stop and say so. Never change any other device or setting.)`;
}
export const rememberOffer = 'Want me to remember this as a home command? Say “remember that”.';
/** "Remember that", "yes, remember it", "save it as a home command". */
export const remembers = (words: string) => /^(?:(?:yes|yeah|yep|sure|ok|okay|please)[, ]+)*(?:(?:remember|save|keep|store) (?:that|this|it)(?: as (?:a |my )?home command)?|(?:remember|save|keep) (?:that|this|it)? ?as (?:a |my )?home command|yes(?:,? please)?)[.! ]*$/i.test(words.trim());
