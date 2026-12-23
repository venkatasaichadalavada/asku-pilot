import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

// Everyone brings their own key, and it stays on their computer. Nothing that looks like one may be committed.
const key = new RegExp(['sk-ant-[\\w-]{16,}', 'sk-(?:proj-)?[\\w-]{24,}', 'xai-\\w{20,}', 'AIza[\\w-]{30,}', 'gsk_\\w{30,}', 'hf_\\w{30,}', 'gh[pousr]_\\w{30,}', 'github_pat_\\w{30,}', 'AKIA[0-9A-Z]{16}', '-----BEGIN [A-Z ]*PRIVATE' + ' KEY'].join('|'));
test('no key is in the code', (t) => {
  let files: string[]; try { files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' }).split('\n').filter((f) => f && existsSync(f)); } catch { return t.skip('not a git folder'); }
  assert.deepEqual(files.filter((f) => /(?:^|\/)(?:\.env[^/]*|keys\.json|settings\.json|logbook\.json)$|\.(?:p8|p12|pem|key)$/.test(f)), []);
  assert.deepEqual(files.filter((f) => !/\.(?:png|webp|jpg|gif|ico|icns|wav|mp3)$/.test(f) && key.test(readFileSync(f, 'utf8'))), []);
});
