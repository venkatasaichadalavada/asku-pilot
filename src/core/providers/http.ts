/** Small HTTP helpers shared by the providers: plain errors, retries and server-sent events. */

export type ProblemKind = 'key' | 'offline' | 'missing' | 'busy' | 'credit' | 'refused' | 'failed';

/** A provider problem in words a person can act on. `detail` keeps the original text for the logbook. */
export class ProviderProblem extends Error {
  readonly kind: ProblemKind;
  readonly status: number;
  readonly detail: string;
  constructor(kind: ProblemKind, message: string, status = 0, detail = '') {
    super(message);
    this.kind = kind; this.status = status; this.detail = detail;
  }
}

function problem(status: number, body: string, who: string): ProviderProblem {
  const detail = body.slice(0, 600);
  if (status === 401 || status === 403) return new ProviderProblem('key', `${who} did not accept the API key.`, status, detail);
  if (status === 402 || /insufficient_quota|credit balance|billing/i.test(body)) return new ProviderProblem('credit', `Your ${who} account is out of credit.`, status, detail);
  if (status === 404) return new ProviderProblem('missing', `${who} does not have that model.`, status, detail);
  if (status === 429 || status === 529 || status === 503) return new ProviderProblem('busy', `${who} is busy right now.`, status, detail);
  if (status === 400 || status === 422) return new ProviderProblem('refused', `${who} could not take that request.`, status, detail);
  return new ProviderProblem('failed', `${who} had a problem.`, status, detail);
}

const wait = (ms: number, signal?: AbortSignal) => new Promise<void>((done, stop) => {
  if (signal?.aborted) return stop(signal.reason);
  const t = setTimeout(done, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); stop(signal.reason); }, { once: true });
});

/**
 * How long a model may stay silent, before its answer starts and between two pieces of it. Without a limit a connection that
 * hangs keeps a person waiting for many minutes. A model on this computer or on a server at home first reads the whole
 * screen, which takes minutes on a slow computer, so it gets longer.
 */
export const patience = { online: 45_000, near: 240_000 };
const nearby = /^(?:localhost|127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|\[|[^.]+$|.*\.(?:local|lan|home)$)/i;
const limits = new WeakMap<Response, number>();
const silent = (who: string) => new ProviderProblem('offline', `${who[0]!.toUpperCase()}${who.slice(1)} did not answer in time.`, 0, 'no answer in time');

/** The same work, given up with `late` when it takes longer than `ms`. */
function within<T>(work: Promise<T>, ms: number, late: () => Error): Promise<T> {
  return new Promise<T>((done, fail) => { const t = setTimeout(() => fail(late()), ms); work.then((v) => { clearTimeout(t); done(v); }, (e) => { clearTimeout(t); fail(e); }); });
}

/** POSTs JSON and returns the response once it is a good one. A busy server or a dropped connection is tried twice more, a silent one once. */
export async function post(url: string, body: unknown, headers: Record<string, string>, who: string, signal?: AbortSignal): Promise<Response> {
  const near = who === 'your server' || nearby.test(new URL(url).hostname), limit = near ? patience.near : patience.online;
  for (let attempt = 0; ; attempt++) {
    let response: Response;
    const hang = new AbortController();
    try {
      response = await within(fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: signal ? AbortSignal.any([signal, hang.signal]) : hang.signal }), limit, () => silent(who));
      limits.set(response, near ? limit : limit * 2);   // once it has begun, a model may still think quietly for a while
    } catch (e) {
      if (signal?.aborted) throw e;
      if (e instanceof ProviderProblem) {
        hang.abort();
        // Online it is mostly one lost connection. A slow computer would only start from the beginning.
        if (!near && !attempt) continue;
        throw e;
      }
      // One lost connection in the middle of a task is common, for example after the computer changed networks.
      if (attempt < 2) { await wait(attempt ? 1200 : 200, signal); continue; }
      throw new ProviderProblem('offline', `I can’t reach ${who}.`, 0, `${e} ${(e as { cause?: unknown }).cause ?? ''}`.trim());
    }
    if (response.ok) return response;
    const p = problem(response.status, await within(response.text(), limit, () => silent(who)).catch(() => ''), who);
    if (p.kind !== 'busy' || attempt >= 2) throw p;
    const asked = Number(response.headers.get('retry-after'));
    await wait(Math.min(8000, asked > 0 ? asked * 1000 : 700 * 2 ** attempt), signal);
  }
}

