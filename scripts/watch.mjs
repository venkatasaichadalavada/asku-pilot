// Bundles the parts under test and runs scripts/watch-window.cjs in a hidden Electron. Takes about a minute.
import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import electron from 'electron';
import { build } from 'esbuild';

const out = join(mkdtempSync(join(tmpdir(), 'asku-watch-code-')), 'parts.cjs');
await build({ stdin: { contents: "export { Pilot } from './src/main/pilot.ts'; export { Store } from './src/main/store.ts'; export { readPage } from './src/main/reader.ts';", resolveDir: '.', loader: 'ts' }, bundle: true, platform: 'node', format: 'cjs', external: ['electron'], outfile: out, logLevel: 'warning' });
process.exit(spawnSync(electron, ['scripts/watch-window.cjs', out], { stdio: 'inherit' }).status ?? 1);
