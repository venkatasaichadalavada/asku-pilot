/**
 * Sound triggers: "when I clap twice, turn off my lights". The helper only reports single sounds (`sound` events,
 * docs/helper-protocol.md). What counts as two claps, what a person asked for, and what a sound may never do is decided
 * here, so it can be tuned and tested without a microphone.
 */

export type SoundKind = 'clap' | 'snap' | 'knock' | 'whistle';
export type Pattern = 'clap2' | 'snap2' | 'clap3' | 'whistle';
export interface Trigger { id: string; sound: Pattern; task: string; on: boolean }
/** One sound as the helper heard it. `strength` is 0 to 1; `playing` says the computer itself was making sound. */
export interface Sound { kind: SoundKind; at: number; strength: number; playing?: boolean }

export const patterns: Pattern[] = ['clap2', 'snap2', 'clap3', 'whistle'];
export const soundNames: Record<Pattern, string> = { clap2: 'two claps', snap2: 'two snaps', clap3: 'three claps', whistle: 'a whistle' };
export const most = 12;

/** Takes only what is well formed, so an edited settings file can never start something odd. */
export function readTriggers(raw: unknown): Trigger[] {
  if (!Array.isArray(raw)) return [];
  const out: Trigger[] = [];
  for (const t of raw) {
    if (!t || typeof t.id !== 'string' || typeof t.task !== 'string' || !patterns.includes(t.sound)) continue;
    const task = t.task.replace(/\s+/g, ' ').trim().slice(0, 300);
    if (!task || isYes(task) || out.some((x) => x.sound === t.sound)) continue;
    out.push({ id: t.id.slice(0, 80), sound: t.sound, task, on: t.on !== false });
  }
  return out.slice(0, most);
}

// What a sound may never be

/**
 * A sound is treated like spoken words, never like a yes. So a trigger's task can't be an answer to a card, and
 * while a card is open a trigger does nothing at all (the app checks that too).
 */
export function isYes(task: string): boolean {
  const t = task.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
  return /^(?:please )?(?:yes|yep|yeah|ok|okay|sure|approve|confirm|allow|accept|agree|continue|proceed|go ahead|go on|do it|do that|send it|send that|send now|send it now|pay|pay now|buy it|delete it|say yes|answer yes|start now|keep going|change it|install|install it)(?: (?:it|that|now|please|anyway|to (?:it|that|everything|all)))*$/.test(t)
    || /^(?:press|click|tap|hit|push|choose) (?:the )?(?:yes|ok|okay|send|allow|approve|confirm|pay|delete|install|continue|enter|return)(?: (?:button|key))?$/.test(t)
    || /^(?:always |just )?(?:say|answer|press|click) (?:yes|ok|okay) to\b/.test(t);
}

// The pattern

const soft = 0.22, softWhilePlaying = 0.5;
/** Between two claps of a pair. Faster is one clap with its echo; slower is two separate claps. */
export const gap = { least: 250, most: 700 };
/** Nothing may be heard this long before the first and after the last. */
export const clear = { before: 1000, after: 800 };
/** After a trigger has run, nothing counts for this long. */
export const rest = 3000;

export interface Group { /** What a person would call it: "two claps". */ label: string; pattern: Pattern | null; /** Why it is no pattern, in words for the Try area. */ why: string; at: number; /** A pair where one sounded like a clap and one like a snap. */ mixed: boolean }
const kinds: Record<SoundKind, [one: string, many: string]> = { clap: ['clap', 'claps'], snap: ['snap', 'snaps'], knock: ['knock', 'knocks'], whistle: ['whistle', 'whistles'] };
const numbers = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];

/** Collects single sounds into groups and names each group once it is over. */
export class Ear {
  private now: Sound[] = [];
  /** The last sound before the group that is open, and when a trigger last ran. */
  private before = -Infinity; private ran = -Infinity;

  hear(s: Sound): void {
    if (s.at - this.ran < rest) return;
    const last = this.now.at(-1);
    if (last && s.at < last.at) return;   // out of order: the helper never does this
    this.now.push(s);
  }
  /** Call a moment after each sound. Gives the group once nothing more can belong to it, and null until then. */
  settle(at: number): Group | null {
    const first = this.now[0], last = this.now.at(-1); if (!first || !last || at - last.at < clear.after) return null;
    const group = this.now, lead = this.before; this.now = []; this.before = last.at;
    return name(group, first.at - lead);
  }
  /** A trigger ran. The sound of what it did (a lamp's click, music starting) must not start the next one. */
  fired(at: number): void { this.ran = at; this.now = []; this.before = at; }
  get waiting(): boolean { return this.now.length > 0; }
}

