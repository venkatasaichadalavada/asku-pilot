import { Notification, net, powerMonitor } from 'electron';
import { randomUUID } from 'node:crypto';
import { against, siteName } from '../core/orders.ts';
import { addressIn, begun, endsWatch, isHere, maxWatches, named, reachedSays, reads, shown, stoppedSays, stopTime, timeOf, watchRequest, type Watch, type Watching } from '../core/watch.ts';
import { isBlockedApp } from '../core/safety.ts';
import type { Snapshot } from '../core/types.ts';
import { readPage, type Page } from './reader.ts';
import type { Store } from './store.ts';

/** What the watcher needs from the rest of the app. */
interface Around {
  /** The app in front, with its controls. */ front(): Promise<Snapshot>;
  /** Does it as an ordinary task, with the card that says so first. Gives back the answer, or null when it did not run. */ run(task: string, title: string, first: boolean): Promise<string | null>;
  /** False while Asku or the person is in the middle of something in the bar. */ free(): boolean;
  say(text: string): void; changed(): void;
}

/** Goes back to pages and tasks until what the person waits for is there, or their time is over (src/core/watch.ts). */
export class Watcher {
  private readonly store: Store; private readonly around: Around;
  /** Only the checks set this, to read from a server on this computer. */
  local = false;
  private busy = false;
  /** Said as soon as the bar is free. */
  private toSay: string[] = [];
  private newest = { id: '', at: 0 };
  onNews: () => void = () => {};
  constructor(store: Store, around: Around) { this.store = store; this.around = around; }

  get list(): Watching[] { return this.store.settings.watches; }
  private save(watches: Watching[]): void { this.store.set({ watches }); this.around.changed(); }
  private put(id: string, change: Partial<Watching>): void { if (this.list.some((w) => w.id === id)) this.save(this.list.map((w) => (w.id === id ? { ...w, ...change } : w))); }
  end(id: string): void { this.save(this.list.filter((w) => w.id !== id)); }

  /** "Stop checking" and "stop at 6:30", said while something runs. True when it was meant for this. */
  heard(words: string): boolean {
    const all = this.list; if (!all.length) return false;
    const which = endsWatch(words), at = stopTime(words, new Date());
    // "Cancel that" is about the last thing that was said. Later it means something else.
    const recent = Date.now() - this.newest.at < 120_000 && all.some((w) => w.id === this.newest.id); if (!which && !at) return false;
    if (which === 'last' && !recent) return false;
    if (at) { const w = all.at(-1)!; this.put(w.id, { stopAt: at, day: false }); this.around.say(`**I’ll stop at ${timeOf(at)}.**`); return true; }
    const out = which === 'last' ? all.filter((w) => w.id === this.newest.id) : all, value = out.length === 1 ? shown(out[0]!, out[0]!.value) : '';
    this.save(all.filter((w) => !out.includes(w)));
    this.around.say(out.length === 1 ? `**I stopped checking.**${value && out[0]!.kind !== 'task' ? ` The last I saw was ${value}.` : ''}` : `**I stopped checking all ${out.length}.**`); return true;
  }
  read(words: string): Watch | null { return watchRequest(words, new Date()); }

  /** Starts one: looks for the first time and says what is there now. Null when it was stopped meanwhile. */
  async begin(w: Watch, last: string, stopped: () => boolean): Promise<string | null> {
    if (this.list.length >= maxWatches) return `**I already check ${maxWatches} things.** Say “stop checking”, or stop one in Settings, under Automations.`;
    if (w.kind === 'task' && w.what === 'this') { if (!last) return '**What should I keep doing?** Say it whole, like “keep checking my inbox until 5 PM”.'; w = { ...w, what: last }; }
    const s = this.store.settings, now = () => Date.now(), one: Watching = { ...w, id: randomUUID(), url: '', title: '', value: '', checked: 0, next: 0, fails: 0 };
    if (w.kind !== 'task') {
      const shot = await this.around.front().catch(() => null); if (stopped()) return null;
      const url = shot && !isBlockedApp(shot.app, s.blockedApps) && isHere(w.what, shot.window) ? addressIn(shot, this.local) : null;
      const rule = url && against(s.instructions, siteName(url)); if (rule) return `**I left that alone.** Your instructions say “${rule}”. You can change that in Settings, under Instructions.`;
      if (url) {
        if (!one.of && one.kind === 'number' && /(?:^|\.)youtube\.com$/.test(new URL(url).hostname)) { one.of = 'views'; one.said += ' views'; one.until += ' views'; }
        const p = await this.look(url, one); if (stopped()) return null;
        if (p.problem === 'offline') return '**I can’t reach that page right now.** Check the internet connection and ask me again.';
        const r = p.problem ? null : reads(p.text, { ...one, title: p.title });
        if (r?.reached) return one.kind === 'number' ? `**It is there already.** ${one.of === 'price' ? `The price is ${r.value}` : `It has ${shown(one, r.value)}`}.` : `**It is there already.** The page says “${r.value.toLowerCase()}”.`;
        if (r) {
          Object.assign(one, { url, title: p.title.replace(/\s+/g, ' ').slice(0, 200), value: r.value, checked: now(), next: now() + one.everyMinutes * 60_000 });
          this.save([...this.list.filter((x) => x.url !== url || x.until !== one.until), one]); this.newest = { id: one.id, at: now() };
          return begun(one, one.value, now());
        }
        one.title = p.title || shot!.window.slice(0, 200); one.what = `${one.what} (${url})`;
      }
      // It takes a sign-in or an app, so it is looked at on the screen, which is slower and in the way.
      one.everyMinutes = Math.max(5, one.everyMinutes);
    }
    this.save([...this.list, { ...one, next: now() + 3000 }]); this.newest = { id: one.id, at: now() };
    return w.kind === 'task' ? begun(one, '', now()) : `${begun(one, '', now())} I can’t read this one in the background, so I look at it on the screen while you don’t use the computer.`;
  }
  private look(url: string, w: Watching): Promise<Page> { return readPage(url, (p) => { const r = reads(p.text, { ...w, title: w.title || p.title }); return w.kind === 'number' || (w.kind === 'change' && !!w.of) ? !!r : w.kind === 'text' && !!r?.reached; }, { local: this.local }); }

