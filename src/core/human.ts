import type { ScreenElement, Snapshot, Step } from './types.ts';

/**
 * A site that wants to know whether a person is there: "I'm not a robot", a puzzle, press and hold, a page that only says
 * "Just a moment…". Asku is no person, so he never ticks, solves, drags or types any of it. He says so, waits while the
 * person does it, and carries on where he was once it is gone.
 */
export const handOver = 'This site wants to check that you’re human, and I’m not. Please do the check, and I’ll carry on.';
export const stillThere = '**The check that you’re human is still there after 3 minutes, so I stopped.** Do it when you can, then ask me again.';
/** For the model, once the person has done it. */
export const checkDone = 'that was a check that a person is there, so it was left alone. The person has done it themselves now and it is gone. Go on with the task from the screen as it is now, and do not start over.';

type El = Pick<ScreenElement, 'role' | 'name'> & Partial<Pick<ScreenElement, 'value' | 'id' | 'focused'>>;
export type Seen = Pick<Snapshot, 'window' | 'elements'> & Partial<Pick<Snapshot, 'app' | 'pid'>>;

/** What a control of such a check is called. */
const control = /\b(?:i(?:'|’)?m not a robot|i am not a robot|not a robot|verify (?:that )?you(?:'|’)?(?: a)?re (?:a )?human|verify (?:that )?you are (?:a )?human|verify (?:that )?(?:i am|i(?:'|’)?m) (?:a )?human|i(?:'|’)?m (?:a )?human|i am (?:a )?human|human verification|captcha|press (?:and|&) hold|slide to (?:verify|unlock|complete|continue)|drag the (?:slider|puzzle|piece)|(?:audio|visual|image|puzzle) challenge|security challenge)\b|\bre-?captcha\b|\bh-?captcha\b|\bturnstile\b|\bfuncaptcha\b|\bgeetest\b/i;
/** A puzzle that is open, or the frame of one that blocks the page. The small sign "protected by reCAPTCHA" is neither. */
const frame = /\b(?:recaptcha challenge|hcaptcha challenge|challenge expires|widget containing (?:a )?cloudflare|cloudflare security challenge|human verification challenge|verification challenge|select all (?:images|squares|pictures)|solve (?:the|this) (?:puzzle|captcha|challenge)|(?:pick|click|tap) (?:on )?(?:all|each|every) (?:the )?(?:images?|squares?|pictures?|objects?))\b/i;
/** The title of a page that is nothing but the check. */
const title = /^(?:just a moment|attention required|robot check|are you a robot|robot or human|access to this page has been denied|access denied|pardon our interruption|security check|human verification|verify (?:that )?you are (?:a )?human|verifying (?:that )?you are (?:a )?human|please verify you are (?:a )?human|checking your browser|one more step|bot verification|let(?:'|’)?s confirm you are human|are you human)\b|\bare you a robot\b|\brobot or human\b|\bcaptcha\b|\bunusual traffic\b|\/sorry\/index\b/i;
/** What such a page says, in one short line of it. */
const says = /\b(?:verify(?:ing)? (?:that )?you(?:'|’)?(?: a)?re (?:a )?(?:human|not a (?:ro)?bot)|verify(?:ing)? (?:that )?you are (?:a )?(?:human|not a (?:ro)?bot)|(?:confirm|prove|make sure|ensure) (?:that )?you(?:'|’)?(?: a)?re (?:a )?(?:human|not a (?:ro)?bot|a real person)|(?:confirm|prove|make sure|ensure) (?:that )?you are (?:a )?(?:human|not a (?:ro)?bot|a real person)|are you a (?:robot|human)|robot or human|checking (?:your browser|if the site connection is secure)|needs to review the security of your connection|press (?:and|&) hold|activate and hold the button|unusual traffic from your|(?:enter|type) the characters (?:you see|shown|above|below|in the (?:image|picture))|characters (?:you see|shown) in (?:the|this) (?:image|picture)|complete the (?:security check|captcha|challenge|puzzle)|solve (?:the|this) (?:puzzle|captcha|challenge)|select all (?:images|squares|pictures) (?:with|that|containing)|to continue,? (?:please )?(?:complete|solve) (?:the|this)|this helps us (?:prevent|stop|keep out) (?:bots|automated)|automated (?:access|queries|requests)|slide to (?:verify|complete)|human verification)\b/i;
const done = /^(?:success!?|verified!?|verification (?:successful|complete|completed)|you(?:'|’)?re verified|you are verified|thank you for verifying)\W*$/i;
const ticked = (e: El) => /^(?:1|on|true|checked|yes)$/i.test((e.value ?? '').trim());
const inBrowser = (e: El) => !(e.role === 'tab' || e.role === 'textfield' && /address|search bar|smart search|location|url/i.test(e.name));

/** A control of a check: its box, its button or its frame. */
export const isCheck = (e: Pick<ScreenElement, 'name'> | undefined | null): boolean => !!e && e.name.length < 200 && control.test(e.name);

/**
 * Whether a check that a person is there shows now. `page` is one that stands in the way of everything: a page that is
 * nothing else, or a puzzle that is open. `box` is one that waits inside a page, such as a box to tick under a form.
 * Null when there is none, and when it has been done.
 */
export function checkShowing(shot: Seen): { kind: 'page' | 'box'; what: string } | null {
  const all = shot.elements.filter(inBrowser), short = all.filter((e) => e.name.trim().length > 2 && e.name.length < 180);
  if (short.some((e) => done.test(e.name.trim()))) return null;
  const boxes = all.filter((e) => /^(?:checkbox|button|switch)$/.test(e.role) && isCheck(e) && !/\b(?:privacy|terms|help|learn more|what is|why)\b/i.test(e.name));
  // Ticked by the person: it is theirs, and it is done.
  if (boxes.some((e) => e.role === 'checkbox' && ticked(e))) return null;
  const puzzle = short.find((e) => frame.test(e.name) && (e.name.trim().length < 60 || /group|frame|dialog/.test(e.role))); if (puzzle) return { kind: 'page', what: puzzle.name.trim() };
  const named = title.test(shot.window.trim()), line = short.find((e) => /^(?:text|heading|statictext|label|group|webarea|document|image)$|^$/.test(e.role) && says.test(e.name)) ?? (named ? undefined : short.find((e) => e.role !== 'link' && e.role !== 'tab' && says.test(e.name)));
  // A whole page of it has little else on it. An article about such checks has much more.
  if (named && (line || boxes.length || all.length < 60)) return { kind: 'page', what: (line?.name ?? shot.window).trim() };
  if (line && all.length < 90) return { kind: 'page', what: line.name.trim() };
  const box = boxes.find((e) => e.role === 'checkbox' || /press (?:and|&) hold|slide to|not a robot|human/i.test(e.name));
  if (box) return { kind: 'box', what: box.name.trim() };
  return line && boxes.length ? { kind: 'box', what: line.name.trim() } : null;
}

const touching = /^(?:click|double_click|right_click|drag|type|fill|key)$/;
/**
 * Whether this step would touch a check: it aims at one of its controls, by number, by name or by the place it points
 * at (`under` is what stands there), or a page that is nothing but the check is in front. Looking, waiting, scrolling
 * and opening something else touch nothing.
 */
export function touchesCheck(step: Pick<Step, 'do' | 'id' | 'name' | 'keys'>, shot: Seen, under = ''): boolean {
  if (!touching.test(step.do)) return false;
  const page = checkShowing(shot)?.kind === 'page';
  // Space or Return presses whatever the keyboard is on. Other keys, such as the ones that change tabs, leave it alone.
  if (step.do === 'key') return /^(?:space|enter|return)$/i.test(step.keys ?? '') && (page || shot.elements.some((e) => e.focused && isCheck(e)));
  const aimed = step.id !== undefined ? shot.elements.find((e) => e.id === step.id) : undefined;
  return isCheck(aimed) || !!step.name && control.test(step.name) || !!under && under.length < 200 && control.test(under) || page;
}

export interface Waiting {
  /** One look at the screen, touching nothing. Null when it could not be had. */ look: () => Promise<Seen | null>;
  /** Milliseconds between looks, and how long in all. */ every?: number; limit?: number;
  sleep?: (ms: number) => Promise<void>; now?: () => number; stopped?: () => boolean;
  /** What stands in the way. The check, unless something else of theirs is waited for, such as a sign-in. */ showing?: (shot: Seen) => boolean;
}
/**
 * Waits while the person does the check: a look every two seconds, for up to three minutes, and nothing is touched.
 * `done` once two looks in a row show the same window without it, `still` when the time is up, `stopped` when they said stop.
 */
export async function waitForPerson(first: Seen, w: Waiting): Promise<{ how: 'done' | 'still' | 'stopped'; shot?: Seen }> {
  const every = w.every ?? 2000, limit = w.limit ?? 180_000, now = w.now ?? Date.now, sleep = w.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  let clear = 0;
  for (const until = now() + limit; now() < until;) {
    await sleep(every); if (w.stopped?.()) return { how: 'stopped' };
    const shot = await w.look().catch(() => null);
    // Another app in front says nothing about the page. It counts once the browser is back.
    if (!shot || first.pid !== undefined && shot.pid !== undefined && shot.pid !== first.pid || !shot.elements.length) { clear = 0; continue; }
    if (w.showing ? w.showing(shot) : checkShowing(shot)) { clear = 0; continue; }
    // A page between two others can be empty for a moment, so one clear look is not enough.
    if (++clear >= 2) return { how: 'done', shot };
  }
  return { how: 'still' };
}
