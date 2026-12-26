// Starts the built app with a throwaway profile and talks to its windows, for the checks in smoke.mjs and tasks.mjs.
import { spawn } from 'node:child_process';
import { linkSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import electron from 'electron';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function until(f, ms = 5000) { const end = Date.now() + ms; for (;;) { const v = await f(); if (v || Date.now() > end) return v; await sleep(40); } }
let failed = 0;
export const check = (name, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${more ? `  (${more})` : ''}`); };

/** Brings the window of a program to the front and looks that it is there: on a new Windows computer another window may still come up over it. The window's title, or '' when it never came. */
export async function toFront(pid, title, ms = 25_000) {
  const h = spawn(process.platform === 'darwin' ? 'native/mac/bin/asku-helper' : 'native\\win\\bin\\asku-helper.exe', { stdio: ['pipe', 'pipe', 'inherit'] }), waiting = new Map(); let rest = '', n = 0, last = '', why = '', over = '';
  h.stdout.on('data', (d) => { rest += d; const lines = rest.split('\n'); rest = lines.pop(); for (const l of lines) try { const r = JSON.parse(l); waiting.get(r.id)?.(r); } catch { /* not an answer */ } });
  const call = (method, params) => Promise.race([new Promise((r) => { waiting.set(++n, r); h.stdin.write(`${JSON.stringify({ id: n, method, params })}\n`); }), sleep(8000).then(() => ({ error: { message: `${method} did not answer` } }))]);
  const there = await until(async () => {
    const f = await call('focus', { pid }); why = f.error?.message ?? ''; await sleep(400);
    const s = (await call('snapshot', { image: false, limit: 12 })).result; last = s?.window ?? ''; over = `${s?.app ?? 'no app'}: ${(s?.elements ?? []).map((e) => e.name).filter(Boolean).join(', ')}`; return last.includes(title);
  }, ms);
  h.stdin.end(); if (!there) console.log(`note  “${title}” is not in front, “${last}” is (${over}). ${why}`); return there ? last : '';
}

export function startApp(settings) {
  const port = 9300 + Math.floor(Math.random() * 600), profile = mkdtempSync(join(tmpdir(), 'asku-pilot-check-')), windows = {};
  mkdirSync('smoke', { recursive: true });
  if (settings) writeFileSync(join(profile, 'settings.json'), JSON.stringify(settings));
  // A folder of downloaded models to test with, so a check does not download gigabytes.
  if (process.env.ASKU_MODELS) { mkdirSync(join(profile, 'models')); for (const f of readdirSync(process.env.ASKU_MODELS)) linkSync(join(process.env.ASKU_MODELS, f), join(profile, 'models', f)); }
  const packaged = process.env.ASKU_APP;   // a packaged app to check instead of the one in dist/
  const app = spawn(packaged ?? electron, [...(packaged ? [] : ['.']), `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, ...(process.env.ASKU_FLAGS?.split(' ') ?? [])], { stdio: ['ignore', 'inherit', 'inherit'] });
  return {
    pid: app.pid,
  async open(page) {
  for (let i = 0; i < 80; i++) {
    const t = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((x) => x.url.endsWith(`/${page}.html`)), () => null);
    if (t) {
      const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
      let n = 0; const waiting = new Map(), problems = [];
      ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { waiting.get(d.id)?.(d.result); waiting.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') problems.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text); };
      // A window that closes answers nothing more, and a check must not wait for it forever.
      let closed = false; ws.onclose = () => { closed = true; for (const r of waiting.values()) r(undefined); waiting.clear(); };
      const send = (method, params = {}) => new Promise((r) => { if (closed) return r(undefined); const id = ++n; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
      await send('Runtime.enable');
      return windows[page] = { problems, run: async (e) => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }))?.result?.value, picture: async (name) => writeFileSync(`smoke/${name}.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')) };
    }
    await sleep(250);
  }
  throw new Error(`The ${page} window never opened.`);
  },
    async end() {
      for (const [n, w] of Object.entries(windows)) check(`no errors in ${n}`, !w.problems.length, w.problems.join(' | '));
      app.kill(); await Promise.race([new Promise((r) => app.on('exit', r)), sleep(3000)]);
      try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch { /* Windows may still hold a file */ }
      console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
    },
  };
}