  /** Called every few seconds. What was missed while the computer slept is looked at once, not once for every time. */
  async tick(locked = false): Promise<void> {
    if (this.toSay.length && this.around.free()) this.around.say(this.toSay.splice(0).join('\n'));
    if (this.busy || !this.store.settings.ready) return; this.busy = true;
    try {
      for (const { id } of this.list) {
        const w = this.list.find((x) => x.id === id), now = Date.now(); if (!w) continue;
        if (now >= w.stopAt) { this.end(id); this.news(w, stoppedSays(w)); continue; }
        if (now < w.next) continue;
        if (w.url) await this.check(w); else if (!locked) await this.work(w);
      }
    } finally { this.busy = false; }
  }
  private async check(w: Watching): Promise<void> {
    if (!this.local && !net.isOnline()) return;   // no internet is not the site's fault
    const p = await this.look(w.url, w), r = p.problem ? null : reads(p.text, w), now = Date.now(); if (!this.list.some((x) => x.id === w.id)) return;
    if (!r) {
      const fails = w.fails + 1;
      if (fails >= 3) { this.end(w.id); return this.news(w, `**I stopped checking “${named(w).slice(0, 60)}”.** ${p.problem === 'refused' ? 'The site turned me away' : p.problem === 'offline' ? 'I could not reach the site' : p.problem === 'signin' ? 'The site asked for a sign-in' : 'I could not find it on the page'} three times.${shown(w, w.value) ? ` The last I saw was ${shown(w, w.value)}.` : ''}`); }
      return this.put(w.id, { fails, next: now + w.everyMinutes * 60_000 * 2 ** fails });
    }
    if (r.reached && !w.again) { this.end(w.id); return this.news(w, reachedSays(w, r, w.value)); }
    if (r.reached) this.news(w, reachedSays(w, r, w.value));
    this.put(w.id, { value: r.value, checked: now, fails: 0, next: now + w.everyMinutes * 60_000 });
  }
  /** One that needs the screen: when nobody uses the computer, or right away when they have only just asked. */
  private async work(w: Watching): Promise<void> {
    if (!this.around.free() || (w.checked && powerMonitor.getSystemIdleTime() < 20)) return;
    // Marked first, so a crash in the middle cannot run it twice.
    this.put(w.id, { checked: Date.now(), next: Date.now() + w.everyMinutes * 60_000 });
    const known = w.kind === 'change' ? w.value ? ` The last time it was “${w.value}”.` : ' This is the first look, so only read what is there now.' : '';
    const task = !w.until ? w.what : `${w.kind === 'task' ? w.what : `Look at ${w.what}`}. Find out whether this is so now: ${w.until}.${known} Only look: don’t play, buy, send or change anything. Begin your answer with “Yes” if it is so and “Not yet” if it is not, then the value you see, in one short line.`;
    const said = await this.around.run(task, w.kind === 'task' ? w.what : `Checking whether ${w.until}`, !w.checked); if (!said || !this.list.some((x) => x.id === w.id)) return;
    const line = said.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
    if (w.until && /^\W*yes\b/i.test(line)) { if (w.again) this.put(w.id, { value: line.slice(0, 100) }); else this.end(w.id); return this.news(w, `**It is time: ${w.until}.** ${line.replace(/^\W*yes[\s.,:;!-]*/i, '').slice(0, 160)}`.trim()); }
    this.put(w.id, { value: line.replace(/^\W*not yet[\s.,:;!-]*/i, '').slice(0, 100) });
  }
  /** On the screen as a notification at once, and in the bar as soon as it is free. */
  private news(w: Watching, text: string): void {
    this.notify(w.title || 'Asku Pilot', text.replace(/\*\*/g, '')); this.onNews();
    if (this.around.free()) this.around.say(text); else this.toSay.push(text);
  }
  notify = (title: string, body: string): void => { if (!Notification.isSupported()) return; const n = new Notification({ title, body, silent: false }); n.on('click', () => this.onNews()); n.show(); };
}
