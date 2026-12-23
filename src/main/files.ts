import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { chooseFile, type FileWish, type Seen } from '../core/files.ts';

/**
 * Looks for a file in Downloads, Desktop and Documents and says which one is meant. It only reads names and dates.
 * Links are left out, because they can lead anywhere. Null when nothing fits or a folder may not be read.
 */
export async function findFile(wish: FileWish, dirs: { downloads: string; desktop: string; documents: string }): Promise<ReturnType<typeof chooseFile>> {
  const files: Seen[] = [], until = Date.now() + 3000;
  const walk = async (dir: string, deep: number): Promise<void> => {
    for (const f of await readdir(dir, { withFileTypes: true })) {
      if (files.length > 20_000 || Date.now() > until) throw new Error('too many files');   // a part of them could hide a second match
      const path = join(dir, f.name); if (f.name.startsWith('.')) continue;
      if (f.isFile()) files.push({ name: f.name, path, at: 0 }); else if (f.isDirectory() && deep > 0 && !/\.\w+$|^node_modules$/.test(f.name)) await walk(path, deep - 1).catch((e: Error) => { if (e.message === 'too many files') throw e; });
    }
  };
  try { for (const [d, deep] of wish.kind === 'download' ? [[dirs.downloads, 0] as const] : [[dirs.downloads, 2], [dirs.desktop, 2], [dirs.documents, 2]] as const) await walk(d, deep); } catch { return null; }
  // Dates only for the files that can be meant. A download is as old as its place on this disk.
  const may = wish.kind === 'download' ? files : files.filter((f) => chooseFile(wish, [f]));
  await Promise.all(may.slice(0, 5000).map(async (f) => { const s = await stat(f.path).catch(() => null); f.at = s ? (wish.kind === 'download' ? s.birthtimeMs || s.mtimeMs : s.mtimeMs) : 0; }));
  return chooseFile(wish, may);
}
