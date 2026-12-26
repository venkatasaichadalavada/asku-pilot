import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { statfs } from 'node:fs/promises';
import { createServer } from 'node:net';
import { basename, join } from 'node:path';
import { once } from 'node:events';
import { finished } from 'node:stream/promises';
import { localModels, sizeOf, type LocalModel } from '../core/models.ts';
import { ProviderProblem } from '../core/providers/http.ts';

const idle = 20 * 60_000, sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Downloads open models and runs them on this computer with llama.cpp, which comes with the app. */
export class Engine {
  private readonly folder: string;
  private readonly program: string;
  private running: { model: string; process: ChildProcess; base: string; key: string; ready: Promise<void> } | null = null;
  private rest: NodeJS.Timeout | null = null;
  constructor(folder: string, program: string) { this.folder = folder; this.program = program; this.sweep(); }

  private path(f: LocalModel['files'][number]): string { return join(this.folder, f.as ?? basename(f.url)); }
  private find(id: string): LocalModel { const m = localModels.find((x) => x.id === id); if (!m) throw new ProviderProblem('missing', 'Choose a model for this computer in Settings.'); return m; }
  /** A finished file has its full size: it gets its name only after its checksum matched. */
  has(id: string): boolean { const m = localModels.find((x) => x.id === id); return !!m && m.files.every((f) => existsSync(this.path(f)) && statSync(this.path(f)).size === f.bytes); }
  awake(id: string): boolean { return this.running?.model === id; }
  installed(): string[] { return localModels.filter((m) => this.has(m.id)).map((m) => m.id); }
  available(): boolean { return existsSync(this.program); }

