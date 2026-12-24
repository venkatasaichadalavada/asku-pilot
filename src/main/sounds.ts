import { randomUUID } from 'node:crypto';
import { Ear, clear, confirmation, fires, soundNames, triggerAsk, tryLine, withTrigger, type Sound, type SoundKind } from '../core/triggers.ts';
import type { Helper } from './helper.ts';
import type { Store } from './store.ts';
import { isMac } from './windows.ts';

export interface SoundsHost {
  micOn(): boolean;
  /** Nothing is running and no card waits for an answer. A sound never answers a card. */
  free(): boolean;
  /** Starts the task the way spoken words would. */
  run(task: string): void;
  tell(reply: string): void;
  show(): void;
  changed(): void;
}

/**
 * Sound triggers (src/core/triggers.ts). The helper reports single claps, snaps and whistles from the microphone that is
 * already open; this puts them into patterns, starts the task of the one that fits, and tells the Try area what was heard.
 */
export class Sounds {
  private readonly ear = new Ear();
  private timer: NodeJS.Timeout | null = null;
  private watching = false;
  /** The Try area of Settings is open until then, and hears through this. */
  private trying = 0; private say: (line: string) => void = () => {};
  private readonly helper: Helper; private readonly store: Store; private readonly host: SoundsHost;

  constructor(helper: Helper, store: Store, host: SoundsHost) {
    this.helper = helper; this.store = store; this.host = host;
    helper.on('sound', (e: Sound) => this.sound(e));
    helper.on('restarted', () => { this.watching = false; this.refresh(); });
  }
  private get dry(): boolean { return Date.now() < this.trying; }

  /** The helper looks for sounds only while there is something to do with them and the microphone is on. */
  refresh(): void {
    const want = isMac && this.host.micOn() && (this.dry || this.store.settings.triggers.some((t) => t.on));
    if (want === this.watching) return;
    this.watching = want;
    if (isMac) void this.helper.call('sound_watch', { on: want }).catch(() => { this.watching = !want; });
  }
  /** Settings opened or left its Try area. It asks again every few seconds while it is open, so a closed window ends it. */
  try(on: boolean, say: (line: string) => void): { mac: boolean; mic: boolean } {
    this.trying = on ? Date.now() + 45_000 : 0; this.say = on ? say : () => {};
    this.refresh(); if (on) setTimeout(() => this.refresh(), 46_000);
    return { mac: isMac, mic: this.host.micOn() };
  }

  private sound(e: Sound): void {
    if (!this.host.micOn() || !['clap', 'snap', 'knock', 'whistle'].includes(e.kind)) return;
    this.ear.hear({ kind: e.kind as SoundKind, at: Number(e.at) || Date.now(), strength: Number(e.strength) || 0, playing: !!e.playing });
    if (this.dry) this.say(e.kind === 'whistle' ? 'A whistle…' : `A ${e.kind}…`);
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.settle(), clear.after + 80);
  }
  private settle(): void {
    this.timer = null;
    const g = this.ear.settle(Date.now());
    if (!g) { if (this.ear.waiting) this.timer = setTimeout(() => this.settle(), 200); return; }
    const list = this.store.settings.triggers, dry = this.dry;
    if (dry) this.say(tryLine(g, list, true, true));
    const t = fires(g, list);
    // While the person is trying sounds out, nothing runs. And a sound never lands on a card or in a running task.
    if (!t || dry || !this.host.free()) return;
    this.ear.fired(Date.now());
    this.host.run(t.task);
  }

  /** True when the words were about sound triggers and are dealt with. */
  hears(text: string): boolean {
    const a = triggerAsk(text); if (!a) return false;
    const s = this.store.settings;
    if (a.do === 'show') { this.host.show(); return true; }
    if (!isMac) { this.host.tell('**Sound triggers work on a Mac for now.** On Windows I can’t listen for claps yet.'); return true; }
    if (a.do === 'refuse') { this.host.tell(a.why); return true; }
    if (a.do === 'remove') {
      const gone = s.triggers.filter((t) => !a.sound || t.sound === a.sound);
      if (!gone.length) { this.host.tell(s.triggers.length ? 'There is no trigger for that sound.' : 'There are no sound triggers.'); return true; }
      this.store.set({ triggers: s.triggers.filter((t) => !gone.includes(t)) }); this.refresh(); this.host.changed();
      this.host.tell(`**Removed.** I no longer do anything on ${gone.map((t) => soundNames[t.sound]).join(', ')}.`); return true;
    }
    const w = withTrigger(s.triggers, { id: randomUUID(), sound: a.sound, task: a.task, on: true });
    if (w.full) { this.host.tell('That is as many sound triggers as I keep. Remove one in Settings first.'); return true; }
    this.store.set({ triggers: w.list, triggersTold: true }); this.refresh(); this.host.changed();
    this.host.tell(confirmation(a, { micOn: this.host.micOn(), first: !s.triggersTold, replaced: w.replaced?.task ?? null }));
    return true;
  }
}
