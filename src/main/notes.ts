import { englishOf } from '../core/state.ts';
import { app } from 'electron';
import { existsSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Transcript, about, askPrompt, askSystem, callOver, fileName, firstTime, found, groups, joinPrompt, lines, longest, markdown, merge, notesAsk, notesSystem, piecePrompt, pieces, readResult, room, said, spokenStop, titleFrom, written, type Heard, type Result } from '../core/notes.ts';
import { inCall } from '../core/speech.ts';
import type { Reply } from '../core/types.ts';
import { HelperProblem, type Helper } from './helper.ts';
import type { Store } from './store.ts';
import { isMac } from './windows.ts';

/** The model that writes the summary: the person's own, with a key or on this computer. */
export interface Writer { ask(system: string, text: string, max: number): Promise<Reply>; small: boolean; /** "a model on this computer" or the provider's name. */ by: string; model: string }
/** What the notes need from the rest of the app. */
export interface NotesHost {
  writer(): Promise<Writer | null>;
  front(): Promise<{ app: string; window: string; pid?: number }>;
  wonder(question: string, choices: string[]): Promise<string>;
  tell(reply: string): void;
  working(status: string): void;
  problem(title: string, text: string, page: string): void;
  /** The bar shows that he listens, with the time. */
  changed(): void;
  busy(): boolean;
  hints(): string[];
  used(task: string, reply: string, ms: number, model: string, input: number, output: number): void;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Notes of a call or of anything playing (src/core/notes.ts). The helper listens to the computer's sound and the
 * microphone and sends text; this collects it, answers questions from it, and at the end writes the summary and the file.
 */
export class NoteTaker {
  /** When he began to listen, or 0. The bar shows a counter from it. */
  since = 0;
  private transcript = new Transcript(0);
  private timer: NodeJS.Timeout | null = null;
  private place = { app: '', window: '', pid: 0, id: 0 };
  private starting = false; private ending = false; private dropped = false;
  /** Notes of the pieces already read by a small model, and how many lines they cover. */
  private parts: Result[] = []; private read = 0; private rolling = false;
  private used = { input: 0, output: 0, model: '' };
  /** The file last written, so "don't keep it" still works a moment later. */
  private kept: { file: string; at: number } | null = null;
  private readonly helper: Helper; private readonly store: Store; private readonly host: NotesHost;

  constructor(helper: Helper, store: Store, host: NotesHost) {
    this.helper = helper; this.store = store; this.host = host;
    helper.on('notes', (e: Heard) => { if (this.since) this.transcript.add(e); });
    helper.on('notes_ended', (e: { why?: string }) => { if (this.since) void this.stop(true, e.why === 'person' ? 'You ended it from the menu bar. ' : e.why === 'time' ? 'Three hours are the longest I listen in one go. ' : 'The sound of this computer stopped coming in. '); });
    helper.on('restarted', () => { if (this.since) void this.stop(true, 'The part of me that listens stopped, so the notes end here. '); });
  }

  /** True when the words were about notes and are dealt with. `spoken` words count for less: a meeting is full of them. */
  hears(text: string, spoken: boolean, named: boolean): boolean {
    const fresh = !!this.kept && Date.now() - this.kept.at < 180_000, a = notesAsk(text, this.since > 0 || this.ending || fresh);
    if (!a) return false;
    const loose = spoken && !named;
    if (a.do === 'stop') { if (!this.since || (loose && !spokenStop(text))) return false; void this.stop(true); return true; }
    if (a.do === 'drop') {
      if (loose && !/\b(?:notes|transcript)\b/i.test(text)) return false;
      if (this.since) void this.stop(false); else if (this.ending) this.dropped = true; else void this.forget();
      return true;
    }
    if (this.host.busy()) return false;
    if (a.do === 'ask') { if (!this.since) return false; void this.answer(a.question); return true; }
    if (this.since || this.starting) this.host.tell('**I’m already taking notes.** Say “stop taking notes” when it is over.'); else void this.start();
    return true;
  }
  /** Spoken words that are for the notes, while everything else said in the meeting is left alone. */
  meant(said: string): boolean { const a = notesAsk(said, true); return !!a && (a.do === 'ask' || (a.do === 'stop' && spokenStop(said)) || (a.do === 'drop' && /\b(?:notes|transcript)\b/i.test(said))); }

