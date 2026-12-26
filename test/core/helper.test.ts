import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { Helper, patience } from '../../src/main/helper.ts';

// A pretend helper: a small Node program that speaks the protocol, one request after another, and can hang, stop or be slow.
const dir = mkdtempSync(join(tmpdir(), 'asku-helper-')), file = join(dir, 'pretend.mjs'); after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }));
writeFileSync(file, `import { createInterface } from 'node:readline';
const say = (o) => process.stdout.write(JSON.stringify(o) + '\\n'); let line = Promise.resolve();
createInterface({ input: process.stdin }).on('line', (l) => { const r = JSON.parse(l), p = r.params;
  if (r.method === 'ping') return say({ id: r.id, result: { pid: process.pid } });
  line = line.then(() => new Promise((next) => {
    if (r.method === 'hang') return;
    if (r.method === 'die') process.exit(3);
    setTimeout(() => { say({ id: r.id, result: { pid: process.pid, n: p.n } }); next(); }, p.ms ?? 0);
  }));
}).on('close', () => process.exit(0));`);
const quietly = async (f: () => Promise<void>) => { const real = console.error; console.error = () => {}; try { await f(); } finally { console.error = real; } };
function open(t: { after: (f: () => void) => void }): Helper { const h = new Helper(process.execPath, [file]); h.start(); t.after(() => h.close()); return h; }
const set = (hung: number, back = 6000) => { patience.hung = hung; patience.back = back; };

test('a request that never ends does not take the later ones with it: the helper is started again', (t) => quietly(async () => {
  set(150); const h = open(t), one = await h.call('look', { n: 1 }); let news = 0; h.on('restarted', () => news++);
  await assert.rejects(h.call('hang', {}, 200), /took too long/);
  // Behind the one that hangs, this one would never be answered by the old helper.
  const two = await h.call('look', { n: 2 }, 5000).catch(() => h.call('look', { n: 2 }, 5000));
  assert.equal(two.n, 2); assert.notEqual(two.pid, one.pid); assert.equal(news, 1);
}));

test('a slow request within its own time is left to finish, whatever waits behind it', (t) => quietly(async () => {
  set(100); const h = open(t), one = await h.call('look'), long = h.call('look', { ms: 900, n: 7 }, 5000);
  await assert.rejects(h.call('look', {}, 150), /took too long/);
  assert.equal((await long).n, 7); assert.equal((await h.call('look')).pid, one.pid);
}));

test('a request made while the helper is starting again waits for it', (t) => quietly(async () => {
  set(12_000); const h = open(t), one = await h.call('look');
  await assert.rejects(h.call('die'), /stopped\. Try again/);
  const [a, b] = await Promise.all([h.call('look', { n: 1 }), h.call('look', { n: 2 })]);
  assert.deepEqual([a.n, b.n], [1, 2]); assert.notEqual(a.pid, one.pid);
}));

test('after many stops in a row the next request still tries once more', (t) => quietly(async () => {
  set(12_000); const h = open(t); await h.call('look');
  (h as any).crashes = 9; await assert.rejects(h.call('die'), /stopped/);
  assert.equal((await h.call('look', { n: 3 })).n, 3);
}));

test('a helper that is not there is said within a few seconds, and nothing starts after the app has closed', () => quietly(async () => {
  set(12_000, 300); const h = new Helper(join(dir, 'missing'), []); h.start();
  await assert.rejects(h.call('look'), /stopped/); await assert.rejects(h.call('look'), /stopped|not running/);
  h.close(); await assert.rejects(h.call('look'), /not running/); assert.equal((h as any).again, null);
}));
