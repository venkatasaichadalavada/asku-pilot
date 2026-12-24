import * as electron from 'electron';
import { app, screen, type BrowserWindow } from 'electron';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Computer } from '../core/agent.ts';
import { boardSays, fileTitle, lessonAsk, lessonRequest, lessonSystem, notePlan, readLesson, type Lesson, type LessonAsk } from '../core/lesson.ts';
import { readyLesson } from '../core/lessons.ts';
import { clock, lines as chapters, moment, player } from '../core/moments.ts';
import { against } from '../core/orders.ts';
import { pageText } from '../core/proof.ts';
import { ProviderProblem } from '../core/providers/index.ts';
import { hiddenApps, isBlockedApp } from '../core/safety.ts';
import { browsers, siteInFront, tubeTitle } from '../core/sites.ts';
import { actionsButton, closeButton, lessButton, merge, moreButton, panelOpen, partAt, pieceRequest, pieces, readLines, readPoints, readSummary, room, said, summaryAsk, summaryRequest, summarySystem, tellSummary, thin, transcriptButton, within, type Line, type SummaryAsk } from '../core/transcript.ts';
import type { LogEntry, LogStep, Provider, ScreenElement, Snapshot } from '../core/types.ts';
import type { Helper } from './helper.ts';
import { isMac, makeBoard } from './windows.ts';

/** What this part needs of the Pilot: his hands, his voice in the bar, and the model the person chose. */
export interface StudyHost {
  helper: Helper; computer(): Computer;
  /** The person said stop. */ stopped(): boolean; /** A task of another kind is going on. */ busy(): boolean;
  work(status: string): void; status(text: string): void;
  /** Shows the answer and writes it in the logbook. */ finish(e: Pick<LogEntry, 'task' | 'reply' | 'steps' | 'outcome' | 'model' | 'input' | 'output'> & { started: number; local: boolean }): void;
  pick(words: string): { provider: string; model: string }; connect(who: { provider: string; model: string }): Promise<Provider>; awake(who: { provider: string; model: string }): boolean;
  /** So that stop ends a wait for the model at once. */ quits(c: AbortController): void;
  blocked(): string[]; instructions(): string;
  /** Goes to a time in the video in front and says so. */ goTo(words: string, seconds: number): Promise<boolean>;
  /** Does another request first, as a part of this one. Gives what was answered, or null when it did not work. */ first(whole: string, part: string): Promise<string | null>;
}
let pace = 1;
/** How long he waits for a page to follow, as a share of the usual. The tests have a page that follows at once. */
export const hurry = (share: number): void => { pace = share; };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms * pace));
interface Got { lines: Line[]; of: number; title: string; /** When there is no transcript: what the page says about the video. */ about: string }

/** "Summarise this video" and "explain it with a drawing": reads the transcript of the video in front, and keeps the whiteboard. */
export class Study {
  private readonly h: StudyHost;
  private board: BrowserWindow | null = null; private loaded: Promise<void> | null = null;
  /** The lesson on the board, or the last one that was. */ private lesson: { it: Lesson; at: number; up: boolean; when: number } | null = null;
  /** The video that was read last, for "go to the part about X". */ private read: { title: string; lines: Line[]; points: Line[]; when: number } | null = null;

  constructor(host: StudyHost) {
    this.h = host;
    // Asked for by name, so a stand-in for Electron that lacks them, as the tests have, still starts.
    const ipcMain = electron.ipcMain as typeof electron.ipcMain | undefined, on = (name: string, f: (...args: any[]) => void) => ipcMain?.on(name, (_e, ...args) => f(...args));
    on('board:ready', () => {}); on('board:step', (at: number) => { if (this.lesson) this.lesson.at = Number(at) || 0; });
    on('board:close', () => this.close()); on('board:save', () => void this.keep('', 'save'));
    host.helper.on('escape', () => { if (this.lesson?.up) this.close(); });
    (app as Partial<typeof app>).on?.('before-quit', () => this.board?.removeAllListeners('close'));
  }
  get showing(): boolean { return !!this.lesson?.up; }

