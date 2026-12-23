import { app, shell } from 'electron';
import { existsSync } from 'node:fs';
import { mkdir, readdir, stat, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { drawScene, readScene } from '../core/art/scene.ts';
import { fileName, pickFiles, readDrawing, readFilm, seconds, type Found } from '../core/studio.ts';
import type { Helper } from './helper.ts';
import { isMac } from './windows.ts';

const films = /\.(mp4|mov|m4v|avi|mkv|webm)$/i, songs = /\.(mp3|m4a|wav|aac|aiff?|flac)$/i;
/** The person's own folders for such files, one level deep. Nothing else on the computer is searched. */
async function files(kind: RegExp): Promise<Found[]> {
  const found: Found[] = [], look = async (dir: string, deep: number): Promise<void> => {
    for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
      if (e.name.startsWith('.')) continue; const path = join(dir, e.name);
      if (e.isDirectory() && deep && !/\.(app|photoslibrary|fcpbundle|imovielibrary|tvlibrary|musiclibrary)$/i.test(e.name)) await look(path, deep - 1);
      else if (e.isFile() && kind.test(e.name)) { const s = await stat(path).catch(() => null); if (s) found.push({ path, name: e.name, changed: s.mtimeMs }); }
    }
  };
  for (const f of ['desktop', 'downloads', 'videos', 'documents', 'music'] as const) await look(app.getPath(f), 1);
  return found;
}
async function place(folder: 'videos' | 'pictures', name: string, end: string): Promise<string> {
  const dir = join(app.getPath(folder), 'Asku Pilot'); await mkdir(dir, { recursive: true });
  for (let i = 1; ; i++) { const p = join(dir, `${name}${i > 1 ? ` ${i}` : ''}`); if (!existsSync(`${p}${end}`)) return p; }
}

/** Cuts, joins, titles and music. The originals are never changed. */
export async function editVideo(a: Record<string, unknown>, helper: Helper): Promise<string> {
  if (!isMac) return 'Editing a video by itself works on a Mac only for now. On Windows, do it in the Clipchamp app with act.';
  if (a.find !== undefined && !a.clips) {
    const all = pickFiles(String(a.find), await files(films)).slice(0, 8); if (!all.length) return 'No such video on the Desktop, in Downloads, Movies or Documents. Ask them for its name or place.';
    const said = await Promise.all(all.map(async (f) => { const i = await helper.fresh<{ seconds: number; width: number; height: number; sound: boolean }>('video_about', { file: f.path }).catch(() => null); return `${f.path}${i ? `: ${i.seconds} seconds, ${i.width}x${i.height}${i.sound ? '' : ', no sound'}` : ''}, changed ${new Date(f.changed).toLocaleString('en-US')}`; }));
    return `Newest first:\n${said.join('\n')}`;
  }
  const film = readFilm(a); if (!film) return 'Not made: it needs at least one clip with a file.';
  const mine = await files(films), clips = [];
  for (const c of film.clips) { const f = existsSync(c.file) && films.test(c.file) ? c.file : pickFiles(basename(c.file), mine)[0]?.path; if (!f) return `Not made: no video like “${c.file}” was found. Use find to see what is there.`; if (c.drop_end) { const i = await helper.fresh<{ seconds: number }>('video_about', { file: f }); c.to = Math.max(0, (c.to ?? i.seconds) - c.drop_end); }
    clips.push({ ...c, file: f });
  }
  let music = ''; if (film.music) { music = existsSync(film.music) && songs.test(film.music) ? film.music : pickFiles(basename(film.music), await files(songs))[0]?.path ?? ''; if (!music) return `Not made: no song like “${film.music}” was found on this Mac.`; }
  const out = `${await place('videos', film.name, '.mp4')}.mp4`;
  const r = await helper.fresh<{ seconds: number; width: number; height: number }>('video', { ...film, clips, music, out }, 900_000);
  void shell.openPath(out);
  return `Made “${basename(out)}”, ${seconds(r.seconds)} seconds, ${r.width}x${r.height}. It is in Movies, in the folder Asku Pilot, and is open now. The original is unchanged.`;
}

export interface Drawn { text: string; image?: { jpeg: string; w: number; h: number }; path?: string }
/** Saves a drawing as vectors anyone can edit and as a picture. The model looks at it before the person does. */
export async function illustrate(a: Record<string, unknown>, png: (svg: string, w: number, h: number) => Promise<Buffer>, jpeg: (svg: string, w: number, h: number) => Promise<string>, before: string | null): Promise<Drawn> {
  const s = readScene(a), d = readDrawing(s ? drawScene(s.scene) : a.art); if (!d) return { text: s ? 'Not made: art, beside parts, has to be plain SVG shapes only, in the size of the picture. No text, images, styles or scripts.' : 'Not made: art has to be one whole SVG with a viewBox, made only of shapes, paths and gradients. No text, images, styles or scripts.' };
  const picture = await png(d.svg, d.w, d.h).catch(() => null); if (!picture) return { text: 'Not made: that SVG has a mistake in it. Send it again, complete and well formed.' };
  const p = before ?? await place('pictures', fileName(a.title, 'Illustration'), '.svg'), small = 900 / Math.max(d.w, d.h), w = Math.round(d.w * small), h = Math.round(d.h * small);
  await writeFile(`${p}.svg`, d.svg); await writeFile(`${p}.png`, picture);
  const lost = s?.missing.length ? ` Not in the kit, so left out: ${s.missing.slice(0, 6).join(', ')}. Draw those in art.` : '';
  const saved = `Saved as ${basename(p)}.svg, which any drawing app can edit, and ${basename(p)}.png, in Pictures, in the folder Asku Pilot.${lost}`;
  return { path: p, image: { jpeg: await jpeg(d.svg, w, h), w, h }, text: before ? `${saved} This is how it looks now. It opens for them when you finish.` : `${saved} This is how it looks; they have not seen it yet. Judge it as a strict art director: does every ear, limb, tail and branch touch the body it belongs to, is anything floating, cut off, hidden or in the wrong place, is the subject clear and large, does it show everything they asked for? If something is wrong, send the whole improved drawing once more with the same title. If it is good, finish.` };
}
