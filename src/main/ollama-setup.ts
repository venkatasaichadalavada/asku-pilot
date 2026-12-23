import { providers } from '../core/models.ts';
import { lines } from '../core/providers/http.ts';

const base = providers.ollama.base;

export async function ollamaState(): Promise<{ running: boolean; models: { name: string; size: number }[] }> {
  try {
    const r = await fetch(`${base}/api/tags`, { signal: AbortSignal.timeout(1500) }), j: any = await r.json();
    return { running: true, models: (j.models ?? []).map((m: any) => ({ name: String(m.name), size: Number(m.size) || 0 })) };
  } catch { return { running: false, models: [] }; }
}

/** Downloads a model through Ollama, reporting how far it is. */
export async function pull(model: string, signal: AbortSignal, tell: (done: number, total: number, text: string) => void): Promise<void> {
  const r = await fetch(`${base}/api/pull`, { method: 'POST', body: JSON.stringify({ model, stream: true }), signal });
  if (!r.ok) throw new Error('Ollama could not start the download.');
  const parts = new Map<string, { done: number; total: number }>();
  for await (const line of lines(r)) {
    let e: any; try { e = JSON.parse(line); } catch { continue; }
    if (e.error) throw new Error(String(e.error));
    if (e.digest && e.total) parts.set(e.digest, { done: e.completed ?? 0, total: e.total });
    const sum = [...parts.values()].reduce((a, p) => ({ done: a.done + p.done, total: a.total + p.total }), { done: 0, total: 0 });
    tell(sum.done, sum.total, String(e.status ?? ''));
  }
}
