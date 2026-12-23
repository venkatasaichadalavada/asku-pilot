/**
 * A small model does one clear thing well and three things in one sentence badly. So a sentence with several commands in
 * it is taken apart here, and each part is done as a request of its own. It is only taken apart where two commands
 * clearly meet: never inside words to be written, sent or searched for. When unsure, it stays whole.
 */
import { at, moment } from './moments.ts';
import { windowWish } from './windows.ts';
import { takenBack } from './words.ts';
import type { LogEntry } from './types.ts';

const polite = /^(?:(?:hey|hi|ok|okay|alright|so|well|yes|asku|and|then|also|now|next|after that|please|pls|kindly|just|simply|again|do one thing|one thing|(?:can|could|will|would) (?:you|u|i)|you can|i (?:want|need|would like)(?: you)? to|i said|go ahead and|let['’]?s|in (?:that|there|it)|from there|there)[, ]+)+/i;
const polished = (s: string) => s.replace(polite, '').trim();
/** Where one command may end and the next begin. */
const seam = /(?:\s*[,;.!?]\s*(?:and\s+then|and|then|after that)?|\s+(?:and\s+then|and\s+after\s+that|and\s+also|and|then|after\s+that))\s+/gi;

const sites = 'you ?tube|google(?: (?:maps|docs|drive|sheets|calendar|photos))?|gmail|amazon|flipkart|ebay|walmart|netflix|spotify|wikipedia|reddit|facebook|instagram|linkedin|github';
const papers = '(?:microsoft )?word|notes|pages|text ?edit|notepad|wordpad|stickies', sheets = '(?:microsoft )?excel|google sheets|numbers';
const browser = '(?:google )?chrome|brave(?: browser)?|safari|firefox|(?:microsoft )?edge|arc|opera';
const chats = 'whats ?app|slack|telegram|messages|imessage|discord|signal|teams|messenger|mail|outlook|claude(?: code)?|chat ?gpt';
const place = `(?:the |my )?(?:${sites}|${papers}|${sheets}|${browser}|${chats}|photoshop|illustrator|calculator|calendar|finder|downloads|documents|maps|settings)(?: app| folder| website)?`;
const re = (s: string) => new RegExp(s, 'i');

/** How a command begins. A word that is as often a thing, "check" or "book", is not here. */
const begins = /^(?:open|close|launch|start|run|go (?:to|back|forward)|visit|switch to|search|google|look (?:for|up)|find|play|pause|stop|resume|watch|put|keep|type|write|draft|compose|jot down|create|make|save|print|scroll|click|press|select|choose|pick|minimi[sz]e|maximi[sz]e|full ?screen|increase|decrease|enlarge|expand|shrink|reduce|raise|lower|turn (?:up|down|on|off|the|it)|mute|unmute|zoom|refresh|reload|take a (?:screenshot|screen shot)|copy|paste|undo|redo|add|insert|enter|delete|remove|rename|move|send|share|message|text|tell|ask|email|reply|call|show me|fill|set|download|quit|exit|leave|lock|skip|new tab|design|draw|edit|change|give me|explain|summari[sz]e|compare|translate|let me know)\b/i;
/** What follows is words of theirs, up to the end. */
const dictated = /^(?:type|enter|insert|fill|tell|ask|text|message|msg|ping|email|mail|reply|say|call|remind|send|share|post|comment|translate|add|rename|set|put (?:the words?|the text))\b|\b(?:saying|that says?|says|called|named|titled|with the (?:text|words?|title|subject)|write down)\b|[:"“]/i;
const written = /^(?:write|draft|compose|jot down|make (?:me )?(?:a|an|the|my) (?:\w+ ){0,3}(?:note|list|letter|email|poem|story|essay)|create (?:a|an|the|my) (?:\w+ ){0,3}(?:note|list|letter|email|poem|story|essay))\b/i;
const seeks = /^(?:search|google|look (?:for|up)|find)\b/i;
/** These ask about, compare or pass on what the part before found, so they belong to it. */
const leans = /^(?:tell me|let me know|show me (?:which|what|how|why|the (?:difference|result))|give me|explain|summari[sz]e|compare|translate|choose the (?:best|cheapest)|pick the (?:best|cheapest))\b|^(?:send|share|email|mail|post|upload|forward|submit|reply|delete|remove|rename|move|edit|change|add|call|ask|text|message)\b.*\b(?:it|this|that|them|those|these)\b/i;
/** One word that changes when, whether or how often something is done changes the whole sentence. */
const depends = /\b(?:if|when|whenever|until|till|unless|while|before|except|instead|otherwise|whichever|each|every (?:day|hour|morning|evening|night|week|time|\d+)|remind me|in \d+ (?:minutes?|hours?)|don['’]?t|do not|never|without)\b/i;
const superlative = /\b(?:cheapest|best|lowest|highest|biggest|smallest|nearest|closest|fastest|top rated|most \w+)\b/i;
const clip = /\b(?:songs?|videos?|music|trailers?|teasers?|clips?|movies?|films?|episodes?|ones?|results?|links?|pages?|tabs?)\b/i;
const row = /\b(?:rows?|columns?|cells?|headers?|headings?)\b/i;
/** The same window or file, told in words nobody would write into a letter. */
const window = (s: string) => /\b(?:screen|window|it|this)\b|full ?screen/i.test(s) && !!windowWish(s, () => null);
const housework = (s: string) => window(s) || /^(?:save|print|close) (?:it|this|that|the (?:file|document|page|note|letter|window|tab))(?: please)?$/i.test(s) || re(`^(?:open|launch|go to|switch to) ${place}$`).test(s);

const players = 'spotify|netflix|(?:apple |amazon )?music|prime(?: video)?|hotstar|vlc|tv|podcasts|gaana|jio\\w*|soundcloud';
/** "Open WhatsApp and tell Maya…" is judged by what is done there, not by the opening. */
const inside = (s: string) => polished(s.replace(re(`^(?:open|launch|start|go to|use) ${place}(?:,| and| then)+ (?:(?:make|create|open|start) an? (?:new|blank|empty) \\w+(?:,| and| then)+ )?`), ''));

/** Whether a new command starts at `right`, after the command `left`. */
function meets(left: string, right: string): boolean {
  const l = polished(left), r = polished(right);
  if (!begins.test(l) || !begins.test(r) || leans.test(r)) return false;
  if (/^quit \w+ing$/i.test(l)) return false;
  // "Copy and paste", "open and close": two verbs without anything between them are one expression.
  if (/^\S+$/.test(l) && !/^(?:minimi[sz]e|maximi[sz]e|mute|unmute|pause|play|stop|save|undo|redo|refresh|reload|fullscreen)$/i.test(l)) return false;
  // An app and what is made in it are one job: the page has to be there before the first word.
  if (re(`^(?:open|launch|start|go to|use) (?:${papers})(?: app)?$`).test(l) || re(`^(?:open|launch|start|go to|use) (?:${papers})\\b.* (?:new|blank|empty) (?:document|page|file|note|doc|one)$`).test(l)) { if (written.test(r) || /^(?:type|make|create|open|start|add|put)\b/i.test(r) && !housework(r)) return false; }
  if (re(`^(?:open|launch|start|go to|use) (?:${chats}|gmail)(?: app)?$`).test(l) && /^(?:send|message|text|tell|ask|write|reply|email|compose|draft|type|call|say)\b/i.test(r)) return false;
  if (/^(?:open|launch|start|use) (?:adobe )?(?:photoshop|illustrator|premiere|after effects|canva|figma)\b/i.test(l) && /^(?:design|draw|make|create|edit|write)\b/i.test(r)) return false;
  if (/^(?:open|go to) (?:the |my )?(?:calendar|maps)\b/i.test(l) && /^(?:go to|show|search|find|look)\b/i.test(r) && !re(`^go to ${place}$`).test(r)) return false;
  if (re(`^(?:open|launch|start|go to|use) (?:${players})(?: app)?$`).test(l) && /^(?:play|search|find|look|watch|put on|start|open)\b/i.test(r) && !re(`^(?:open|start) ${place}$`).test(r)) return false;
  if (row.test(l) && row.test(r)) return false;
  const does = inside(l);
  if (dictated.test(does) && !row.test(does)) return false;
  if (written.test(does)) return housework(r);
  if (seeks.test(does)) return afterSearch(does, r);
  if (superlative.test(does) && !clip.test(does)) return housework(r);
  return true;
}
const itself = /^(?:(?:play|open|watch|start|put on|click(?: on)?) (?:it|that|that one|this)|(?:put|turn) (?:it|that) on)$/i;
/** After a search nearly any word may still belong to it: "salt and pepper", "copy and paste shortcuts". */
function afterSearch(l: string, r: string): boolean {
  const sought = l.replace(/^(?:search|google|look|find)(?: for| up)?(?: me)? ?/i, ''), last = sought.split(' ').at(-1) ?? '';
  if (!sought || (superlative.test(sought) && !clip.test(sought)) || /^(?:how|why|what|where|who)\b/i.test(sought)) return housework(r) && !!sought && !superlative.test(sought);
  if (begins.test(last) || /^(?:plug|hide|drag|cut|read|rent|grab|learn|stop|drop|copy)$/i.test(last)) return false;
  if (housework(r) || itself.test(r) || seeks.test(r) && /^(?:search for|look for|google|search (?:on|in)) \S/i.test(r)) return true;
  if (/^(?:show|play|find|open|go to)\b/i.test(r) && moment(r)) return true;
  const what = /^(?:open|play|watch|click(?: on)?|choose|select|pick|start|put on|go to)(?: me)? (.+)$/i.exec(r)?.[1];
  return !!what && (/^(?:the|a|an|any|it|that|this|one|first|second|third)\b/i.test(what) || clip.test(what) || re(`^${place}$`).test(what));
}

/** "Open Brave go to YouTube": dictation leaves out the comma, but after a known name a new command is clear. */
const dropped = re(`^((?:open|launch|start|go to) ${place}) (?=(?:open|go to|search for|look for|play|put|write|type|make it|make a|create a)\\b)`);

/** "… and go to where Thor is fighting": a place in a video is one part from its first word to its last, whatever words are in it. */
function scene(text: string): [string, string, string] | null {
  // Dictation leaves out the comma here too: "open the trailer go to where Thor is fighting".
  const seams = [...text.matchAll(seam), ...text.matchAll(/(?<!\b(?:and|then|also|that)|[,;.!?\s])\s+(?=(?:go|skip|jump|take me) to (?:where|when|the (?:part|scene|moment))\b)/gi)].sort((a, b) => a.index - b.index), place = (s: string) => !!moment(s) || at(s) !== null;
  for (const from of [0, ...seams.map((m) => m.index + m[0].length)]) for (const to of [text.length, ...seams.map((m) => m.index).reverse()]) {
    if (to <= from || !place(text.slice(from, to))) continue;
    const before = from ? text.slice(0, seams.findLast((m) => m.index + m[0].length === from)!.index) : '', after = to < text.length ? text.slice(seams.find((m) => m.index === to)!.index + seams.find((m) => m.index === to)![0].length) : '';
    const last = inside(before.split(seam).at(-1) ?? ''), all = inside(before);
    // Inside words to write or send it is no command.
    return !before && !after || depends.test(before) || depends.test(after) || dictated.test(last) || written.test(all) || /^(?:type|tell|ask|text|message|msg|email|mail|reply|say|remind|send|write)\b/i.test(all) || before && !begins.test(polished(before)) || after && !begins.test(polished(after)) ? null : [before, text.slice(from, to), after];
  }
  return null;
}
const wide = /^((?:open|play|watch|start|put on|show me) .*\b(?:trailers?|teasers?|videos?|movies?|films?|songs?|clips?|episodes?)\b.*?) (?:in|on|with|into) (?:the )?(full ?screen)(?: mode)?$/i;

/** "Show me the Thor scene and the Hulk scene" asks for two. */
const twice = /^((?:show me|show|play|find|open|see|watch|go to) (?:the |a )?)((?:(?! and ).)+? (?:scenes?|fights?|moments?|parts?|battles?)),? and (?:(?:show me|show|play|find|open|go to|also) )*(?:the |a )?((?:(?! and ).)+? (?:scenes?|fights?|moments?|parts?|battles?))$/i;
/** The commands in a request, in order. One part when there is one, or when it isn't clear. */
export function parts(words: string): string[] {
  const found = split(words), out = found.flatMap((p) => { const m = wide.exec(polished(p.trim().replace(/[.!?]+$/, ''))); return m && !depends.test(p) && !dictated.test(m[1]!) ? [m[1]!, 'full screen'] : [p]; }).flatMap((p) => { const m = twice.exec(polished(p.trim().replace(/[.!?]+$/, ''))); return m && !depends.test(p) ? [m[1]! + m[2]!, m[1]! + m[3]!] : [p]; });
  return out.length > 8 ? [words.trim()] : out;
}
function split(words: string): string[] {
  const text = words.trim().replace(/\s+/g, ' ').replace(/[.!?…]+$/, ''), whole = [words.trim()];
  if (!text || text.length > 300 || /\n/.test(words.trim())) return whole;
  // "Open Chrome, no wait, close it": taken apart, the half they took back would be done.
  const back = takenBack(text); if (back && begins.test(polished(back.before)) && (back.sure || begins.test(polished(back.after)))) return whole;
  const there = scene(text); if (there) { const list = [there[0] && split(there[0]), polished(there[1]), there[2] && split(there[2])].flat().filter(Boolean); return list.length > 8 ? whole : list; }
  if (depends.test(text) || /^(?:how|why|what|where|who|which|is|are|do|does|did|should|show me how|teach|tell me)\b/i.test(polished(text))) return whole;
  return pieces(text, whole);
}
function pieces(text: string, whole: string[]): string[] {
  const found: string[] = []; let from = 0;
  const cut = (at: number, to: number) => { found.push(text.slice(from, at)); from = to; };
  const bare = (): boolean => { const rest = text.slice(from), lead = polite.exec(rest)?.[0].length ?? 0, m = dropped.exec(rest.slice(lead)); if (!m || !meets(m[1]!, rest.slice(lead + m[0].length).split(seam)[0]!)) return false; const end = from + lead + m[1]!.length; cut(end, end + 1); return true; };
  while (bare());
  for (const m of text.matchAll(seam)) {
    if (m.index < from) continue;
    const to = m.index + m[0].length, right = text.slice(to), next = right.split(seam)[0]!;
    // A command that begins with words to write or send is judged by what comes up to the next seam only.
    if (!meets(text.slice(from, m.index), next)) continue;
    cut(m.index, to); while (bare());
  }
  found.push(text.slice(from));
  const all = found.map(polished).filter(Boolean); if (all.length < 2 || all.length > 8) return whole;
  // "Search for cats and play it": "it" is what the search finds. On YouTube that is the video that fits the name, elsewhere the first result.
  const tube = /\byou ?tube\b/i.test(text), out: string[] = []; let sought = '';
  for (const p of all) {
    if (sought && (itself.test(p) || tube && /\b(?:it|that)\b/i.test(p) && /\bfull ?screen\b/i.test(p))) { out.push(tube ? `play ${sought}` : `${/^(?:open|click)/i.test(p) ? 'open' : 'play'} the first one`); if (!itself.test(p)) out.push(p); sought = ''; continue; }
    out.push(p); const it = /^(?:search(?: for)?|look (?:for|up)|find|google) (.+)$/i.exec(inside(p))?.[1]?.replace(/ (?:on|in) you ?tube$/i, '') ?? ''; sought = /^you ?tube$/i.test(it) ? '' : it;
  }
  return out;
}
/** Puts parts together again where all of them can be done in one go without a model: "open Brave" and "search for YouTube". */
export function gather(list: string[], known: (words: string) => boolean): string[] {
  const out: string[] = [];
  for (const p of list) { const both = out.length ? `${out.at(-1)} and ${p}` : ''; if (both && known(both)) out[out.length - 1] = both; else out.push(p); }
  return out;
}

/** What a model is told about a part that is left for it. A sheet gets only its own words: they are read as rows and names. */
export function context(whole: string, done: string[], part: string): string {
  if (row.test(part)) return '';
  return `\n\n(${done.length ? `Already done, don’t do it again: ${done.join('; ')}. ` : ''}The whole request was: “${whole.slice(0, 300)}”. Do only this part of it now: ${part})`;
}

export interface Did { how: 'done' | 'failed' | 'stopped'; reply: string }
/** What came of one part, from what was written down about it and what would have been shown. A part counts as done only when nothing speaks against it. */
export function verdict(entries: Pick<LogEntry, 'outcome' | 'reply' | 'steps'>[], reply: string, stopped: boolean): Did {
  const last = entries.at(-1), said = (last?.reply || reply).trim();
  if (stopped || last?.outcome === 'stopped' || said === 'Stopped.') return { how: 'stopped', reply: '' };
  const refused = last?.steps.some((s) => s.text === 'You said no') || /^\W*(?:sorry\b|unfortunately\b|I (?:can(?:not|['’]t)|could(?: not|n['’]t)|did(?: not|n['’]t)|do(?: not|n['’]t)|was(?: not|n['’]t)|am (?:not|unable)|left|stopped|pressed Return, but)|it(?:['’]s| is) (?:written, but not|filled in)|only part|not made|nothing (?:was|came)|there (?:is|are|was) no\b|which|what|do you)/i.test(said);
  return !last || last.outcome !== 'done' || refused ? { how: 'failed', reply: said } : { how: 'done', reply: said };
}
/** One part after the other. The first one that isn't done is the last one tried. */
export async function inOrder(list: string[], one: (part: string, done: string[]) => Promise<Did>): Promise<{ done: string[]; replies: string[]; end: Did | null; left: string[] }> {
  const done: string[] = [], replies: string[] = [];
  for (const [i, part] of list.entries()) {
    const it = await one(part, [...done]); if (it.how !== 'done') return { done, replies, end: it, left: list.slice(i) };
    done.push(part); if (it.reply && !replies.includes(it.reply)) replies.push(it.reply);
  }
  return { done, replies, end: null, left: [] };
}
/** One answer for the whole request, which says what was done and what was not. */
export function summary(r: Awaited<ReturnType<typeof inOrder>>): string {
  const names = (l: string[]) => l.map((p) => `“${p}”`).join(', '), ends = (s: string) => (/[.!?”*]$/.test(s) ? s : `${s}.`);
  if (!r.end) return r.replies.map(ends).join(' ') || 'Done.';
  const head = r.end.how === 'stopped' ? 'Stopped.' : `**I couldn’t finish this part: ${names(r.left.slice(0, 1))}.**`;
  return [head, r.end.reply && ends(r.end.reply), r.done.length ? `Done before that: ${names(r.done)}.` : '', r.end.how === 'stopped' ? `Not done: ${names(r.left)}.` : r.left.length > 1 ? `Not started: ${names(r.left.slice(1))}.` : ''].filter(Boolean).join(' ');
}
