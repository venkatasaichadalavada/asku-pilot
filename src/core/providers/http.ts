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
  const t = setTimeout(done, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); stop(signal.reason); }, { once: true });
});

/** POSTs JSON and returns the response once it is a good one. A busy server or a dropped connection is tried twice more. */
export async function post(url: string, body: unknown, headers: Record<string, string>, who: string, signal?: AbortSignal): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    let response: Response;
    try {
      response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal });
    } catch (e) {
      if (signal?.aborted) throw e;
      // One lost connection in the middle of a task is common, for example after the computer changed networks.
      if (attempt < 2) { await wait(attempt ? 1200 : 200, signal); continue; }
      throw new ProviderProblem('offline', `I can’t reach ${who}.`, 0, `${e} ${(e as { cause?: unknown }).cause ?? ''}`.trim());
    }
    if (response.ok) return response;
    const p = problem(response.status, await response.text().catch(() => ''), who);
    if (p.kind !== 'busy' || attempt >= 2) throw p;
    const asked = Number(response.headers.get('retry-after'));
    await wait(Math.min(8000, asked > 0 ? asked * 1000 : 700 * 2 ** attempt), signal);
  }
}

/** Yields each line of a streamed body. */
export async function* lines(response: Response): AsyncGenerator<string> {
  if (!response.body) return;
  const decoder = new TextDecoder();
  let rest = '';
  try {
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      rest += decoder.decode(chunk, { stream: true });
      let at: number;
      while ((at = rest.indexOf('\n')) >= 0) { yield rest.slice(0, at).replace(/\r$/, ''); rest = rest.slice(at + 1); }
    }
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') throw e;
    throw new ProviderProblem('offline', 'The connection broke off.', 0, 'cut off');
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
  return { _unreadable: text.slice(0, 400) };
}
