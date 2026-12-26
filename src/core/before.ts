import type { Automation } from './automation.ts';
import { clock } from './automation.ts';

const start = /^(?:(?:hey|ok|okay|asku|please|can you|could you|now|no|actually)[, ]+)+/i;
/** "Cancel the timer", "turn off my alarm", "delete that reminder": which kind, or null. Repeating ones are only ever changed in Settings. */
export function cancels(words: string): 'timer' | 'alarm' | 'reminder' | null {
  const m = /^(?:cancel|stop|delete|remove|turn off|clear|forget|switch off|end)(?: the| my| that| this| all(?: the| my)?)? (?:(?:last|running|\d+[- ]minute|\w+[- ]minute) )?(timer|alarm|reminder)s?$/i.exec(words.trim().replace(start, '').replace(/[.!?]+$/, '').replace(/ (?:please|now)$/i, '')); return m ? m[1]!.toLowerCase() as 'timer' | 'alarm' | 'reminder' : null;
}
const kindOf = (a: Automation) => (/^remind me that the timer\b/i.test(a.task) ? 'timer' : /^wake me/i.test(a.task) ? 'alarm' : /^remind me\b/i.test(a.task) ? 'reminder' : null);
/** What is left of the list, and what to say. Only one-time entries that have not gone off, and never one of several without saying which. */
export function cancelled(list: Automation[], kind: 'timer' | 'alarm' | 'reminder', all = false): { left: Automation[]; reply: string } {
  const on = list.filter((a) => a.on && a.once && kindOf(a) === kind); const what = (a: Automation) => (kind === 'timer' ? `the timer for ${a.task.replace(/^.*?done:? ?/i, '') || clock(a.time)}` : kind === 'alarm' ? `the alarm at ${clock(a.time)}` : `“${a.task.replace(/^remind me (?:to|that|about) /i, '')}” at ${clock(a.time)}`);
  if (!on.length) return { left: list, reply: `**No ${kind} is set.** Ones that repeat are in Settings, under Automations.` };
  if (on.length > 1 && !all) return { left: list, reply: `**${on.length} ${kind}s are set:** ${on.map(what).join(', ')}. Say “cancel all ${kind}s”, or delete one in Settings, under Automations.` };
  return { left: list.filter((a) => !on.includes(a)), reply: `**Cancelled** ${on.map(what).join(', ')}.` };
}
/** "What did I ask you before this?" */
export const asksBefore = (words: string): boolean => /^(?:what (?:did|was) (?:i|it (?:that )?i|the (?:last|previous) (?:thing|question) (?:that )?i) (?:just )?(?:ask|say|tell|asked|said)(?: (?:you|to you))?(?: (?:to do|about))?(?: (?:before(?: (?:this|that))?|last(?: time)?|earlier|previously|just now|a moment ago))?|what(?: wa|['’]?)s my (?:last|previous) (?:question|request|command)|what were we (?:doing|talking about))$/i.test(words.trim().replace(start, '').replace(/[.!?]+$/, ''));
export function saidBefore(log: { task: string; reply: string }[]): string {
  const last = log[0]; if (!last) return '**Nothing yet.** This is the first thing you ask me.';
  const short = (t: string, n: number) => { const s = t.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n).trimEnd()}…` : s; };
  return `You asked: **“${short(last.task, 140)}”**${last.reply ? ` I answered: ${short(last.reply, 160)}` : ''}`;
}