  private async start(): Promise<void> {
    if (!isMac) return this.host.tell('**Taking notes of a call works on a Mac for now.** On Windows I can’t hear what the computer plays yet.');
    this.starting = true;
    try {
      const s = this.store.settings, front = await this.host.front().catch(() => ({ app: '', window: '', pid: 0 }));
      if (!s.notesTold) {
        const a = await this.host.wonder(firstTime, ['Start', 'Cancel']);
        if (!/^(?:start|yes|yep|ok|okay|sure|go)\b/i.test(a)) return this.host.tell('Okay. No notes are being taken.');
        this.store.set({ notesTold: true });
      }
      const p = await this.helper.call('permissions').catch(() => null) as Record<string, string> | null;
      if (p && p.screen !== 'granted') return this.host.problem('I can’t hear the call yet', 'To hear what this computer plays, Asku needs Screen Recording. Press the button, then Allow.', 'allow:screen');
      if (p && p.speech !== 'granted') { const q = await this.helper.call('permissions', { request: 'speech' }, 70_000).catch(() => null) as Record<string, string> | null; if (q?.speech !== 'granted') return this.host.problem('I can’t turn speech into text yet', 'Allow the microphone and speech recognition for Asku Pilot in System Settings.', 'Voice'); }
      const call = inCall(front.app, front.window);
      const r = isMac ? await this.helper.call<{ mic?: boolean; window?: number }>('notes_start', { language: englishOf(s.language), hints: this.host.hints(), own: process.pid, pid: call && front.pid ? front.pid : 0 }, 25_000) : {};
      this.since = Date.now(); this.transcript = new Transcript(this.since); this.parts = []; this.read = 0; this.dropped = false; this.used = { input: 0, output: 0, model: '' };
      this.place = { app: front.app, window: front.window, pid: call ? front.pid ?? 0 : 0, id: r.window ?? 0 };
      this.timer = setInterval(() => void this.tick(), 5000);
      this.host.tell(`**Taking notes.** ${r.mic === false ? 'I hear this computer, but not your microphone, so your own words will be missing. ' : ''}Say “stop taking notes” when it is over.`);
      this.host.changed();
    } catch (e) {
      const code = e instanceof HelperProblem ? e.code : '', text = e instanceof Error ? e.message : 'Something went wrong.';
      if (code === 'permission') this.host.problem('I can’t hear the call yet', text, 'allow:screen');
      else if (code === 'permission_speech' || code === 'language') this.host.problem('I can’t turn speech into text yet', text, 'Voice');
      else this.host.tell(code === 'busy' ? '**I’m already taking notes.**' : `**I couldn’t start listening.** ${text}`);
    } finally { this.starting = false; }
  }

  private async tick(): Promise<void> {
    if (!this.since || this.ending) return;
    if (Date.now() - this.since > longest) return this.stop(true, 'Three hours are the longest I listen in one go. ');
    if (this.place.id) {
      const w = await this.helper.call<{ id?: number }>('window', { id: this.place.id }).catch(() => null);
      if (w && !w.id && this.since) {
        const apps = await this.helper.call<{ apps: { pid: number }[] }>('apps').catch(() => null);
        if (callOver({ windowGone: true, appGone: !!apps && !apps.apps.some((x) => x.pid === this.place.pid), quietMs: Date.now() - (this.transcript.lastThem || this.since) })) return this.stop(true, 'The call’s window closed. ');
      }
    }
    void this.roll();
  }
  /** A small model reads a few minutes at a time while the call goes on, so the end does not take long. */
  private async roll(): Promise<void> {
    if (this.rolling || this.host.busy()) return;
    const rest = written(this.transcript.lines.slice(this.read), this.since);
    if (rest.length < room(true) * 1.2) return;
    this.rolling = true;
    try {
      const w = await this.host.writer(); if (!w?.small || !this.since) return;
      const upTo = this.transcript.lines.length, text = pieces(written(this.transcript.lines.slice(this.read, upTo), this.since), room(true) * 2)[0];
      if (!text) return;
      // Whole lines only: as many as the piece holds.
      let n = 0, size = 0; for (const l of this.transcript.lines.slice(this.read, upTo)) { size += l.text.length + 16; if (size > text.length + 40) break; n++; }
      const r = await this.one(w, piecePrompt(text, { n: this.parts.length + 1 }), text);
      if (r && this.since) { this.parts.push(r); this.read += Math.max(1, n); }
    } catch { /* read again at the end */ } finally { this.rolling = false; }
  }
  private async one(w: Writer, prompt: string, transcript: string): Promise<Result | null> {
    const r = await w.ask(notesSystem, prompt, w.small ? 600 : 1500);
    this.used.input += r.usage.input; this.used.output += r.usage.output; this.used.model = w.model;
    return readResult(r.text, transcript);
  }
  /** The whole of it for a model that can take it; piece by piece, and then the pieces together, for one that can't. */
  private async summary(w: Writer, t: Transcript, started: number): Promise<Result | null> {
    const whole = written(t.lines, started), most = room(w.small);
    if (!w.small && whole.length <= most) return this.one(w, piecePrompt(whole), whole);
    let parts = w.small ? [...this.parts] : [];
    const rest = pieces(written(t.lines.slice(w.small ? this.read : 0), started), w.small ? most : most / 2);
    for (const [i, text] of rest.entries()) { this.host.working(`Writing the notes, part ${parts.length + 1} of ${parts.length + rest.length - i}`); const r = await this.one(w, piecePrompt(text, { n: parts.length + 1 }), text).catch(() => null); if (r) parts.push(r); }
    if (!parts.length) return null;
    for (let round = 0; parts.length > 1 && round < 5; round++) {
      this.host.working('Putting the notes together');
      const next: Result[] = [], before = parts.length;
      for (const g of groups(parts.map((p) => `${p.title ? `TITLE: ${p.title}\n` : ''}${lines(p)}`), most)) {
        const of = parts.splice(0, g.length), r = g.length > 1 ? await this.one(w, joinPrompt(g), whole).catch(() => null) : of[0]!;
        next.push(r ?? merge(of));
      }
      if (next.length >= before) { parts = [merge(next)]; break; }   // nothing got shorter
      parts = next;
    }
    return parts.length > 1 ? merge(parts) : parts[0]!;
  }

