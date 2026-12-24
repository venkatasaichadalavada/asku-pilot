/** "Open my latest download" and "find my resume": what is meant, and which file on the list it is. Reading the folders is in main/files.ts. */
export interface FileWish { /** The newest file in Downloads, or a file by its name. */ kind: 'download' | 'named'; /** The words its name has to have, empty for a download. */ named: string; /** Only files with these endings, empty for any. */ ends: string[] }
export interface Seen { name: string; path: string; at: number }

const pdf = ['pdf'], sheets = ['xlsx', 'xls', 'csv', 'numbers', 'ods'], slides = ['pptx', 'ppt', 'key', 'odp'], docs = ['docx', 'doc', 'pages', 'odt', 'rtf', 'txt', 'md', 'pdf'], pictures = ['jpg', 'jpeg', 'png', 'gif', 'heic', 'webp', 'tif', 'tiff'], films = ['mp4', 'mov', 'm4v'], sounds = ['mp3', 'm4a', 'wav', 'aac', 'flac'];
const kinds: [RegExp, string[]][] = [[/^pdfs?$/, pdf], [/^(?:spreadsheet|excel(?: sheet| file)?|sheet)$/, sheets], [/^(?:presentation|power ?point|slides)$/, slides], [/^(?:document|word (?:document|file|doc)|doc)$/, docs], [/^(?:picture|photo|image)$/, pictures], [/^video$/, films], [/^file$/, []]];
const kind = '(pdf|spreadsheet|excel(?: sheet| file)?|presentation|power ?point|document|word (?:document|file|doc)|doc|picture|photo|image|video|file)', endsOf = (w: string | undefined) => kinds.find(([r]) => w && r.test(w))?.[1] ?? [];
/** Files that only show something. Programs, scripts, installers, archives, web pages and files with macros are never opened this way. */
const safe = new Set([...sheets, ...slides, ...docs, ...pictures, ...films, ...sounds, 'epub']);
export const ending = (name: string) => /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? '';
export const canOpen = (name: string) => safe.has(ending(name));

export function fileWish(words: string): FileWish | null {
  const s = words.toLowerCase().replace(/[’']/g, '').replace(/[?.!]+$/, '').trim(), open = '(?:open|show|show me|view)(?: up)?', find = `(?:${open}|find|find me|look for|search for|where is|wheres|locate)`; let m: RegExpExecArray | null;
  const newest = '(?:latest|last|newest|most recent|recent)';
  if ((m = new RegExp(`^${open} (?:me )?(?:the |my )${newest} (?:download|downloaded ${kind})$`).exec(s)) || (m = new RegExp(`^${open} (?:me )?(?:the |my )(?:${newest} )?${kind}(?: that| which)? i (?:just |last |recently )?downloaded$`).exec(s)) || (m = new RegExp(`^${open} (?:the )?(?:last |latest )(?:thing|one)(?: that)? i (?:just )?downloaded$`).exec(s)) || (m = new RegExp(`^${open} what i just downloaded$`).exec(s))) return { kind: 'download', named: '', ends: endsOf(m[1]) };
  if ((m = new RegExp(`^${find} (?:my |the )?(?:latest |newest )?(resume|cv|cover letter)(?: file| pdf| document)?$`).exec(s))) return { kind: 'named', named: m[1]!, ends: /pdf$/.test(s) ? pdf : docs };
  if ((m = new RegExp(`^${find} (?:the |a |my )${kind} (?:called|named|with the name) (.{2,50})$`).exec(s))) return name(m[2]!, endsOf(m[1]));
  if ((m = new RegExp(`^${find} (?:the |my )(.{3,40}?) (pdf|spreadsheet|excel(?: sheet| file)?|presentation|word (?:document|file|doc))$`).exec(s))) return name(m[1]!, endsOf(m[2]));
  return null;
}
const name = (said: string, ends: string[]): FileWish | null => (/\b(?:and|then|from|that|this|it|first|second|third|last|latest|next|new|blank|empty|attached|which|on|in|with|about|google)\b/.test(said) ? null : { kind: 'named', named: said.trim(), ends });

const parts = (t: string): string[] => t.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').match(/\p{L}+|\p{N}+/gu) ?? [];
/** The one file that is meant, the few it could be, or nothing. "Resume (1).pdf" beside "resume.pdf" is a question, not a guess. */
export function chooseFile(wish: FileWish, files: Seen[]): { open: Seen } | { say: string } | null {
  const fit = files.filter((f) => !/^[.~]|^(?:desktop\.ini|thumbs\.db)$|\.(?:crdownload|part|partial|download|tmp)$/i.test(f.name) && (!wish.ends.length || wish.ends.includes(ending(f.name)))).sort((a, b) => b.at - a.at);
  if (wish.kind === 'download') {
    const it = fit[0]; if (!it) return { say: wish.ends.length ? 'I see no file like that in your Downloads.' : 'Your Downloads folder has no files in it.' };
    return canOpen(it.name) ? { open: it } : { say: `**Your newest download is “${it.name}”.** I don’t open programs, archives or files of that kind by myself. It is in your Downloads folder.` };
  }
  const want = wish.named === 'resume' || wish.named === 'cv' ? null : parts(wish.named); if (want && !want.length) return null;
  const hits = fit.filter((f) => { const has = parts(f.name.replace(/\.[a-z0-9]+$/i, '')); return canOpen(f.name) && (want ? want.every((w) => has.includes(w)) : has.some((w) => w === 'resume' || w === 'cv')); });
  if (hits.length === 1) return { open: hits[0]! };
  return hits.length ? { say: `**I found ${hits.length > 5 ? `${hits.length} files` : hits.length} with that name.** The newest come first: ${hits.slice(0, 5).map((f) => `“${f.name}”`).join(', ')}. Say “open the file called” and the one you mean.` } : null;
}