  /** Words said while a lesson is on the board, or shortly after: "next", "go back", "close", "save it", "put it in my notes". True when they were for the board. */
  heard(words: string): boolean {
    const l = this.lesson; if (!l || !l.up && Date.now() - l.when > 600_000) return false;
    const say = boardSays(words); if (!say) return false;
    if (say === 'save' || say === 'notes') { if (this.h.busy()) return false; void this.keep(words, say); return true; }
    // While he works, a bare "stop" or "done" is for the task. Naming the board always closes it.
    if (!l.up || this.h.busy() && say === 'close' && !/\b(?:board|whiteboard|lesson|drawing|explanation)\b/i.test(words)) return false;
    if (say === 'close') this.close(); else this.board?.webContents.send('board:do', say);
    return true;
  }
  /** Whether the words could be his at all. Answered at once, so every other request loses no time here. */
  wants(words: string): boolean { return this.partOf(words) !== null || !!summaryAsk(words) || !!lessonAsk(words, (t) => !!readyLesson(t)); }
  /** A request that is his: a part of the video he read, a summary, or a lesson. False when it is something else. */
  async take(words: string): Promise<boolean> {
    const part = this.partOf(words); if (part !== null && await this.h.goTo(words, Math.max(0, part - 2))) return true;
    const sum = summaryAsk(words); if (sum) return this.summarise(words, sum);
    const ask = lessonAsk(words, (t) => !!readyLesson(t)); if (ask) return this.teach(words, ask);
    return false;
  }
  private partOf(words: string): number | null {
    const r = this.read; if (!r || Date.now() - r.when > 1_800_000) return null;
    const nth = /^(?:(?:go|jump|skip|take me|move)(?: back)? to |play |show me )?(the (?:first|second|third|fourth|fifth|sixth|seventh|eighth|last) (?:key )?point|(?:point|number) (?:\d|one|two|three|four|five|six|seven|eight))\W*$/i.exec(words.trim()), m = nth ? null : moment(words);
    return nth ? partAt(nth[1]!, r.points, r.lines) : m ? partAt(m.what, r.points, r.lines) : null;
  }
  private look(limit = 900): Promise<Snapshot> { return this.h.helper.call<Snapshot>('snapshot', { image: false, limit, excludePids: [process.pid], hideApps: hiddenApps(this.h.blocked()) }); }
  private press(e: ScreenElement): Promise<unknown> { return this.h.helper.call('click', { element: e.id, button: 'left', count: 1, restorePointer: true }); }

