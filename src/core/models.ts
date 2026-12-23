/**
 * Where models come from, and the ones Asku Pilot suggests.
 *
 * Suggestions are checked against each maker's own model page; docs/models.md has the links and dates. The app also
 * lists every model your key or your computer offers, so nobody is limited to these.
 */

export type ProviderId = 'openai' | 'anthropic' | 'google' | 'xai' | 'openrouter' | 'local' | 'custom';

export interface ProviderInfo {
  id: ProviderId; name: string; wire: 'responses' | 'chat' | 'messages';
  base: string; needsKey: boolean; keyPage?: string; local: boolean;
}

export const providers: Record<ProviderId, ProviderInfo> = {
  openai: { id: 'openai', name: 'OpenAI', wire: 'responses', base: 'https://api.openai.com/v1', needsKey: true, keyPage: 'https://platform.openai.com/api-keys', local: false },
  anthropic: { id: 'anthropic', name: 'Anthropic', wire: 'messages', base: 'https://api.anthropic.com/v1', needsKey: true, keyPage: 'https://platform.claude.com/settings/keys', local: false },
  google: { id: 'google', name: 'Google', wire: 'chat', base: 'https://generativelanguage.googleapis.com/v1beta/openai', needsKey: true, keyPage: 'https://aistudio.google.com/apikey', local: false },
  xai: { id: 'xai', name: 'xAI', wire: 'responses', base: 'https://api.grok.com/v1', needsKey: true, keyPage: 'https://console.x.ai/team/default/api-keys', local: false },
  openrouter: { id: 'openrouter', name: 'OpenRouter', wire: 'chat', base: 'https://openrouter.ai/api/v1', needsKey: true, keyPage: 'https://openrouter.ai/keys', local: false },
  local: { id: 'local', name: 'This computer', wire: 'chat', base: '', needsKey: false, local: true },
  custom: { id: 'custom', name: 'Your own server', wire: 'chat', base: 'http://127.0.0.1:1234/v1', needsKey: false, local: false },
};

export interface Suggestion {
  provider: ProviderId; model: string; name: string; note: string; best?: boolean;
  /** Dollars per million tokens, for the cost shown in the logbook. */
  price?: { input: number; output: number };
}

export const suggestions: Suggestion[] = [
  { provider: 'openai', model: 'gpt-6.1-terra', name: 'GPT-6.1 Terra', note: 'Built for precise computer use', best: true, price: { input: 1, output: 5 } },
  { provider: 'anthropic', model: 'claude-sonnet-5-6', name: 'Claude Sonnet 5.6', note: 'Stronger, for long and creative tasks' },
  { provider: 'anthropic', model: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', note: 'Anthropic’s fastest model, for everyday tasks', best: true, price: { input: 0.1, output: 0.5 } },
  { provider: 'google', model: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite', note: 'Google’s fastest 3.5 model', best: true, price: { input: 0.3, output: 2.5 } },
  { provider: 'xai', model: 'grok-4.3', name: 'Grok 4.3', note: 'Can answer without thinking first', best: true, price: { input: 1.25, output: 2.5 } },
];

export interface LocalModel {
  id: string; name: string; note: string; page: string;
  /** The least memory the computer should have, in GB. */
  memory: number;
  /** The model itself, then the part that reads pictures. Each is checked against its published SHA-256 after download. */
  files: { url: string; bytes: number; sha256: string }[];
}
const qwen = (size: string, commit: string, memory: number, note: string, model: [number, string], eyes: [number, string]): LocalModel => {
  const repo = `Qwen/Qwen3-VL-${size}-Instruct-GGUF`, file = `Qwen3VL-${size}-Instruct`, at = `https://huggingface.co/${repo}/resolve/${commit}`;
  return { id: `qwen3-vl-${size.toLowerCase()}`, name: `Qwen3-VL ${size.replace('-A3B', '')}`, note, memory, page: `https://huggingface.co/${repo}`, files: [{ url: `${at}/${file}-Q4_K_M.gguf`, bytes: model[0], sha256: model[1] }, { url: `${at}/mmproj-${file}-Q8_0.gguf`, bytes: eyes[0], sha256: eyes[1] }] };
};
/** Models Asku Pilot downloads and runs by itself. All are open (Apache 2.0) and pinned to one exact version. */
export const localModels: LocalModel[] = [
  qwen('2B', '52d6c8ffea26cc873ac5ad116f8631268d7eb503', 8, 'Smallest and quickest, for short simple tasks', [1107409952, '089d75c52f4b7ffc56ba998ffc50aae89fcafc755f9e7208aacca281dca6c2ae'], [445053216, 'f9a68fabba69c3b81e153367b2c7521030b0fa8bb0de400c9599c8e6725f9c82']),
  qwen('4B', '1cd86afb9a95c410a6038ab3b40d8b578c892266', 16, 'Reads screens and buttons well for its size', [2497281664, '66358cb18bb6b3b1b6675aa412c7a88ef01d228f481184d13668e5201c730a0a'], [453974304, '30ba2c7dd3127a4561b6cba9d13d0f711c91bdb38742e2f56d73c8cb596bd06d']),
  qwen('8B', 'f982a07559d4a2f6c8744d840bf6fccab30eea96', 24, 'More careful, slower', [5027784800, '67d1659bfe71b89d50b45a4ad1a9e5b997e5bb16ce5da66a6a6167abd569e9e2'], [752289728, 'c6ba85508d82f42590e6eb77d5340369ab6fecf107a7561d809523d8aa5f3bfd']),
  qwen('30B-A3B', 'f54435e6cc31258f04b0969105c3f6badb197931', 48, 'The strongest here, for large computers', [18556687168, '87bb374d849f80ebdfabb304189fac9e0bd35a0f74506e6a59c51b206cbe863b'], [712148928, '82a9966edfdbc1b18a27fd90af96d50cbf111a51484f6290e946dccf461c8150']),
];
export const sizeOf = (m: LocalModel) => m.files.reduce((n, f) => n + f.bytes, 0);
/** The largest one that leaves room for the person's other apps. */
export function bestLocal(memoryGB: number): string { return (localModels.filter((m) => m.memory <= memoryGB + 0.5).at(-1) ?? localModels[0]!).id; }

/** Some model families name points on a 0 to 1000 grid instead of in the picture's own pixels. */
export function pointScale(model: string): 'pixels' | 'thousand' {
  return /qwen3|qwen4|gemini|gemma/i.test(model) ? 'thousand' : 'pixels';
}

export function costOf(model: string, input: number, output: number): number | null {
  const p = suggestions.find((s) => s.model === model)?.price;
  return p ? (input * p.input + output * p.output) / 1e6 : null;
}
