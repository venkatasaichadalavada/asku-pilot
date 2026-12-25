import { execFile } from 'node:child_process';
import { readdir, readFile, stat } from 'node:fs/promises';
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

/** The files of one folder, by name and date. Nothing inside them is read. */
export async function listFolder(dir: string): Promise<Seen[]> {
  const out: Seen[] = [];
  for (const f of await readdir(dir, { withFileTypes: true }).catch(() => [])) { if (!f.isFile() || f.name.startsWith('.')) continue; const path = join(dir, f.name), st = await stat(path).catch(() => null); if (st) out.push({ name: f.name, path, at: Math.max(st.mtimeMs, st.birthtimeMs || 0) }); if (out.length > 3000) break; }
  return out;
}
/** The words of a file of notes the person named. Plain text is read as it is; on a Mac the system turns a document into text. '' when it can't be read. */
export async function notesText(path: string, mac: boolean, most = 60_000): Promise<string> {
  try {
    if ((await stat(path)).size > 20 * 1024 * 1024) return '';
    if (/\.(?:txt|text|md|markdown)$/i.test(path)) return (await readFile(path, 'utf8')).slice(0, most);
    if (!mac) return '';
    return await new Promise<string>((done) => execFile('/usr/bin/textutil', ['-convert', 'txt', '-stdout', path], { timeout: 15_000, maxBuffer: 8 * 1024 * 1024 }, (e, out) => done(e ? '' : String(out).slice(0, most))));
  } catch { return ''; }
}
