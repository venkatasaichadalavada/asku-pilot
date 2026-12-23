import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileWish } from '../../src/core/files.ts';
import { findFile } from '../../src/main/files.ts';

test('files are found in the three folders only, and links are not followed', async () => {
  const home = await mkdtemp(join(tmpdir(), 'asku-files-')), dirs = { downloads: join(home, 'dl'), desktop: join(home, 'desk'), documents: join(home, 'docs') };
  try {
    for (const d of [...Object.values(dirs), join(home, 'secret'), join(dirs.documents, 'work')]) await mkdir(d);
    await writeFile(join(home, 'secret', 'resume old.pdf'), 'x'); await writeFile(join(dirs.documents, 'work', 'my resume.pdf'), 'x'); await writeFile(join(dirs.downloads, 'a.pdf'), 'x'); await symlink(join(home, 'secret'), join(dirs.desktop, 'more')).catch(() => {});
    const r = await findFile(fileWish('find my resume')!, dirs); assert.equal(r && 'open' in r && r.open.name, 'my resume.pdf');
    const d = await findFile(fileWish('open my latest download')!, dirs); assert.equal(d && 'open' in d && d.open.name, 'a.pdf');
    assert.equal(await findFile(fileWish('open my latest download')!, { ...dirs, downloads: join(home, 'none') }), null);
  } finally { await rm(home, { recursive: true, force: true }); }
});
