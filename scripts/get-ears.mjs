// Fetches Whisper, with which Asku listens a second time on a Mac, into ears/: the model, and the code that runs it, which is built
// here. One exact release each, checked by its SHA-256. Both are under the MIT license, whose text is kept beside them.
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

if (process.platform !== 'darwin') process.exit(0);   // Windows still listens with its own recognizer only
const release = '1.9.6', code = { url: `https://codeload.github.com/ggml-org/whisper.cpp/tar.gz/refs/tags/v${release}`, sum: '7ab15dc88022d2425ad94dcffd8abbf1b6d7018089b4e48d6b40780738e0b445' };
const model = { name: 'ggml-large-v3-turbo-q5_0.bin', sum: '394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2', size: 574041195 };
const sum = async (f) => { const h = createHash('sha256'); await pipeline(createReadStream(f), h); return h.digest('hex'); };
/** `have` is a copy that is on this computer already, so nothing is fetched twice. */
async function fetched(url, want, to, have) {
  if (have && existsSync(have)) { execFileSync('cp', [have, `${to}.part`]); } else { const r = await fetch(url); if (!r.ok) throw new Error(`${url} could not be downloaded: HTTP ${r.status}`); await pipeline(Readable.fromWeb(r.body), createWriteStream(`${to}.part`)); }
  if (await sum(`${to}.part`) !== want) { rmSync(`${to}.part`); throw new Error(`${basename(to)} does not match its checksum.`); }
  renameSync(`${to}.part`, to);
}
mkdirSync('ears', { recursive: true });
const at = join('ears', model.name);
if (!existsSync(at) || statSync(at).size !== model.size) await fetched(`https://huggingface.co/ggerganov/whisper.cpp/resolve/main/${model.name}`, model.sum, at, process.env.ASKU_EARS_MODEL);

const mine = 'native/mac/Whisper.cpp', mark = `${release} ${createHash('sha256').update(readFileSync(mine)).digest('hex').slice(0, 16)}`;
if (existsSync('ears/version') && readFileSync('ears/version', 'utf8') === mark && existsSync('ears/asku-whisper')) process.exit(0);
const work = mkdtempSync(join(tmpdir(), 'asku-ears-')), out = join(work, 'out'); mkdirSync(out);
await fetched(code.url, code.sum, join(work, 'code.tar.gz'), process.env.ASKU_EARS_CODE);
execFileSync('tar', ['-xzf', join(work, 'code.tar.gz'), '-C', work]);
const root = join(work, `whisper.cpp-${release}`), ggml = join(root, 'ggml/src'), metal = join(ggml, 'ggml-metal');
const number = /set\(GGML_VERSION_MAJOR (\d+)\)[^]*?MINOR (\d+)\)[^]*?PATCH (\d+)\)/.exec(readFileSync(join(root, 'ggml/CMakeLists.txt'), 'utf8')).slice(1).join('.');
writeFileSync(join(out, 'ggml-version.h'), `#pragma once\n#define GGML_VERSION "${number}"\n#define GGML_COMMIT "v${release}"\n`);

