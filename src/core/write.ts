/** Writing into an empty page: the words go in while the model is still thinking of the rest, so nobody looks at a page that stays white. */
import { twoThings } from './sites.ts';

const kinds = 'packing list|to-?do list|shopping list|grocery list|check ?list|list|note|letter|poem|story|short story|paragraph|essay|speech|recipe|plan|outline|agenda|summary|invitation|blog post|post|article|caption|description|introduction|toast|biography|bio|script|report|review|quote|joke|song|haiku|email|message';
const editor = /\b(?:textedit|notes|pages|word|notepad|wordpad|onenote|obsidian|bear|drafts|stickies|craft|writer|text editor|gedit|google docs)\b/i;
export interface Paper { app: string; window: string; elements: { id: number; role: string; name: string; value: string; focused?: boolean; rect: number[] }[] }

/** What kind of text it is, when the whole request is one piece of writing. */
export function piece(words: string): string | null {
  const s = words.trim().replace(/^(?:(?:please|can you|could you|now|ok(?:ay)?|hey asku|asku|just)[, ]+)+/i, ''); if (twoThings(s)) return null;
  const m = new RegExp(`^(?:write|draft|compose|make|create|type|give|jot down)(?: up)?(?: me| us)? (?:(?:a|an|the|my|our|some)(?: \\w+){0,4}? )?(${kinds})s?\\b(.*)$`, 'i').exec(s); if (!m) return null;
  // Somewhere else, or about something they are looking at: that needs eyes.
  if (/\b(?:in|into|on|to) (?:the |my |a new )?(?:excel|sheet|spreadsheet|word|notes|gmail|mail|slack|whatsapp|messages|photoshop|powerpoint|slides?|canva|browser|brave|chrome|safari|new (?:document|page|file|note))\b|\b(?:this|that|these|those|above|below|selected|screen|it)\b|\bsend\b/i.test(s)) return null;
  // "Make the letters bigger" changes something that is there, and only this computer knows what is in "my downloads".
  if (/^(?:make|create|type|give)\b/i.test(s) && /^s?,? (?:(?:a (?:bit|little)|much|look|more|less) )*(?:bigger|smaller|larger|shorter|longer|bold(?:er)?|better|italic|darker|lighter|public|private|visible|disappear)\b/i.test(m[2]!) || /\bmy (?:\w+ )?(?:downloads?|files?|folders?|documents|desktop|inbox|e-?mails?|calendar|photos|contacts|computer|mac|laptop|apps|tabs)\b/i.test(m[2]!)) return null;
  return m[1]!.toLowerCase();
}
/** "Open Word, make a new document and write a letter": the app, and what to write there. */
export function pageIn(words: string): { app: string; text: string } | null {
  const s = words.trim().replace(/^(?:(?:please|can you|could you|now|ok(?:ay)?|hey asku|asku|just)[, ]+)+/i, '');
  const m = /^(?:open|launch|start|go to|use|in) (?:up )?(?:the |my )?(textedit|text edit|notes|pages|(?:microsoft )?word|notepad|wordpad|stickies)(?: app)?(?:,| and| then| to|\b)+ *(?:(?:make|create|open|start|begin)(?: me)? (?:a |an )?(?:new|blank|empty) (?:document|page|file|note|doc|one)(?:,| and| then)+ *)?(?:(?:then|also) )?((?:write|draft|compose|type|make|create|jot down) .+)$/i.exec(s); if (!m) return null;
  const app = m[1]!.toLowerCase().replace('text edit', 'textedit').replace(/^word$/, 'microsoft word'); return { app: app.replace(/\b\w/g, (c) => c.toUpperCase()).replace('Textedit', 'TextEdit').replace('Wordpad', 'WordPad'), text: m[2]! };
}
/** The empty page in front that has the keyboard, or null. */
export function emptyPage(shot: Paper): Paper['elements'][number] | null {
  if (!editor.test(`${shot.app} ${/docs/i.test(shot.window) ? shot.window : ''}`)) return null;
  const page = shot.elements.filter((e) => e.role === 'textarea' && (e.rect[3] ?? 0) > 60).sort((a, b) => (b.rect[2]! * b.rect[3]!) - (a.rect[2]! * a.rect[3]!))[0];
  return page && !page.value.trim() ? page : null;
}
export const writerPrompt = (instructions: string, facts: string) => `You write straight onto someone's page. Answer with only the text itself, ready to use: no greeting to them, no comment, no quotes around it, no Markdown signs such as ** or #. For a list, start each line with "- ". Keep it short, as a busy person would: a list has at most ten lines of a few words each, without groups; other texts are under 120 words, unless they ask for more. Write in English. Never invent facts about them.${facts ? `\nWhat you know about them: ${facts}` : ''}${instructions.trim() ? `\nHow they want things done, follow all of it: ${instructions.trim().slice(0, 1200)}` : ''}`;
/** What can be typed already: whole words only until the end is there, and no signs that belong to Markdown. */
export function ready(text: string, finished: boolean): string {
  const t = text.replace(/^\s+/, '').replace(/^```\w*\n?|```\s*$/g, '').replace(/\*\*/g, '').replace(/^#{1,4} +/gm, '').replace(/^\* /gm, '- ').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n');
  if (finished) return t.trimEnd();
  const cut = Math.max(t.lastIndexOf(' '), t.lastIndexOf('\n')); return cut < 0 ? '' : t.slice(0, cut).replace(/[*#`\s-]+$/, '');
}
/** "Also add a phone charger", when the page is one plain list: the line to put under it. */
export function oneMore(words: string, page: string): string | null {
  const lines = page.split('\n').map((l) => l.trim()).filter(Boolean), marked = lines.filter((l) => /^[-•] /.test(l)); if (marked.length < 2 || lines.length - marked.length > 1) return null;
  const m = /^(?:(?:and|also|please|now|can you|could you)[, ]+)*(?:also )?(?:add|put|include) (?:(?:a|an|the|some|my) )?([\p{L}\p{N}' -]{2,40}?)(?: (?:too|as well|also|(?:to|on|in) (?:it|the list|my list|that list)))*[.!]*$/iu.exec(words.trim()); if (!m || twoThings(words) || / (?:and|or|after|before|under|between|to|in|on|at) /i.test(` ${m[1]} `)) return null;
  return `${marked.at(-1)!.slice(0, 2)}${m[1]!.charAt(0).toUpperCase()}${m[1]!.slice(1)}`;
}
