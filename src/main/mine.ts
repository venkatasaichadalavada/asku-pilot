import { execFile } from 'node:child_process';
import { readdir, stat, statfs } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { app } from 'electron';
import { batterySays, busySays, filesSay, size, type Item, type MineAsk } from '../core/mine.ts';

const run = (file: string, args: string[]) => new Promise<string>((done) => execFile(file, args, { timeout: 4000, maxBuffer: 4 * 1024 * 1024 }, (e, out) => done(e ? '' : String(out))));
/** The answer from this computer's own numbers. Only names, sizes and dates of files are read. Null when it can't be told here. */
export async function answerMine(a: MineAsk): Promise<string | null> {
  try {
    if (a.what === 'space') { const d = await statfs(homedir()), free = d.bavail * d.bsize, all = d.blocks * d.bsize; return `**${size(free)} free** of ${size(all)}.${free < all * 0.1 ? ' That is getting tight.' : ''}`; }
    if (!('folder' in a)) { if (process.platform !== 'darwin') return null; return a.what === 'battery' ? batterySays(await run('/usr/bin/pmset', ['-g', 'batt'])) : busySays(await run('/bin/ps', ['-Aceo', 'pcpu,comm', '-r'])); }
    const dir = app.getPath(a.folder), names = (await readdir(dir, { withFileTypes: true })).filter((f) => f.isFile() && !f.name.startsWith('.')).slice(0, 5000);
    const items = (await Promise.all(names.map(async (f): Promise<Item | null> => { const s = await stat(join(dir, f.name)).catch(() => null); return s ? { name: f.name, bytes: s.size, at: s.birthtimeMs || s.mtimeMs } : null; }))).filter((x): x is Item => !!x);
    return filesSay(a, items, new Date());
  } catch { return null; }
}