  /**
   * Everything that is said in the video in front, without watching it: the transcript panel is opened, read to its
   * end and closed again, and the page is left as it was. Null when no video is in front.
   */
  private async transcript(note: (step: string) => void): Promise<Got | null | string> {
    let shot = await this.look(2500).catch(() => null); if (!shot || !browsers.test(shot.app.trim()) || isBlockedApp(shot.app, this.h.blocked())) return null;
    const tube = siteInFront(shot) === 'youtube', first = player(shot.elements, shot.display), title = tubeTitle(shot.window) || shot.window.replace(/ [-–|] [^-–|]+$/, '').trim();
    if (!first && !(tube && /\bwatch\b|youtu\.be/i.test(shot.elements.find((e) => e.role === 'textfield' && /address|url/i.test(e.name))?.value ?? '')) && !panelOpen(shot.elements)) return null;
    const rule = against(this.h.instructions(), siteInFront(shot) ?? shot.app); if (rule) return `**I left that alone.** Your instructions say “${rule}”. You can change that in Settings, under Instructions.`;
    const name = shot.app, same = (s: Snapshot) => s.app === name && (tubeTitle(s.window) || s.window.replace(/ [-–|] [^-–|]+$/, '').trim()) === title, over = () => this.h.stopped();
    let opened = false, wider = false, all: Line[] = [], about = '';
    try {
      if (!panelOpen(shot.elements) && readLines(shot.elements).lines.length < 12) {
        let b = transcriptButton(shot.elements);
        // The button sits at the end of the description, which is folded.
        if (!b) { const more = moreButton(shot.elements); if (more) { await this.press(more); wider = true; for (let i = 0; i < 6 && !b && !over(); i++) { await sleep(250); shot = await this.look(2500); b = transcriptButton(shot.elements); } } }
        if (!b && !over()) { const menu = actionsButton(shot.elements); if (menu) { await this.press(menu); await sleep(450); const s = await this.look(2500); b = transcriptButton(s.elements); if (!b) await this.h.helper.call('key', { keys: 'esc', pid: shot.pid, own: process.pid }).catch(() => {}); } }
        if (b && !over()) { this.h.status('Opening the transcript'); await this.press(b); opened = true; for (let i = 0; i < 16 && !over(); i++) { await sleep(250); shot = await this.look(2500); if (readLines(shot.elements).lines.length > 2) break; } note('Opened the transcript'); }
      }
      // Read to the end. A page may hand over all of it at once, or only what shows: then the panel is scrolled, and what both reads have is kept once.
      this.h.status('Reading the transcript'); let idle = 0, scrolled = 0;
      for (let i = 0, until = Date.now() + 120_000; i < 900 && idle < 3 && !over() && Date.now() < until; i++) {
        // Chapters in a description have times too. On YouTube only the open panel is the transcript; elsewhere a long list is.
        if (!same(shot)) break; const seen = readLines(shot.elements), r = panelOpen(shot.elements) || !tube && (all.length || seen.lines.length >= 8) ? seen : { lines: [], box: null }, next = merge(all, r.lines); idle = next.length === all.length ? idle + 1 : 0; all = next;
        if (!r.box || r.box[3] > shot.display[3] * 1.5) break;
        const d = shot.display, top = Math.max(r.box[1], d[1] + 80), low = Math.min(r.box[1] + r.box[3], d[1] + d[3] - 40); if (low - top < 40) break;
        await this.h.helper.call('scroll', { x: Math.round(r.box[0] + Math.min(r.box[2], 300) / 2), y: Math.round((top + low) / 2), dx: 0, dy: 9 }); scrolled += 9; await sleep(230); shot = await this.look(2500);
        if (all.length) this.h.status(`Reading the transcript, ${clock(all.at(-1)!.at)}`);
      }
      if (all.length) note(`Read the transcript, ${all.length} lines`);
      else { about = pageText(shot, 7000); const ch = chapters(shot.elements, first?.of ?? 0); if (ch.length) about += `\n\nChapters:\n${ch.map((c) => `${clock(c.at)} ${c.text}`).join('\n')}`; note('Found no transcript, read the description'); }
      // The person's own panel is left open, where it was.
      if (!opened && scrolled && same(shot)) { const r = readLines(shot.elements); if (r.box) await this.h.helper.call('scroll', { x: Math.round(r.box[0] + Math.min(r.box[2], 300) / 2), y: Math.round(Math.max(r.box[1], shot.display[1] + 80) + 60), dx: 0, dy: -scrolled - 20 }).catch(() => {}); }
    } finally {
      // As it was: the panel he opened is closed, the description folded again, and a video that was playing still plays.
      try {
        let s = await this.look(2500);
        if (same(s)) {
          if (opened) { const x = closeButton(s.elements); if (x) { await this.press(x); await sleep(250); s = await this.look(2500); } }
          if (wider) { const less = lessButton(s.elements); if (less) { await this.press(less); await sleep(200); s = await this.look(900); } }
          const now = player(s.elements, s.display); if (first?.playing === true && now?.playing === false && now.button) await this.press(now.button);
        }
      } catch { /* the page is theirs again either way */ }
    }
    return { lines: all, of: first?.of ?? 0, title, about };
  }
  private async model(words: string): Promise<{ who: { provider: string; model: string }; small: boolean; say: (system: string, text: string, max: number) => Promise<string>; used: { input: number; output: number } }> {
    const who = this.h.pick(words), small = who.provider === 'local', used = { input: 0, output: 0 }, quit = new AbortController(); this.h.quits(quit);
    if (small && !this.h.awake(who)) this.h.status('Waking up');
    const provider = await this.h.connect(who);
    return { who, small, used, say: async (system, text, max) => { const r = await provider.complete({ system, tools: [], turns: [{ role: 'user', text }], signal: AbortSignal.any([quit.signal, AbortSignal.timeout(small ? 240_000 : 120_000)]), max }); used.input += r.usage.input; used.output += r.usage.output; return r.text; } };
  }

