import type { ToolCall, ToolSpec } from '../types.ts';

/** For models without tool calling: the tools described in words, and calls read back out of plain text. */
export function toolsAsText(tools: ToolSpec[]): string {
  return [
    'To use a tool, answer with only one JSON object: {"tool": "<name>", "args": {...}}. Write normal text only when the task is finished.',
    ...tools.map((t) => `Tool ${t.name}: ${t.description}\nArguments: ${JSON.stringify(t.parameters)}`),
  ].join('\n\n');
}

/** Every complete JSON object in a text, skipping braces that sit inside strings. */
function objects(text: string): { value: any; from: number; to: number }[] {
  const found = [];
  for (let i = text.indexOf('{'); i >= 0; i = text.indexOf('{', i)) {
    let depth = 0, quoted = false, end = -1;
    for (let j = i; j < text.length; j++) {
      const c = text[j];
      if (quoted) { if (c === '\\') j++; else if (c === '"') quoted = false; }
      else if (c === '"') quoted = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) { end = j + 1; break; }
    }
    if (end < 0) break;
    try { found.push({ value: JSON.parse(text.slice(i, end)), from: i, to: end }); i = end; } catch { i++; }
  }
  return found;
}

export function textCalls(text: string, tools: ToolSpec[]): { text: string; calls: ToolCall[] } {
  const calls: ToolCall[] = [];
  let first = -1;
  for (const { value, from } of objects(text)) {
    // Small models also write the way the examples look: act {"say": ...}
    const before = /(\w+)\s*:?\s*$/.exec(text.slice(0, from)), bare = before && tools.some((t) => t.name === before[1]) && !value.tool && !value.function ? before : null;
    const name = bare ? bare[1] : value.tool ?? value.name ?? value.function?.name, args = bare ? value : value.args ?? value.arguments ?? value.parameters ?? value.function?.arguments;
    if (typeof name !== 'string' || !tools.some((t) => t.name === name)) continue;
    if (first < 0) first = bare ? bare.index : from;
    calls.push({ id: `text_${calls.length}_${Date.now().toString(36)}`, name, args: typeof args === 'string' ? JSON.parse(args) : args ?? {} });
  }
  if (!calls.length) return { text, calls };
  // What comes before the call is the model thinking aloud, minus any fence or tag it opened.
  return { text: text.slice(0, first).replace(/<tool_call>\s*$|```(json)?\s*$/i, '').trim(), calls };
}
