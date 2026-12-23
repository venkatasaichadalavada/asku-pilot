import type { Mood } from './shared.ts';

/**
 * Asku with his whole body, alive: he breathes, blinks, looks around and turns, waves when he appears, leans in while he
 * listens, holds his chin while he thinks and cheers when it is done. One figure lives on while the page around it is redrawn.
 */
type Pose = 'rest' | 'tilt' | 'chin' | 'wave' | 'cheer';
type Eyes = 'open' | 'big' | 'side' | 'arc' | 'closed';
type Mouth = 'smile' | 'o_small' | 'frown' | 'open' | 'laugh';
type Face = [pose: Pose, eyes: Eyes, mouth: Mouth];

const calm: Record<Mood, Face> = {
  idle: ['rest', 'open', 'smile'], hear: ['tilt', 'open', 'smile'], work: ['chin', 'side', 'smile'], ask: ['tilt', 'big', 'o_small'], yay: ['rest', 'arc', 'smile'],
  wait: ['rest', 'closed', 'smile'], sad: ['rest', 'open', 'frown'], wave: ['wave', 'arc', 'open'], fly: ['cheer', 'arc', 'laugh'],
};
const all: Face[] = [...Object.values(calm), ['rest', 'big', 'smile'], ['rest', 'side', 'smile'], ['tilt', 'arc', 'smile'], ['tilt', 'closed', 'smile'], ['chin', 'open', 'smile'], ['chin', 'closed', 'smile']];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const kept: HTMLImageElement[] = [];
const url = (n: string) => `asku/${n}.webp`, between = (a: number, b: number) => a + Math.random() * (b - a);

export class Life {
  readonly el = document.createElement('span');
  private turn = document.createElement('span'); private face: Face = ['rest', 'open', 'smile']; private mood: Mood = 'idle';
  private timers = new Set<ReturnType<typeof setTimeout>>(); private last = '';

