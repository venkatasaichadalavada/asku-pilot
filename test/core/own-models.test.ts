import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bestLocal, localModels, modelFrom, readOwnModels, repoIn, setOwnModels } from '../../src/core/models.ts';

const sha = 'a'.repeat(40), f = (path: string, size: number) => ({ path, size, lfs: { oid: 'b'.repeat(64), size } });
test('a link from Hugging Face is read in every form', () => {
  for (const t of ['ggml-org/gemma-4-E2B-it-GGUF', 'https://huggingface.co/ggml-org/gemma-4-E2B-it-GGUF', ' huggingface.co/ggml-org/gemma-4-E2B-it-GGUF/tree/main ', 'https://hf.co/ggml-org/gemma-4-E2B-it-GGUF?x=1']) assert.equal(repoIn(t), 'ggml-org/gemma-4-E2B-it-GGUF', t);
  for (const t of ['gemma', 'https://example.com/a/b', 'https://huggingface.co/datasets/a/b', '../../etc', '']) assert.equal(repoIn(t), null, t);
});
test('the right files are chosen, and what cannot work is said plainly', () => {
  const m = modelFrom('ggml-org/some-model-GGUF', sha, [f('m-BF16.gguf', 9e9), f('m-Q4_K_M.gguf', 2e9), f('mtp-m-Q4_0.gguf', 1e8), f('mmproj-m-BF16.gguf', 9e8), f('mmproj-m-Q8_0.gguf', 5e8), { path: 'README.md', size: 1 }]) as any;
  assert.deepEqual(m.files.map((x: any) => x.as), ['own-ggml-org-some-model-gguf-m-Q4_K_M.gguf', 'own-ggml-org-some-model-gguf-mmproj-m-Q8_0.gguf']); assert.equal(m.memory, 8); assert.equal(m.name, 'some model');
  assert.match(modelFrom('a/b', sha, [f('m-Q4_K_M.gguf', 2e9)]) as string, /can’t see pictures/); assert.match(modelFrom('a/b', sha, []) as string, /no GGUF/); assert.match(modelFrom('a/b', sha, [f('m-Q4_K_M-00001-of-00003.gguf', 2e9), f('mmproj.gguf', 1e9)]) as string, /several parts/);
  assert.equal(readOwnModels([m]).length, 1); assert.equal(readOwnModels([{ ...m, files: [{ ...m.files[0], url: 'https://example.com/x.gguf' }, m.files[1]] }]).length, 0); assert.equal(readOwnModels([{ ...m, files: [{ ...m.files[0], as: '../x.gguf' }, m.files[1]] }]).length, 0);
  const n = localModels.length; setOwnModels([m]); assert.equal(localModels.length, n + 1); setOwnModels([]); assert.equal(localModels.length, n);
});
test('the suggested model stays the one that did best', () => { assert.equal(bestLocal(8), 'ministral-3-3b'); assert.equal(bestLocal(16), 'qwen3-vl-4b'); assert.equal(bestLocal(64), 'qwen3-vl-30b-a3b'); assert.ok(localModels.every((m) => m.files.length === 2 && m.files.every((x) => /^[0-9a-f]{64}$/.test(x.sha256)))); });

test('only the best ones are offered, and an older download goes on working', () => {
  assert.deepEqual(localModels.filter((m) => !m.retired).map((m) => m.id).sort(), ['ministral-3-3b', 'qwen3-vl-30b-a3b', 'qwen3-vl-4b', 'qwen3-vl-8b']);
  assert.ok(localModels.find((m) => m.id === 'gemma-4-e4b')?.retired); assert.equal(bestLocal(4), 'ministral-3-3b');
});
