import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { localModels } from '../../src/core/models.ts';
import { Engine } from '../../src/main/engine.ts';

// A pretend model server. It ends at once with the graphics card when "card" says so, and always when "never" says so.
const dir = mkdtempSync(join(tmpdir(), 'asku-engine-')); after(() => rmSync(dir, { recursive: true, force: true }));
function pretend(how: 'fine' | 'card' | 'never'): { engine: Engine; starts: () => string[] } {
  const file = join(dir, how), log = join(dir, `${how}.log`); writeFileSync(log, '');
  writeFileSync(file, `#!${process.execPath}
const a = process.argv, at = (n) => a[a.indexOf(n) + 1]; require('fs').appendFileSync(${JSON.stringify(log)}, at('-ngl') + '\\n');
if (${JSON.stringify(how)} === 'never' || (${JSON.stringify(how)} === 'card' && at('-ngl') !== '0')) process.exit(1);
require('http').createServer((q, r) => r.end('ok')).listen(Number(at('--port')), '127.0.0.1');`);
  chmodSync(file, 0o755); const engine = new Engine(dir, file); engine.has = () => true;
  return { engine, starts: () => readFileSync(log, 'utf8').trim().split('\n') };
}
const id = localModels[0]!.id, skip = process.platform === 'win32' ? 'the pretend server is a script' : false;

test('a model that ends at the start with the graphics card is started without it', { skip }, async (t) => {
  const real = console.error; console.error = () => {}; t.after(() => { console.error = real; });
  const a = pretend('fine'); await a.engine.use(id); assert.deepEqual(a.starts(), ['99']); assert.ok(a.engine.awake(id)); a.engine.stop();
  const b = pretend('card'), r = await b.engine.use(id); assert.deepEqual(b.starts(), ['99', '0']); assert.ok(b.engine.awake(id)); assert.match(r.base, /^http:\/\/127\.0\.0\.1:\d+\/v1$/); b.engine.stop();
  const c = pretend('never'); await assert.rejects(c.engine.use(id), /did not start/); assert.deepEqual(c.starts(), ['99', '0']); assert.ok(!c.engine.awake(id));
});
test('stopping while it starts does not start it again', { skip }, async () => {
  const a = pretend('card'), going = a.engine.use(id); going.catch(() => {});
  while (!a.engine.awake(id)) await new Promise((r) => setTimeout(r, 2));
  a.engine.stop();
  await assert.rejects(going, /did not start/); assert.ok(a.starts().length <= 1); assert.ok(!a.engine.awake(id));
});
