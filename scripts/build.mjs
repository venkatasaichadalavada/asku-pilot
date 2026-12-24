// Bundles the main process, the preload script and the pages into dist/.
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true }); mkdirSync('dist');
const common = { bundle: true, sourcemap: false, legalComments: 'none', logLevel: 'warning' };
await Promise.all([
  build({ ...common, entryPoints: ['src/main/main.ts'], outfile: 'dist/main.cjs', platform: 'node', target: 'node22', format: 'cjs', external: ['electron'] }),
  build({ ...common, entryPoints: ['src/preload/preload.ts'], outfile: 'dist/preload.cjs', platform: 'node', format: 'cjs', external: ['electron'] }),
  build({ ...common, entryPoints: ['src/ui/bar.ts', 'src/ui/overlay.ts', 'src/ui/home.ts', 'src/ui/camera.ts', 'src/ui/board.ts'], outdir: 'dist', platform: 'browser', target: 'chrome140', format: 'iife' }),
]);
for (const f of ['bar.html', 'overlay.html', 'home.html', 'camera.html', 'camera.css', 'theme.css', 'bar.css', 'overlay.css', 'home.css', 'board.html', 'board.css']) cpSync(`src/ui/${f}`, `dist/${f}`);
cpSync('vision', 'dist/vision', { recursive: true });
cpSync('assets/asku', 'dist/asku', { recursive: true });
cpSync('assets/sounds', 'dist/sounds', { recursive: true });
cpSync('assets/tray', 'dist/tray', { recursive: true });
cpSync('assets/icon.png', 'dist/icon.png');
