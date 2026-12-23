// Fetches llama.cpp, which runs local models, and keeps only what the app needs in engine/. One exact release, checked by its SHA-256.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const release = 'b13641', files = {
  darwin: ['llama-b13641-bin-macos-arm64.tar.gz', '04c1396b97ca1c157940b73845935e5a1cbae4782590c18e558e54880505d947'],
  win32: ['llama-b13641-bin-win-vulkan-x64.zip', '56f0eb1ac1cffe7ad8762cb11eafedeb2b5dd109f7f37dfa6e0090cddc35d7d5'],
  // On ARM the model runs on the processor, which needs no graphics driver.
  'win32-arm64': ['llama-b13641-bin-win-cpu-arm64.zip', '2db7f96c0c80cc06d502add0f724e5f5ca2a7623ce130963164b8c54a7439188'],
}, kind = files[`${process.platform}-${process.arch}`] ? `${process.platform}-${process.arch}` : process.platform, file = files[kind], mark = `${release} ${kind}`;
if (!file) { console.error('Asku Pilot runs on macOS and Windows.'); process.exit(1); }
if (existsSync('engine/version') && readFileSync('engine/version', 'utf8') === mark) process.exit(0);

const r = await fetch(`https://github.com/ggml-org/llama.cpp/releases/download/${release}/${file[0]}`);
if (!r.ok) throw new Error(`llama.cpp could not be downloaded: HTTP ${r.status}`);
const data = Buffer.from(await r.arrayBuffer());
if (createHash('sha256').update(data).digest('hex') !== file[1]) throw new Error('The llama.cpp download does not match its checksum.');
const work = mkdtempSync(join(tmpdir(), 'asku-engine-')), archive = join(work, file[0]), out = join(work, 'out');
writeFileSync(archive, data); mkdirSync(out);
// Windows has bsdtar too, and it opens zip files.
execFileSync(process.platform === 'win32' ? `${process.env.WINDIR}\\System32\\tar.exe` : 'tar', ['-xf', archive, '-C', out]);
const folder = existsSync(join(out, `llama-${release}`)) ? join(out, `llama-${release}`) : out;
rmSync('engine', { recursive: true, force: true }); mkdirSync('engine');
for (const f of readdirSync(folder)) {
  if (!(/^(llama-server(\.exe)?|LICENSE.*)$/.test(f) || /\.(dylib|dll|metal)$/.test(f)) || /-(cli|bench|quantize|perplexity|completion|batched-bench)-impl/.test(f)) continue;
  cpSync(join(folder, f), join('engine', f), { verbatimSymlinks: true });
}
writeFileSync('engine/version', mark);
rmSync(work, { recursive: true, force: true });
console.log(`llama.cpp ${release} is in engine/`);