  constructor() {
    this.el.className = 'asku figure'; this.el.setAttribute('aria-hidden', 'true'); this.turn.className = 'turn'; this.el.append(this.turn);
    // Loaded once, so a new pose never appears in pieces.
    const names = new Set(all.flatMap(([p, e, m]) => [p, `${p}_coat`, `${p}_cap`, `${p}_eyes_${e}`, `${p}_mouth_${m}`]));
    for (const n of names) { const i = new Image(); i.src = url(n); kept.push(i); }
    this.show(this.face); this.be('idle', true);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.rest(); else this.greet(); });
    this.greet();
  }
  /** A new mood, for example from listening to working. The same one again changes nothing. */
  be(mood: Mood, force = false): void {
    if (mood === this.mood && !force) return;
    const from = this.mood; this.mood = mood; this.rest();
    if (mood === 'yay' && from !== 'yay' && !still) { this.show(calm.fly); this.hop(); this.later(420, () => this.hop()); this.later(1500, () => { this.show(calm.yay); this.next(); }); return; }
    this.show(calm[mood]); this.aim(mood === 'work' ? -9 : mood === 'hear' ? 5 : 0, mood === 'sad' ? 3 : 0); this.next();
  }
  /** He nods along while someone talks to him. */
  nod(): void { if (!still && this.mood === 'hear' && !this.el.classList.contains('nods')) this.play('nods', 520); }
  private greet(): void { if (still) return; this.rest(); this.show(calm.wave); this.play('waves', 1300); this.later(1500, () => { this.show(calm[this.mood]); this.next(); }); }

  private later(ms: number, f: () => void): void { const t = setTimeout(() => { this.timers.delete(t); f(); }, ms); this.timers.add(t); }
  private rest(): void { for (const t of this.timers) clearTimeout(t); this.timers.clear(); this.aim(0); this.el.classList.remove('nods', 'waves', 'hops'); }
  private play(name: string, ms: number): void { this.el.classList.add(name); this.later(ms, () => this.el.classList.remove(name)); }
  private hop(): void { this.el.classList.remove('hops'); void this.el.offsetWidth; this.play('hops', 400); }
  /** Turns his whole body to one side, with his eyes a little ahead of it. */
  private aim(degrees: number, bow = 0): void {
    this.turn.style.transform = `perspective(260px) rotateY(${degrees}deg) rotateX(${-bow}deg) rotate(${degrees * 0.14}deg) translateX(${degrees * 0.12}px)`;
    this.turn.style.setProperty('--look', `${degrees * 0.075}%`);
  }
  private show(f: Face): void {
    const same = f[0] === this.face[0] && this.turn.childElementCount; this.face = f;
    const [p, e, m] = f, now = this.turn.lastElementChild;
    if (same && now) { (now.querySelector('.eyes') as HTMLImageElement).src = url(`${p}_eyes_${e}`); (now.querySelector('.mouth') as HTMLImageElement).src = url(`${p}_mouth_${m}`); return; }
    const body = document.createElement('span'); body.className = 'pose';
    for (const [n, c] of [[p, ''], [`${p}_coat`, 'coat'], [`${p}_cap`, ''], [`${p}_mouth_${m}`, 'mouth'], [`${p}_eyes_${e}`, 'eyes']]) { const i = new Image(); i.src = url(n!); i.className = c!; i.alt = ''; i.draggable = false; body.append(i); }
    const old = [...this.turn.children]; this.turn.append(body);
    if (old.length && !still) { body.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' }).finished.then(() => old.forEach((o) => o.remove()), () => old.forEach((o) => o.remove())); }
    else old.forEach((o) => o.remove());
  }
  private blink(then?: () => void): void { const f = this.face; if (f[1] === 'arc' || f[1] === 'closed') return then?.(); this.show([f[0], 'closed', f[2]]); this.later(110, () => { this.show(f); then?.(); }); }

  /** One small thing at a time, with a pause in between, and never the same twice in a row. */
  private next(): void {
    this.later(still ? between(3000, 6000) : between(1100, 2700), () => {
      const acts: Record<string, () => number> = { blink: () => { this.blink(); return 200; } };
      if (!still) {
        if (this.mood === 'idle' || this.mood === 'yay') {
          acts.look = acts.look2 = () => { const side = Math.random() < 0.5 ? -1 : 1, hold = between(1100, 2200); this.show(['rest', 'open', 'smile']); this.aim(side * between(14, 22)); if (Math.random() < 0.35) { this.later(hold, () => this.aim(-side * 16)); this.later(hold * 2, () => this.aim(0)); return hold * 2 + 500; } this.later(hold, () => this.aim(0)); return hold + 500; };
          acts.smile = () => { this.show(['rest', 'arc', 'smile']); this.later(900, () => this.show(calm[this.mood])); return 1000; };
          acts.wonder = () => { this.show(['tilt', 'open', 'smile']); this.later(1700, () => this.show(calm[this.mood])); return 1900; };
          acts.hop = () => { this.hop(); return 500; };
        } else if (this.mood === 'work') {
          acts.think = () => { this.show(['chin', 'open', 'smile']); this.aim(9); this.later(1500, () => { this.show(calm.work); this.aim(-9); }); return 1700; };
          acts.read = () => { this.show(['rest', 'side', 'smile']); this.aim(-15); this.later(700, () => this.aim(12)); this.later(1500, () => { this.show(calm.work); this.aim(-9); }); return 1800; };
        } else if (this.mood === 'hear') {
          acts.nod = () => { this.nod(); return 600; }; acts.lean = () => { this.aim(-7); this.later(1600, () => this.aim(5)); return 1800; };
        } else if (this.mood === 'ask') acts.look = () => { this.aim(-10); this.later(900, () => this.aim(10)); this.later(1800, () => this.aim(0)); return 2100; };
      }
      const names = Object.keys(acts).filter((n) => n !== this.last || n === 'blink'), pick = names[Math.floor(Math.random() * names.length)]!; this.last = pick;
      this.later(acts[pick]!(), () => this.next());
    });
  }
}
