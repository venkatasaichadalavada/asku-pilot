import { pointing, query, tidy, twoThings } from './sites.ts';

/** "Play some relaxing music": a kind of music and no song. "Play some music" alone is the player's own key (everyday.ts). */
export interface Tune { what: string; /** Words a playlist of theirs may have in its name. */ lists: string[] }

const moods: [RegExp, string[]][] = [
  [/\b(?:relax\w*|calm\w*|sooth\w*|chill\w*|peaceful|gentle|quiet|soft|mellow|ambient|slow|meditat\w*|unwind)\b/, ['relax', 'calm', 'chill', 'peaceful', 'ambient', 'unwind', 'soothing']],
  [/\b(?:sleep\w*|bedtime|lullab\w*)\b/, ['sleep', 'bedtime', 'lullab']], [/\b(?:focus\w*|study\w*|concentrat\w*|work(?:ing)?|lo-? ?fi)\b/, ['focus', 'study', 'concentrat', 'lofi', 'lo-fi']],
  [/\b(?:workout|gym|running|energetic|upbeat|pump\w*)\b/, ['workout', 'gym', 'running', 'energy', 'upbeat']], [/\b(?:happy|cheerful|feel-? ?good)\b/, ['happy', 'feel good', 'good mood']], [/\b(?:party|dance)\b/, ['party', 'dance']],
  [/\bjazz\w*\b/, ['jazz']], [/\bclassical\b/, ['classical']], [/\bpiano\b/, ['piano']], [/\brock\b/, ['rock']], [/\bpop\b/, ['pop']], [/\b(?:acoustic|guitar)\b/, ['acoustic', 'guitar']], [/\binstrumental\b/, ['instrumental']],
];
const listsFor = (t: string) => [...new Set(moods.flatMap(([r, l]) => (r.test(t) ? l : [])))];

export function tuneAsk(words: string): Tune | null {
  const s = tidy(words).replace(/\s+/g, ' ').toLowerCase(); if (s.length > 90 || twoThings(s)) return null;
  const m = /^(?:play|put on|start(?: playing)?|turn on|give me|let me hear|listen to|hear|i want to (?:hear|listen to)|i(?:'d| would) like to (?:hear|listen to))(?: me| us)? (?:some(?: more)? |a (?:bit|little) (?:of )?|any )?(?:(?:nice|good|really|very) )?(.+)$/.exec(s), body = m?.[1]; if (!body) return null;
  const k = /^(?:something (.{3,40})|(.{2,50}?) (music|songs?|tunes|beats|melod(?:y|ies)|sounds)|(lo-? ?fi|jazz|classical))(?: ((?:for|to) (?!me$|us$).{3,30}))?$/.exec(body) ?? /^()()(music) ((?:for|to) (?!me$|us$).{3,30})$/.exec(body); if (!k) return null;
  const lists = listsFor(body), kind = k[1] ?? k[2] ?? k[4] ?? '';
  // "Songs", "sounds" and "something" can be anything. Only with a mood is it clear that no certain one is meant.
  if (!lists.length && k[3] !== 'music') return null;
  if (pointing.test(kind) || /\b(?:my|this|that|it|the|next|previous|last|same|video|on|in|from|by|most)\b/.test(kind) || kind.split(' ').length > 4 || /\b(?:app|player|louder|quieter|again)\b/.test(body) || /^(?:apple|amazon|you ?tube|google|spotify)$/.test(kind)) return null;
  const what = query(k[1] || k[4] ? `${kind} music${k[5] ? ` ${k[5]}` : ''}` : k[4] === undefined && !kind ? `${k[3]} ${k[4] ?? k[5] ?? ''}`.trim() : `${kind} ${k[3]}${k[5] ? ` ${k[5]}` : ''}`);
  return { what: !kind && !k[1] ? body : what, lists };
}

/** Plays one of their own playlists in the Music app. The words come from the list above and never from what was said. */
export function playlistScript(lists: string[]): string {
  const has = lists.filter((w) => /^[a-z -]+$/.test(w)).map((w) => `n contains "${w}"`).join(' or ');
  return `with timeout of 10 seconds\ntell application "Music"\nrepeat with p in (every user playlist)\nset n to name of p\nif (${has || 'false'}) and (count of tracks of p) > 0 then\nplay (contents of p)\nrepeat 12 times\ndelay 0.25\nif player state is playing then return "PLAYING" & linefeed & (name of current track) & linefeed & n\nend repeat\nreturn "NOTHING"\nend if\nend repeat\nreturn "NOTHING"\nend tell\nend timeout`;
}
/** What the script answered: the song and the playlist it is from. */
export function playlistPlays(out: string): { song: string; list: string } | null { const [head, song, list] = out.trim().split(/\r?\n|\r/); return head === 'PLAYING' && song ? { song, list: list ?? '' } : null; }
const services = /\b(spotify|apple music|amazon music|you ?tube music|soundcloud|tidal|deezer|pandora|gaana|jio ?saavn|wynk)\b/i, players = /^(?:spotify|amazon music|youtube music|tidal|deezer|pandora|soundcloud)$/i;
/** They have a place of their own for music, which takes a model to follow. */
export const ownPlayer = (told: string): boolean => services.test(told);
/**
 * Where to play it, in the order to try, without asking: the service they named in their instructions or told him
 * about; their own playlists in the Music app on a Mac; a music app that is installed; and YouTube last.
 */
export type TunePlace = { at: 'theirs'; name: string } | { at: 'music' } | { at: 'youtube' };
export function tunePlaces(t: Tune, told: string, apps: string[], mac: boolean): TunePlace[] {
  const said = services.exec(told)?.[1]; if (said) return [{ at: 'theirs', name: said.replace(/\b\w/g, (c) => c.toUpperCase()) }];
  const app = apps.find((a) => players.test(a.trim())), own: TunePlace[] = mac && t.lists.length && apps.some((a) => /^music$/i.test(a.trim())) ? [{ at: 'music' }] : [];
  return [...own, app ? { at: 'theirs', name: app.trim() } : { at: 'youtube' }];
}
export const tuneNote = (t: Tune, name: string) => `\n\n(They did not say where. Their music is in ${name}: open it, search there for “${t.what}”, and play a playlist or station that fits. Don’t ask which one.)`;
