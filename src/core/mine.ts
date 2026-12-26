/** Questions about this very computer that its own numbers answer: free space, the battery, what is big or new in a folder. */
export type MineAsk = { what: 'space' | 'battery' | 'busy' } | { what: 'biggest' | 'today'; folder: 'downloads' | 'desktop' | 'documents' };
const start = /^(?:(?:hey|ok|okay|asku|please|can you|could you|now|and|tell me|show me|check|find|find me|list|see|what are|what(?:['’]?s| is)|which(?: one)?(?: is)?)[, ]+)+/i;
export function mineAsk(words: string): MineAsk | null {
  const s = words.trim().toLowerCase().replace(/[.?!]+$/, '').replace(/[’]/g, "'").replace(/ (?:please|now|right now)$/, ''), rest = s.replace(start, ''), here = '(?: (?:is )?(?:left|free|available|remaining))?(?: (?:on|in) (?:this|my|the) (?:computer|mac|macbook|laptop|pc|disk|drive|hard drive))?(?: (?:is )?(?:left|free|available|remaining))?';
  if (new RegExp(`^(?:how much|do i have(?: enough| any)?|is there(?: any| enough)?) (?:free |disk |storage |hard drive )*(?:space|storage)(?: (?:do i have|is there|have i got))?${here}$`).test(s) || new RegExp(`^(?:my |the )?(?:free|available|remaining) (?:disk |storage )?(?:space|storage)${here}$`).test(rest) || /^(?:is )?(?:my |the )?(?:disk|storage|hard drive|drive) (?:almost |nearly )?full$/.test(rest)) return { what: 'space' };
  if (/^(?:how much (?:battery|charge)(?: (?:do i have|is (?:left|there)|have i got))?(?: left)?|(?:is )?(?:my |the )?(?:battery|laptop|mac|computer)(?: (?:level|percentage|percent|status|charging|charged|low|full))+)$/.test(s) || /^(?:my |the )?battery(?: (?:level|percentage|percent|status|at|life))?$/.test(rest) && /\b(?:what|how|check|tell|show)\b/.test(s)) return { what: 'battery' };
  if (/^(?:what|which app|which program|what app|who)(?:'s| is|s)? (?:using|draining|eating|killing|taking)(?: up)? (?:up )?(?:all )?(?:my |the |so much )?(?:battery|cpu|processor|power)$/.test(s) || /^why is (?:my |this |the )?(?:mac|macbook|computer|laptop|pc)(?: running| getting| being| so| very)* (?:slow|hot|loud)$/.test(s)) return { what: 'busy' };
  const folder = /\bdesktop\b/.test(s) ? 'desktop' : /\bdocuments\b/.test(s) ? 'documents' : 'downloads';
  if (/^(?:the |my )?(?:biggest|largest|heaviest) files?(?: (?:in|on|from) (?:my |the )?(?:downloads?|desktop|documents)(?: folder)?)$/.test(rest)) return { what: 'biggest', folder };
  if (/^(?:the |all |my )*(?:files?|things|stuff|downloads?)?(?: (?:that )?(?:i|i've|i have) (?:downloaded|got|saved))? ?(?:from )?today(?:'s)?(?: downloads)?$/.test(rest) && /download/.test(s) || /^what (?:did i|have i) download(?:ed)? today$/.test(s) || /^today's downloads$/.test(rest)) return { what: 'today', folder: 'downloads' };
  return null;
}
export const size = (n: number): string => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n >= 1e6 ? `${Math.round(n / 1e6)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
export interface Item { name: string; bytes: number; at: number }
export function filesSay(a: Extract<MineAsk, { folder: string }>, items: Item[], now: Date): string {
  const where = a.folder[0]!.toUpperCase() + a.folder.slice(1); if (a.what === 'biggest') { const top = [...items].sort((x, y) => y.bytes - x.bytes).slice(0, 3); return top.length ? `**${top[0]!.name}** is the biggest file in ${where}, ${size(top[0]!.bytes)}.${top.length > 1 ? ` After it: ${top.slice(1).map((x) => `${x.name} (${size(x.bytes)})`).join(', ')}.` : ''}` : `**There are no files in ${where}.**`; }
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime(), list = items.filter((x) => x.at >= from).sort((x, y) => y.at - x.at); return list.length ? `**${list.length} file${list.length > 1 ? 's' : ''} today:** ${list.slice(0, 8).map((x) => x.name).join(', ')}${list.length > 8 ? `, and ${list.length - 8} more` : ''}.` : '**Nothing was downloaded today.**';
}
/** What `pmset -g batt` says, in words. */
export function batterySays(out: string): string | null {
  const m = /(\d{1,3})%;\s*([^;]+);\s*([^\n]*)/.exec(out); if (!m) return null; const left = /(\d+):(\d\d) remaining/.exec(m[3]!), state = m[2]!.trim().toLowerCase(), time = left && (Number(left[1]) || Number(left[2])) ? `, about ${Number(left[1]) ? `${Number(left[1])} h ` : ''}${Number(left[2])} min ${state === 'charging' ? 'until it is full' : 'left'}` : '';
  return `**The battery is at ${m[1]}%**${state === 'discharging' ? '' : state === 'charging' ? ' and charging' : ' and plugged in'}${time}.`;
}
/** The first lines of `ps -Aceo pcpu,comm -r`. Parts of the system carry names nobody knows, so they are said to be that. */
export function busySays(out: string): string | null {
  const own = /^(?:WindowServer|kernel_task|launchd|coreaudiod|mds\w*|ControlCenter|trustd|syspolicyd|bluetoothd|ps|sysmond|runningboardd|logd|cfprefsd|hidd|powerd|corespeechd|fseventsd|tccd|distnoted|opendirectoryd|spotlightknowledged|\w+d)$/, sum = new Map<string, number>();
  for (const l of out.split('\n').slice(1)) { const m = /^\s*([\d.]+)\s+(.+?)\s*$/.exec(l); if (!m || own.test(m[2]!)) continue; const name = m[2]!.replace(/ (?:Helper|Web Content|Renderer|GPU|Networking)\b.*$/, ''); sum.set(name, (sum.get(name) ?? 0) + Number(m[1])); }
  const top = [...sum].sort((a, b) => b[1] - a[1]).filter(([, n]) => n >= 1).slice(0, 3); return top.length ? `**${top[0]![0]}** is working the hardest now, and that uses the most battery.${top.length > 1 ? ` After it: ${top.slice(1).map(([n]) => n).join(' and ')}.` : ''}` : '**Nothing is working hard at the moment.**';
}
