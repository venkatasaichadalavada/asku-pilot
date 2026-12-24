import { distance } from './words.ts';

/**
 * A name of the person's own for Asku: "from now on I'll call you Jarvis". After that, "Jarvis, open Chrome" is heard as
 * "Asku, open Chrome", so everything that knows his name knows this one too. Asku itself always keeps working.
 */

/** What one says to give a command or an answer. As a name, every such sentence would be taken for a call. */
const commands = new Set(('open close stop start play pause search find look show write type send make create add delete remove clear move put keep change fill call message email mail remind go scroll click press copy paste save undo redo turn mute unmute run read tell help take draw translate explain check set book order buy download print zoom switch restart lock select cancel continue resume skip hide quit exit refresh reload rename share record connect install update reply forward repeat edit sort text dial yes no nope yeah yep okay ok hey hi hello please thanks thank sorry wait next previous back again done ready nothing never mind what who when where why how which can could would will should the this that these those you your yours me my mine it its his her him them they we us and or but not now then here there one two three four five six seven eight nine ten today tomorrow tonight computer screen window tab page file folder volume music video').split(' '));
/** Apps and sites he is asked to open every day, whether or not they are on this computer. */
const apps = new Set('chrome safari firefox edge brave arc opera google gmail youtube whatsapp facebook instagram twitter amazon netflix spotify photoshop excel word powerpoint outlook teams zoom slack notes calendar finder explorer settings mail maps photos music messages terminal discord telegram signal figma canva notion chatgpt claude gemini copilot'.split(' '));
/** Other helpers that listen in the same room. Their name would wake them too. */
const helpers = new Set('siri alexa cortana bixby'.split(' '));