  private async summarise(words: string, ask: SummaryAsk): Promise<boolean> {
    const started = Date.now(), steps: LogStep[] = []; let mark = started, model = 'no model needed', input = 0, output = 0, local = true; const note = (text: string) => { steps.push({ text, ms: Date.now() - mark }); mark = Date.now(); };
    const end = (reply: string, outcome: LogEntry['outcome'] = 'done'): true => { if (!this.h.stopped()) this.h.finish({ task: words, reply, steps, outcome, model, input, output, started, local }); return true; };
    // "Summarise this" may be about a page. Then it is left to the model, which reads pages.
    if (ask.loose) { const s = await this.look(400).catch(() => null); if (!s || siteInFront(s) !== 'youtube' || !player(s.elements, s.display)) return false; }
    this.h.work(ask.first ? 'Opening the video' : 'Looking at the video');
    if (ask.first) {
      const did = await this.h.first(words, ask.first); if (this.h.stopped()) return true; if (did === null) return end('**I couldn’t open that video.** Open it yourself and say “summarise this video”.', 'failed'); note(did.replace(/\*\*/g, '').slice(0, 80) || 'Opened the video');
      this.h.work('Looking at the video'); for (let i = 0; i < 40 && !this.h.stopped(); i++) { const s = await this.look(600).catch(() => null); if (s && siteInFront(s) === 'youtube' && player(s.elements, s.display)) break; await sleep(300); }
    }
    try {
      const got = await this.transcript(note); if (this.h.stopped()) return true;
      if (typeof got === 'string') return end(got, 'failed');
      if (!got) return end('**I don’t see a video in front.** Open it in your browser and ask me again.', 'failed');
      const from = got.lines.length ? 'transcript' as const : 'description' as const; if (from === 'description' && got.about.length < 80) return end('**This video has no transcript, and its page says too little to go by.**', 'failed');
      const part = from === 'transcript' ? within(got.lines, ask.stretch, got.of) : []; if (from === 'transcript' && !part.length) return end('**Nothing is said in that part of the video.**', 'failed');
      const m = await this.model(words), size = room(m.small), cut = pieces(thin(part, size.most), size.piece); model = m.who.model; local = m.small;
      let text = from === 'transcript' ? said(part) : got.about, kind: 'transcript' | 'description' | 'notes' = from;
      // More than fits at once: each piece is turned into a few notes first, and the summary is made of those.
      if (cut.length > 1) {
        const notes: Line[] = [];
        for (const [i, piece] of cut.entries()) { if (this.h.stopped()) return true; this.h.status(`Reading part ${i + 1} of ${cut.length}`); const r = await m.say(summarySystem, pieceRequest(said(piece), got.title, i, cut.length), 260), p = readPoints(r, got.of); notes.push(...(p.length ? p.slice(0, 4) : [{ at: piece[0]!.at, text: r.replace(/\s+/g, ' ').trim().slice(0, 200) }])); }
        text = notes.map((p) => `${clock(p.at)} | ${p.text}`).join('\n'); kind = 'notes'; note(`Read it in ${cut.length} parts`);
      } else if (from === 'transcript') text = said(cut[0] ?? part);
      this.h.status('Writing the summary');
      const answer = await m.say(summarySystem, summaryRequest(text, { title: got.title, tone: ask.tone, from: kind, stretch: ask.stretch }), ask.tone === 'detail' ? 1300 : m.small ? 520 : 900); input = m.used.input; output = m.used.output;
      if (this.h.stopped()) return true;
      const sum = readSummary(answer, got.of); note('Wrote the summary');
      if (!sum) return end('**I read it, but could not put it in a few words.** Please ask me once more.', 'failed');
      this.read = { title: got.title, lines: got.lines, points: sum.points, when: Date.now() };
      return end(tellSummary(sum, { title: got.title, of: got.of, from, stretch: from === 'transcript' ? ask.stretch : null, partly: cut.length > 1 }));
    } catch (e) {
      if (this.h.stopped()) return true; console.error('[summary]', e);
      return end(e instanceof ProviderProblem ? `**I couldn’t summarise it.** ${e.message}` : '**I couldn’t read this video.** Please ask me again.', 'failed');
    }
  }

