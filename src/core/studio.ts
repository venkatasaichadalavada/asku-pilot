/** Videos and drawings: reads what a model asked for, so nothing odd reaches the program that makes them. */
export interface Clip { file: string; from?: number; to?: number; /** Seconds to leave out at the end, for when the length is not known. */ drop_end?: number; speed?: number; mute?: boolean }
export interface Film { clips: Clip[]; titles: { text: string; from?: number; to?: number; place: 'top' | 'center' | 'bottom' }[]; music: string; shape: '' | 'wide' | 'story' | 'square'; fill: boolean; fade: boolean; name: string }
export interface Found { path: string; name: string; changed: number }

/** Seconds, also from "1:30" and "90s". */
export function seconds(v: unknown): number | undefined {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? v : undefined;
  const t = String(v ?? '').trim(), m = /^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/.exec(t); if (m) return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  const s = /^(\d+(?:\.\d+)?) ?s?(?:ec(?:onds?)?)?$/i.exec(t); return s ? Number(s[1]) : undefined;
}
const list = (v: unknown): Record<string, unknown>[] => { let l = v; if (typeof l === 'string') try { l = JSON.parse(l); } catch { l = [l]; } return (Array.isArray(l) ? l : l ? [l] : []).map((x) => (typeof x === 'string' ? { file: x, text: x } : x)).filter((x) => x && typeof x === 'object') as Record<string, unknown>[]; };
const yes = (v: unknown) => v === true || v === 'true';

