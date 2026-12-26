import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { createInterface } from 'node:readline';

export class HelperProblem extends Error {
  readonly code: string;
  constructor(code: string, message: string) { super(message); this.code = code; }
}

/** Answered beside whatever is running, so an answer to one of these says nothing about the line. */
const atOnce = new Set(['ping', 'speech_start', 'speech_stop', 'speech_next', 'speech_hints', 'speech_check', 'film_stop', 'notes_start', 'notes_stop']);
/** How long to wait for a helper that hangs after a request ran out of time, and for one that is starting again. */
export const patience = { hung: 12_000, back: 6_000 };

/** Talks to the native helper (docs/helper-protocol.md) and starts it again if it ever stops. */
export class Helper extends EventEmitter {
  private process: ChildProcessWithoutNullStreams | null = null;
  private next = 1;
  private readonly waiting = new Map<number, { done: (r: any) => void; fail: (e: Error) => void; timer: NodeJS.Timeout }>();
  /** Requests that wait while the helper starts again, in their order. */
  private held: (() => void)[] = [];
  private again: NodeJS.Timeout | null = null;
  private closed = false;
  private crashes = 0;
  /** When the helper last answered anything that runs in line, and the check for one that hangs. */
  private answered = Date.now();
  private hung: NodeJS.Timeout | null = null;
  private readonly path: string;
  private readonly args: string[];
  constructor(path: string, args: string[]) { super(); this.path = path; this.args = args; }

  start(): void {
    if (this.again) { clearTimeout(this.again); this.again = null; }
    const p = spawn(this.path, this.args, { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    this.process = p;
    p.stderr.on('data', (d) => console.error(`[helper] ${String(d).trim()}`));
    p.stdin.on('error', () => { /* reported by exit */ });
    p.on('error', (e) => this.gone(p, e.message));
    p.on('exit', (code) => this.gone(p, `exit ${code}`));
    createInterface({ input: p.stdout }).on('line', (line) => {
      let m: any; try { m = JSON.parse(line); } catch { return; }
      if (m.event) { if (m.event === 'film') this.answered = Date.now(); this.emit(m.event, m); return; }
      if (!atOnce.has(this.sent.get(m.id)?.method ?? 'ping')) this.answered = Date.now();
      this.sent.delete(m.id);
      const w = this.waiting.get(m.id);
      if (!w) return;
      this.waiting.delete(m.id); clearTimeout(w.timer); this.crashes = 0;
      if (m.error) w.fail(new HelperProblem(m.error.code, m.error.message)); else w.done(m.result);
    });
    for (const go of this.held.splice(0)) go();
  }
  /** What was asked and not answered yet, by its number. Also what nobody waits for any more: the helper is still busy with it. */
  private readonly sent = new Map<number, { method: string; until: number }>();
  private gone(p: ChildProcessWithoutNullStreams, why: string): void {
    if (this.process !== p) return;
    this.process = null; this.sent.clear();
    if (this.hung) { clearTimeout(this.hung); this.hung = null; }
    for (const w of this.waiting.values()) { clearTimeout(w.timer); w.fail(new HelperProblem('failed', 'The part of Asku Pilot that uses the screen stopped. Try again.')); }
    this.waiting.clear();
    if (this.closed) return;
    console.error(`[helper] stopped: ${why}`);
    if (this.crashes++ < 5) this.back(300 * this.crashes);
  }
  private back(ms: number): void { this.again ??= setTimeout(() => { this.again = null; if (this.closed) return; this.start(); this.emit('restarted'); }, ms); }
  /**
   * Requests run one after another, so one that never ends takes every later one with it, and nothing works until the app is
   * opened again. When the first one in line is past its own time and the helper has answered nothing for a while, it is
   * started anew. A long one that is still within its time, such as typing a whole letter, is left to finish.
   */
  private late(): void {
    if (this.hung) return;
    const first = [...this.sent.values()].find((x) => !atOnce.has(x.method)); if (!first) return;
    const left = Math.max(first.until, this.answered) + patience.hung - Date.now();
    if (left > 0) { this.hung = setTimeout(() => { this.hung = null; this.late(); }, left); return; }
    console.error(`[helper] hangs in ${first.method}, starting it again`); this.process?.kill();
  }
  call<T = any>(method: string, params: Record<string, unknown> = {}, timeout = 20_000): Promise<T> {
    return new Promise((done, fail) => {
      if (this.closed) return fail(new HelperProblem('failed', 'The part of Asku Pilot that uses the screen is not running.'));
      const send = () => {
        const id = this.next++;
        const timer = setTimeout(() => { this.waiting.delete(id); fail(new HelperProblem('failed', 'That took too long.')); this.late(); }, timeout);
        this.waiting.set(id, { done, fail, timer }); this.sent.set(id, { method, until: Date.now() + timeout });
        this.process!.stdin.write(`${JSON.stringify({ id, method, params })}\n`);
      };
      if (this.process) return send();
      // It stopped a moment ago and is on its way back. After too many stops in a row, a new request is a reason to try once more.
      const go = () => { clearTimeout(wait); send(); }, wait = setTimeout(() => { this.held = this.held.filter((x) => x !== go); fail(new HelperProblem('failed', 'The part of Asku Pilot that uses the screen is not running. Open Asku Pilot again.')); }, Math.min(timeout, patience.back));
      this.held.push(go); this.back(300);
    });
  }
  /** Starts the helper again, so it reads the system's permissions anew. */
  restart(): void { this.crashes = 0; if (this.process) this.process.kill(); else this.back(0); }
  /** One answer from a new copy of the helper. */
  fresh<T = any>(method: string, params: Record<string, unknown> = {}, timeout = 10_000): Promise<T> {
    return new Promise((done, fail) => {
      const p = spawn(this.path, this.args, { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true }), timer = setTimeout(() => end(() => fail(new HelperProblem('failed', 'That took too long.'))), timeout);
      const end = (then: () => void) => { clearTimeout(timer); p.kill(); then(); };
      p.on('error', (e) => end(() => fail(e))); p.stdin.on('error', () => { /* reported by error */ });
      createInterface({ input: p.stdout }).on('line', (line) => { let m: any; try { m = JSON.parse(line); } catch { return; } if (m.id === 1) end(() => (m.error ? fail(new HelperProblem(m.error.code, m.error.message)) : done(m.result))); });
      p.stdin.write(`${JSON.stringify({ id: 1, method, params })}\n`);
    });
  }
  close(): void { this.closed = true; if (this.again) clearTimeout(this.again); this.again = null; if (this.hung) clearTimeout(this.hung); this.process?.stdin.end(); }
}