  private async teach(words: string, ask: LessonAsk): Promise<boolean> {
    const started = Date.now(), steps: LogStep[] = []; let mark = started, model = 'no model needed', input = 0, output = 0, local = true; const note = (text: string) => { steps.push({ text, ms: Date.now() - mark }); mark = Date.now(); };
    const end = (reply: string, outcome: LogEntry['outcome'] = 'done'): true => { if (!this.h.stopped()) this.h.finish({ task: words, reply, steps, outcome, model, input, output, started, local }); return true; };
    let lesson = ask.from ? null : readyLesson(ask.topic, ask.level);
    // Without a word about a drawing, only a lesson that is ready is shown. The rest is answered in words, as before.
    if (!lesson && !ask.sure && !ask.from && ask.level === 'plain') return false;
    this.h.work(lesson ? 'Getting the board' : 'Thinking it through');
    try {
      if (!lesson) {
        let source: { kind: 'video' | 'page'; title: string; text: string } | undefined;
        if (ask.from) {
          const got = await this.transcript(note); if (this.h.stopped()) return true; if (typeof got === 'string') return end(got, 'failed');
          const small = this.h.pick(words).provider === 'local', most = small ? 4200 : 60_000;
          if (got && (got.lines.length || got.about.length > 80)) { source = { kind: 'video', title: got.title, text: got.lines.length ? said(thin(got.lines, most)) : got.about.slice(0, most) }; this.read = { title: got.title, lines: got.lines, points: [], when: Date.now() }; }
          else if (ask.from === 'video') return end('**I don’t see a video with a transcript in front.** Open it in your browser and ask me again.', 'failed');
          else { const s = await this.look(900); if (isBlockedApp(s.app, this.h.blocked())) return end('**I left that app alone.** It is on your list of apps I may not read.', 'failed'); source = { kind: 'page', title: s.window, text: pageText(s, most > 12_000 ? 12_000 : most) }; note('Read the page'); }
        }
        const m = await this.model(words); model = m.who.model; local = m.small; this.h.status('Planning the drawing');
        const request = lessonRequest({ topic: ask.topic, level: ask.level }, source); let answer = await m.say(lessonSystem, request, m.small ? 1500 : 2600); lesson = readLesson(answer);
        if (!lesson && !this.h.stopped()) { answer = await m.say(lessonSystem, `${request}\n\nAnswer with the JSON object only, starting with {.`, m.small ? 1500 : 2600); lesson = readLesson(answer); }
        input = m.used.input; output = m.used.output; if (this.h.stopped()) return true;
        if (!lesson) return end('**I couldn’t make a drawing of that.** Ask me again, or ask for it in words.', 'failed');
        lesson = { ...lesson, level: ask.level }; note('Planned the lesson');
      }
      await this.show(lesson); note(`Put “${lesson.title}” on the board`);
      const n = lesson.steps.length, said2 = `**${lesson.title}, in ${n} steps.** It is on the board. Say “next”, “go back” or “close”, or use the arrow keys. “Save it” keeps it as a GIF.`;
      if (!ask.notes) return end(said2);
      const kept = await this.keep(words, 'notes', true); return end(`**${lesson.title}, in ${n} steps.** ${kept}`);
    } catch (e) {
      if (this.h.stopped()) return true; console.error('[lesson]', e);
      return end(e instanceof ProviderProblem ? `**I couldn’t plan the lesson.** ${e.message}` : '**The board did not come up.** Please ask me again.', 'failed');
    }
  }

  // The board