/** Yields each line of a streamed body. */
export async function* lines(response: Response): AsyncGenerator<string> {
  if (!response.body) return;
  const decoder = new TextDecoder(), reader = response.body.getReader(), limit = limits.get(response) ?? patience.near;
  let rest = '';
  try {
    for (;;) {
      const { done, value } = await within(reader.read(), limit, () => new Error('silent'));
      if (done) break;
      rest += decoder.decode(value, { stream: true });
      let at: number;
      while ((at = rest.indexOf('\n')) >= 0) { yield rest.slice(0, at).replace(/\r$/, ''); rest = rest.slice(at + 1); }
    }
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') throw e;
    throw new ProviderProblem('offline', 'The connection broke off.', 0, 'cut off');
  } finally {
    // Also when nobody reads on, as after a small model's loop: the server then stops writing.
    void reader.cancel().catch(() => {});
  }
  if (rest) yield rest;
}

/** Yields the JSON of each server-sent event. */
export async function* events(response: Response): AsyncGenerator<any> {
  for await (const line of lines(response)) {
    if (!line.startsWith('data:')) continue;
    const data = line.slice(5).trim();
    if (!data || data === '[DONE]') continue;
    try { yield JSON.parse(data); } catch { /* a keep-alive or a cut line */ }
  }
}

/**
 * A small model can get stuck and write the same step over and over. This gives what came before, with the step once,
 * or null when nothing repeats three times.
 */
export function beforeLoop(args: string): string | null {
  const m = /(\{[^{}]{4,300}\})(?:\s*,\s*\1){2,}/.exec(args);
  return m ? `${args.slice(0, m.index + m[1]!.length)}]}` : null;
}

/** Tool arguments arrive as text and small models do not always finish them. */
export function parseArgs(text: string): Record<string, unknown> {
  if (!text.trim()) return {};
  for (const t of [text, `${text}}`, `${text}]}`, `${text}"}`, `${text}"}]}`]) {
    try { const v = JSON.parse(t); if (v && typeof v === 'object') return v; } catch { /* try the next repair */ }
  }
  // Two objects behind each other, a fence around them, or a word too many: every whole object in it counts.
  const all = objects(text).map((o) => o.value).filter((v) => v && typeof v === 'object');
  return all.length ? joinActs(all) : { _unreadable: text.slice(0, 400) };
}

/** Several acts written as one: their steps in order, and "done" only when the last one says so. */
export function joinActs(all: Record<string, unknown>[]): Record<string, unknown> {
  const acts = all.filter((v) => Array.isArray(v.steps)).filter((v, i, a) => !i || JSON.stringify(v.steps) !== JSON.stringify(a[i - 1]!.steps));
  return acts.length > 1 ? { ...acts[0], done: acts.at(-1)!.done ?? false, steps: acts.flatMap((v) => v.steps as unknown[]) } : acts[0] ?? all[0]!;
}

/** Every complete JSON object in a text, skipping braces that sit inside strings. Forgives what small models get wrong. */
export function objects(text: string): { value: any; from: number; to: number }[] {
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
    const value = loose(text.slice(i, end)); if (value === undefined) i++; else { found.push({ value, from: i, to: end }); i = end; }
  }
  return found;
}
/** JSON, also with a comma too many, bare names or Python's True and False. Strings stay exactly as they are. */
function loose(t: string): any {
  try { return JSON.parse(t); } catch { /* mended below */ }
  const mend = (s: string) => s.replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null').replace(/([{,]\s*)([A-Za-z_]\w*)(\s*:)/g, '$1"$2"$3').replace(/,(\s*[}\]])/g, '$1');
  // Strings are set aside first, so a comma or a colon inside one is never touched.
  const kept: string[] = [], bare = t.replace(/"(?:[^"\\]|\\[\s\S])*"/g, (s) => { kept.push(s.replace(/\n/g, '\\n').replace(/\t/g, '\\t')); return `"\u0000${kept.length - 1}"`; });
  try { return JSON.parse(mend(bare).replace(/"\u0000(\d+)"/g, (_, n) => kept[Number(n)]!)); } catch { return undefined; }
}