  private async stop(keep: boolean, why = ''): Promise<void> {
    if (!this.since || this.ending) return;
    this.ending = true; this.dropped = !keep;
    if (this.timer) clearInterval(this.timer); this.timer = null;
    const t = this.transcript, started = this.since, began = Date.now();
    try {
      if (isMac) await this.helper.call('notes_stop', {}, 8000).catch(() => {});
      await sleep(300);   // the last words are on their way
      this.since = 0; this.host.changed();
      if (this.dropped) { t.clear(); return this.host.tell('**I stopped listening. Nothing is kept.**'); }
      if (!t.lines.length) return this.host.tell(`**I stopped listening.** ${why}I heard no words, so there are no notes.`);
      this.host.working('Writing the notes');
      const w = await this.host.writer().catch(() => null);
      const result = w ? await this.summary(w, t, started).catch(() => null) : null;
      if (this.dropped) { t.clear(); return this.end('**Nothing is kept.**'); }
      const title = result?.title || titleFrom(this.place.app, this.place.window), dir = join(app.getPath('documents'), 'Asku Pilot', 'Notes');
      await mkdir(dir, { recursive: true });
      const name = fileName(new Date(started), title, (n) => existsSync(join(dir, n))), file = join(dir, name);
      await writeFile(file, markdown({ title, started: new Date(started), ended: new Date(began), result, lines: t.lines, by: result && w ? w.by : undefined }), { mode: 0o600 });
      this.kept = { file, at: Date.now() };
      const reply = `${why ? `${why.trim()}\n` : ''}${said(result, Math.max(1, Math.round((began - started) / 60_000)), `Saved in Documents, Asku Pilot, Notes as “${name}”.`)}${w ? '' : ' There is no model to write a summary with.'}`;
      if (this.used.input) this.host.used('Notes of a call', result?.summary ?? '', Date.now() - began, this.used.model, this.used.input, this.used.output);
      await this.end(reply);
    } catch (e) { await this.end(`**I couldn’t save the notes.** ${e instanceof Error ? e.message : ''}`); } finally { this.ending = false; this.since = 0; this.parts = []; this.read = 0; this.host.changed(); }
  }
  /** Said once nothing else is on the bar, so it never wipes out a task that is running. */
  private async end(reply: string): Promise<void> { for (let i = 0; i < 300 && this.host.busy(); i++) await sleep(1000); this.host.tell(reply); }
  private async forget(): Promise<void> {
    const k = this.kept; this.kept = null; if (!k) return;
    await rm(k.file, { force: true }).catch(() => {});
    this.host.tell(existsSync(k.file) ? '**I couldn’t delete the notes.** The file is in Documents, Asku Pilot, Notes.' : '**The notes are deleted. Nothing is kept.**');
  }

  private async answer(question: string): Promise<void> {
    const all = this.transcript.all(), started = this.since;
    if (!all.length) return this.host.tell('Nothing has been said yet.');
    const plainly = () => { const f = found(all, question, started); return f ? `**From the notes so far:**\n${f}` : 'That has not come up yet.'; };
    const w = await this.host.writer().catch(() => null);
    if (!w) return this.host.tell(plainly());
    this.host.working('Reading the notes so far');
    try {
      const r = await w.ask(askSystem, askPrompt(question, about(all, question, started, w.small ? 2400 : 60_000)), w.small ? 200 : 400);
      this.used.input += r.usage.input; this.used.output += r.usage.output; this.used.model = w.model;
      this.host.tell(r.text.trim() || plainly());
    } catch { this.host.tell(plainly()); }
  }
  /** The app is closing: he stops listening, and what was heard so far is saved without a summary. */
  async quit(): Promise<void> {
    if (!this.since) return;
    const t = this.transcript, started = this.since; this.since = 0; if (this.timer) clearInterval(this.timer);
    if (!t.lines.length) return;
    try { const dir = join(app.getPath('documents'), 'Asku Pilot', 'Notes'); await mkdir(dir, { recursive: true }); await writeFile(join(dir, fileName(new Date(started), titleFrom(this.place.app, this.place.window), (n) => existsSync(join(dir, n)))), markdown({ title: titleFrom(this.place.app, this.place.window), started: new Date(started), ended: new Date(), result: null, lines: t.lines }), { mode: 0o600 }); } catch { /* the app is closing */ }
  }
}