function name(group: Sound[], quietBefore: number): Group {
  const first = group[0]!, n = group.length, all = new Set(group.map((s) => s.kind)), mixed = all.size === 2 && all.has('clap') && all.has('snap');
  const kind: SoundKind = mixed ? 'clap' : first.kind, same = all.size === 1 || mixed;
  const label = !same ? `${numbers[n] ?? n} sounds` : n === 1 ? (kind === 'whistle' ? 'a whistle' : `one ${kinds[kind][0]}`) : `${numbers[n] ?? n} ${mixed ? 'claps or snaps' : kinds[kind][1]}`;
  const no = (why: string): Group => ({ label, pattern: null, why, at: first.at, mixed });
  if (!same) return no('different sounds together');
  if (kind === 'knock') return no('knocks start nothing');
  if (quietBefore < clear.before) return no('there was another sound just before');
  const weak = group.find((s) => s.strength < (s.playing ? softWhilePlaying : soft));
  if (weak) return no(weak.playing ? 'too quiet while the computer is playing sound' : 'too quiet');
  if (kind === 'whistle') return n === 1 ? { label, pattern: 'whistle', why: '', at: first.at, mixed } : no('more than one whistle');
  if (n === 1) return no('one alone starts nothing');
  if (n > 3) return no('too many in a row');
  for (let i = 1; i < n; i++) { const d = group[i]!.at - group[i - 1]!.at; if (d < gap.least) return no('too close together'); if (d > gap.most) return no('too far apart'); }
  if (n === 3 && kind !== 'clap') return no('three snaps start nothing');
  return { label, pattern: `${kind}${n}` as Pattern, why: '', at: first.at, mixed };
}

/** The trigger a group starts, if any. A pair that could be claps or snaps counts only when just one of the two is in use. */
export function fires(g: Group, list: Trigger[]): Trigger | null {
  if (!g.pattern) return null;
  const on = list.filter((t) => t.on), want = (p: Pattern) => on.find((t) => t.sound === p) ?? null;
  if (!g.mixed) return want(g.pattern);
  const clap = want('clap2'), snap = want('snap2');
  return clap && snap ? null : clap ?? snap;
}
/** One line for the Try area: what was heard, and what came of it. */
export function tryLine(g: Group, list: Trigger[], micOn: boolean, dry = false): string {
  if (!micOn) return 'The microphone is off, so I hear nothing.';
  const t = fires(g, list), heard = g.label[0]!.toUpperCase() + g.label.slice(1);
  if (t) return `${heard}. That ${dry ? 'would start' : 'starts'}: ${t.task}`;
  if (g.pattern) return g.mixed && list.filter((x) => x.on && (x.sound === 'clap2' || x.sound === 'snap2')).length === 2 ? `${heard}. I couldn’t tell which, so nothing starts.` : `${heard}. Nothing is set for that.`;
  return `${heard}. Not counted: ${g.why}.`;
}

// What was asked

export type TriggerAsk =
  | { do: 'add'; sound: Pattern; task: string; /** They gave no number, so two was taken. */ assumed: boolean }
  | { do: 'refuse'; why: string }
  | { do: 'remove'; sound: Pattern | null }
  | { do: 'show' };