// The programs for the graphics chip are put inside, each with the headers it uses, the way the project's own build does it.
const read = (f) => readFileSync(f, 'utf8'), kernels = join(metal, 'kernels'), common = read(join(ggml, 'ggml-common.h')), impl = read(join(metal, 'ggml-metal-impl.h')), asm = [];
const listed = /set\(METALLIB_KERNEL_SOURCES([^)]*)\)/.exec(read(join(metal, 'CMakeLists.txt')))[1].trim().split(/\s+/).map((f) => basename(f, '.metal'));
for (const kind of listed) {
  const own = read(join(kernels, `${kind}.metal`)), parts = ['common.h', ...['dequantize.h', 'quantize.h', 'fa_common.metal', 'fa_vec_common.metal'].filter((h) => own.includes(`#include "${h}"`))].map((h) => read(join(kernels, h)));
  const whole = [...parts, own].join('\n').split('\n').filter((l) => !/#include "(?:common|dequantize|quantize)\.h"|#include "fa_(?:vec_)?common\.metal"|#pragma once/.test(l)).map((l) => (l.includes('__embed_ggml-common.h__') ? common : l.includes('#include "ggml-metal-impl.h"') ? impl : l)).join('\n');
  const f = join(out, `${kind}.metal`), s = kind.replace(/-/g, '_'); writeFileSync(f, whole);
  asm.push(`.globl _ggml_metallib_${s}_start\n_ggml_metallib_${s}_start:\n.incbin "${f}"\n.globl _ggml_metallib_${s}_end\n_ggml_metallib_${s}_end:`);
}
writeFileSync(join(out, 'kernels.s'), `.section __DATA,__ggml_metallib\n${asm.join('\n')}\n`);

const inside = (d) => readdirSync(d).filter((f) => /\.(?:c|cpp|m)$/.test(f)).map((f) => join(d, f)), cpu = join(ggml, 'ggml-cpu');
const files = [...inside(ggml).filter((f) => !/ggml-backend-dl/.test(f)), join(ggml, 'ggml-backend-dl.cpp'), ...inside(cpu).filter((f) => !/hbm/.test(f)), ...['quants.c', 'repack.cpp'].map((f) => join(cpu, 'arch/arm', f)), join(cpu, 'llamafile/sgemm.cpp'), ...inside(join(cpu, 'tiled')), join(root, 'src/aneforge/whisper-aneforge.cpp'), ...inside(metal), join(root, 'src/whisper.cpp'), resolve(mine), join(out, 'kernels.s')];
const flags = ['-O3', '-DNDEBUG', '-arch', 'arm64', '-mmacosx-version-min=14.0', '-mcpu=apple-m1', '-w', '-D_DARWIN_C_SOURCE', '-DGGML_USE_CPU', '-DGGML_USE_METAL', '-DGGML_METAL_NDEBUG', '-DGGML_METAL_EMBED_LIBRARY', '-DGGML_USE_ACCELERATE', '-DACCELERATE_NEW_LAPACK', '-DACCELERATE_LAPACK_ILP64', '-DGGML_USE_LLAMAFILE', '-DGGML_USE_CPU_REPACK', `-DWHISPER_VERSION="${release}"`, `-ffile-prefix-map=${work}=.`, ...[join(root, 'include'), join(root, 'src'), join(root, 'ggml/include'), ggml, cpu, metal, out].flatMap((d) => ['-I', d])];
const objects = files.map((f, i) => join(out, `${i}-${basename(f)}.o`)), queue = files.map((f, i) => [f, objects[i]]);
const compile = ([f, o]) => new Promise((ok, no) => { const p = spawn('clang', [...flags, /\.(?:cpp)$/.test(f) ? '-std=c++17' : /\.(?:c|m)$/.test(f) ? '-std=c11' : '', '-c', f, '-o', o].filter(Boolean), { stdio: 'inherit' }); p.on('exit', (c) => (c === 0 ? ok() : no(new Error(`${basename(f)} could not be built.`)))); });
await Promise.all(Array.from({ length: Math.max(2, cpus().length - 2) }, async () => { for (let job; (job = queue.shift()); ) await compile(job); }));
execFileSync('clang++', ['-arch', 'arm64', '-mmacosx-version-min=14.0', ...objects, '-framework', 'Foundation', '-framework', 'Metal', '-framework', 'MetalKit', '-framework', 'Accelerate', '-o', 'ears/asku-whisper'], { stdio: 'inherit' });
execFileSync('strip', ['-x', 'ears/asku-whisper']); execFileSync('codesign', ['--force', '--sign', '-', 'ears/asku-whisper']);
const mit = read(join(root, 'LICENSE')), terms = mit.slice(mit.indexOf('Permission is hereby granted'));
writeFileSync('ears/LICENSE.txt', `Asku listens with Whisper. Both parts are free to use under the MIT license.\n\nThe speech model, Whisper large-v3-turbo\nhttps://github.com/openai/whisper\nCopyright (c) 2022 OpenAI\n\nwhisper.cpp ${release}, which runs it, with ggml\nhttps://github.com/ggml-org/whisper.cpp\n${/Copyright.*/.exec(mit)[0]}\n\nMIT License\n\n${terms}`);
writeFileSync('ears/version', mark); rmSync(work, { recursive: true, force: true });
console.log(`Whisper ${release} is in ears/`);
