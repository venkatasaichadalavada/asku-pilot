/**
 * "Your algorithm": what Asku has picked up about one person, worked out from the logbook on their own computer.
 * Nothing here is stored anywhere. It is counted again each time the page opens, so clearing the logbook clears it.
 */
import type { LogEntry } from './types.ts';

type Entry = Pick<LogEntry, 'task' | 'outcome' | 'at'>;
export interface Algorithm { tasks: number; uses: [string, number][]; does: [string, number][]; when: string; }

const uses: [RegExp, string][] = [
  [/\byou ?tube\b/i, 'YouTube'], [/\bg ?mail\b/i, 'Gmail'], [/\bwhats ?app\b/i, 'WhatsApp'], [/\bspotify\b/i, 'Spotify'], [/\binstagram\b/i, 'Instagram'], [/\blinked ?in\b/i, 'LinkedIn'],
  [/\bphotoshop\b/i, 'Photoshop'], [/\bfigma\b/i, 'Figma'], [/\bcanva\b/i, 'Canva'], [/\bnotion\b/i, 'Notion'], [/\bslack\b/i, 'Slack'], [/\bexcel\b/i, 'Excel'], [/\bcalendar\b/i, 'Calendar'],
  [/\bamazon\b/i, 'Amazon'], [/\bbest ?buy\b/i, 'Best Buy'], [/\bnotes\b/i, 'Notes'], [/\bmessages\b|\bimessage\b/i, 'Messages'], [/\bchat ?gpt\b/i, 'ChatGPT'], [/\bclaude\b/i, 'Claude'], [/\bmaps\b/i, 'Maps'],
  [/\bbrave\b/i, 'Brave'], [/\bchrome\b/i, 'Chrome'], [/\bsafari\b/i, 'Safari'], [/\bfirefox\b/i, 'Firefox'], [/\bedge\b/i, 'Edge'], [/\b(?:in|open|use) numbers\b/i, 'Numbers'], [/\b(?:microsoft|ms|in|open|use) word\b/i, 'Word'], [/\bpowerpoint\b|\bkeynote\b/i, 'Slides'],
  [/\bx\.com\b|\btwitter\b/i, 'X'], [/\bfacebook\b/i, 'Facebook'], [/\bnetflix\b/i, 'Netflix'], [/\bgithub\b/i, 'GitHub'], [/\bterminal\b/i, 'Terminal'], [/\bfinder\b|\bfile explorer\b/i, 'Files'],
];
const does: [RegExp, string][] = [
  [/\b(?:message|text|reply|whats ?app|dm)\b/i, 'Sending messages'], [/\b(?:e ?mail|gmail|inbox)\b/i, 'Email'],
  [/\b(?:video|trailer|song|music|play|pause|watch|movie|playlist)\b/i, 'Videos and music'], [/\b(?:buy|order|cart|price|cheapest|shop|deal)s?\b/i, 'Shopping'],
  [/\b(?:search|look up|find|google)\b/i, 'Looking things up'], [/\b(?:write|draft|essay|letter|note|summar\w+|rewrite|translate)\b/i, 'Writing'],
  [/\b(?:sheet|excel|row|column|cell|table|chart)s?\b/i, 'Spreadsheets'], [/\b(?:form|sign ?up|register|fill)\b/i, 'Filling in forms'],
  [/\b(?:wi-? ?fi|blue ?tooth|volume|brightness|settings?|notifications?|ear(?:phones|buds)|airpods)\b/i, 'Computer settings'],
  [/\b(?:window|full ?screen|minimi[sz]e|maximi[sz]e|tab|split)s?\b/i, 'Windows and tabs'], [/\b(?:poster|design|draw|edit (?:the |this )?(?:photo|image|video))\b/i, 'Design'],
  [/\b(?:remind|every (?:day|morning|week\w*)|at \d|schedule|calendar|meeting)\b/i, 'Reminders and plans'], [/\bwhat(?:s| is| are| was)?\b|\bhow (?:much|many|do|to)\b|\bwho\b|\bwhen\b/i, 'Questions'],
];
const parts: [number, string][] = [[5, 'at night'], [12, 'in the morning'], [17, 'in the afternoon'], [22, 'in the evening'], [24, 'at night']];

/** The counts behind the page. Only finished tasks count, and a thing shows once it came up twice. */
export function algorithm(log: Entry[]): Algorithm {
  const done = log.filter((e) => e.outcome === 'done').slice(0, 300);
  const count = (list: [RegExp, string][]) => { const n = new Map<string, number>(); for (const [r, name] of list) { const c = done.filter((e) => r.test(e.task)).length; if (c >= 2) n.set(name, (n.get(name) ?? 0) + c); } return [...n].sort((a, b) => b[1] - a[1]); };
  const hours = new Map<string, number>(); for (const e of done) { const h = new Date(e.at).getHours(), p = parts.find(([until]) => h < until)![1]; hours.set(p, (hours.get(p) ?? 0) + 1); }
  const top = [...hours].sort((a, b) => b[1] - a[1])[0];
  return { tasks: done.length, uses: count(uses).slice(0, 8), does: count(does).slice(0, 6), when: done.length >= 6 && top && top[1] >= done.length * 0.4 ? `Mostly ${top[0]}` : '' };
}
