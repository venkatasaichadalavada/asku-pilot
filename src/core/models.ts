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
  { provider: 'anthropic', model: 'claude-sonnet-5-6', name: 'Claude Sonnet 5.6', note: 'Stronger, for long and creative tasks', price: { input: 2, output: 10 } },
  { provider: 'anthropic', model: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', note: 'Anthropic’s fastest model, for everyday tasks', best: true, price: { input: 0.1, output: 0.5 } },
  { provider: 'google', model: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite', note: 'Google’s fastest 3.5 model', best: true, price: { input: 0.3, output: 2.5 } },
  { provider: 'xai', model: 'grok-4.3', name: 'Grok 4.3', note: 'Can answer without thinking first', best: true, price: { input: 1.25, output: 2.5 } },
];

export interface LocalModel {
  id: string; name: string; note: string; page: string;
  /** The least memory the computer should have, in GB. */
  memory: number;
  /** The model itself, then the part that reads pictures. Each is checked against its published SHA-256 after download. */
  files: { url: string; bytes: number; sha256: string; /** Its name on this computer, when the maker's could clash. */ as?: string }[];
  /** Others did better in our tests. Not offered any more, but it keeps working for whoever has it. */
  retired?: true;
  /** Added by the person from Hugging Face. */
  own?: boolean;
}
const qwen = (size: string, commit: string, memory: number, note: string, model: [number, string], eyes: [number, string]): LocalModel => {
  const repo = `Qwen/Qwen3-VL-${size}-Instruct-GGUF`, file = `Qwen3VL-${size}-Instruct`, at = `https://huggingface.co/${repo}/resolve/${commit}`;
  return { id: `qwen3-vl-${size.toLowerCase()}`, name: `Qwen3-VL ${size.replace('-A3B', '')}`, note, memory, page: `https://huggingface.co/${repo}`, files: [{ url: `${at}/${file}-Q4_K_M.gguf`, bytes: model[0], sha256: model[1] }, { url: `${at}/mmproj-${file}-Q8_0.gguf`, bytes: eyes[0], sha256: eyes[1] }] };
};
const open = (id: string, name: string, memory: number, note: string, repo: string, commit: string, model: [string, number, string], eyes: [string, number, string]): LocalModel => ({ id, name, note, memory, page: `https://huggingface.co/${repo}`, files: [model, eyes].map(([file, bytes, sha256]) => ({ url: `https://huggingface.co/${repo}/resolve/${commit}/${file}.gguf`, bytes, sha256 })) });
/** Models Asku Pilot downloads and runs by itself. All are open (Apache 2.0) and pinned to one exact version. */
const builtIn: LocalModel[] = [
  qwen('2B', '52d6c8ffea26cc873ac5ad116f8631268d7eb503', 8, 'By Alibaba. The smallest, for very simple tasks', [1107409952, '089d75c52f4b7ffc56ba998ffc50aae89fcafc755f9e7208aacca281dca6c2ae'], [445053216, 'f9a68fabba69c3b81e153367b2c7521030b0fa8bb0de400c9599c8e6725f9c82']),
  qwen('4B', '1cd86afb9a95c410a6038ab3b40d8b578c892266', 16, 'By Alibaba. The best in our tests: 85 of 87 requests went well', [2497281664, '66358cb18bb6b3b1b6675aa412c7a88ef01d228f481184d13668e5201c730a0a'], [453974304, '30ba2c7dd3127a4561b6cba9d13d0f711c91bdb38742e2f56d73c8cb596bd06d']),
  qwen('8B', 'f982a07559d4a2f6c8744d840bf6fccab30eea96', 24, 'By Alibaba. The larger sibling of our best one. We have not tested this size yet', [5027784800, '67d1659bfe71b89d50b45a4ad1a9e5b997e5bb16ce5da66a6a6167abd569e9e2'], [752289728, 'c6ba85508d82f42590e6eb77d5340369ab6fecf107a7561d809523d8aa5f3bfd']),
  qwen('30B-A3B', 'f54435e6cc31258f04b0969105c3f6badb197931', 48, 'By Alibaba. The largest sibling, for large computers. We have not tested this size yet', [18556687168, '87bb374d849f80ebdfabb304189fac9e0bd35a0f74506e6a59c51b206cbe863b'], [712148928, '82a9966edfdbc1b18a27fd90af96d50cbf111a51484f6290e946dccf461c8150']),
  open('gemma-4-e2b', 'Gemma 4 E2B', 8, 'By Google. The quickest in our tests, for simple tasks', 'ggml-org/gemma-4-E2B-it-GGUF', '2a8538c2e2d4687953a86c422c7c623cfd022880', ['gemma-4-E2B-it-Q4_0', 2841481184, '8e30dff3ac4c8434c49a7036fa15564bdbb6044e42bf04550bf1a096ad7e6a52'], ['mmproj-gemma-4-E2B-it-Q8_0', 557368096, '042cc2561806cd3b5cb5efb25cab76911e3100c43cc09d854904f921924b1429']),
  open('gemma-4-e4b', 'Gemma 4 E4B', 16, 'By Google. We have not tested it yet', 'ggml-org/gemma-4-E4B-it-GGUF', '8903cb408c7df39cde2ed15fac397e6d7be92951', ['gemma-4-E4B-it-Q4_0', 4590807392, 'a555b900214b477d8880e7832e0b8925e139b0159640036b09fe472b6f2097f2'], ['mmproj-gemma-4-E4B-it-Q8_0', 559874848, '9257f21a0f5358204b4a612cff83fad2e56412f4f607f0049331ce60c0cf9d34']),
  open('gemma-4-26b', 'Gemma 4 26B', 32, 'By Google. We have not tested it yet', 'ggml-org/gemma-4-26B-A4B-it-GGUF', '1ca99aae748b4b01f609fa51eb23682ee5f00b85', ['gemma-4-26B-A4B-it-Q4_0', 14618145824, 'd208665ab1cd3a69f7a9a4bc59430e8448c8093d9b06334f566ac59d6d504a03'], ['mmproj-gemma-4-26B-A4B-it-Q8_0', 806408320, 'cc4e855736da450bf1e162d8cccfe0ad685727d0c9e04ef7dd8d884f3121039b']),
  open('ministral-3-3b', 'Ministral 3 3B', 8, 'By Mistral. The best small one in our tests, for 8 GB of memory', 'mistralai/Ministral-3-3B-Instruct-2512-GGUF', 'eb599d408350ea2bb60452cb86be7c7b2fc28227', ['Ministral-3-3B-Instruct-2512-Q4_K_M', 2147023008, '9ed150d4367e68df0ac8e1540f6ddc65b42d0ee26378329d1ecbca60f93fc5f8'], ['Ministral-3-3B-Instruct-2512-BF16-mmproj', 841501856, '70ca26e41ecea9da997e2887462ad68b848fbf64da011ff4107bbe7353519ee0']),
  open('ministral-3-8b', 'Ministral 3 8B', 24, 'By Mistral. We have not tested it yet', 'mistralai/Ministral-3-8B-Instruct-2512-GGUF', '0102285ad796bd99af90f58de616092e5630e970', ['Ministral-3-8B-Instruct-2512-Q4_K_M', 5198911904, '33e7a72cf5e6e2cfc2f2847075acc013d68bba023e35310cef86b5cf8fdca761'], ['Ministral-3-8B-Instruct-2512-BF16-mmproj', 858283168, 'e799380f596d152ff4026a72d409ecc89c96cd437676804bc3f2ab3bd6b486ec']),
  open('ministral-3-14b', 'Ministral 3 14B', 32, 'By Mistral. We have not tested it yet', 'mistralai/Ministral-3-14B-Instruct-2512-GGUF', '74fac473c43357d7fb2671713608183cc72496d0', ['Ministral-3-14B-Instruct-2512-Q4_K_M', 8239593024, '824e0f3373e69b84f2cae46fdcb9bd1ebc6ab3bfc7acc125d818b7b8178cc613'], ['Ministral-3-14B-Instruct-2512-BF16-mmproj', 879258784, 'ab7616148b7081030fd38e410c9213ce8346a8b0588291c8ca279058e78cfae7']),
  open('muse-glimmer-1.5-30b', 'Muse Glimmer 1.5 30B', 48, 'By Meta. We have not tested it yet', 'ggml-org/Muse-Glimmer-1.5-30B-GGUF', '4d7120d7c9272fb8b6a99856c30d1a551dcbc2aa', ['Muse-Glimmer-1.5-30B-Q4_K_M', 19246235712, '46f1b94507d91fe7ffe943504e99e6c82dd763ba7cb380de85d9f6cbca16719a'], ['mmproj-Muse-Glimmer-1.5-30B-Q8_0', 2055298080, 'c4710bf65bd1434e801932207a8912944b0b00153c748949fd76b266f7e5eb48']),
];
// Only what we tested and what did well. A larger one belongs here once it has done the same requests.
const kept = new Set(['ministral-3-3b', 'qwen3-vl-4b']);
for (const m of builtIn) if (!kept.has(m.id)) { m.retired = true; m.note = 'No longer suggested. The one for your computer did better, or this one was never tested'; }
export const localModels: LocalModel[] = [...builtIn];
/** Puts the person's own models behind the built-in ones. */
export function setOwnModels(own: LocalModel[]): void { localModels.splice(0, localModels.length, ...builtIn, ...own.filter((m) => !builtIn.some((b) => b.id === m.id))); }

/** "https://huggingface.co/ggml-org/some-model-GGUF" or "ggml-org/some-model-GGUF". */
export function repoIn(text: string): string | null {
  const m = /^(?:(?:https?:\/\/)?(?:www\.)?(?:huggingface\.co|hf\.co)\/)?([\w.-]+\/[\w.-]+)(?:[/?#].*)?$/.exec(text.trim());
  return m && !/^(?:models|datasets|spaces|docs|blog)\//.test(m[1]!) && !m[1]!.includes('..') ? m[1]! : null;
}
/** Chooses the right files of a repository: a good small version of the model, and the part that reads pictures. */
export function modelFrom(repo: string, commit: string, list: { path: string; size: number; lfs?: { oid: string; size: number } }[]): LocalModel | string {
  const all = list.filter((f) => /^[\w.-]+\.gguf$/i.test(f.path) && f.lfs), eyes = all.filter((f) => /mmproj/i.test(f.path)), brains = all.filter((f) => !/mmproj|imatrix|^mtp-|^dflash-|-draft|-\d{5}-of-\d{5}/i.test(f.path));
  if (!brains.length) return all.length ? 'This one comes in several parts, which Asku can’t use yet. Try a smaller model.' : 'There are no GGUF files here. Look for a version with GGUF in its name.';
  if (!eyes.length) return 'This model can’t see pictures, and Asku has to see the screen. Look for one marked “Image-Text-to-Text”.';
  const first = (files: typeof all, order: RegExp[]) => order.map((r) => files.find((f) => r.test(f.path))).find(Boolean) ?? [...files].sort((a, b) => a.size - b.size)[0]!;
  const brain = first(brains, [/q4_k_m/i, /q4_k_s/i, /q4_k/i, /q4_0/i, /iq4/i, /q5_k_m/i, /q6_k/i, /q8_0/i]), eye = first(eyes, [/q8_0/i, /bf16/i, /f16/i]), id = `own-${repo.toLowerCase().replace(/[^a-z0-9.]+/g, '-')}`, total = (brain.size + eye.size) / 1e9;
  return { id, own: true, name: repo.split('/')[1]!.replace(/-?GGUF$/i, '').replace(/-/g, ' '), note: `By ${repo.split('/')[0]}, added by you`, page: `https://huggingface.co/${repo}`, memory: total < 3.5 ? 8 : total < 5.5 ? 16 : Math.ceil(total * 1.7 + 8),
    files: [brain, eye].map((f) => ({ url: `https://huggingface.co/${repo}/resolve/${commit}/${f.path}`, bytes: f.lfs!.size, sha256: f.lfs!.oid, as: `${id}-${f.path}` })) };
}
/** What was saved, checked again before anything is downloaded or run from it. */
export function readOwnModels(v: unknown): LocalModel[] {
  return (Array.isArray(v) ? v : []).filter((m: any) => /^own-[\w.-]+$/.test(m?.id) && typeof m.name === 'string' && Number.isFinite(m.memory) && Array.isArray(m.files) && m.files.length === 2 && m.files.every((f: any) => /^https:\/\/huggingface\.co\/[\w.-]+\/[\w.-]+\/resolve\/[0-9a-f]{40}\/[\w.-]+\.gguf$/i.test(f?.url) && /^[0-9a-f]{64}$/.test(f.sha256) && f.bytes > 0 && /^own-[\w.-]+\.gguf$/i.test(f.as)))
    .slice(-20).map((m: any) => ({ id: m.id, own: true, name: m.name.slice(0, 80), note: String(m.note ?? '').slice(0, 120), page: m.files[0].url.replace(/\/resolve\/.*/, ''), memory: m.memory, files: m.files.map((f: any) => ({ url: f.url, bytes: f.bytes, sha256: f.sha256, as: f.as })) }));
}
export const sizeOf = (m: LocalModel) => m.files.reduce((n, f) => n + f.bytes, 0);
/** The one for this computer: the best in our tests that leaves room for the person's other apps. */
const suggested = ['ministral-3-3b', 'qwen3-vl-4b'];
export function bestLocal(memoryGB: number): string { return suggested.findLast((id) => localModels.find((m) => m.id === id)!.memory <= memoryGB + 0.5) ?? suggested[0]!; }

/** Some model families name points on a 0 to 1000 grid instead of in the picture's own pixels. */
export function pointScale(model: string): 'pixels' | 'thousand' {
  return /qwen3|qwen4|gemini|gemma/i.test(model) ? 'thousand' : 'pixels';
}

/** List prices in dollars per million tokens, for models people pick by name that are not among the suggestions. */
const listed: Record<string, { input: number; output: number }> = { 'claude-opus-5-6': { input: 4, output: 20 }, 'claude-opus-5-5': { input: 4, output: 20 }, 'claude-fable-5-2': { input: 8, output: 40 }, 'claude-sonnet-5-5': { input: 2, output: 10 } };
export function costOf(model: string, input: number, output: number): number | null {
  const p = suggestions.find((s) => s.model === model)?.price ?? listed[model];
  return p ? (input * p.input + output * p.output) / 1e6 : null;
}

/** "I'm offline" with a model on this computer: that one answers at once, and nobody waits for a provider that can't. */
export const useLocal = (saidOffline: boolean, provider: string, spare: string | null): boolean => saidOffline && provider !== 'local' && !!spare;
/** What to do about a model that did not answer. `spare` is a model on this computer that could take over. */
export function advice(p: { kind: string; detail?: string } | undefined, provider: string, spare = false): { text: string; page: string } {
  switch (p?.kind) {
    case 'key': return { text: 'Asku needs a working key, or a model on this computer, to think.', page: 'Model' };
    case 'offline': return { text: provider === 'local' ? 'Try again. If it keeps happening, choose a smaller model.' : provider === 'custom' ? 'Check that it is running, then try again.' : `Check your internet connection, then try again.${spare ? '' : ' A model on this computer works without the internet: you can download one in Settings, under Model, while you are online.'}`, page: 'Model' };
    case 'missing': return { text: provider === 'local' ? 'Download it in Settings, or choose another.' : 'Choose another model in Settings.', page: 'Model' };
    case 'busy': return { text: 'Try again in a moment, or use another model.', page: 'Model' };
    case 'credit': return { text: 'Add credit with your provider, or use a model on this computer.', page: 'Model' };
    case 'refused': if (p?.detail === 'declined') return { text: 'Try saying it another way, or choose another model.', page: 'Model' };
      return { text: 'This model may not work with pictures or tools. Try one of the suggested ones.', page: 'Model' };
    default: return { text: 'Try again. The details are in the logbook.', page: 'Logbook' };
  }
}
