/**
 * Where models come from, and the ones Asku Pilot suggests.
 *
 * Suggestions are checked against each maker's own model page; docs/models.md has the links and dates. The app also
 * lists every model your key or your computer offers, so nobody is limited to these.
 */

export type ProviderId = 'openai' | 'anthropic' | 'google' | 'openrouter' | 'ollama' | 'custom';

export interface ProviderInfo {
  id: ProviderId; name: string; wire: 'responses' | 'chat' | 'messages' | 'ollama';
  base: string; needsKey: boolean; keyPage?: string; local: boolean;
}

export const providers: Record<ProviderId, ProviderInfo> = {
  openai: { id: 'openai', name: 'OpenAI', wire: 'responses', base: 'https://api.openai.com/v1', needsKey: true, keyPage: 'https://platform.openai.com/api-keys', local: false },
  anthropic: { id: 'anthropic', name: 'Anthropic', wire: 'messages', base: 'https://api.anthropic.com/v1', needsKey: true, keyPage: 'https://platform.claude.com/settings/keys', local: false },
  google: { id: 'google', name: 'Google', wire: 'chat', base: 'https://generativelanguage.googleapis.com/v1beta/openai', needsKey: true, keyPage: 'https://aistudio.google.com/apikey', local: false },
  openrouter: { id: 'openrouter', name: 'OpenRouter', wire: 'chat', base: 'https://openrouter.ai/api/v1', needsKey: true, keyPage: 'https://openrouter.ai/keys', local: false },
  ollama: { id: 'ollama', name: 'This computer', wire: 'ollama', base: 'http://127.0.0.1:11434', needsKey: false, local: true },
  custom: { id: 'custom', name: 'Your own server', wire: 'chat', base: 'http://127.0.0.1:1234/v1', needsKey: false, local: false },
};

export interface Suggestion {
  provider: ProviderId; model: string; name: string; note: string; best?: boolean;
  /** Dollars per million tokens, for the cost shown in the logbook. */
  price?: { input: number; output: number };
  /** Local models: download size and the least memory the computer should have, both in GB. */
  size?: number; memory?: number;
}

export const suggestions: Suggestion[] = [
  { provider: 'openai', model: 'gpt-6.1-terra', name: 'GPT-6.1 Terra', note: 'Built for precise computer use', best: true, price: { input: 1, output: 5 } },
  { provider: 'anthropic', model: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', note: 'Anthropic’s fastest model', price: { input: 0.1, output: 0.5 } },
  { provider: 'google', model: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite', note: 'Google’s fastest 3.5 model', price: { input: 0.3, output: 2.5 } },
  { provider: 'ollama', model: 'qwen3-vl:4b', name: 'Qwen3-VL 4B', note: 'Reads screens and buttons. For 16 GB computers', size: 3.3, memory: 16 },
  { provider: 'ollama', model: 'qwen3-vl:8b', name: 'Qwen3-VL 8B', note: 'More careful, slower. For 24 GB and up', size: 6.2, memory: 24 },
  { provider: 'ollama', model: 'gemma4:e4b', name: 'Gemma 4 E4B', note: 'Good all-rounder. For 24 GB and up', size: 6.6, memory: 24 },
];

/** The local model to suggest first on a computer with this much memory. */
export function bestLocal(memoryGB: number): string {
  return memoryGB >= 23 ? 'qwen3-vl:8b' : 'qwen3-vl:4b';
}

/** Some model families name points on a 0 to 1000 grid instead of in the picture's own pixels. */
export function pointScale(model: string): 'pixels' | 'thousand' {
  return /qwen3|qwen4|gemini|gemma/i.test(model) ? 'thousand' : 'pixels';
}

export function costOf(model: string, input: number, output: number): number | null {
  const p = suggestions.find((s) => s.model === model)?.price;
  return p ? (input * p.input + output * p.output) / 1e6 : null;
}