  private async window(): Promise<BrowserWindow> {
    if (!this.board || this.board.isDestroyed()) { const w = this.board = makeBoard(); this.loaded = new Promise((done) => w.webContents.once('did-finish-load', () => done())); }
    await this.loaded; return this.board;
  }
  /** Puts a lesson on the board: a sheet in the middle of the screen the person is on, which takes no more room than it needs. */
  async show(l: Lesson): Promise<void> {
    const w = await this.window(), a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea, wide = Math.min(1228, a.width - 80), high = Math.min(Math.round((wide - 28) * 0.625) + 28, a.height - 110);
    w.setBounds({ x: Math.round(a.x + (a.width - wide) / 2), y: Math.round(a.y + Math.max(64, (a.height - high) / 2 + 20)), width: wide, height: high });
    this.lesson = { it: l, at: 0, up: true, when: Date.now() };
    w.show(); w.focus(); w.webContents.send('board:show', l, !!electron.nativeTheme?.shouldUseDarkColors);
  }
  close(): void { if (this.lesson) { this.lesson.up = false; this.lesson.when = Date.now(); } if (this.board && !this.board.isDestroyed()) this.board.hide(); }
  private async pictures(l: Lesson, gif: boolean): Promise<{ gif: string; pages: string[] }> {
    const w = await this.window(); return await w.webContents.executeJavaScript(`boardExport(${JSON.stringify(l)}, ${JSON.stringify({ dark: false, gif })})`) as { gif: string; pages: string[] };
  }
  /** The lesson as files: an animation and a picture of each step, in Documents. Says where they are. */
  private async files(l: Lesson): Promise<string> {
    const made = await this.pictures(l, true), dir = join(app.getPath('documents'), 'Asku Pilot', 'Lessons'), base = fileTitle(l.title); await mkdir(dir, { recursive: true });
    let name = base; for (let i = 2; existsSync(join(dir, `${name}.gif`)); i++) name = `${base} ${i}`;
    await writeFile(join(dir, `${name}.gif`), Buffer.from(made.gif, 'base64')); await Promise.all(made.pages.map((p, i) => writeFile(join(dir, `${name} ${i + 1}.png`), Buffer.from(p, 'base64'))));
    return `It is in Documents, in the folder Asku Pilot, then Lessons, as “${name}.gif” and ${made.pages.length} pictures.`;
  }
  /**
   * "Save it" and "put it in my notes". Into a note it goes the way a person would do it: a new note, the title, each
   * step with its picture pasted under it. Where there is no notes app to do that in, the files are saved instead.
   */
  private async keep(words: string, how: 'save' | 'notes', inside = false): Promise<string> {
    const l = this.lesson?.it; if (!l) return '';
    const started = Date.now(), tell = (reply: string, ok = true): string => { if (!inside) this.h.finish({ task: words || (how === 'save' ? 'Save the lesson' : 'Put the lesson in my notes'), reply, steps: [], outcome: ok ? 'done' : 'failed', model: 'no model needed', input: 0, output: 0, started, local: true }); return reply; };
    if (!inside) this.h.work(how === 'save' ? 'Saving the lesson' : 'Writing the note');
    try {
      if (how === 'save') return tell(`**Saved “${l.title}”.** ${await this.files(l)}`);
      const names = isMac ? [] : (await this.h.helper.call<{ apps: { name?: string }[] }>('apps').catch(() => ({ apps: [] }))).apps.map((a) => String(a.name ?? '')), one = isMac ? 'Notes' : names.find((n) => /onenote/i.test(n));
      if (!one) return tell(`**I saved it instead.** OneNote is not open, so there is no note to put it in. ${await this.files(l)}`);
      if (isBlockedApp(one, this.h.blocked())) return tell(`**I left ${one} alone.** It is on your list of apps I may not use. ${await this.files(l)}`);
      const made = await this.pictures(l, false), c = this.h.computer(), { clipboard, ClipboardItem } = electron, was = await clipboard.read().catch(() => []), text = await clipboard.readText().catch(() => '');
      // The board has the keyboard while it is up, and the keys have to reach the note.
      this.close();
      try {
        for (const s of notePlan(l, { mac: isMac, app: one })) {
          if (this.h.stopped()) return '';
          if (s.do === 'app') await c.openApp(s.name); else if (s.do === 'wait') await sleep(s.ms); else if (s.do === 'key') await c.key(s.keys);
          else if (s.do === 'type') { await c.type(s.text); if (s.enter) await c.key('enter'); }
          else { await clipboard.write([new ClipboardItem({ 'image/png': new Blob([Buffer.from(made.pages[s.page]!, 'base64')], { type: 'image/png' }) })]); await sleep(120); await c.key(isMac ? 'cmd+v' : 'ctrl+v'); }
        }
      } finally { setTimeout(() => void (was.length ? clipboard.write(was) : clipboard.writeText(text)).catch(() => clipboard.writeText(text).catch(() => {})), 1200); }   // what they had copied is theirs again
      // Said only when it can be seen there.
      await sleep(500); const s = await this.look(600).catch(() => null), there = !!s && new RegExp(one.replace(/\W+/g, '.*'), 'i').test(s.app) && s.elements.some((e) => `${e.name} ${e.value}`.includes(l.title));
      return tell(there ? `**It is in a new note in ${one}.** The title, the ${l.steps.length} steps and a picture of each.` : `**I wrote it into ${one}, but I can’t see it there.** Have a look. To be safe I saved it too. ${await this.files(l)}`, there);
    } catch (e) { console.error('[lesson]', e); return tell('**I couldn’t save the lesson.** Please ask me again.', false); }
  }
}