const count = (t: string): number | null => (/\b(?:twice|two|2|double|couple of)\b/i.test(t) ? 2 : /\b(?:three|thrice|3|triple)\b/i.test(t) ? 3 : /\b(?:once|one|1|single)\b/i.test(t) ? 1 : /\b(?:four|five|six|4|5|6|\d+) (?:times|claps|snaps)\b/i.test(t) ? 9 : null);
const soundWord = '(?:clap(?:s|ping|ped)?|snap(?:s|ping|ped)?|whistl(?:e|es|ing|ed)|knock(?:s|ing|ed)?)';
const kindOf = (t: string): SoundKind | null => (/\bclap/i.test(t) ? 'clap' : /\bsnap/i.test(t) ? 'snap' : /\bwhistl/i.test(t) ? 'whistle' : /\bknock/i.test(t) ? 'knock' : null);
const lead = /^(?:(?:hey |hi |ok(?:ay)? )?asku[, ]+)?(?:(?:can|could|would|will) you |please |i want you to |i want |i'd like |i would like |from now on,? |and |also |so |ok(?:ay)?[, ]+)*/i;
/** "when I clap twice, …", "if you hear two claps then …", "every time I whistle …", "on a double clap, …". */
const whenSound = new RegExp(`^(?:when(?:ever)?|if|every ?time|each time|any ?time|once|as soon as|after)? ?(?:i|we|you hear(?: me)?|you notice|there (?:is|are)|there's|someone|somebody|on|at|with)? ?((?:(?:just |ever )?(?:a |an |the |my )?(?:(?:two|three|one|2|3|1|double|triple|single|couple of|four|five|six|\\d+) )?(?:quick |fast |loud |sharp |short |finger |hand )*${soundWord}(?: (?:my|your) (?:hands|fingers))?(?: (?:once|twice|thrice|(?:one|two|three|four|five|six|\\d+) times?|two|three))?(?: in a row| quickly| fast| loudly)?))\\b[,:]?\\s*(?:then |please |i want you to |you (?:should |must |can |will )?|just |go and |to )*(.*)$`, 'i');
/** "turn off my lights when I clap twice", "pause the music if I snap twice". */
const soundAfter = new RegExp(`^(.+?),? (?:when(?:ever)?|if|every ?time|each time|any ?time|as soon as|once) (?:i|we|you hear(?: me)?|someone|somebody|there (?:is|are)) ((?:just |ever )?(?:a |an |the |my )?(?:(?:two|three|one|2|3|1|double|triple|single|four|five|six|\\d+) )?(?:quick |fast |loud |finger |hand )*${soundWord}(?: my (?:hands|fingers))?(?: (?:once|twice|thrice|(?:one|two|three|four|five|six|\\d+) times?))?(?: in a row| quickly| fast)?)$`, 'i');
/** "make two claps turn off the lights", "two claps should pause the music", "clap twice to lock the screen". */
const soundMeans = new RegExp(`^(make |let |set |have )?((?:a |an |the )?(?:(?:two|three|one|2|3|1|double|triple|single) )?${soundWord}(?: (?:once|twice|thrice|(?:two|three) times))?) ((?:(?:should|must|will|means?|=|to|for) )*)(.*)$`, 'i');

/**
 * Words about sound triggers, or null when they are about something else. A question ("what happens when I clap?"), a
 * complaint ("when I clap twice nothing happens") and a sentence without a task are not a new trigger.
 */
export function triggerAsk(said: string): TriggerAsk | null {
  const t = said.trim().replace(lead, '').trim(), bare = t.replace(/[.!…]+$/, '');
  if (!t || !kindOf(t) && !/\bsound triggers?\b/i.test(t)) return null;
  if (/^(?:show|open|see|list|what are) (?:me )?(?:my |the |all (?:my |the )?)?(?:sound )?triggers[.?!]?$/i.test(t) || /^(?:show|open|see|list) (?:me )?(?:my |the )?sound triggers?\b/i.test(t)) return { do: 'show' };
  const off = /^(?:stop|quit|don(?:'|’)?t|do not|no more|never) (?:listen(?:ing)?|react(?:ing)?|respond(?:ing)?|wait(?:ing)?|do(?:ing)? (?:anything|that|it|things?)) (?:for|to|when i|if i|on)\b|^(?:remove|delete|forget|drop|cancel|turn off|switch off|disable|clear|get rid of) (?:my |the |all (?:my |the )?|that |this |every )?(?:(?:two|three|double|triple) )?(?:sound |clap(?:ping)? |snap(?:ping)? |whistl(?:e|ing) |clap |claps |snaps )?(?:triggers?|claps?|snaps?|whistl(?:e|ing)|clapping|snapping)\b/i.test(bare);
  if (off) { const k = kindOf(bare), n = count(bare); return { do: 'remove', sound: k === 'whistle' ? 'whistle' : k === 'snap' ? 'snap2' : k === 'clap' ? (n === 3 ? 'clap3' : n === 2 ? 'clap2' : null) : null }; }
  if (/\?\s*$/.test(t) || /^(?:what|why|how|does|do|did|is|are|can|could|should|will|would|who|where)\b/i.test(t)) return null;
  // Only a sentence that begins with “when” (or ends with it) is read that way: “clap twice” in the middle of one is about something else.
  const m = /^(?:when|if|every|each|any ?time|once|as soon|after|on |at |with |you hear|there)/i.test(bare) ? whenSound.exec(bare) : null, a = m ? null : soundAfter.exec(bare), means = m || a ? null : soundMeans.exec(bare), s = means && (means[1] || means[3]) ? means : null;
  const sound = m?.[1] ?? a?.[2] ?? s?.[2], task = (m?.[2] ?? a?.[1] ?? s?.[4] ?? '').replace(/^[,:\s]+|[,\s]+$/g, '').replace(/^(?:then|please|to) /i, '').trim();
  if (!sound) return null;
  if (task && isYes(task)) return { do: 'refuse', why: 'A sound can’t say yes for you. Give it a task of its own, such as “pause the music”.' };
  if (!task || task.split(/\s+/).length < 2 && !/^(?:mute|unmute|pause|play|lock|sleep|stop|next|skip|screenshot)$/i.test(task)) return null;
  if (/^(?:nothing|it|that|this|he|she|they|the (?:app|bar|music|light|lights|screen|computer|mac|tv) (?:doesn|does not|didn|did not|won|will not|isn|is not|keeps?|just|still|never|goes|went|turned|turns|started|starts|stopped|stops))\b/i.test(task) || /\b(?:doesn(?:'|’)?t|didn(?:'|’)?t|won(?:'|’)?t|isn(?:'|’)?t) (?:work|happen|react|respond|do anything|hear)/i.test(task)) return null;
  const kind = kindOf(sound)!, n = count(sound);
  if (kind === 'knock') return { do: 'refuse', why: 'A knock sounds too much like a door or a desk, so I don’t start anything on one. I can listen for two claps, three claps, two finger snaps or a whistle.' };
  if (kind === 'whistle') return n && n > 1 ? { do: 'refuse', why: 'I can listen for one whistle, two claps, three claps or two finger snaps.' } : { do: 'add', sound: 'whistle', task, assumed: false };
  if (n === 1) return { do: 'refuse', why: `One ${kind} happens by accident too often: a door, a key, a cup. Say it with two, such as “when I ${kind} twice, ${task}”.` };
  if (n === 9 || (n === 3 && kind === 'snap')) return { do: 'refuse', why: 'I can listen for two claps, three claps, two finger snaps or a whistle.' };
  return { do: 'add', sound: `${kind}${n ?? 2}` as Pattern, task, assumed: n === null };
}

/** Adds or replaces: one task for each sound. */
export function withTrigger(list: Trigger[], t: Trigger): { list: Trigger[]; replaced: Trigger | null; full: boolean } {
  const replaced = list.find((x) => x.sound === t.sound) ?? null, rest = list.filter((x) => x.sound !== t.sound);
  if (rest.length >= most) return { list, replaced: null, full: true };
  return { list: [...rest, t], replaced, full: false };
}

/** Said the first time ever. */
export const firstTime = 'I listen for these sounds only while my microphone is on, and only on this computer. A sound never counts as a yes: what sends, pays, deletes or changes a setting still asks you first.';
/** What he says back, with only what is true. */
export function confirmation(a: { sound: Pattern; task: string; assumed: boolean }, o: { micOn: boolean; first: boolean; replaced: string | null }): string {
  return `**When I hear ${soundNames[a.sound]}, I’ll do this:** ${a.task}${/[.!?]$/.test(a.task) ? '' : '.'}${a.assumed ? ' I took that as two, because one alone happens by accident.' : ''}${o.replaced ? ` Before, that sound did this: ${o.replaced}.` : ''}${o.micOn ? '' : ' My microphone is off now, so turn it on for this to work.'}${o.first ? `\n${firstTime}` : ''}`;
}

/** The settings a task started by a sound runs under: nothing goes out by itself, and every kind of step that can ask does ask. */
export function careful<T extends { auto: boolean; autoSend: boolean; askFor: Record<string, boolean> }>(s: T): T {
  return { ...s, auto: false, autoSend: false, askFor: Object.fromEntries(Object.keys(s.askFor).map((k) => [k, true])) };
}
