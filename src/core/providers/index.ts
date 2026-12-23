import { providers, type ProviderId } from '../models.ts';
import type { Provider } from '../types.ts';
import { chat } from './chat.ts';
import { messages } from './messages.ts';
import { responses } from './responses.ts';
import { ProviderProblem } from './http.ts';

export { ProviderProblem } from './http.ts';

export interface Connection { provider: ProviderId; model: string; key: string; /** Only for a server of your own. */ base?: string }

export function connect(c: Connection): Provider {
  const info = providers[c.provider], base = (c.base || info.base).replace(/\/+$/, ''), who = info.local ? 'the model on this computer' : c.provider === 'custom' ? 'your server' : info.name;
  if (info.needsKey && !c.key) throw new ProviderProblem('key', `Add your ${info.name} API key in Settings.`);
  const o = { base, key: c.key, model: c.model, who };
  switch (info.wire) {
    case 'responses': return responses(o);
    case 'messages': return messages(o);
    case 'chat': return chat({ ...o, effort: c.provider === 'google' ? 'low' : undefined, max: info.local ? 700 : undefined, cool: info.local });
  }
}

/** Opens the connection before the task is sent, so it doesn't wait for that. Carries no key, no words and nothing of the screen. */
export function greet(c: Connection): void {
  try { void fetch(new URL(c.base || providers[c.provider].base).origin, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(3000) }).catch(() => {}); } catch { /* the task says what is wrong */ }
}

/** The models a key or a server offers, for the full list in Settings. Also the way a key is checked. */
export async function listModels(c: Connection, signal: AbortSignal = AbortSignal.timeout(12_000)): Promise<string[]> {
  const info = providers[c.provider], base = (c.base || info.base).replace(/\/+$/, '');
  const headers: Record<string, string> = info.wire === 'messages' ? { 'x-api-key': c.key, 'anthropic-version': '2023-06-01' } : c.key ? { authorization: `Bearer ${c.key}` } : {};
  let r: Response;
  try { r = await fetch(`${base}/models${info.wire === 'messages' ? '?limit=100' : ''}`, { headers, signal }); }
  catch (e) { throw new ProviderProblem('offline', `I can’t reach ${c.provider === 'custom' ? 'your server' : info.name}.`, 0, String(e)); }
  if (r.status === 400 || r.status === 401 || r.status === 403) throw new ProviderProblem('key', `${info.name} did not accept that key.`, r.status);
  if (!r.ok) throw new ProviderProblem('failed', `${info.name} had a problem.`, r.status);
  const j: any = await r.json();
  const names: string[] = (j.models ?? j.data ?? []).map((m: any) => String(m.id ?? m.name ?? '').replace(/^models\//, ''));
  return names.filter((n) => n && !/embed|whisper|tts|dall|image|moderation|realtime|transcribe|audio|veo|imagen|sora/i.test(n)).sort();
}