const word = /^\p{L}+(?:['’-]\p{L}+)*$/u;
const title = (w: string) => (w === w.toLowerCase() || w === w.toUpperCase() && w.length > 2 ? w[0]!.toUpperCase() + w.slice(1).toLowerCase() : w);
const low = (s: string) => s.toLowerCase().replace(/[’']/g, '');

/** The shape of a name: 2 to 20 letters, at most two words. Anything else is no name, and so is Asku, which he has anyway. */
function shaped(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const t = raw.replace(/["“”]/g, '').trim().replace(/[.!?,;:]+$/, '').replace(/\s+/g, ' ').trim(), parts = t.split(' ');
  if (t.length < 2 || t.length > 20 || parts.length > 2 || !parts.every((p) => word.test(p)) || /^asku(?: pilot)?$/i.test(t)) return '';
  return parts.map(title).join(' ');
}
/** Why this cannot be his name, in one sentence. Null when it can. */
export function whyNot(raw: string, installed: string[] = []): string | null {
  const name = shaped(raw), shown = raw.replace(/["“”]/g, '').trim().slice(0, 30);
  if (!name) return 'A name for me has 2 to 20 letters and at most two words, so I can’t take that one.';
  const parts = low(name).split(' ');
  if (parts.some((p) => helpers.has(p))) return `I can’t take the name “${name}”, because ${title(parts.find((p) => helpers.has(p))!)} would answer to it as well.`;
  if (parts.every((p) => commands.has(p))) return `I can’t take the name “${name}”, because you also say “${shown.toLowerCase()}” to tell me what to do.`;
  if (parts.some((p) => apps.has(p)) || installed.some((a) => low(a) === low(name) || low(a).split(/\s+/).includes(low(name)) && low(name).length > 3)) return `I can’t take the name “${name}”, because that is also an app you may ask me to open.`;
  return null;
}
/** The name as it is kept in settings. Empty when there is none or it cannot be one. */
export const cleanName = (raw: unknown): string => { const n = shaped(raw); return n && !whyNot(n) ? n : ''; };

const from = '(?:from (?:now|today|here|this (?:moment|point))(?: on(?:wards?)?)?|now ?on(?:wards?)?|now|hereafter|henceforth|going forward)';
const front = new RegExp(`^(?:(?:hey|hi|ok|okay|so|and|well|alright|all right|please|listen|also|actually|you know what|one more thing)[, ]+)*(?:asku[, ]+)?(?:(?:so|and|okay|ok|please|listen)[, ]+)*(?:${from}[, ]+)?`, 'i');
const back = new RegExp(`(?:[, ]+(?:${from}|now|instead|okay|ok|please|then|only|alright|all right|if that(?:'s| is) (?:okay|ok|fine)|is that (?:okay|ok|fine)|got it|understood)|, ?asku)+$`, 'i');
const i = "(?:i(?:'ll| will| shall|'m going to| am going to|'m gonna| am gonna| wanna| want to|'d like to| would like to| think i(?:'ll| will)| would rather|'d rather)|we(?:'ll| will| are going to|'re going to)|let me|let's|let us|(?:can|could|may|shall|should) (?:i|we)|i|we)";
/** Each gives what stands where the name does. */
const sets: RegExp[] = [
  new RegExp(`^(?:${i} )?(?:just |now |always |simply |rather )*(?:call|name|rename) you (?:as |by the name (?:of )?)?(.+)$`, 'i'),
  /^your (?:new |own )?name (?:is(?: now| going to be)?|will(?: now)? be|shall be|should be|can be|'s) (?:now )?(.+)$/i,
  /^(?:(?:can|could|will|would) you )?(?:change|set|switch|make) your name (?:back )?(?:to|as|into) (.+)$/i,
  /^(?:rename|call|name) yourself (?:to |as )?(.+)$/i,
  /^(?:you (?:can|should|will|must|may|shall) (?:now |also )?|(?:please )?start (?:to )?)?(?:answer|respond|reply|listen)(?:ing)? to the name (?:of )?(.+)$/i,
  /^i(?:'m| am) (?:naming|calling|renaming|going to (?:call|name)|gonna (?:call|name)) you (.+)$/i,
  /^i (?:name|named|dub|rename|renamed) you (.+)$/i,
  /^you(?:'re| are|'ll be| will be| shall be) (?:now )?(?:called|named|known as) (.+)$/i,
  /^(.+?) is your (?:new )?name(?: now)?$/i,
  /^when(?:ever)? i (?:say|call) (.+?),? (?:(?:then )?(?:you |please )?(?:should |must |have to |need to |can |will )?(?:respond|answer|listen|reply|wake up|come)\b.*|(?:that's|that is|it's|it is|i mean|i am talking to|i'm talking to|it means) you)$/i,
];
/** "I'll call you later", "your name is nice": what follows is no name, and the sentence is about something else. */
const noName = /^(?:later|back|tomorrow|tonight|today|soon|again|when|after|before|in|at|if|once|a|an|the|on|by|maybe|right|sometime|some|this|that|it|something|anything|whatever|what|mine|my|your|yours|about|for|to|up|out|every|each|then|and|but|or|not|so|too|very|really|quite|pretty|cute|nice|good|great|weird|funny|strange|cool|awesome|beautiful|lovely|short|long|easy|hard|stupid|silly|boring|names?|out|over|from|with|whenever|names|next|first|one|two|\d.*)$/i;
const again = /^(?:be |go |switch |change )?(?:back to )?(?:being )?(?:asku|your (?:old|own|real|original|first|usual) name|the (?:old|usual|original) name)(?: again| only| like before| as before)*$/i;
const forget = /^(?:please )?(?:forget|drop|remove|delete|clear|lose|reset|undo|stop using|get rid of) (?:that|the|your|this|my)(?: new| other| second| nick)? ?name(?: (?:for|i gave) you)?(?: again| now| please)*$|^(?:be|you(?:'re| are)) (?:just )?asku again$|^(?:(?:i(?:'ll| will)?|we(?:'ll| will)?|let me|let's) )?(?:just )?(?:go|switch|change) back to (?:being |calling you )?(?:asku|your (?:old|own|real|original) name)$/i;
/** "Stop answering to Jarvis", "don't respond to that name". */
const stopName = /^(?:please )?(?:stop|don'?t|do not|no more) (?:answer|respond|reply|listen)(?:ing)? to (.{2,30}?)(?: any ?more| now| please)*$/i;
const asking = /^(?:what(?:'s| is) your (?:new |other |own )?name(?: now)?|what (?:do|should|shall|can|did) i (?:call|name) you(?: now)?|what are you called(?: now)?|what name do you (?:answer|respond|listen) to|do you (?:have|remember) (?:a|your|the|another)(?: new| other)? name)$/i;

export type Naming = { set: string; reply: string } | { clear: true; reply: string } | { refuse: true; reply: string } | { tell: true; reply: string };
/**
 * "From now on I'll call you Jarvis", "your name is Max now", "call you Asku again", "forget that name". Null for
 * everything else, such as "I'll call you later". `name` is the one he has now, `installed` the apps on this computer.
 */
export function readNaming(text: string, name = '', installed: string[] = []): Naming | null {
  const t = text.trim().replace(/[\u2018\u2019]/g, "'").replace(/[.!?]+$/, '').replace(/\s+/g, ' ').replace(front, '').trim(), bare = t.replace(back, '').trim();
  if (!t) return null;
  const mine = shaped(name);
  if (asking.test(bare)) return mine ? { tell: true, reply: `You call me ${mine}. Asku works too.` } : null;
  const stop = stopName.exec(bare)?.[1];
  if (stop && mine && (/^(?:that|the|the other|this|your new|your other) name$/i.test(stop) || same(stop.replace(/^the name /i, ''), mine, true))) return { clear: true, reply: 'Okay, I’m Asku again.' };
  if (forget.test(bare)) return mine ? { clear: true, reply: 'Okay, I’m Asku again.' } : /asku/i.test(bare) ? { clear: true, reply: 'I’m Asku, and that is the name I answer to.' } : null;
  for (const r of sets) {
    const m = r.exec(t); if (!m) continue;
    const said = (m[1]!.replace(back, '').trim() || m[1]!).replace(/^["“'](.+)["”']$/, '$1').replace(/^(?:the name |just |simply |by the name (?:of )?)+/i, '').trim();
    if (again.test(said)) return { clear: true, reply: mine ? 'Okay, I’m Asku again.' : 'I’m Asku, and that is the name I answer to.' };
    const parts = said.split(' ');
    // A sentence, a time or a remark stands there, and no name.
    if (parts.length > 2 || noName.test(parts[0]!) || /\d/.test(said) || parts.length === 2 && noName.test(parts[1]!) && !/^\p{Lu}/u.test(parts[1]!)) return null;
    const why = whyNot(said, installed); if (why) return { refuse: true, reply: why };
    const to = shaped(said);
    return { set: to, reply: `Okay, call me ${to} and I’ll answer.` };
  }
  return null;
}

const hails = /^((?:(?:hey|hi|hello|ok|okay|so|and|yo|yeah|yes|now|please|alright|all right|listen|excuse me)[, ]+)*)/i;
/** What follows his name when he is spoken to: something to do, or a question. */
const follows = /^(?:open|close|play|pause|stop|search|find|look|show|write|type|send|make|create|add|delete|remove|clear|move|put|keep|change|fill|call|message|email|remind|go|scroll|click|press|copy|paste|save|undo|turn|mute|start|run|read|tell|help|take|draw|translate|summari[sz]e|explain|check|set|book|order|buy|download|print|zoom|switch|restart|lock|calculate|unmute|select|cancel|continue|resume|skip|hide|quit|refresh|reload|rename|share|record|connect|install|update|reply|forward|repeat|edit|sort|google|text|what|what's|whats|who|who's|when|where|where's|why|how|how's|which|please|i|i'm|i'd|i've|i'll|let's|(?:can|could|will|would|do|did|are|have) (?:you|u)|(?:is|are) there|is (?:it|this|that))\b/i;
/** Before a name at the end, these make it a person or a thing the sentence is about: "send it to Max", "play Max". */
const about = /^(?:to|for|with|from|by|of|about|at|on|in|and|or|than|like|as|is|are|was|were|be|am|named|called|name|call|calls|calling|tell|ask|text|message|email|mail|ping|invite|remind|meet|contact|dear|hi|hello|hey|thanks|thank|a|an|the|my|your|his|her|their|our|this|that|some|mr|mrs|ms|dr|sir|uncle|aunt|aunty|friend|brother|sister|cousin|colleague|boss|teacher|professor|mom|dad|son|daughter|wife|husband|neighbou?r|roommate|dog|cat|baby|not|its|it's|i'm|im|open|close|play|pause|stop|search|find|show|write|type|send|make|create|add|delete|remove|move|put|keep|change|read|check|google|watch|see|know|love|hate|miss|want|need|got|have|has|had|say|says|said|saying|means?|heard|met|told|asked|visit|follow|block|unblock|tag|cc|against|versus|vs|plus|minus|between|after|before|without|over|under|near|beside|behind|into|onto|upon|till|until|since|except|including|just)$/i;
const words = (n: number) => `\\p{L}+(?:['’-]\\p{L}+)*${n > 1 ? '(?: \\p{L}+(?:[\'’-]\\p{L}+)*)' : ''}`;
/** The same name the way a recognizer may write it: the case differs, or one letter of a name of five or more. */
function same(heard: string, name: string, loose: boolean): boolean {
  const a = low(heard), b = low(name);
  if (a === b) return true;
  if (!loose || b.replace(/ /g, '').length < 5 || a.split(' ').length !== b.split(' ').length) return false;
  // An ordinary word that is one letter from the name stays what it is.
  return distance(a, b) <= 1 && !a.split(' ').some((p) => commands.has(p) || apps.has(p));
}
/**
 * Puts "Asku" where the person's own name for him stands as a call: at the start ("Jarvis, open Chrome", "hey Jarvis
 * what's the time") or at the very end ("open Chrome, Jarvis"). In the middle it is never his: "send Max the file" is
 * about a person called Max, whatever he himself is called.
 */
export function asAsku(said: string, name: string): string {
  const mine = shaped(name); if (!mine || !said.trim()) return said;
  const n = mine.split(' ').length, lead = hails.exec(said)![1]!, rest = said.slice(lead.length);
  const start = new RegExp(`^(${words(n)})([,.!?:;…]*)(\\s+|$)`, 'u').exec(rest);
  if (start && same(start[1]!, mine, true)) {
    const after = rest.slice(start[0].length), mark = start[2]!;
    // His name alone, with a comma or a stop after it, or with a request right behind it.
    if (!after.trim()) return `${lead}Asku${mark}`;
    if (mark || follows.test(after.replace(/[\u2018\u2019]/g, "'"))) return `${lead}Asku, ${after}`;
    return said;
  }
  const end = new RegExp(`^(.*?\\S)(,?)\\s+(${words(n)})((?:[, ]+(?:please|now|thanks|thank you))?[.!?…]*)$`, 'su').exec(said);
  if (end) {
    const body = end[1]!, comma = end[2]!, last = body.trim().split(/\s+/).at(-1)!.replace(/[^\p{L}'’]/gu, '');
    // After a comma it is a call. Without one it is, unless the word before makes it part of the sentence.
    if (comma ? same(end[3]!, mine, true) : same(end[3]!, mine, false) && body.trim().split(/\s+/).length > 1 && !about.test(last.replace(/’/g, "'")) && !/\b(?:look|looking|pull|bring|pick) up$/i.test(body.trim())) return `${body}, Asku${end[4]}`;
  }
  return said;
}
/** His own name leads what the speech recognizer is told to expect. */
export const hintsWith = (name: string, hints: string[]): string[] => { const mine = shaped(name); return mine ? [...new Set([mine, ...hints])].slice(0, 100) : hints; };
