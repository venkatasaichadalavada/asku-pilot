import type { ToolCall, ToolSpec } from '../types.ts';
import { joinActs, objects, parseArgs } from './http.ts';

/** For models without tool calling: the tools described in words, and calls read back out of plain text. */
export function toolsAsText(tools: ToolSpec[]): string {
  return [
    'To use a tool, answer with only one JSON object: {"tool": "<name>", "args": {...}}. Write normal text only when the task is finished.',
    ...tools.map((t) => `Tool ${t.name}: ${t.description}\nArguments: ${JSON.stringify(t.parameters)}`),
  ].join('\n\n');
}

/**
 * Gemma's own way of writing a call: call:act{say:<|"|>Opening<|"|>,done:true}, or act(say="Opening", done=True). Turned
 * into the form the examples have. Only where a tool is really named, so ordinary words stay words.
 */
function native(text: string, tools: ToolSpec[]): string {
  const names = tools.map((t) => t.name).join('|'); if (!names) return text;
  let t = text;
  if (/<\|"\|>|<escape>/.test(t)) t = t.replace(/(<\|"\|>|<escape>)([\s\S]*?)\1/g, (_, _m, s: string) => JSON.stringify(s));
  t = t.replace(new RegExp(`\\bcall:\\s*(?:\\w+[.:])?(${names})\\s*(?=\\{)`, 'g'), '$1 ');
  const m = new RegExp(`(?:^|[\\s\`\\[(])(?:print\\()?(?:default_api\\.)?(${names})\\(\\s*(?=\\w+\\s*=)`).exec(t); if (!m) return t;
  // Named arguments: only the equals signs of the call itself, not the ones inside its texts or steps.
  let out = '{', depth = 0, q = '';
  for (let i = m.index + m[0].length; i < t.length; i++) {
    const c = t[i]!;
    if (q) { if (c === '\\') { const n = t[++i] ?? ''; out += n === "'" ? n : c + n; } else if (c === q) { q = ''; out += '"'; } else out += c === '"' ? '\\"' : c; continue; }
    if (c === '"' || c === "'") { q = c; out += '"'; } else if (c === ')' && !depth) return `${t.slice(0, m.index)} ${m[1]} ${out}}`;
    else { if ('[{('.includes(c)) depth++; else if (']})'.includes(c)) depth--; out += c === '=' && !depth ? ':' : c; }
  }
  return t;
}

const kinds = /^(?:click|double_click|right_click|type|fill|cells|key|scroll|open_app|open_url|wait)$/;
/** The tool that was meant: "functions.act", "act()", or a kind of step used as if it were a tool. */
export function meant(call: { name: string; args: Record<string, unknown> }, tools: ToolSpec[]): { name: string; args: Record<string, unknown> } | null {
  const has = (n: string) => tools.some((t) => t.name === n), name = call.name.trim().replace(/^.*[.:]/, '').replace(/\(\)$/, '');
  if (has(name)) return { name, args: call.args };
  return kinds.test(name) && has('act') ? { name: 'act', args: { say: call.args.say ?? '', done: call.args.done ?? false, steps: [{ ...call.args, do: name }] } } : null;
}

export function textCalls(words: string, tools: ToolSpec[]): { text: string; calls: ToolCall[] } {
  const calls: ToolCall[] = [], text = native(words, tools);
  let first = -1;
  for (const { value, from } of objects(text)) {
    if (!value || typeof value !== 'object') continue;
    // Small models also write the way the examples look: act {"say": ...}
    const before = /(\w+)\s*:?\s*$/.exec(text.slice(0, from)), bare = before && tools.some((t) => t.name === before[1]) && !value.tool && !value.function ? before : null;
    const said = bare ? bare[1] : typeof value.tool === 'string' ? value.tool : value.function?.name ?? (value.do ? undefined : value.name), raw = bare ? value : value.args ?? value.arguments ?? value.parameters ?? value.function?.arguments;
    const args = typeof raw === 'string' ? parseArgs(raw) : raw ?? {};
    // {"act": {...}}, or only what belongs inside: {"say": ..., "steps": [...]}, or a single step.
    const key = Object.keys(value).length === 1 ? Object.keys(value)[0]! : '', inside = key && tools.some((t) => t.name === key) && value[key] && typeof value[key] === 'object';
    const call = typeof said === 'string' ? meant({ name: said, args }, tools) : inside ? { name: key, args: value[key] } : tools.some((t) => t.name === 'act') && (Array.isArray(value.steps) || kinds.test(String(value.do))) ? { name: 'act', args: value } : null;
    if (!call) continue;
    if (first < 0) first = bare ? bare.index : from;
    calls.push({ id: `text_${calls.length}_${Date.now().toString(36)}`, ...call });
  }
  if (!calls.length) return { text: words, calls };
  // What comes before the call is the model thinking aloud, minus any fence or tag it opened.
  return { text: text.slice(0, first).replace(/(?:<\|?(?:tool_call|start_function_call)\|?>|```\w*|\[)\s*$/i, '').trim(), calls };
}

/** A small model writes two acts where one was meant, or the same one twice. They become one list of steps. */
export function oneAct(calls: ToolCall[]): ToolCall[] {
  if (calls.length < 2 || !calls.every((c) => c.name === 'act' && Array.isArray(c.args.steps))) return calls;
  return [{ ...calls[0]!, args: joinActs(calls.map((c) => c.args)) }];
}