  async download(id: string, signal: AbortSignal, tell: (done: number, total: number) => void): Promise<void> {
    const m = this.find(id), total = sizeOf(m);
    mkdirSync(this.folder, { recursive: true });
    const part = (f: LocalModel['files'][number]) => `${this.path(f)}.part`, size = (p: string) => (existsSync(p) ? statSync(p).size : 0);
    const left = m.files.reduce((n, f) => n + (size(this.path(f)) === f.bytes ? 0 : f.bytes - size(part(f))), 0), disk = await statfs(this.folder);
    if (disk.bavail * disk.bsize < left + 2e9) throw new Error(`This needs ${(left / 1e9 + 2).toFixed(1)} GB of free space. You have ${((disk.bavail * disk.bsize) / 1e9).toFixed(1)} GB.`);
    let before = 0;
    for (const f of m.files) {
      const target = this.path(f), temp = part(f);
      if (size(target) !== f.bytes) {
        if (size(temp) > f.bytes) rmSync(temp);
        for (let tries = 0; size(temp) < f.bytes; tries++) {
          signal.throwIfAborted();
          try { await this.fetch(f.url, temp, f.bytes, signal, (n) => tell(before + n, total)); }
          catch (e) { if (signal.aborted || tries >= 4) throw signal.aborted ? e : new Error('The download stopped. Check your internet connection and try again. It goes on from where it was.'); await sleep(1000 * (tries + 1)); }
        }
        if (await hash(temp) !== f.sha256) { rmSync(temp); throw new Error('The download was damaged, so it was thrown away. Try again.'); }
        renameSync(temp, target);
      }
      before += f.bytes; tell(before, total);
    }
  }
  private async fetch(url: string, to: string, bytes: number, signal: AbortSignal, tell: (n: number) => void): Promise<void> {
    let done = existsSync(to) ? statSync(to).size : 0;
    const r = await fetch(url, { signal, headers: done ? { range: `bytes=${done}-` } : {} });
    if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}`);
    if (done && r.status !== 206) done = 0;
    const out = createWriteStream(to, { flags: done ? 'a' : 'w' });
    try {
      for await (const chunk of r.body) { if (!out.write(chunk)) await once(out, 'drain'); done += chunk.length; if (done > bytes) throw new Error('too long'); tell(done); }
    } finally { out.end(); await finished(out); }
  }
  remove(id: string): void { if (this.running?.model === id) this.stop(); for (const f of this.find(id).files) for (const p of [this.path(f), `${this.path(f)}.part`]) rmSync(p, { force: true }); }

  /** Starts the model if it is not running yet, and says where it listens. */
  async use(id: string): Promise<{ base: string; key: string }> {
    this.stay();
    if (this.running?.model !== id) {
      this.stop();
      const m = this.find(id);
      if (!this.has(id)) throw new ProviderProblem('missing', `${m.name} isn’t downloaded yet.`);
      if (!this.available()) throw new ProviderProblem('failed', 'This computer can’t run models by itself. Use an API key instead.');
      const port = await freePort(), key = randomBytes(24).toString('hex');
      // Only this computer can reach it, and only with this key, which is new every time and never on the command line.
      const open = (how: string[]) => {
        const p = spawn(this.program, ['-m', this.path(m.files[0]!), '--mmproj', this.path(m.files[1]!), '--host', '127.0.0.1', '--port', String(port), '-c', '12288', '-np', '1', ...how, '--jinja', '--no-webui'], { stdio: 'ignore', windowsHide: true, env: { ...process.env, LLAMA_API_KEY: key } });
        if (p.pid) writeFileSync(join(this.folder, 'running.pid'), String(p.pid));
        p.on('error', () => {}); return p;
      };
      const base = `http://127.0.0.1:${port}`, p = open(['-ngl', '99']);
      const run = { model: id, process: p, base: `${base}/v1`, key, ready: Promise.resolve() };
      const leaves = (x: ChildProcess) => x.on('exit', () => { if (this.running === run && run.process === x) this.running = null; });
      this.running = run;
      // A graphics card with too little memory or an old driver ends it while it starts. Without the card it is slower, but it works.
      run.ready = this.wait(p, base).then((up) => {
        if (up) { if (p.exitCode === null && p.signalCode === null) leaves(p); else if (this.running === run) this.running = null; return; }
        if (this.running !== run) throw notStarted();
        console.error('[engine] ended while starting, trying without the graphics card');
        const q = run.process = open(['-ngl', '0', '--no-mmproj-offload']); leaves(q);
        return this.wait(q, base).then((ok) => { if (!ok) throw notStarted(); });
      });
      run.ready.catch(() => { if (this.running === run) this.stop(); });
    }
    const r = this.running!;
    await r.ready;
    return { base: r.base, key: r.key };
  }
  /** True once it answers, false when it ended before that. */
  private async wait(p: ChildProcess, base: string): Promise<boolean> {
    let gone = false; p.once('exit', () => { gone = true; }); p.once('error', () => { gone = true; });
    for (const end = Date.now() + 120_000; Date.now() < end && !gone; await sleep(120)) if (await fetch(`${base}/health`, { signal: AbortSignal.timeout(1500) }).then((r) => r.ok, () => false)) return true;
    if (gone) return false;
    throw notStarted();
  }
  /** A model takes several GB of memory, so it leaves after a while without work. */
  private stay(): void { if (this.rest) clearTimeout(this.rest); this.rest = setTimeout(() => this.stop(), idle); this.rest.unref?.(); }
  stop(): void { const r = this.running; this.running = null; r?.process.kill(); rmSync(join(this.folder, 'running.pid'), { force: true }); }

  /** If the app was ended by force last time, its model may still be in memory. */
  private sweep(): void {
    try {
      const file = join(this.folder, 'running.pid'), pid = Number(readFileSync(file, 'utf8'));
      const is = process.platform === 'win32' ? execFileSync('tasklist', ['/FI', `PID eq ${pid}`, '/NH'], { windowsHide: true }) : execFileSync('ps', ['-p', String(pid), '-o', 'comm=']);
      if (pid > 1 && String(is).includes('llama-server')) process.kill(pid);
      rmSync(file, { force: true });
    } catch { /* nothing was left */ }
  }
}

const notStarted = () => new ProviderProblem('failed', 'The model on this computer did not start.', 0, 'It may need more memory than is free. Close some apps or choose a smaller one.');
function hash(file: string): Promise<string> { return new Promise((done, fail) => { const h = createHash('sha256'); createReadStream(file, { highWaterMark: 1 << 20 }).on('data', (d) => h.update(d)).on('end', () => done(h.digest('hex'))).on('error', fail); }); }
function freePort(): Promise<number> { return new Promise((done, fail) => { const s = createServer(); s.on('error', fail).listen(0, '127.0.0.1', () => { const p = (s.address() as { port: number }).port; s.close(() => done(p)); }); }); }
