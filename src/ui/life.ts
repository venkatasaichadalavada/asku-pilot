import type { Mood } from './shared.ts';

/**
 * Asku with his whole body, alive the way he is in the Rentuku app: he breathes, blinks and turns his head to look around,
 * waves when he appears, holds his chin while he thinks and lifts his arms when it is done. The turns are real pictures of
 * him from each side, two degrees apart. One figure lives on while the page around it is redrawn.
 */
type Pose = 'rest' | 'tilt' | 'chin' | 'wave' | 'cheer';
type Eyes = 'open' | 'big' | 'side' | 'arc' | 'closed';
type Mouth = 'smile' | 'o_small' | 'frown' | 'open' | 'laugh';
type Face = [pose: Pose, eyes: Eyes, mouth: Mouth];

const calm: Record<Mood, Face> = {
  idle: ['rest', 'open', 'smile'], hear: ['rest', 'open', 'smile'], work: ['chin', 'side', 'smile'], ask: ['tilt', 'big', 'o_small'], yay: ['rest', 'arc', 'smile'],
  wait: ['rest', 'closed', 'smile'], sad: ['rest', 'open', 'frown'], wave: ['wave', 'arc', 'open'], fly: ['cheer', 'arc', 'laugh'],
};
const all: Face[] = [...Object.values(calm), ['chin', 'closed', 'smile'], ['chin', 'open', 'smile'], ['tilt', 'closed', 'smile']];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const kept: HTMLImageElement[] = [], furthest = 24, side = 260;
const url = (n: string) => `asku/${n}.webp`, between = (a: number, b: number) => a + Math.random() * (b - a);
const picture = (n: string) => { const i = new Image(); i.src = url(n); return i; };

/** His head from the side. Each angle is put together once: head, coat in the chosen color, eyelids, cap. */
class Head {
  readonly el = document.createElement('canvas');
  private parts = new Map<string, HTMLImageElement>(); private made = new Map<string, HTMLCanvasElement>();
  constructor() {
    this.el.className = 'side-on'; this.el.width = this.el.height = side;
    for (let a = -furthest; a <= furthest; a += 2) if (a) for (const p of ['', '_coat', '_lids', '_cap']) this.parts.set(`${a}${p}`, picture(`turn/${a}${p}`));
  }
  repaint(): void { this.made.clear(); }
  private at(a: number, blink: boolean): HTMLCanvasElement | null {
    const key = `${a}${blink}`, have = this.made.get(key); if (have) return have;
    const get = (p: string) => this.parts.get(`${a}${p}`)!, need = ['', '_coat', '_lids', '_cap'].map(get);
    if (!need.every((i) => i?.complete && i.naturalWidth)) return null;
    const c = document.createElement('canvas'); c.width = c.height = side; const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high';
    x.drawImage(get(''), 0, 0, side, side);
    if (document.body.hasAttribute('data-tinted')) { x.filter = 'url(#coat)'; x.drawImage(get('_coat'), 0, 0, side, side); x.filter = 'none'; }
    if (blink) x.drawImage(get('_lids'), 0, 0, side, side);
    x.drawImage(get('_cap'), 0, 0, side, side);
    this.made.set(key, c); return c;
  }
  /** Draws him at this angle. The nearer picture is solid and the next one fades in over it, so nothing looks see-through. */
  draw(yaw: number, blink: boolean): boolean {
    const x = this.el.getContext('2d')!; x.clearRect(0, 0, side, side);
    const a = Math.min(furthest, Math.abs(yaw)), sign = yaw < 0 ? -1 : 1; if (a < 1) return false;
    const low = Math.max(2, Math.floor(a / 2) * 2), high = Math.min(furthest, low + 2), share = Math.min(1, Math.max(0, (a - low) / 2)), first = this.at(sign * low, blink), second = this.at(sign * high, blink);
    if (!first) return false;
    x.drawImage(first, 0, 0); if (second && share > 0.05) { x.globalAlpha = share * share * (3 - 2 * share); x.drawImage(second, 0, 0); x.globalAlpha = 1; }
    return true;
  }
}

export class Life {
  readonly el = document.createElement('span');
  private poses = document.createElement('span'); private head = new Head(); private face: Face = ['rest', 'open', 'smile']; private mood: Mood = 'idle';
  private timers = new Set<ReturnType<typeof setTimeout>>(); private last = ''; private yaw = 0; private move = 0; private lids = false;