export function readFilm(a: Record<string, unknown>): Film | null {
  const clips = list(a.clips ?? a.file).slice(0, 40).filter((c) => typeof c.file === 'string' && c.file.trim()).map((c) => { const speed = Number(c.speed); return { file: String(c.file).trim(), from: seconds(c.from), to: seconds(c.to), ...(seconds(c.drop_end) ? { drop_end: seconds(c.drop_end) } : {}), ...(speed >= 0.25 && speed <= 8 ? { speed } : {}), mute: yes(c.mute) }; });
  if (!clips.length) return null;
  const titles = list(a.titles).slice(0, 20).filter((t) => String(t.text ?? '').trim()).map((t) => ({ text: String(t.text).trim().slice(0, 200), from: seconds(t.from), to: seconds(t.to), place: (['top', 'center', 'bottom'] as const).find((p) => p === t.place) ?? 'bottom' }));
  return { clips, titles, music: String(a.music ?? '').trim(), shape: (['wide', 'story', 'square'] as const).find((s) => s === a.shape) ?? '', fill: yes(a.fill), fade: yes(a.fade), name: fileName(a.name, 'Video') };
}
export const fileName = (v: unknown, or: string) => String(v ?? '').replace(/\.\w{2,4}$/, '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/^\.+/, '').trim().slice(0, 60) || or;

const letters = (t: string) => t.toLowerCase().replace(/\.\w{2,4}$/, '').match(/[\p{L}\p{N}]+/gu) ?? [];
/** The file someone means by "my last recording" or "the beach video", newest first when several fit. */
export function pickFiles(said: string, files: Found[]): Found[] {
  const all = [...files].sort((a, b) => b.changed - a.changed), exact = all.filter((f) => f.path === said || f.name.toLowerCase() === said.trim().toLowerCase()); if (exact.length) return exact;
  const small = new Set(['my', 'the', 'a', 'an', 'video', 'videos', 'clip', 'file', 'movie', 'song', 'music', 'latest', 'last', 'newest', 'recent', 'from', 'on', 'in', 'desktop', 'downloads', 'movies', 'folder', 'mp4', 'mov', 'of', 'this', 'that']), want = letters(said).filter((w) => !small.has(w));
  return want.length ? all.filter((f) => { const has = letters(f.name).join(' '); return want.every((w) => has.includes(w)); }) : all;
}

/** A drawing of any size, if it is one that can be used. Shown as a picture, it can neither run code nor load anything. */
export function readDrawing(v: unknown): { svg: string; w: number; h: number } | null {
  const s = String(v ?? '').trim(), at = s.indexOf('<svg'), end = s.lastIndexOf('</svg>'); if (at < 0 || end < at || end - at > 200_000) return null;
  let svg = s.slice(at, end + 6);
  if (/<(script|foreignObject|image|iframe|use|style|animate\w*|set)\b|\bon\w+\s*=|(href|url)\s*[=(]\s*["']?\s*(https?|file|data):|<!/i.test(svg)) return null;
  const box = /\bviewBox=["']\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(svg.slice(0, 600)), w = Number(box?.[3]), h = Number(box?.[4]); if (!(w > 0) || !(h > 0) || w / h > 5 || h / w > 5) return null;
  const big = 2400 / Math.max(w, h), size = { w: Math.round(w * big), h: Math.round(h * big) };
  if (!/\bxmlns=/.test(svg.slice(0, 600))) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  return { ...size, svg: svg.replace(/^<svg([^>]*)>/, (_m, a: string) => `<svg${a.replace(/\s(width|height)=("[^"]*"|'[^']*')/g, '')} width="${size.w}" height="${size.h}">`) };
}

const count: Record<string, number> = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30, half: 0.5 };
const much = '(\\d+(?:\\.\\d+)?|a|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|half a) ?(seconds?|secs?|s|minutes?|mins?)';
const span = (n: string, unit: string) => (count[n.toLowerCase().split(' ')[0]!] ?? Number(n)) * (/^m/i.test(unit) ? 60 : 1);
/** "Cut the last ten seconds of the beach video and add the title Goa", read without a model. Null when anything in it is not clear. */
export function videoAsk(words: string): Record<string, unknown> | null {
  let t = words.trim().replace(/[.!?]+$/, ''); if (!/\b(?:video|clip|recording|movie|footage)\b/i.test(t) || t.length > 200) return null;
  const clip: Record<string, unknown> = {}, all: Record<string, unknown> = {}; let did = 0;
  const take = (r: RegExp, f: (m: RegExpExecArray) => void) => { const m = r.exec(t); if (m) { f(m); did++; t = `${t.slice(0, m.index)} , ${t.slice(m.index + m[0].length)}`; } };
  take(/(?:,|\band\b)?\s*(?:add|put|with|write)\s+(?:the |a )?(?:title|text|words)\s+(?:saying |called |that says )?["“']?(.+?)["”']?(?:\s+(?:at|on|in) the (top|center|middle|bottom))?$/i, (m) => { all.titles = [{ text: m[1], place: m[2]?.toLowerCase() === 'middle' ? 'center' : m[2]?.toLowerCase() ?? 'bottom' }]; });
  const cut = '(?:cut|remove|trim|delete|take|chop|drop)(?: (?:out|off|away))?';
  take(new RegExp(`${cut} (?:the )?first ${much}(?: (?:of|from|off))?`, 'i'), (m) => { clip.from = span(m[1]!, m[2]!); });
  take(new RegExp(`(?:${cut} (?:the )?|and (?:the )?)last ${much}(?: (?:of|from|off))?`, 'i'), (m) => { clip.drop_end = span(m[1]!, m[2]!); });
  take(new RegExp(`(?:keep|only keep|use)(?: only)? (?:the )?first ${much}(?: (?:of|from))?`, 'i'), (m) => { clip.to = span(m[1]!, m[2]!); });
  take(/\b(?:make (?:it )?|turn (?:it )?(?:in)?to )?(?:a )?(vertical|portrait|square|wide|horizontal|landscape)\b(?: (?:one|format|video))?(?: for (?:youtube )?(?:shorts|reels|tiktok|instagram|stories|status))?/i, (m) => { all.shape = /vert|port/i.test(m[1]!) ? 'story' : /sq/i.test(m[1]!) ? 'square' : 'wide'; all.fill = true; if (/ video$/i.test(m[0])) t += ' video'; });
  take(/\b(?:make it |speed it up )?(twice|two times|2x|three times|3x|four times|4x) (?:as fast|faster|the speed|speed)\b|\b(2|3|4)x\b/i, (m) => { clip.speed = /tw|2/.test((m[1] ?? m[2])!.toLowerCase()) ? 2 : /th|3/.test((m[1] ?? m[2])!.toLowerCase()) ? 3 : 4; });
  take(/\b(?:in |make it (?:in )?)?(?:slow motion|slow mo|half speed)\b/i, () => { clip.speed = 0.5; });
  take(/\b(?:mute|remove the (?:sound|audio) (?:of|from)|without (?:the )?sound|with no sound)\b/i, () => { clip.mute = true; });
  if (!did) return null;
  const file = /\b(?:my|the|this|that|a)?\s*((?:[\p{L}\p{N}'’-]+ ){0,4}?)(video|clip|recording|movie|footage)\b/iu.exec(t); if (!file) return null;
  const rest = `${t.slice(0, file.index)} ${t.slice(file.index + file[0].length)}`.replace(/\b(?:and|then|also|please|can|could|you|i|want|to|it|make|asku|hey|of|from|just|for|me|in|with|a|the)\b|[,\s]/gi, ''); if (rest) return null;
  const named = file[1]!.replace(/\b(?:and|then|please|can|could|you|make|of|from|my|the|this|that|a|for|me|asku|hey)\b/gi, ' ').replace(/\s+/g, ' ').trim();
  return { clips: [{ file: `${named || 'latest'} ${file[2] === 'recording' ? 'recording' : 'video'}`, ...clip }], ...all };
}
