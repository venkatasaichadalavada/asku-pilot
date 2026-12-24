// "Write this prompt in Claude: …", "open ChatGPT and type …": words for another assistant, said in the ways people say
// it. With its app on the computer the words go there; without it, its website opens with the words filled in.

export interface PromptAsk { /** Names its app may have, in small letters. */ apps: string[]; name: string; text: string; /** The website with the words in it, when it takes them that way. */ url: string }

const who: Record<string, { name: string; apps: string[]; url: (q: string) => string }> = {
  chatgpt: { name: 'ChatGPT', apps: ['chatgpt'], url: (q) => `https://chatgpt.com/?q=${q}` },
  claude: { name: 'Claude', apps: ['claude'], url: (q) => `https://claude.ai/new?q=${q}` },
  codex: { name: 'Codex', apps: ['codex'], url: (q) => `https://chatgpt.com/codex?prompt=${q}` },
  gemini: { name: 'Gemini', apps: ['gemini', 'google gemini'], url: (q) => `https://gemini.google.com/app?q=${q}` },
  copilot: { name: 'Copilot', apps: ['copilot', 'microsoft copilot'], url: (q) => `https://copilot.microsoft.com/?q=${q}` },
  perplexity: { name: 'Perplexity', apps: ['perplexity'], url: (q) => `https://www.perplexity.ai/search?q=${q}` },
  grok: { name: 'Grok', apps: ['grok'], url: (q) => `https://grok.com/?q=${q}` },
};
const heard: [RegExp, string][] = [[/\bchat ?g(?:pt|bt|pd|p t)\b|\bchat g p t\b/gi, 'chatgpt'], [/\bclawed\b|\bclod\b|\bcloud(?= (?:ai|app)\b)/gi, 'claude'], [/\bclaude code\b/gi, 'claude'], [/\bco-?pilot\b/gi, 'copilot'], [/\bgem ?in[iy]\b|\bjemini\b/gi, 'gemini'], [/\bperplexity ai\b/gi, 'perplexity']];
const T = Object.keys(who).join('|');
const hello = /^(?:(?:hey|hi|ok|okay)[, ]+)?(?:asku[, ]+)?(?:(?:can|could|would|will) you |please |kindly |just |i want (?:you )?to |i need (?:you )?to |i(?:'d| would) like (?:you )?to |(?:please )?do one thing[, ]+|do me a favou?r(?: and)?[, ]+|go ahead and |now )*(?:please )?/i;
const lead = /^(?:[:,\-–]\s*|(?:that says|saying|which says|to say|asking(?: it)?(?: to)?|to|as|this)[:,]?\s+)?/i;
const noun = '(?:prompt|message|text|question|query|request)', verb = '(?:write|type|ask|say|tell it|prompt|enter|put|send|paste|search(?: for)?)';

export function promptAsk(words: string): PromptAsk | null {
  let t = words.trim().replace(/[\u2018\u2019]/g, "'").replace(hello, '').replace(/(?:[, ]+(?:please|for me|right now|thanks|thank you))+[.!? ]*$/i, ''); for (const [a, b] of heard) t = t.replace(a, b);
  const made = (key: string, text: string): PromptAsk | null => { const w = who[key.toLowerCase()], x = text.trim().replace(lead, '').replace(/^["“]|["”]$/g, '').trim(); return w && x.split(/\s+/).length >= 2 ? { apps: w.apps, name: w.name, text: x, url: w.url(encodeURIComponent(x)) } : null; };
  // "Write a poem about rain" is the request itself. "Write a prompt to …" and "write make me a logo" only say where the words go.
  const kept = (said: string, rest: string) => (/^write$/i.test(said) && /^\s*(?:an?|the|me|my|us|up|down|out|some|one|two|three)\s/i.test(rest) ? `write ${rest.trim()}` : rest);
  let m: RegExpExecArray | null;
  // "write this prompt in Claude: build me a page", "type in chatgpt write a poem", "put a prompt into codex to add dark mode"
  if ((m = new RegExp(`^(?:write|type|put|enter|paste|send|give)(?: (?:this|that|a|the|my|following))*(?: ${noun})?(?: (?:in|into|on|to|inside|for)) (?:the )?(${T})(?: app| ai| chat)?\\b(.+)$`, 'i').exec(t))) return made(m[1]!, m[2]!);
  // "give Claude this prompt: write an essay"
  if ((m = new RegExp(`^(?:give|send|write|type)(?: the)? (${T})(?: app| ai)?(?: (?:this|that|a|the|my|following))+ ${noun}\\b(.+)$`, 'i').exec(t))) return made(m[1]!, m[2]!);
  // "open ChatGPT and type make a logo", "open claude and write a prompt to build a todo app", "go to gemini and ask …"
  if ((m = new RegExp(`^(?:open|go to|launch|start|use)(?: the)? (${T})(?: app| ai| chat)?(?:,? and(?: then)?|,? then|,) (${verb})(?: (?:it|him|her))?(?:(?: (?:this|that|a|the|following))* ${noun}\\b| (?:this|that|the following)(?=[:,]| ))?(.+)$`, 'i').exec(t))) return made(m[1]!, kept(m[2]!, m[3]!));
  // "in ChatGPT, type write a poem", "in Claude write build me a page"
  if ((m = new RegExp(`^(?:in|on|inside|into)(?: the)? (${T})(?: app| ai| chat)?,? (${verb})(?: (?:it|him|her))?(?:(?: (?:this|that|a|the|following))* ${noun}\\b| (?:this|that|the following)(?=[:,]| ))?(.+)$`, 'i').exec(t))) return made(m[1]!, kept(m[2]!, m[3]!));
  // "use ChatGPT to write a poem"
  if ((m = new RegExp(`^(?:use|get)(?: the)? (${T})(?: app| ai)? to (?!(?:my|your|the|an?|its|our|their|stop|be|work|run|load|open|respond|answer|reply)\\b)(.+)$`, 'i').exec(t))) return made(m[1]!, m[2]!);
  // "ask gemini for dinner ideas", "prompt codex to add dark mode", "tell chatgpt make me a plan"
  if ((m = new RegExp(`^(?:ask|prompt|tell|message)(?: the)? (${T})(?: app| ai)?\\b(.+)$`, 'i').exec(t))) return made(m[1]!, m[2]!);
  // "write a prompt to build a todo app in Claude", "write a poem about rain in ChatGPT"
  if ((m = new RegExp(`^(write|type|put|enter)((?: (?:this|that|a|the))* ${noun}\\b| (?:this|that)(?=[:,]| ))?(.+?) (?:in|into|using|with) (?:the )?(${T})(?: app| ai)?$`, 'i').exec(t))) return made(m[4]!, m[2] ? m[3]! : kept(m[1]!, m[3]!));
  return null;
}
