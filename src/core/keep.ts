/** A note for Google Keep, in the words they said: "make a new note that says call the plumber on Friday". */
export function keepNote(words: string): { text: string; named: boolean } | null {
  let s = words.trim().replace(/[.!]+$/, '').replace(/\s+/g, ' '), named = false; const drop = (r: RegExp) => { s = s.replace(r, () => { named = true; return ''; }); };
  s = s.replace(/^(?:(?:hey|asku|please|can you|could you|will you|now|ok|okay|and|then)[, ]+)*/i, ''); drop(/^(?:open|go to|launch) (?:the )?google (?:keep|notes)(?:,? (?:and|then|and then))? /i); drop(/ (?:in|on|to|into) (?:my )?google (?:keep|notes)$/i); drop(/ (?:in|on|to|into) (?:my )?google (?:keep|notes)(?= (?:that|which|saying|with|to|about)\b)/i);
  const list = /^(?:make|create|write|add|start|take)(?: me)? (?:a |an )?(?:new )?(?:(shopping|grocery|to-?do|packing) )?list (?:with|of|for|that says|saying|:)[: ]*(.{3,600})$/i.exec(s);
  if (list) { const items = list[2]!.split(/,? and |, ?/i).map((x) => x.trim()).filter(Boolean); if (items.length > 1) return { text: `${list[1] ? `${list[1][0]!.toUpperCase()}${list[1].slice(1).toLowerCase()} list\n` : ''}${items.join('\n')}`, named }; }
  const m = /^(?:(?:make|create|write|add|start|take|leave)(?: me)? (?:a |an )?(?:new |quick |sticky )*note(?: (?:that says|which says|saying|to say|with the text|that reads|that)|:)|note down(?: that)?|take a note(?: that)?|(?:make|take) (?:a )?note (?:that|to)) ?[:“"]?(.{3,1000}?)[”"]?$/i.exec(s); if (!m) return null;
  const text = m[1]!.trim(); return { text: text[0]!.toUpperCase() + text.slice(1), named };
}
/** The words they want to stand somewhere: "a note that says call the plumber". Null when they gave none. */
export const wantsWritten = (task: string) => /\b(?:note|document|doc|page|file|sheet|reminder|sticky|poster|card)\b[^.]{0,40}\b(?:that says|which says|saying|that reads|with the text)[: ]+[“"]?(.{4,300}?)[”"]?[.!]*$/i.exec(task.split('\n')[0]!.trim())?.[1]?.trim() ?? null;