  constructor() {
    this.el.className = 'asku figure'; this.el.setAttribute('aria-hidden', 'true'); this.poses.className = 'poses'; this.el.append(this.poses, this.head.el);
    // Loaded once, so a new pose never appears in pieces.
    for (const n of new Set(all.flatMap(([p, e, m]) => [p, `${p}_coat`, `${p}_cap`, `${p}_eyes_${e}`, `${p}_mouth_${m}`]))) kept.push(picture(n));
    this.show(this.face);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.quiet(); else this.greet(); });
    this.greet();
  }
  /** After the coat got another color. */
  repaint(): void { this.head.repaint(); this.paint(); }
  /** A new mood, for example from listening to working. The same one again changes nothing. */
  be(mood: Mood): void {
    if (mood === this.mood) return;
    this.mood = mood; this.quiet();
    if (mood === 'yay' && !still) { this.look(0, 200); this.show(calm.fly); this.later(1500, () => { this.show(calm.yay); this.next(); }); return; }
    this.settle(); this.next();
  }
  private settle(): void { this.look(0); this.show(calm[this.mood]); }
  private greet(): void { if (still) return this.next(); this.quiet(); this.look(0, 0); this.show(calm.wave); this.later(1700, () => { this.settle(); this.next(); }); }
  private later(ms: number, f: () => void): void { const t = setTimeout(() => { this.timers.delete(t); f(); }, ms); this.timers.add(t); }
  private quiet(): void { for (const t of this.timers) clearTimeout(t); this.timers.clear(); this.lids = false; }

  /** Turns his head to this angle: quick to start, slow to settle. Minus is to the left on the screen. */
  private look(to: number, ms = 1050): void {
    cancelAnimationFrame(this.move); const from = this.yaw, start = performance.now(), long = Math.max(1, ms * Math.min(1, 0.45 + Math.abs(to - from) / 40));
    if (from === to || !ms) { this.yaw = to; return this.paint(); }
    // It starts gently and takes longer to settle than to start, the way a head does.
    const step = (now: number) => { const t = Math.min(1, (now - start) / long), u = 1 - (1 - t) ** 1.5; this.yaw = from + (to - from) * u * u * u * (u * (u * 6 - 15) + 10); this.paint(); if (t < 1) this.move = requestAnimationFrame(step); };
    this.move = requestAnimationFrame(step);
  }
  private paint(): void { this.el.classList.toggle('turned', this.head.draw(this.yaw, this.lids)); }
  private show(f: Face): void {
    const same = f[0] === this.face[0] && this.poses.childElementCount; this.face = f;
    const [p, e, m] = f, now = this.poses.lastElementChild;
    if (same && now) { (now.querySelector('.eyes') as HTMLImageElement).src = url(`${p}_eyes_${e}`); (now.querySelector('.mouth') as HTMLImageElement).src = url(`${p}_mouth_${m}`); return; }
    const body = document.createElement('span'); body.className = 'pose';
    for (const [n, c] of [[p, ''], [`${p}_coat`, 'coat'], [`${p}_mouth_${m}`, 'mouth'], [`${p}_eyes_${e}`, 'eyes'], [`${p}_cap`, 'cap']]) { const i = picture(n!); i.className = c!; i.alt = ''; i.draggable = false; body.append(i); }
    const old = [...this.poses.children]; this.poses.append(body); const clear = () => old.forEach((o) => o.remove());
    if (old.length && !still) body.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-in-out' }).finished.then(clear, clear); else clear();
  }
  private blink(): void {
    const f = this.face;
    if (Math.abs(this.yaw) >= 1) { this.lids = true; this.paint(); this.later(110, () => { this.lids = false; this.paint(); }); return; }
    if (f[1] === 'arc' || f[1] === 'closed') return;
    this.show([f[0], 'closed', f[2]]); this.later(110, () => this.show(f));
  }
  /** Looks to one side, stays there a moment, sometimes looks across to the other side, and comes back. Answers how long that takes. */
  private around(far: number): number {
    const way = Math.random() < 0.5 ? -1 : 1, hold = between(1300, 2400), across = Math.random() < 0.4; this.show(['rest', 'open', 'smile']); this.look(way * between(far * 0.7, far));
    this.later(hold * 0.55, () => this.blink());
    if (across) { this.later(hold, () => this.look(-way * between(far * 0.6, far))); this.later(hold * 1.45, () => this.blink()); }
    const end = across ? hold * 2 : hold; this.later(end, () => this.look(0)); this.later(end + 1000, () => this.show(calm[this.mood])); return end + 1100;
  }
  /** One small thing at a time, with a pause in between. */
  private next(): void {
    this.later(still ? between(3000, 6000) : between(900, 2300), () => {
      const acts: Record<string, () => number> = { blink: () => { this.blink(); return 200; } };
      if (!still) {
        if (this.mood === 'idle' || this.mood === 'yay') { acts.look = acts.look2 = acts.look3 = () => this.around(24); acts.smile = () => { this.show(['rest', 'arc', 'smile']); this.later(1000, () => this.show(calm[this.mood])); return 1100; }; }
        else if (this.mood === 'hear') acts.look = () => this.around(11);
        else if (this.mood === 'work') acts.look = acts.look2 = () => this.around(20);
      }
      const names = Object.keys(acts).filter((n) => n !== this.last || n !== 'smile'), pick = names[Math.floor(Math.random() * names.length)]!; this.last = pick;
      this.later(acts[pick]!(), () => this.next());
    });
  }
}
