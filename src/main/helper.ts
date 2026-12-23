import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { createInterface } from 'node:readline';

export class HelperProblem extends Error {
  readonly code: string;
  constructor(code: string, message: string) { super(message); this.code = code; }
}

/** Talks to the native helper (docs/helper-protocol.md) and starts it again if it ever stops. */
export class Helper extends EventEmitter {
  private process: ChildProcessWithoutNullStreams | null = null;
  private next = 1;
  private readonly waiting = new Map<number, { done: (r: any) => void; fail: (e: Error) => void; timer: NodeJS.Timeout }>();
  private closed = false;
  private crashes = 0;
  private readonly path: string;
  private readonly args: string[];
  constructor(path: string, args: string[]) { super(); this.path = path; this.args = args; }

  start(): void {
    const p = spawn(this.path, this.args, { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    this.process = p;
    p.stderr.on('data', (d) => console.error(`[helper] ${String(d).trim()}`));
    p.stdin.on('error', () => { /* reported by exit */ });
    p.on('error', (e) => this.gone(e.message));
    p.on('exit', (code) => this.gone(`exit ${code}`));
    createInterface({ input: p.stdout }).on('line', (line) => {
      let m: any; try { m = JSON.parse(line); } catch { return; }
      if (m.event) { this.emit(m.event, m); return; }
      const w = this.waiting.get(m.id);
      if (!w) return;
      this.waiting.delete(m.id); clearTimeout(w.timer); this.crashes = 0;
      if (m.error) w.fail(new HelperProblem(m.error.code, m.error.message)); else w.done(m.result);
    });
  }
  private gone(why: string): void {
    if (!this.process) return;
    this.process = null;
    for (const w of this.waiting.values()) { clearTimeout(w.timer); w.fail(new HelperProblem('failed', 'The part of Asku Pilot that uses the screen stopped. Try again.')); }
    this.waiting.clear();
    if (this.closed) return;
    console.error(`[helper] stopped: ${why}`);
    if (this.crashes++ < 5) setTimeout(() => this.start(), 300 * this.crashes);
  }
  call<T = any>(method: string, params: Record<string, unknown> = {}, timeout = 20_000): Promise<T> {
    return new Promise((done, fail) => {
      if (!this.process) return fail(new HelperProblem('failed', 'The part of Asku Pilot that uses the screen is not running.'));
      const id = this.next++;
      const timer = setTimeout(() => { this.waiting.delete(id); fail(new HelperProblem('failed', 'That took too long.')); }, timeout);
      this.waiting.set(id, { done, fail, timer });
      this.process.stdin.write(`${JSON.stringify({ id, method, params })}\n`);
    });
  }
  close(): void { this.closed = true; this.process?.stdin.end(); }
}
