import electron, { app, screen, shell, type BrowserWindow } from 'electron';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { totalmem } from 'node:os';
import { Agent, type Computer, type Outcome, type Person, type Rules } from '../core/agent.ts';
import { onlyMine, reworks, reworkTurn, emptyPage, fromNotes, keepsNotes, notInNotes, notesFile, notesPrompt, notesTurn, oneMore, pageIn, pickNotes, piece, ready, writerPrompt, wroteNothing, type FromNotes, type Notes } from '../core/write.ts';
import { holds, isPlace, isTerminal, message, theirs, title, writeIn, type Message } from '../core/message.ts';
import { newFile, maybeApp, instant, sameApp, settingsPage, type Quick } from '../core/instant.ts';
import { promptAsk } from '../core/prompts.ts';
import { connected, noticesAsk, deviceAsk, deviceNames, deviceRow, isOn, lineButton, mainSwitch, networkRow, outputRow, pane, winAsksKey, winButton, winDeviceNames, winDeviceRow, winLineButton, winMore, winNetworkRow, winOnPage, winOutputBox, winOutputOpener, winOutputPick, winOutputs, winPane, winSwitch, type DeviceAsk } from '../core/devices.ts';
import { dateOf, describeWhen, readRequest, reminder, validTime, type Automation, type When } from '../core/automation.ts';
import { alike, best, cartOpen, checkoutButton, emptyCart, inBag, inCart, known, offers, onBadge, onPage, ordered, pageTitle, price, real, realQuestion, refined, shopName, shows, signIn, sorted, stands, toAdd, viewCart, wanted, webFor, webHit, within, type Offer, type Shop, type Wanted } from '../core/shops.ts';
import { addressOf, atStore, checksHuman, hostIn, storeNamed, stores } from '../core/stores.ts';
import { lookUp } from '../core/know.ts';
import { browsers, lead, listed, pick, results, sameTab, siteInFront, titleOf, type Lead, type Site, fitQuestion, fits, fitting, mostViewed, ranked, placeName, type Rank, topViewed, watched, type Watched, anyOf, browserNamed, clipAsk, showsSearch, tubeIn, closest, control, onScreen, tubeTitle, wider, type Clip, creatorIn, ownerIn, ofChannel, namedChannel, hisMost, videoOf, type Creator, type Order } from '../core/sites.ts';
import { addressIn, bestOf, finds, googled, productIn, seenName, seenProduct, seenQuestion, seenSystem, sellerIn, toShop, wall, type Find, type Shown } from '../core/seen.ts';
import { another, apart, at, begins, chosen, clock, closer, lines, lookQuestion, lookSystem, moment, player, route, stops, woven, whereabouts, written, type Moment, type Player } from '../core/moments.ts';
import { context, gather, inOrder, parts, summary, verdict, type Did } from '../core/parts.ts';
import { sceneFrom } from '../core/art/scene.ts';
import { videoAsk } from '../core/studio.ts';
import { aboutBuying, against, siteName, touches } from '../core/orders.ts';
import { cameraWords, type CameraDo } from '../core/camera.ts';
import { clearer, dangling, Voice, abandoned, asks, chatter, dictated, called, farewell, hearName, inCall, named as byName, withName, toThePoint, gibberish, goesOn, heardNote, mayBeNothing, noRequest, notForAsku, onlySwearing, pauseAfter, spokenAddress } from '../core/speech.ts';
import { checkShowing, handOver, stillThere, waitForPerson } from '../core/human.ts';
import { moreItems, readBasket, report, searchFor, type Basket, type Item } from '../core/basket.ts';
import { fill, signInWall } from '../core/basketflow.ts';
import { asAsku, hintsWith, readNaming, type Naming } from '../core/name.ts';
import { hintsFor, keepWords, knownNames, namesIn, readCorrection, respell, saidAgain, understand, type Word } from '../core/words.ts';
import { advice, costOf, bestLocal, localModels, pointScale, providers, useLocal, type ProviderId } from '../core/models.ts';
import { systemPrompt } from '../core/prompt.ts';
import { smallPrompt } from '../core/small.ts';
import { ProviderProblem, connect, greet } from '../core/providers/index.ts';
import { apartness, cut, differs, empty, sheet, type Cell } from './frames.ts';
import { editVideo, illustrate, type Drawn } from './studio.ts';
import { codeTool, drawTool, videoTool, posterTool, scheduleTool, cameraTool, scriptTool } from '../core/tools.ts';
import { asOnScreen, namesOn } from '../core/nearby.ts';
import { playlistPlays, playlistScript, tuneAsk, tuneNote, tunePlaces, type Tune } from '../core/tunes.ts';
import { asksBefore, cancelled, cancels, saidBefore } from '../core/before.ts';
import { aboutWindow, besides, freeSide, windowSays, type Desk, type How } from '../core/windows.ts';
import type { Approval, LogEntry, LogStep, Picture, Provider, Rect, Route, ShownStep, Snapshot } from '../core/types.ts';
import { guardNames, hasCardNumber, isBlockedApp, hiddenApps, cardAnswer, plainYes, sendWait, sendYes, simpleMessage, wantsAsking, type Place } from '../core/safety.ts';
import { englishOf, findRoute, isHeavy, restingBar, type BarState } from '../core/state.ts';
import { adapt, goesOnPlaying, keep, listed as shownList, mostMs, mostSteps, nameSaid, playedSays, readSeen, replay, routeFrom, said, shownNote, taughtAsk, teachAsk, teachDrop, teachEnd, tidy, watchingSays, type Adapted, type Played, type Player as Replayer, type Timed } from '../core/teach.ts';
import { hearRoute, listedNames, routeSaid, runsRoute, type LastRoute } from '../core/routes.ts';
import { middle } from '../core/screen.ts';
import { Apps } from './apps.ts';
import type { Engine } from './engine.ts';
import { HelperProblem, type Helper } from './helper.ts';
import { detailNames, detailsWith, habits, keepFact, readAddress, readDetail, readFact, type Detail, type Details } from '../core/personal.ts';
import { askFor, choiceFor, fieldAnswer, fieldQuestion, goesOnSigning, hide, kindName, lacks, listed as named, puzzling, readAnswer, readPage, signup, stepOf, took, valueFor, type Field, type Page, type SignUp } from '../core/signup.ts';
import { newestCode } from '../core/codes.ts';
import { inSheet } from '../core/sheet.ts';
import { runScript, scriptable } from './scripts.ts';
import type { Store } from './store.ts';
import { Watcher } from './watcher.ts';
import { Study } from './study.ts';
import { findFile, listFolder, notesText } from './files.ts';
import { mineAsk } from '../core/mine.ts';
import { answerMine } from './mine.ts';
import { popupAlone, popupAsk, popupChoice, popupPress, popupSays, readPopup, type Popup } from '../core/popup.ts';
import { alsoInSystem, osa, heardOffer, newPlanState, offerAfter, plans, type PlanHost } from './plans.ts';
import { reminderAsk } from '../core/reminders.ts';
import type { Watch } from '../core/watch.ts';
import { isMac, toDip } from './windows.ts';
import { current, gear, pickQuality, qualityAsk, qualityLine, sizeName, type QualityWant } from '../core/quality.ts';
import { winKeys } from '../core/keys.ts';
import { NoteTaker } from './notes.ts';
import { Sounds } from './sounds.ts';
import { careful } from '../core/triggers.ts';

const flight = { deliberate: { ms: 520, wait: 520 }, balanced: { ms: 170, wait: 70 }, fast: { ms: 110, wait: 0 } };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Letters go out one by one, slower on some computers, so a long text gets more time. */
const typingTime = (text: string) => 60_000 + text.length * 25;
const pausedNote = '\n\n(They paused in the middle. The first part may be done already: look at the screen and go on from there.)';
const searched = (url: string) => { const p = new URL(url).searchParams; return p.get('search_query') ?? p.get('q') ?? p.get('k') ?? p.get('_nkw') ?? ''; };
const no = /^(no|nope|don.?t|do not|cancel|stop|wait|leave it|never mind|nahi)\b/i;

interface Who { provider: ProviderId; model: string }

/** Keys after which another app may be in front, as they were meant to do. */
const leaves = /(?:cmd|command|alt|option|win|ctrl|control|super)\+(?:tab|space|q|h|m|w|`|esc)$|^win\b|f4$/i;

/** Joins the agent, the helper and the windows: what the person says goes in, what they see comes out. */
/** A page of which only the browser's own bar is there yet. */
const blankPage = (l: Snapshot): boolean => l.elements.length < 60 && !l.elements.some((e) => /^(?:link|text|image|heading|button)$/.test(e.role) && e.rect[1] > 120 && e.name.trim().length > 1);
/** YouTube's own way past an ad, once it is offered. */
const skipButton = (l: Snapshot) => { const all = l.elements.filter((e) => e.enabled !== false && /^skip(?: ads?| video)?$/i.test(e.name.trim()) && e.rect[2] > 0); return all.find((e) => e.role === 'button') ?? all[0]; };
export class Pilot {
  state: BarState = structuredClone(restingBar);
  private readonly agent: Agent;
  private readonly helper: Helper;
  private readonly store: Store;
  private readonly engine: Engine;
  private readonly bar: BrowserWindow;
  private readonly overlay: BrowserWindow;
  /** Summaries of videos and lessons on the whiteboard: src/main/study.ts. */ private readonly study: Study;
  private provider: { key: string; it: Provider } | null = null;
  /** Set while he types a text that is still being thought of. */
  private writing: AbortController | null = null;
  /** A sign-up that waits for the person: for their password, a box to tick or a code. */
  private signing: { at: number; pid: number; window: string; /** The step whose password was left to them. */ step: string; w: SignUp } | null = null;
  /** While he asks for a detail, the answer is for a form and nothing else learns from it. */
  private asksDetail = false;
  /** The last text he put on a page of its own. */
  private page: { app: string; text: string; ask: string; at: number } | null = null;
  /** Set while he looks through a video or a shop, and whether the person took the mouse or the keys. `left` is what they should know when it ends early. */
  private looking: { since: number; hands: boolean; quit: AbortController; left?: string } | null = null;
  /** What the last look through a video found, for "the next one". */
  private found: { title: string; m: Moment; places: number[]; said: number[]; at: number } | null = null;
  private place = 0;
  private task = '';
  private typing = false;
  private startedAt = 0;
  /** The app the person was last in, other than Asku. */
  private front = 0;
  private releasing = false;
  private apps: string[] = [];
  private readonly installed = new Apps();
  private unfinished = '';
  private remindedAt = 0;
  private touchedAt = 0;
  /** The last time they used the mouse or keys at all. */
  private lastTouch = 0;
  /** The drawing of this task, without its ending. The person sees it once it is finished. */
  private drawn: string | null = null;
  /** When Asku last said something, and whether the task came through the microphone. */
  private answeredAt = 0;
  private byVoice = false;
  /** The task now running was said out loud, and whether it turned out to be nothing for Asku. */
  private aloud = false;
  private hushed = false;
  private lastWords = '';
  private spoken = { words: '', at: 0 };
  private readonly voice = new Voice();
  readonly notes: NoteTaker; readonly sounds: Sounds;
  /** The task a sound started. While it runs nothing goes out by itself: a sound is words, never a yes. */
  private sounded: object | null = null;
  /** A task is running or a card waits for an answer. Typing in the bar is not that. */
  private get atWork(): boolean { return this.agent.running || !!this.starting || !!this.teach || !!this.settleApproval || !!this.settleSoon || !!this.settleQuestion || !!this.settleMore; }
  private get bySound(): boolean { return !!this.sounded && this.starting === this.sounded; }
  /** When the words now being said began, and when the last ones were handed over. */
  private began = 0;
  private handed = 0;
  /** From the moment a task is asked for until it ends, so it can be stopped before the model has even started. */
  private starting: { stopped: boolean; words: string[]; quit?: AbortController } | null = null;
  private wait: NodeJS.Timeout | null = null;
  private hideCursor: NodeJS.Timeout | null = null;
  private settleApproval: ((r: { yes: boolean; words: string }) => void) | null = null;
  private settleSoon: ((go: boolean) => void) | null = null;
  private settleQuestion: ((answer: string) => void) | null = null;
  private settleMore: ((go: boolean) => void) | null = null;
  onDone: () => void = () => {};
  onSettings: (page?: string) => void = () => {};
  /** Set by the main process, which owns the camera window. */
  camera: { open: boolean; playing: boolean; faces: number; labels: number; /** Minimized, or under another window. */ away?: boolean } = { open: false, playing: false, faces: 0, labels: 0 };
  onCamera: (list: CameraDo[]) => void = () => {};
  private waitingRuns: Automation[] = [];

  constructor(helper: Helper, store: Store, engine: Engine, bar: BrowserWindow, overlay: BrowserWindow) {
    this.helper = helper; this.store = store; this.engine = engine; this.bar = bar; this.overlay = overlay;
    // For finding out where a task spent its time: every call to the helper, with what came back in brief. Nothing of it is kept.
    if (process.env.ASKU_TRACE) { const call = helper.call.bind(helper), t0 = Date.now(), at = () => `[${((Date.now() - t0) / 1000).toFixed(2)}]`; (helper as { call: unknown }).call = async (m: string, p?: unknown) => { const from = Date.now(); try { const r = await call(m, p as never) as { window?: string; elements?: unknown[] }; console.log(at(), m, m === 'snapshot' ? `${r?.elements?.length} "${r?.window}"` : JSON.stringify(p ?? {}).slice(0, 160), `${Date.now() - from} ms`); return r; } catch (e) { console.log(at(), m, 'FAILED', String(e).slice(0, 160)); throw e; } }; }
    this.agent = new Agent(this.computer(), this.person());
    // Notes of a call and sound triggers: src/main/notes.ts, src/main/sounds.ts
    this.notes = new NoteTaker(helper, store, { writer: async () => { if (!this.hasModel()) return null; const who = this.pick('summarise the notes of this meeting'), p = await this.connect(who); return { ask: (system, text, max) => p.complete({ system, tools: [], turns: [{ role: 'user', text }], max }), small: who.provider === 'local', by: who.provider === 'local' ? 'a model on this computer' : who.provider === 'custom' ? 'the server you added' : providers[who.provider].name, model: who.model }; }, front: () => this.inFront(), wonder: (q, c) => this.wonder(q, c), tell: (r) => this.tell(r), working: (status) => this.set({ mode: 'work', status }), problem: (title, text, page) => this.set({ mode: 'problem', problem: { title, text, page } }), changed: () => this.set({}), busy: () => this.atWork, hints: () => hintsFor(store.settings.words, store.settings.memory, this.installed.names, englishOf(store.settings.language)), used: (task, reply, ms, model, input, output) => { store.record({ id: randomUUID(), at: Date.now(), task, outcome: 'done', reply, steps: [], ms, model, input, output, cost: costOf(model, input, output) }); this.onDone(); } });
    this.sounds = new Sounds(helper, store, { micOn: () => this.state.listening, free: () => !this.atWork && !this.state.soon && !this.notes.since, run: (task) => { this.byVoice = true; this.submit(task); this.sounded = this.starting; }, tell: (r) => this.tell(r), show: () => this.onSettings('Sound triggers'), changed: () => this.onDone() });
    this.watcher = new Watcher(store, { front: () => helper.call<Snapshot>('snapshot', { image: false, limit: 250, excludePids: [process.pid] }), run: (task, title, first) => this.round(task, title, first), free: () => !this.busy, say: (text) => { if (this.agent.running || this.starting) return this.set({ status: text.replace(/\*\*/g, '') }); if (this.state.soon) this.answerQuestion('skip'); this.tell(text); }, changed: () => this.onDone() });
    void scriptable().then((a) => { this.apps = a; });
    this.study = new Study({
      helper, computer: () => this.computer(), stopped: () => !!this.starting?.stopped || !!this.rejoined, busy: () => this.agent.running || !!this.starting, status: (status) => this.set({ status }), work: (status) => { this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status }); },
      finish: (e) => { const ms = Date.now() - e.started, cost = e.local ? 0 : costOf(e.model, e.input, e.output); this.store.record({ id: randomUUID(), at: e.started, task: e.task, outcome: e.outcome, reply: e.reply, steps: e.steps, ms, model: e.model, input: e.input, output: e.output, cost }); if (!this.part) this.agent.told(e.task, e.reply); this.onDone(); this.answeredAt = Date.now(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'reply', reply: e.reply, steps: e.steps, ms, cost, canSave: false }); },
      pick: (words) => this.pick(words), connect: (who) => this.connect(who as Who), awake: (who) => this.engine.awake(who.model), quits: (c) => { if (this.starting) this.starting.quit = c; }, blocked: () => this.store.settings.blockedApps, instructions: () => this.store.settings.instructions, goTo: (words, t) => this.findMoment(words, null, t),
      first: async (whole, part) => { const before = this.part, kept = this.store.gathered, got: LogEntry[] = this.store.gathered = [], now = this.part = { whole, done: [], shown: {} as Partial<BarState> }; try { await this.start(part); } finally { this.store.gathered = kept; this.part = before; } const did = verdict(got, now.shown.reply || now.shown.problem?.title || '', !!this.starting?.stopped); return did.how === 'done' ? did.reply : null; },
    });
    let lastEscape = 0;
    helper.on('escape', () => { if (this.settleSoon) { lastEscape = 0; return this.answerSoon(false); } const now = Date.now(); if (now - lastEscape < 1000) { lastEscape = 0; this.stop(); } else lastEscape = now; });
    helper.on('front', (e) => { if (e.pid !== process.pid && !this.releasing) { if (Number(e.pid) !== this.front) this.answerSoon(false); this.front = Number(e.pid); if (this.state.listening) void this.helper.call('wake').catch(() => {}); this.lookAround(); } });
    helper.call<{ apps: { pid: number; front: boolean }[] }>('apps').then(({ apps }) => { this.front ||= apps.find((a) => a.front && a.pid !== process.pid)?.pid ?? 0; }, () => {});
    helper.on('front', () => { this.seen = null; });
    helper.on('watch_ended', () => this.stop());
    helper.on('user_input', (e) => this.touched(e));
    helper.on('shown', (e) => this.sawShown(e));
    helper.on('speech', (e) => this.heard(String(e.text), !!e.final, e.playing === true));
    helper.on('restarted', () => { if (this.state.listening) { this.state.listening = false; this.mic(true); } });
    helper.on('speech_level', (e) => { this.voice.hear(Number(e.level) || 0); this.send(this.bar, 'bar:level', e.level); });
    helper.on('speech_error', (e) => { this.set({ listening: false, heard: '' }); if (Date.now() < this.byItself) return; if (!this.agent.running) this.set({ mode: 'problem', problem: { title: 'I can’t hear you', text: String(e.message), page: 'Voice' } }); });
  }

  // What the person does

  /** Words typed or spoken. What they mean depends on what Asku is waiting for. */
  submit(words: string): void {
    let text = hearRoute(hearName(asAsku(words.trim(), this.store.settings.name)), this.store.settings.routes.map((r) => r.name));
    if (!text) return;
    // Only his name, "Asku?": he shows that he listens. While he is busy or waits for an answer it changes nothing.
    if (called(text)) return this.waiting() || this.agent.running || this.starting || this.teach ? undefined : this.attend();
    // "Asku, yes" is a yes. While something plays it is even the only way to say one (see heardOver).
    if (this.waiting()) text = text.replace(/^(?:(?:hey|hi|ok|okay)[, ]+)?asku\b[,.!: ]*(?=\S)/i, '').replace(/^((?:\S+ ){0,2}\S+?)[, ]+asku[.!]*$/i, '$1');
    // A lesson is on the board: "next", "go back" and "close" are for it.
    if (!this.teach && !this.settleApproval && !this.settleSoon && !this.settleQuestion && this.study.heard(text)) return;
    if (!this.teach && !this.settleApproval && !this.settleSoon && (!this.settleQuestion || this.state.soon) && this.watcher.heard(text)) { if (this.rounding) this.stop(); return; }
    // "Looks good. Send it." is a yes for a card that sends. "Looks good" alone sends nothing and leaves the card where it is.
    if (this.settleApproval) { const yes = cardAnswer(text, this.state.approval); return yes === null ? undefined : this.answerApproval(yes, text); }
    if (this.settleSoon) {
      const go = plainYes(text) || sendYes(text) || /^send (?:it |that )?now[.!]*$/i.test(text); this.answerSoon(go);
      // "Make it shorter" stops it and goes on to the model.
      if (!go && !no.test(text) && this.agent.running) this.agent.add(text);
      return;
    }
    if (this.state.soon) { if (/^(start|start now)\b/i.test(text) || plainYes(text)) this.answerQuestion('start'); else if (/^(skip|no|not now|later|stop|cancel|wait|don.?t)\b/i.test(text)) this.answerQuestion('skip'); return; }
    if (this.settleQuestion) return this.answerQuestion(text);
    // "That's all for today, you can take a rest": a goodbye and nothing to do. Heard in a room, it has to be said to him.
    const bye = this.agent.running || this.starting || this.teach ? null : farewell(text); if (bye && (bye.toHim || !this.byVoice)) return this.goodbye();
    // "Oh, one more thing, Asku. I forgot. Open your settings.": what they want is at the end of it.
    const point = toThePoint(text); if (point.offline) this.saidOffline = Date.now(); text = point.text;
    if (/^(?:hey |hi )?(?:asku[, ]+)?(?:can|do|could) you see (?:me|us)(?: now| here)?\W*$/i.test(text)) { const n = this.camera.faces, me = this.ownName(); this.set({ mode: 'reply', reply: this.camera.open ? n ? `**Yes, I see ${n === 1 ? `you${me ? `, ${me}` : ''}` : `${n} of you`}.**` : '**Not yet.** Come a little closer to the camera, with some light on your face.' : '**Not yet.** Say “open the camera” and I will.' }); return; }
    const seen = cameraWords(text, this.camera), about = readFact(text);
    if (seen) { if (about) this.store.set({ memory: keepFact(this.store.settings.memory, about.fact) }); this.withCamera(seen); if (!this.agent.running) this.set({ mode: 'rest', reply: '' }); return; }
    // The person may have opened the camera app without Asku. Then the same words mean the same thing.
    const maybe = this.camera.open || this.agent.running || this.starting ? null : cameraWords(text, { open: true, playing: false });
    if (maybe?.length) {
      void this.helper.call<{ id?: number }>('window', { app: 'camera', excludePids: [process.pid] }).catch(() => ({ id: 0 })).then(({ id }) => {
        if (!id) return this.other(text);
        if (about) this.store.set({ memory: keepFact(this.store.settings.memory, about.fact) });
        this.withCamera(maybe); this.set({ mode: 'rest', reply: '' });
      });
      return;
    }
    this.other(text);
  }
  private waiting(): boolean { return !!(this.settleApproval || this.settleSoon || this.settleQuestion || this.settleMore || this.state.soon); }
  /** When they last said that there is no internet, so that nobody waits for a provider that can't answer. */
  private saidOffline = 0;
  /** Called by his name alone. The microphone goes on when the name was typed, and the question keeps the next words his. */
  private attend(): void {
    if (!this.state.listening) this.mic(true);
    const reply = '**Yes?** I’m listening.'; this.tell(reply);
    setTimeout(() => { if (this.state.mode === 'reply' && this.state.reply === reply) this.set({ mode: 'rest', reply: '' }); }, 8000);
  }
  /** A short goodbye with a wave, and then he rests: the microphone is off and nothing else happens. */
  private goodbye(): void {
    this.byVoice = false; if (this.state.listening) this.mic(false);
    const reply = '**See you later.** I’ll rest now. Click me when you need me.'; this.answeredAt = Date.now();
    this.set({ ...structuredClone(restingBar), mode: 'reply', reply, wave: true });
    setTimeout(() => { if (this.state.mode === 'reply' && this.state.reply === reply) this.set({ ...structuredClone(restingBar), listening: this.state.listening }); }, 3200);
  }
  /** Sends the words to the camera view, fills in the person's own name where it was left out, and speaks up when nothing shows. */
  private withCamera(list: CameraDo[]): void {
    if (!list.length) return;
    const own = this.ownName(), place = list.some((c) => c.do === 'place') && !list.some((c) => c.do === 'names') && !this.camera.labels && own;
    this.onCamera(place ? [{ do: 'names', names: [own] }, ...list] : list);
    if (!list.some((c) => c.do === 'names' || c.do === 'place' || c.do === 'caption')) return;
    void this.shown().then((ok) => { if (!ok && !this.agent.running && this.state.mode === 'rest') this.tell(this.camera.open ? '**I can’t find a face yet.** Look at the camera, and turn on a light if it is dark. The name appears by itself.' : '**The name is not showing.** Open the camera app and say it again.'); });
  }
  private ownName(): string { for (const m of this.store.settings.memory) { const n = /\bname is ([\p{L}'-]+(?: [\p{L}'-]+)?)/iu.exec(m)?.[1]; if (n) return n; } return ''; }
  /** True as soon as a label really is on the picture. */
  private async shown(): Promise<boolean> { for (let i = 0; i < 40; i++) { if (this.camera.labels) return true; await new Promise((r) => setTimeout(r, 200)); } return false; }
  private other(text: string): void {
    if (this.lesson(text)) return;
    if (this.notes.hears(text, this.byVoice, byName(text)) || (!this.agent.running && !this.starting && this.sounds.hears(text))) return;
    if (this.agent.running) {
      if (/^(stop|cancel|stop it|cancel that)[.!]?$/i.test(text)) return this.stop();
      if (this.settleMore) this.more(true);
      this.agent.add(text); this.set({ mode: 'work', status: 'Got it, adding that' });
      return;
    }
    if (this.starting) {
      if (/^(stop|cancel|stop it|cancel that)[.!]?$/i.test(text)) return this.stop();
      this.starting.words.push(text); return;
    }
    const naming = readNaming(text, this.store.settings.name, this.installed.names); if (naming) return this.rename(naming);
    if (this.listing && this.listMore(text)) return;
    // Said by a small model, "timer cancelled" was not true.
    const off = this.agent.running ? null : cancels(text); if (off) { const r = cancelled(this.store.settings.automations, off, /\ball\b/i.test(text)); if (r.left.length !== this.store.settings.automations.length) { this.store.set({ automations: r.left }); this.onDone(); } return this.tell(r.reply); }
    if (!this.agent.running && asksBefore(text)) return this.tell(saidBefore(this.store.log));
    if (/automations?\b/i.test(text) && /^(?:delete|cancel|stop|remove|turn off|change|edit)\b/i.test(text)) return this.onSettings('Automations');
    if (/^(clear|clear (it|that|them|the screen|notes?|drawings?))[.!]?$/i.test(text)) { this.clear(); return this.set({ mode: 'rest' }); }
    if (/^(?:show|open|see|list) (?:me )?(?:my |the )?automations[.!?]?$/i.test(text)) { this.set({ mode: 'rest' }); return this.onSettings('Automations'); }
    const mine = findRoute(this.store.settings.routes, text) ? null : readDetail(text);
    if (mine) {
      const fact = mine.also ? readFact(text) : null, s = this.store.settings; this.store.set({ details: { ...s.details, ...mine.set }, ...(fact ? { memory: keepFact(s.memory, fact.fact) } : {}) }); this.onDone(); return this.tell(fact?.reply ?? mine.reply);
    }
    const again = findRoute(this.store.settings.routes, text) ? null : this.watcher.read(text); if (again) return void this.keepWatch(again);
    const kept = heardOffer(text, this.planHost(), this.plansState); if (kept) { this.onDone(); return this.tell(kept); }
    const later = findRoute(this.store.settings.routes, text) ? null : readRequest(text, new Date()) ?? reminderAsk(text, new Date());
    if (later === 'time?') return this.tell('What time? Say it like “every day at 9 AM, open my email”.');
    if (later) return void this.planToo(later);
    const spelled = /\b(?:spelled|spelt|spelling is|spell it)\b/i.test(text) ? readCorrection(text, '')[0] : undefined;
    if (spelled) return this.tell(`Got it. I’ll write **${spelled.means}**.`);
    const fact = readFact(text);
    if (fact) { this.store.set({ memory: keepFact(this.store.settings.memory, fact.fact) }); this.onDone(); return this.tell(fact.reply); }
    void this.run(text);
  }
  /** His own name for Asku, given, taken back or asked about (src/core/name.ts). The recognizer hears of it at once. */
  private rename(n: Naming): void {
    if ('set' in n || 'clear' in n) { const s = this.store.set({ name: 'set' in n ? n.set : '' }); this.onDone(); if (this.state.listening) void this.helper.call('speech_hints', { hints: hintsWith(s.name, hintsFor(s.words, s.memory, this.installed.names, englishOf(s.language))) }).catch(() => {}); }
    this.tell(n.reply);
  }
  private tell(reply: string): void { this.answeredAt = Date.now(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'reply', reply }); }

  // Automations

  plan(when: When, task: string): string {
    const list = this.store.settings.automations;
    if (list.length >= 50) return 'There are 50 automations already. Delete one in Settings first.';
    this.store.set({ automations: [...list, { ...when, id: randomUUID(), task, on: true, last: Date.now() }] }); this.onDone();
    return `${describeWhen(when)}: ${task[0]!.toLowerCase()}${task.slice(1)}. Asku Pilot has to be open then.`;
  }
  /** A reminder kept here, and put into the system's own list as well (plans.ts). The answer says where it went. */
  private async planToo(when: When & { task: string }): Promise<void> {
    const before = this.store.settings.automations.length, said = this.plan(when, when.task); this.tell(said);
    const more = this.store.settings.automations.length > before ? await alsoInSystem(when, when.task, this.planHost()) : '';
    if (more && this.state.mode === 'reply' && this.state.reply === said) this.tell(`${said} ${more}`);
  }
  /** Calendar, displays, home commands and files for a device (plans.ts): what they need of the bar and the person. */
  private readonly plansState = newPlanState();
  private planHost(): PlanHost {
    const quit = () => { const q = new AbortController(); if (this.starting) this.starting.quit = q; return q.signal; };
    return {
      helper: this.helper, settings: () => this.store.settings, save: (c) => { this.store.set(c); this.onDone(); },
      status: (status) => this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status }), stopped: () => !!this.starting?.stopped,
      end: (words, reply, did, ok, started) => { const ms = Date.now() - started; this.store.record({ id: randomUUID(), at: started, task: words, outcome: ok ? 'done' : 'failed', reply, steps: did.map((text) => ({ text, ms: 0 })), ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone(); this.tell(reply); },
      approve: (approval) => new Promise<boolean>((done) => { const signal = quit(); if (!this.bar.isVisible()) this.bar.showInactive(); this.settleApproval = (r) => { this.settleApproval = null; done(r.yes); }; signal.addEventListener('abort', () => { this.settleApproval = null; done(false); }, { once: true }); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'approve', approval }); }),
      maySend: (text, where) => this.soon({ text, where }, quit()), wonder: (question, choices) => this.wonder(question, choices), submit: (words) => this.submit(words), lastTask: () => this.lastTask(),
      written: () => this.page, me: () => this.ownName(),
    };
  }
  /** Pages and tasks he goes back to until something is so (watcher.ts). */
  readonly watcher: Watcher;
  private async keepWatch(w: Watch): Promise<void> {
    const now = this.starting = { stopped: false, words: [] as string[] }; let reply: string | null = null;
    this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: w.kind === 'task' ? 'Setting it up' : 'Reading the page' });
    try { reply = await this.watcher.begin(w, this.lastWords, () => now.stopped); } catch { reply = '**That didn’t work.** Please ask me again.'; } finally { this.starting = null; }
    if (!now.stopped && reply) this.tell(reply); if (!now.stopped && now.words.length) this.submit(now.words.join(' '));
  }
  /** One round of a repeated task. Null when it did not run: skipped, stopped, or something else came first. */
  private rounding = false;
  private async round(task: string, title: string, first: boolean): Promise<string | null> {
    if (this.busy) return null;
    if (!first && !await this.announce(title)) return null;
    const last = this.lastWords; this.rounding = true; try { await this.run(task); } finally { this.rounding = false; this.lastWords = last; }
    return this.state.mode === 'reply' ? this.state.reply : null;
  }
  /** Nothing is being done and nothing is being watched. */
  private get idle(): boolean { return !this.agent.running && !this.starting && !this.teach; }
  get busy(): boolean { return this.agent.running || !!this.starting || !!this.teach || !!this.settleApproval || !!this.settleSoon || !!this.settleQuestion || !!this.settleMore || this.typing || this.state.mode === 'type'; }
  /** Its time has come. The person hears about it first, because Asku is about to use their mouse and keyboard. */
  async autorun(a: Automation): Promise<void> {
    // A task due at the same minute as a reminder waits until that has been read.
    const read = !reminder(a.task) && Date.now() - this.remindedAt < 8000;
    if (this.busy || read || this.waitingRuns.length) { this.waitingRuns.push(a); if (this.waitingRuns.length === 1) this.nextRun(); return; }
    const words = reminder(a.task);
    // Two reminders at the same time stand under each other.
    if (words) { const both = this.state.mode === 'reply' && Date.now() - this.remindedAt < 60_000; this.remindedAt = Date.now(); return this.tell(both ? `${this.state.reply}\n${words}` : words); }
    if (await this.announce(a.task)) await this.run(a.task);
  }
  /** The card that says what is about to start. False when they skip it. */
  private async announce(task: string): Promise<boolean> {
    const answer = await new Promise<string>((done) => {
      const t = setTimeout(() => { if (this.settleQuestion === settle) this.answerQuestion('start'); }, 10_000), settle = (w: string) => { clearTimeout(t); done(w); };
      this.settleQuestion = settle; this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'ask', soon: task });
    });
    if (answer !== 'start' && this.state.mode !== 'reply') this.set({ mode: 'rest', soon: '' });
    return answer === 'start';
  }
  private nextRun(): void { setTimeout(() => { if (this.busy || Date.now() - this.remindedAt < 8000) return this.nextRun(); const [a, ...rest] = this.waitingRuns; this.waitingRuns = []; if (a) void this.autorun(a); for (const b of rest) void this.autorun(b); }, 1500); }
  /** Tools the app itself answers, for requests too free for the patterns above. */
  private async own(tool: string, a: Record<string, unknown>): Promise<string | Drawn | null> {
    if (tool === 'schedule') {
      const task = String(a.task ?? '').trim(), time = String(a.time ?? ''), days = Array.isArray(a.days) ? ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].flatMap((d, i) => ((a.days as unknown[]).some((x) => String(x).toLowerCase().startsWith(d)) ? [i] : [])) : [];
      if (!task || !validTime(time)) return 'Not saved: it needs a task and a time such as 09:00.';
      const once = /^\d{4}-\d\d-\d\d$/.test(String(a.date ?? '')) ? String(a.date) : undefined, now = new Date();
      if (once && new Date(`${once}T${time}`) <= now) return `Not saved: that time has passed. It is ${dateOf(now)} ${now.toTimeString().slice(0, 5)}.`;
      const when = { time, days: days.length || once ? days : [0, 1, 2, 3, 4, 5, 6], ...(once ? { once } : {}) }, before = this.store.settings.automations.length, said = this.plan(when, task), more = this.store.settings.automations.length > before ? await alsoInSystem(when, task, this.planHost()) : '';
      return `Saved. ${said}${more ? ` ${more}` : ''}`;
    }
    if (tool === 'video') { this.set({ status: a.find !== undefined && !a.clips ? 'Finding the video' : 'Editing the video' }); return editVideo(a, this.helper).catch((e: Error) => `Not made: ${e.message}`); }
    if (tool === 'illustration') {
      this.set({ status: this.drawn ? 'Making it better' : 'Drawing it' });
      const d = await illustrate(a, async (svg, w, h) => Buffer.from((await this.paint(svg, w, h)).split(',')[1]!, 'base64'), async (svg, w, h) => (await this.paint(svg, w, h, 'image/jpeg')).split(',')[1]!, this.drawn).catch((e: Error): Drawn => ({ text: `Not made: ${e.message}` }));
      this.drawn = d.path ?? this.drawn; return d;
    }
    if (tool === 'camera') {
      const list = Array.isArray(a.names) ? a.names.map((n) => String(n).slice(0, 40)).slice(0, 4) : [], n = Number(a.number), name = String(a.name ?? '');
      const c: CameraDo | null = a.action === 'open' || a.action === 'close' || a.action === 'stop' || a.action === 'reset' || a.action === 'swap' ? { do: a.action } : a.action === 'place' && ['head', 'nose', 'mouth', 'chin'].includes(String(a.at)) ? { do: 'place', at: a.at as 'nose' } : a.action === 'names' && list.length ? { do: 'names', names: list } : a.action === 'play' ? { do: 'play', goal: n >= 1 && n <= 20 ? Math.round(n) : 3 } : a.action === 'point' ? { do: 'point', name, by: Number.isFinite(n) && n ? Math.round(n) : 1 } : a.action === 'caption' ? { do: 'caption', name, text: String(a.text ?? '') } : null;
      if (!c) return 'That is not something the camera can do.';
      this.onCamera([c]);
      if (c.do === 'close') return 'The camera is closed.';
      if (c.do !== 'names' && c.do !== 'caption' && c.do !== 'place') return 'Done in the camera window.';
      return await this.shown() ? `The label is on the picture, with ${this.camera.faces} ${this.camera.faces === 1 ? 'face' : 'faces'} found.` : 'NOT shown: no face was found in the camera window. Tell them that, and that it appears once their face is in the picture with enough light.';
    }
    return null;
  }
  answerApproval(ok: boolean, words = ''): void {
    const s = this.settleApproval;
    // A card that nothing waits behind any more, pressed once too often: the bar must not say "On it" forever.
    if (!s && this.idle) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
    // "Make it shorter" is neither yes nor no: it goes back to the model as a no with words.
    this.settleApproval = null; this.set({ mode: 'work', approval: null, status: ok ? 'On it' : 'Leaving it' });
    s?.({ yes: ok, words: ok || no.test(words) && words.split(/\s+/).length < 3 ? '' : words });
  }
  answerSoon(go: boolean): void { this.settleSoon?.(go); }
  /**
   * Shows a simple message for two seconds and then says yes. Esc, stop, a word against it, their mouse or keys, or another
   * app in front make it a no, and so does anything that keeps them from seeing it. The caller checks `simpleMessage` first.
   */
  private async soon(m: { text: string; where: string }, signal: AbortSignal): Promise<boolean> {
    if (signal.aborted || this.settleSoon || this.bySound || !(this.store.settings.autoSend || this.store.settings.auto)) return false;
    if (!this.bar.isVisible()) this.bar.showInactive();
    const answer = new Promise<boolean>((done) => {
      const settle = (go: boolean) => { if (this.settleSoon !== settle) return; clearTimeout(timer); signal.removeEventListener('abort', stop); this.settleSoon = null; this.set({ mode: 'work', sending: null, status: go ? 'Sending it' : 'Leaving it' }); done(go); };
      const stop = () => settle(false), timer = setTimeout(() => settle(this.bar.isVisible()), sendWait);
      this.settleSoon = settle; signal.addEventListener('abort', stop, { once: true });
      this.set({ mode: 'soon', sending: m, heard: '' });
    });
    // Without the watch on their mouse and keys there is no way to stop it by hand, so then it does not go out.
    const watched = this.helper.call('watch', { on: true }).then(() => {}, () => this.answerSoon(false)), before = await this.inFront();
    if (!before.app) this.answerSoon(false);
    if (!(await answer)) return false;
    await watched;
    const after = await this.inFront(), plain = (t: string) => t.replace(/[^\p{L}]+/gu, ' ').trim();
    return !signal.aborted && after.app === before.app && plain(after.window) === plain(before.window);
  }
  answerQuestion(text: string): void { const s = this.settleQuestion; this.settleQuestion = null; if (!s && this.idle) return this.set({ ...structuredClone(restingBar), listening: this.state.listening }); this.set({ mode: 'work', question: '', choices: [], status: this.state.soon ? 'Starting' : 'Thanks', soon: '' }); s?.(text); }
  more(go: boolean): void { const s = this.settleMore; this.settleMore = null; s?.(go); }
  resume(): void { this.agent.resume(); this.set({ mode: 'work', status: 'Carrying on' }); }
  stop(): void {
    // Stops the work, not the listening: the microphone has its own button.
    if (this.teach) return this.stopLesson();
    if (this.wondering) return this.answerQuestion('');
    if (this.settleSoon) return this.answerSoon(false);   // the draft stays, and he says so
    if (this.state.soon) return this.answerQuestion('skip');
    if (this.starting && !this.agent.running) { this.starting.stopped = true; this.starting.quit?.abort(); }
    if (!this.agent.running) { this.clear(); return this.set({ ...structuredClone(restingBar), listening: this.state.listening }); }
    this.rejoined = ''; this.agent.stop();
    this.settleApproval?.({ yes: false, words: '' }); this.settleQuestion?.(''); this.settleMore?.(false);
    this.settleApproval = this.settleQuestion = this.settleMore = null;
  }
  /** Until when a missing microphone is not worth a word: he turned it on by himself, and the red sign says enough. */
  private byItself = 0;
  mic(on = !this.state.listening, byItself = false): void {
    this.byItself = on && byItself ? Date.now() + 6000 : 0;
    if (on === this.state.listening) return;
    if (this.wait) { clearTimeout(this.wait); this.wait = null; } this.unfinished = '';
    this.set({ listening: on, heard: '' });
    if (on) { this.prepare(); this.lookAround(); }
    void this.helper.call(on ? 'speech_start' : 'speech_stop', on ? { ...(this.ears ? { ears: this.ears } : {}), locale: englishOf(this.store.settings.language), hints: hintsWith(this.store.settings.name, hintsFor(this.store.settings.words, this.store.settings.memory, this.installed.names, englishOf(this.store.settings.language))), ...(process.env.ASKU_SPEECH_FILE ? { file: process.env.ASKU_SPEECH_FILE } : {}) } : {}).catch(() => {});
    this.sounds.refresh();
  }
  setTyping(on: boolean): void { this.typing = on; if (on) this.answerSoon(false); }
  clear(): void { this.send(this.overlay, 'overlay:marks', [], undefined); }

  /** Words as they come. How long to wait for more depends on what was said, not on a fixed pause. */
  private heard(text: string, final: boolean, playing = false): void {
    if (!this.state.listening) return;
    if (this.wait) { clearTimeout(this.wait); this.wait = null; }
    if (this.loud ||= playing) return this.heardOver(text, final);
    const heardFirst = `${this.unfinished} ${text}`.trim(), all = asAsku(heardFirst, this.store.settings.name); this.listSoon();
    // Two seconds are short: "stop" counts as soon as it is heard, not when the sentence has ended.
    if (this.settleSoon && /\b(?:stop|no|nope|wait|don['’]?t|do not|cancel|hold on|never ?mind)\b/i.test(all)) {
      this.unfinished = ''; this.began = 0; this.set({ heard: '' }); void this.helper.call('speech_next').catch(() => {}); return this.answerSoon(false);
    }
    this.began ||= Date.now();
    this.set({ heard: understand(all, this.store.settings.words) });
    if (final) this.unfinished = all;   // after this the text starts again from nothing
    const whole = !this.agent.running && !!this.quick(all), wait = pauseAfter(all, whole, !whole && !this.busy && this.near(all));
    this.ahead(whole ? '' : all); this.listenAgain(all, whole || this.waiting(), wait);
    let more = 0;
    const over = () => {
      // Already speaking again: the words take a moment to arrive. In a noisy room this does not go on forever.
      const quiet = Date.now() - this.voice.at; if (quiet < 450 && more < 4050) { const rest = Math.max(30, 450 - quiet); more += rest; this.wait = setTimeout(over, rest); return; }
      const again = this.twice?.all === all ? this.twice.got : null; this.listenAgain('', true, 0);
      this.ahead(''); this.readied = false; this.wait = null; this.unfinished = ''; if (!again) this.set({ heard: '' });
      void this.helper.call('speech_next').catch(() => {});
      const act = (all: string) => {
      const said = all.replace(/[\s,]+(and|then|or|but|so|with|the|a|an|to|for|please)[.…,]*$/i, '');
      if (this.quick(said) || !abandoned(all)) this.request(said);
      this.handed = Date.now();
      };
      this.began = 0;
      // What was said first is done first, also when only this one had to be read again.
      if (!again && !this.reading) return act(all);
      const mine: Promise<void> = Promise.all([again ?? all, this.reading]).then(([text]) => { if (this.reading === mine) this.reading = null; if (this.state.heard && !this.began) this.set({ heard: '' }); if (this.state.listening) act(text); });
      this.reading = mine;
    };
    this.wait = setTimeout(over, wait); this.hurry = over;
  }
  private hurry: (() => void) | null = null;
  /** The app he opened last on their word, for "close it". */
  private openedApp: { name: string; at: number } | null = null;
  /** Where Whisper is (ears/), or nothing: then only the system's own recognizer listens. */
  ears = '';
  private twice: { all: string; got: Promise<string> } | null = null; private soonAgain: NodeJS.Timeout | null = null; private reading: Promise<void> | null = null;
  /**
   * In the pause after a sentence Whisper reads its sound once more, so its better words are there when the pause is over. A
   * command that is clear already doesn't wait for that. Too late or not sure, and the first hearing counts.
   */
  private listenAgain(all: string, clear: boolean, wait: number): void {
    if (this.soonAgain) { clearTimeout(this.soonAgain); this.soonAgain = null; } this.twice = null;
    if (clear || !this.ears || all.split(/\s+/).length < 3) return;
    this.soonAgain = setTimeout(() => {
      this.soonAgain = null; const own = this.store.settings.name;
      this.twice = { all, got: this.helper.call<{ text: string; silence: number }>('speech_check', {}, 3500).then((r) => { const t = asAsku(clearer(all, r.text, r.silence), own); return byName(all) && !byName(t) ? `Asku, ${t}` : t; }).catch(() => all) };
      // Clear by now: nobody has to wait for the rest of the pause.
      const mine = this.twice; void mine.got.then((t) => { if (this.twice === mine && this.wait && t !== all && !this.agent.running && !dangling.test(t) && (this.quick(t) || (!this.busy && this.near(t)))) { clearTimeout(this.wait); this.hurry?.(); } });
    }, Math.min(300, wait - 50));
  }
  /** Another app has been playing aloud since this sentence began. */
  private loud = false; private hailed = 0; private sure: { words: string; at: number } | null = null; private hinted = 0;
  /**
   * Words heard while a film or music plays. The microphone can't tell a person from a loudspeaker, so only what is said with his
   * name counts, a yes too. To stop him needs no name: a stop too many does no harm.
   */
  private heardOver(text: string, final: boolean): void {
    this.ahead(''); this.listenAgain('', true, 0); this.readied = false; this.listSoon();
    const own = this.store.settings.name.trim(), raw = `${this.unfinished} ${text}`.trim(), now = Date.now();
    const all = own ? raw.replace(new RegExp(`(?<![\\p{L}\\p{N}])${own.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'giu'), 'Asku') : raw;
    if (final) this.unfinished = raw;
    const end = (said: string | null): void => {
      this.wait = null; this.loud = false; this.hailed = 0; this.sure = null; this.unfinished = ''; this.began = 0; if (this.state.heard) this.set({ heard: '' });
      void this.helper.call('speech_next').catch(() => {}); if (said) this.request(said); this.handed = Date.now();
    };
    if (this.settleSoon && /\b(?:stop|no|nope|wait|don['’]?t|do not|cancel|hold on|never ?mind)\b/i.test(all)) { end(null); return this.answerSoon(false); }
    if (this.busy && /^(?:(?:no|ok|okay|please)[, ]+)*(?:stop|cancel|wait|hold on)(?: (?:it|that|now|please))*[.!]*$/i.test(all)) { end(null); return this.stop(); }
    const part = withName(all, (w) => !!this.quick(w) || (this.waiting() && (plainYes(w) || no.test(w))));
    if (!part) {
      if (this.state.heard) this.set({ heard: '' }); if (all.split(/\s+/).length > 80) return end(null);
      this.wait = setTimeout(() => {
        // It may have been the person after all. He says once how to reach him, and not for every line of a film.
        const order = !!this.quick(all) || (all.split(/\s+/).length <= 12 && /^(?:(?:can|could|will) you |please |hey |now )*(?:open|play|pause|stop|close|search|find|go (?:to|back)|show|turn|minimi[sz]e|scroll|skip|increase|decrease|summari[sz]e)\b/i.test(all));
        const maybe = !this.busy && !this.waiting() && (this.state.mode === 'rest' || this.state.mode === 'reply') && Date.now() - this.hinted > 90_000 && order; end(null);
        if (maybe) { this.hinted = Date.now(); const reply = '**Was that for me?** Something is playing, so please say “Asku” first.'; this.tell(reply); setTimeout(() => { if (this.state.mode === 'reply' && this.state.reply === reply) this.set({ mode: 'rest', reply: '' }); }, 6000); }
      }, 1500);
      return;
    }
    this.hailed ||= now; this.began ||= now; this.set({ heard: understand(part, this.store.settings.words) });
    // The film talks on and its words land behind theirs. A command that was clear by itself is kept as it was, unless it goes on.
    const whole = !this.agent.running && !!this.quick(part);
    if (whole) { if (this.sure?.words !== part) this.sure = { words: part, at: now }; }
    else if (this.sure && (!part.startsWith(this.sure.words) || /^[, ]*(?:and|then|or|for|on|in|at|to|of|with|from|by|about)\b/i.test(part.slice(this.sure.words.length)))) this.sure = null;
    const wait = Math.min(pauseAfter(part, whole), this.hailed + 8000 - now, this.sure ? this.sure.at + 900 - now : Infinity), said = this.sure?.words ?? part;
    this.wait = setTimeout(() => end(said), Math.max(0, wait));
  }
  /**
   * A longer request that is clear by itself. Should more come after all, he starts again with the whole sentence (see
   * request). What gets written, sent, bought or kept is not taken back that way, and a name may go on, so those wait longer.
   */
  private near(all: string): boolean {
    const t = all.trim(), names = this.installed.names; if (this.camera.open || !asks(t)) return false; if (findRoute(this.store.settings.routes, t) || at(t) !== null) return true;
    if (/\b(?:repl(?:y|ies)|tell|text|message|dm|e-?mail|mail|send|share|write|type|say|post|comment|note|delete|remove|erase|clear|empty|trash|cancel|pay|buy|order|book|call)\b/i.test(t)) return false;
    return t.split(/\s+/).length > 5 && !message(t, names) && !piece(t) && !pageIn(t) && !moment(t) && !wanted(t)?.buy && !readRequest(t, new Date()) && !readFact(t) && !this.watcher.read(t) && !clipAsk(t, null) && !lead(t, null) && mostViewed(t, null) === null;
  }
  /** Set once the screen was read ahead for the sentence being said now. */
  private readied = false; private early: NodeJS.Timeout | null = null;
  /** While they speak, and again in the pause after it, a model gets ready for what it will need anyway. Nothing of it shows, and nothing is done yet. */
  private ahead(all: string): void {
    if (this.early) { clearTimeout(this.early); this.early = null; }
    if (all.trim().split(/\s+/).length < 4 || this.busy || this.camera.open || !asks(all)) return;
    if (!this.readied) { this.readied = true; const who = this.pick(all); if (who.provider === 'local' && this.engine.awake(who.model)) this.warm(who); }
    this.early = setTimeout(() => {
      this.early = null; if (this.busy || !this.state.listening || chatter(all, Date.now() - this.answeredAt, this.state.mode === 'reply' && /\?\W*$/.test(this.state.reply), !!this.seen && inCall(this.seen.it.app, this.seen.it.window))) return;
      const who = this.pick(all), s = this.store.settings;
      if (who.provider === 'local') this.warm(who, all); else greet({ ...who, key: '', base: who.provider === 'custom' ? s.customBase : undefined });
    }, 350);
  }
  private warm(who: Who, words = ''): void {
    if (this.agent.running || !this.engine.has(who.model)) return;
    this.connect(who).then((p) => { if (!this.busy) return this.agent.warm(p, this.brief(who), this.rules(who), pointScale(who.model), words); }).catch(() => { /* said when a task starts */ });
  }
  /** True when the words just heard are being dictated into a text box of another app. He does not wait long for the answer. */
  private async inBox(said: string): Promise<boolean> {
    const shot = await Promise.race([this.helper.call<Snapshot>('snapshot', { image: false, elements: true, excludePids: [process.pid] }).catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 900))]);
    const box = shot?.elements?.find((e) => e.focused && /text|search|combo|edit/i.test(e.role) && e.value.length >= 8);
    return !!box && dictated(said, box.value);
  }
  private request(text: string, looked = false): void {
    // With the microphone always on, a cough or an "uh" is not a request.
    const said = text.replace(/\b(u+h+|u+m+|h+m+|er+|ah+|mm+)\b[,.]?/gi, '').trim();
    if (!/[\p{L}\p{N}]{2}/u.test(said)) return;
    // In front of the camera people talk to each other. Only what is meant for Asku counts.
    // Once its window is minimized or under another one, they are doing something else, and he hears them as always.
    if (this.camera.open && !this.camera.away && !this.settleApproval && !this.settleSoon && !this.settleQuestion && !byName(said) && !cameraWords(said, this.camera) && !seenProduct(said) && !aboutWindow(said, this.quick(said))) return;
    if (onlySwearing(said)) return;
    // While he takes notes of a call, what is said belongs to the call. Only his name, or words about the notes, are for him.
    if (this.notes.since && !this.settleApproval && !this.settleSoon && !this.settleQuestion && !this.settleMore && !byName(said) && !this.notes.meant(said)) return;
    // Dictating to another app with his microphone on: the words land in that app's box, and they are not for him.
    if (!looked && !byName(said) && said.split(/\s+/).length >= 5 && !this.quick(said) && !this.settleApproval && !this.settleSoon && !this.settleQuestion && !this.settleMore && !this.agent.running && !this.starting && !this.teach) { void this.inBox(said).then((there) => { if (!there) this.request(text, true); }, () => this.request(text, true)); return; }
    const waiting = this.settleApproval || this.settleSoon || this.settleQuestion || this.settleMore || this.state.soon, busy = this.agent.running || this.starting;
    if (!waiting && busy && gibberish(said)) return;
    const call = !!this.seen && inCall(this.seen.it.app, this.seen.it.window), clear = hearRoute(hearName(said), this.store.settings.routes.map((r) => r.name)), mine = !call || byName(said);
    if (!waiting && !busy && !this.teach && !(mine && teachAsk(clear)) && !(mine && routeSaid(this.store.settings.routes, clear, this.lastRoute)) && !this.quick(said) && !seenProduct(said) && !(mine && this.meant(clear)) && chatter(said, Date.now() - this.answeredAt, this.state.mode === 'reply' && /\?\W*$/.test(this.state.reply), !!this.seen && inCall(this.seen.it.app, this.seen.it.window))) { void this.inFront().catch(() => {}); return; }
    // Asku began to think while they only took a breath. Nothing has been touched yet, so he starts again with the whole sentence.
    if (!waiting && this.agent.running && this.aloud && !this.agent.hands && !this.drawn && this.spoken.words && this.began - this.handed < 3500) {
      const whole = `${understand(this.spoken.words, this.store.settings.words)} ${this.learnWords(spokenAddress(respell(said).text))}`;
      this.spoken = { words: whole, at: Date.now() }; this.rejoined = whole; this.set({ status: 'Listening' }); return this.agent.stop();
    }
    this.byVoice = true;
    const before = this.spoken.words, soon = !!before && this.began - this.handed < 7000, spelt = respell(said), words = asOnScreen(this.learnWords(spokenAddress(spelt.text), spelt.learned), this.titles);
    // They stopped to think and then went on. It is one sentence, so what came before belongs to it.
    if (soon && goesOn(said) && !this.listing && !this.agent.running && !this.starting && !this.settleApproval && !this.settleQuestion && !this.state.soon && !this.camera.open) {
      const whole = `${understand(before, this.store.settings.words)} ${words}`; this.spoken = { words: whole, at: Date.now() };
      return void this.run(whole, this.quick(before) || this.quick(whole) ? '' : pausedNote);
    }
    this.submit(words);
  }
  /** Words that are for him although they sound like talk in the room: "I'll call you Jarvis". */
  private meant(said: string): boolean { return !!this.listing || !!readNaming(said, this.store.settings.name, this.installed.names); }
  /** Titles on the public page in front, such as videos. They are the likeliest names to hear next, and never leave this computer. */
  private titles: string[] = []; private around: NodeJS.Timeout | null = null;
  private lookAround(wait = 700): void {
    if (this.around) clearTimeout(this.around);
    this.around = setTimeout(async () => {
      this.around = null; if (!this.state.listening || this.busy) return;
      const shot = await this.helper.call<Snapshot>('snapshot', { image: false, limit: 200, excludePids: [process.pid] }).catch(() => null), s = this.store.settings;
      const site = shot && !isBlockedApp(shot.app, s.blockedApps) ? siteInFront(shot) : null; if (!shot || !site || site === 'new tab' || site === 'web' || site === 'linkedin') return;
      this.titles = [shot.window, ...shot.elements.filter((e) => e.role === 'tab' || (e.role === 'link' && e.name.length > 12)).map((e) => e.name)].slice(0, 80);
      void this.helper.call('speech_hints', { hints: hintsWith(s.name, [...namesOn(this.titles), ...hintsFor(s.words, s.memory, this.installed.names, englishOf(s.language))].slice(0, 100)) }).catch(() => {});
    }, wait);
  }
  /** Learns a name from a correction or from saying it again, then reads the words the way this person means them. */
  private learnWords(said: string, spelt: Word[] = []): string {
    if (spelt.length) { this.store.set({ words: keepWords(this.store.settings.words, [...spelt, ...namesIn(said).filter((w) => w.means.includes('@'))]) }); this.onDone(); }
    const s = this.store.settings, before = Date.now() - this.spoken.at < 120_000 ? this.spoken.words : '', fixed = readCorrection(said, before), learned = fixed.length ? fixed : s.learn && before ? saidAgain(before, said) : [];
    if (learned.length) { this.store.set({ words: keepWords(s.words, learned) }); this.onDone(); }
    this.spoken = { words: said, at: Date.now() };
    return fixed.length ? said : understand(said, this.store.settings.words);
  }
  /** What they type is spelled the way they want it. */
  typed(text: string): void {
    this.byVoice = false;
    // Their own phone number or email is for forms. The names and addresses learned here go to the model.
    const s = this.store.settings, learned = this.asksDetail || readDetail(text) || signup(text)?.email ? [] : [...readCorrection(text, this.spoken.words), ...(s.learn ? namesIn(text) : [])];
    if (learned.length) { this.store.set({ words: keepWords(s.words, learned) }); this.onDone(); }
    this.submit(text);
  }

  /** The person's own mouse and keys always win. Anything over Asku's own bar is not a takeover. */
  private touched(e: { kind: string; x: number; y: number }): void {
    this.lastTouch = Date.now();
    if (process.env.ASKU_TRACE) console.log(`touched ${e.kind} ${e.x},${e.y} running ${this.agent.running} hands ${this.agent.hands} mode ${this.state.mode} bar ${JSON.stringify(this.bar.getBounds())}`);
    if (this.looking && Date.now() - this.looking.since > 700 && !(e.kind === 'key' && this.bar.isFocused())) {
      const p = toDip(e.x, e.y), b = this.bar.getBounds();
      if (p.x < b.x - 20 || p.x > b.x + b.width + 20 || p.y < b.y - 40 || p.y > b.y + 170) { this.looking.hands = true; this.looking.quit.abort(); }
      return;
    }
    if (this.writing && this.state.mode === 'work' && Date.now() - this.startedAt > 700 && !(e.kind === 'key' && this.bar.isFocused())) {
      const p = toDip(e.x, e.y), b = this.bar.getBounds();
      if (p.x < b.x - 20 || p.x > b.x + b.width + 20 || p.y < b.y - 40 || p.y > b.y + 170) { this.writing.abort(); this.set({ ...structuredClone(restingBar), listening: this.state.listening }); }
      return;
    }
    if (this.settleSoon) {
      const p = toDip(e.x, e.y), b = this.bar.getBounds(), over = p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height;
      if (e.kind === 'key' ? !this.bar.isFocused() : !over) this.answerSoon(false);
      return;
    }
    if (!this.agent.running || this.agent.paused || this.agent.waiting || this.state.mode !== 'work' || Date.now() - this.startedAt < 700) return;
    if (e.kind === 'key' && this.bar.isFocused()) return;
    const p = toDip(e.x, e.y), b = this.bar.getBounds();
    if (p.x >= b.x - 20 && p.x <= b.x + b.width + 20 && p.y >= b.y - 40 && p.y <= b.y + 170) return;
    // While Asku only thinks, draws or edits a file, they can go on working.
    this.touchedAt = Date.now(); if (!this.agent.hands) return;
    this.agent.pause();
    this.set({ mode: 'paused', status: 'You have control' });
  }

  // A task

  private quick(words: string, site: Site | null = null, app?: string): Quick[] | null { return findRoute(this.store.settings.routes, words) ? null : instant(words, { apps: this.installed.names, mac: isMac, site, app }); }
  /** What the person is looking at: the app and the title of its window. */
  /** Moves the window in front, or the named app's. A video on a page has its own button for the whole screen. */
  private async moveWindow(q: { how: How; app: string | null; video: boolean }, blocked: string[]): Promise<boolean> {
    const view = () => this.helper.call<Snapshot>('snapshot', { image: false, elements: q.how === 'full' || q.how === 'leave', excludePids: [process.pid] }); let named = '';
    if (q.app) { if (isBlockedApp(q.app, blocked)) return false; named = await this.computer().openApp(q.app); }
    let shot = await view(); const theirs = () => !named || [named, q.app!].some((n) => { const a = n.trim().toLowerCase(), b = shot.app.trim().toLowerCase(); return !!b && (a.includes(b) || b.includes(a)); });
    // The app they named may take a moment. Another one in front is never moved in its place.
    for (const until = Date.now() + 1500; !theirs() && Date.now() < until && !this.starting?.stopped; ) { await sleep(120); shot = await view(); }
    if (!theirs() || this.starting?.stopped) return false; const at = { pid: shot.pid, own: process.pid };
    if (isBlockedApp(shot.app, blocked)) return false;
    if (!q.app && (q.how === 'full' || q.how === 'leave') && browsers.test(shot.app)) {
      const it = shot.elements.find((e) => e.role === 'button' && (q.how === 'full' ? /^(?:enter )?full ?screen\b/i : /^(?:exit|leave) full ?screen\b/i).test(e.name));
      if (it) { await this.helper.call('click', { element: it.id, button: 'left', count: 1, restorePointer: true }); return true; }
      if (q.video) return false;   // no player on this page yet, so finding the video is the first step
    }
    if (!isMac && (q.how === 'full' || q.how === 'leave') && browsers.test(shot.app)) { await this.helper.call('key', { keys: 'f11', ...at }); return true; }
    // "On one side": the half that is free, and he says which. The next window he opens takes the other one.
    const how = q.how === 'side' ? freeSide(await this.desk(), shot.pid) : q.how; if (q.how === 'side') this.sided = { side: how as 'left' | 'right', at: Date.now() };
    await this.helper.call('arrange', { how, excludePids: [process.pid], ...at }, 6000); return true;
  }
  /** Where "on one side" put a window, for what he says and for the window that comes next. */
  private sided: { side: 'left' | 'right'; at: number } | null = null;
  /** The windows on the display in front. A helper that can't say gives an empty desk, on which the left half is free. */
  private desk(): Promise<Desk> { return this.helper.call<Desk>('windows', { excludePids: [process.pid] }, 3000).then((d) => (Array.isArray(d?.windows) && d.area?.length === 4 ? d : { windows: [], area: [0, 0, 0, 0] as [number, number, number, number] }), () => ({ windows: [], area: [0, 0, 0, 0] as [number, number, number, number] })); }
  /** An app he just opened goes on the half that is free, when a window was put on one side a little while ago and still stands there. */
  private async beside(pid: number): Promise<void> {
    if (!this.sided || Date.now() - this.sided.at > 600_000 || !pid) return;
    const free = besides(await this.desk(), pid); if (!free) return;
    this.sided = null;   // one window beside it, not every app from now on
    await this.helper.call('arrange', { how: free, excludePids: [process.pid], pid, own: process.pid }, 6000).catch(() => {});
  }
  private async inFront(): Promise<{ app: string; window: string; pid?: number }> {
    const it = await this.helper.call<Snapshot>('snapshot', { image: false, elements: false, excludePids: [process.pid] }).catch(() => ({ app: '', window: '' }));
    this.seen = it.app ? { it, at: Date.now() } : null; return it;
  }
  /** The answer of a moment ago, for the steps before the first one that changes anything. */
  private seen: { it: { app: string; window: string; pid?: number }; at: number } | null = null;
  private async stillInFront(): Promise<{ app: string; window: string; pid?: number }> { return this.seen && Date.now() - this.seen.at < 300 ? this.seen.it : this.inFront(); }
  /** Goes on in the same tab when that is what a person would do, and opens a new one otherwise. */
  private async openPage(url: string): Promise<void> {
    let front = await this.stillInFront(); this.seen = null;
    // YouTube is open in the browser behind the app in front: a person would go back to it, not open it twice.
    if (isMac && !browsers.test(front.app.trim()) && sameTab('youtube', url)) {
      const behind = await this.helper.call<{ pid?: number; app?: string; window?: string }>('browser_page').catch(() => ({} as { pid?: number; app?: string; window?: string }));
      if (behind.pid && behind.app && siteInFront({ app: behind.app, window: behind.window ?? '' }) === 'youtube' && !isBlockedApp(behind.app, this.store.settings.blockedApps)) {
        await this.helper.call('focus', { pid: behind.pid }).catch(() => {});
        for (const until = Date.now() + 1200; Date.now() < until && !this.starting?.stopped; await sleep(80)) { const now = await this.inFront(); if (now.pid === behind.pid && siteInFront(now) === 'youtube') { front = now; break; } }
        this.seen = null;
      }
    }
    if (sameTab(siteInFront(front), url) && !isBlockedApp(front.app, this.store.settings.blockedApps)) {
      // Keys go to this browser or nowhere: in a chat that comes to the front meanwhile, the Return would send.
      const pc = this.computer(), c = isMac ? 'cmd' : 'ctrl', was = this.place; this.place = front.pid && front.pid !== process.pid ? front.pid : 0;
      // The browser may finish an address by itself while it is typed. Delete takes that away.
      try {
        await pc.key(`${c}+l`); await sleep(60); await pc.type(url); await pc.key('delete'); await pc.key('enter'); return; } catch { /* a new tab always works */ } finally { this.place = was; }
    }
    await this.helper.call('open_url', { url });
  }
  /** YouTube is in front and nothing is being written there, so its own keys reach the video. Unsure counts as no. */
  private async pageHears(): Promise<boolean> {
    const shot = await this.helper.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] });
    return siteInFront(shot) === 'youtube' && shot.elements.length > 0 && !shot.elements.some((e) => e.focused && /^(?:textfield|textarea|password)$/.test(e.role));
  }
  /** Done here and now, with no model. A step that fails hands the whole thing to the model. */
  private async fast(words: string, steps: Quick[]): Promise<boolean> {
    if (steps[0]!.do === 'settings') { this.set({ mode: 'rest' }); this.onSettings(); return true; }
    const started = Date.now(), pc = this.computer(), last = steps.at(-1)!, blocked = this.store.settings.blockedApps;
    const verb = (q: Quick) => (q.do === 'app' ? `Opening ${q.name}` : q.do === 'folder' ? `Opening ${q.name[0]!.toUpperCase()}${q.name.slice(1)}` : q.do === 'url' ? `Opening ${q.name}` : q.do === 'scroll' ? 'Scrolling' : q.do === 'window' ? 'Moving the window' : q.do === 'quit' ? `Closing ${q.name}` : q.do === 'file' ? 'Looking for it' : 'On it');
    if (steps.some((q) => q.do === 'app' && isBlockedApp(q.name, blocked))) return false;
    this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: verb(steps[0]!) });
    let told = '';
    try {
      for (const [i, q] of steps.entries()) {
        const next = steps[i + 1], keyboard = next?.do === 'keys' || next?.do === 'type' || next?.do === 'window';
        // Opening a shortcut on Windows starts a second window of an app that is already open. The helper brings the open one forward.
        if (q.do === 'app') { const at = this.installed.path(q.name); if (keyboard || !at || !isMac) await pc.openApp(q.name); else { const problem = await shell.openPath(at); if (problem) throw new Error(problem); } }
        else if (q.do === 'folder') await pc.openApp(q.name);
        else if (q.do === 'file') {
          const it = await findFile(q, { downloads: app.getPath('downloads'), desktop: app.getPath('desktop'), documents: app.getPath('documents') }); if (!it || this.starting?.stopped) return false;
          if ('open' in it && await shell.openPath(it.open.path)) return false;
          told = 'open' in it ? `Opened “${it.open.name}”.` : it.say;
        }
        else if (q.do === 'window') { if (!await this.moveWindow(q, blocked)) return false; }
        else if (q.do === 'quit') await this.helper.call('quit_app', { name: q.name, own: process.pid });   // never Asku himself
        else if (q.do === 'url') {
          // "Open Brave and search": in the browser they named, whichever one this computer uses otherwise.
          const named = steps.slice(0, i).findLast((x) => x.do === 'app' && browsers.test(x.name));
          if (q.url.startsWith('maps:')) await shell.openExternal(q.url);
          else if (q.url.startsWith('settings:')) await shell.openExternal(settingsPage(q.url.slice(9), isMac));
          else if (steps.length === 1 || steps.every((x, n) => n === i || x.do === 'scroll')) {
            await this.openPage(q.url); if (next?.do === 'scroll') await sleep(1800);
            // A new Google file takes a few seconds. Said before it is there, the next words would be typed somewhere else.
            const kind = ({ sheets: 'sheets', docs: 'docs', slides: 'slides', forms: 'forms' } as Record<string, string>)[/^https:\/\/(\w+)\.new\b/.exec(q.url)?.[1] ?? ''];
            if (kind) { let there = false; for (const until = Date.now() + 12_000; !there && Date.now() < until && !this.starting?.stopped; there || await sleep(150)) there = new RegExp(`^untitled .*google ${kind}`, 'i').test((await this.inFront()).window); if (there) await sleep(1500); }
          } else if (named?.do !== 'app' || !await this.openIn(named.name, q.url)) await shell.openExternal(q.url);
        }
        else if (q.do === 'keys' || q.do === 'type') {
          // While they type to Asku on Windows his own bar is in front. The keys go to the app they came from.
          // A big app such as Excel takes a while to start. Keys pressed before it is there go somewhere else.
          const from = i ? steps[i - 1]! : null; if (from?.do === 'app') { let up = false; for (const until = Date.now() + 20_000, t = Date.now(); !up && Date.now() < until && !this.starting?.stopped; up || await sleep(120)) { const now = await this.inFront(); up = sameApp(now.app, from.name) && (!!now.window || Date.now() - t > 2500); } if (!up) throw new Error('not there'); if (/excel|word|powerpoint/i.test(from.name)) await sleep(700); }
          const { apps } = await this.helper.call<{ apps: { name: string; pid?: number; front: boolean }[] }>('apps'), front = apps.find((a) => a.front && a.pid !== process.pid) ?? apps.find((a) => !!a.pid && a.pid === this.front);
          if (isBlockedApp(front?.name ?? '', blocked)) throw new Error('blocked');
          // YouTube's keys are plain letters. In a search box or a comment they would be typed.
          if (q.do === 'keys' && q.page && !(i && 'page' in steps[i - 1]!) && !await this.pageHears()) throw new Error('typing');
          this.place = front?.pid && front.pid !== process.pid ? front.pid : 0;   // the words and their Return belong together
          const book = q.do === 'keys' && newFile(q.say) ? (await this.inFront()).window : null;
          if (q.do === 'keys') { await pc.key(q.keys); if (next?.do === 'type') await sleep(150); } else { await pc.type(q.text); if (q.enter) await pc.key('enter'); }
          this.place = 0;
          // Said only when it is true: the new book has a window of its own.
          if (book !== null) { let there = false; for (const until = Date.now() + 5000; !there && Date.now() < until && !this.starting?.stopped; there || await sleep(120)) { const now = await this.inFront(); there = /excel|word|powerpoint/i.test(now.app) && !!now.window && now.window !== book; } if (!there) {
            // Office that was never set up stands at its welcome window, and no file opens until they have gone through it.
            const now = await this.helper.call<Snapshot>('snapshot', { image: false, limit: 200, excludePids: [process.pid] }).catch(() => null);
            if (now && /excel|word|powerpoint/i.test(now.app) && now.elements.some((e) => /^(?:get started with (?:office|microsoft)|sign in to (?:office|microsoft|activate)|activate (?:office|microsoft))/i.test(e.name.trim()))) { this.tell(`**${now.app} wants to be set up first.** It is showing its welcome window. Please go through that once, then ask me again.`); return true; }
            throw new Error('no new file');
          } }
        } else if (q.do === 'scroll') { const p = screen.getCursorScreenPoint(), d = isMac ? p : screen.dipToScreenPoint(p); await pc.scroll(d.x, d.y, 0, q.dy); }
      }
      // "Keep that on one side", then "open Word": the new window takes the half that is free.
      if (steps.length === 1 && last.do === 'app' && this.sided) for (const until = Date.now() + 2500; Date.now() < until && !this.starting?.stopped; await sleep(150)) { const now = await this.inFront(); if (now.pid && sameApp(now.app, last.name)) { await this.beside(now.pid); break; } }
    } catch { return false; }
    const find = steps.findLast((q) => q.do === 'url' && /youtube\.com\/results\?/.test(q.url)); if (find?.do === 'url') this.sought = { what: searched(find.url), at: Date.now() };
    const ms = Date.now() - started, reply = last.do === 'file' ? told : last.do === 'say' ? last.text : last.do === 'keys' ? last.say : last.do === 'window' ? (last.how === 'side' && this.sided ? windowSays[this.sided.side] : windowSays[last.how]) : last.do === 'scroll' || last.do === 'type' ? '' : last.do === 'url' && /[?&](?:search_query|q|k|_nkw)=/.test(last.url) && last.name !== 'the weather' ? `Searched ${last.name} for “${searched(last.url)}”.` : `${verb(last).replace('Opening', 'Opened').replace('Closing', 'Closed')}.`;
    const lastApp = steps.findLast((q) => q.do === 'app' || q.do === 'quit'); const settings = steps.findLast((q) => q.do === 'url' && q.url.startsWith('settings:')); if (settings) this.openedApp = { name: isMac ? 'System Settings' : 'Settings', at: Date.now() }; else if (lastApp) this.openedApp = lastApp.do === 'app' ? { name: lastApp.name, at: Date.now() } : null;
    this.store.record({ id: randomUUID(), at: started, task: words, outcome: 'done', reply, steps: [{ text: verb(steps[0]!), ms }], ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone();
    this.answeredAt = Date.now();
    this.set({ mode: reply ? 'reply' : 'rest', reply, steps: [], ms, cost: 0, canSave: false }); if (last.do === 'app' && !browsers.test(last.name)) void this.watchPrompt(last.name).catch(() => {});
    // Nothing to read here, so it leaves by itself. An answer stays.
    if (last.do !== 'say' && last.do !== 'file') setTimeout(() => { if (this.state.mode === 'reply' && this.state.reply === reply) this.set({ mode: 'rest', reply: '' }); }, 1600);
    return true;
  }

  /** A page in one certain browser. False when that browser can't be asked that way. */
  private async openIn(browser: string, url: string): Promise<boolean> {
    const path = this.installed.path(browser); if (!path || !/^https?:/i.test(url)) return false;
    try {
      const [file, args] = isMac ? ['/usr/bin/open', ['-a', path, url]] : [shell.readShortcutLink(path).target, [url]];
      return await new Promise<boolean>((done) => {
        const p = spawn(file!, args as string[], { stdio: 'ignore', detached: !isMac }); p.once('error', () => done(false));
        // On a Mac "open" says at once whether it worked. On Windows this is the browser itself, which stays.
        if (isMac) p.once('exit', (code) => done(code === 0)); else p.once('spawn', () => { p.unref(); done(true); });
      });
    } catch { return false; }
  }
  /** "Play the second one": opens that result of the page in front. False when the page doesn't say clearly which it is, or nothing came of it. */
  private async choose(words: string, site: Site, n: number): Promise<boolean> {
    const started = Date.now(); this.clear();
    this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: 'Finding it' });
    try {
      const look = () => this.helper.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] });
      // A page that is still loading has no results yet.
      const shop = Object.hasOwn(shopName, site), list = () => shop ? offers(shot.elements, site).map((o) => o.it) : results(site, shot.elements);
      let shot = await look(), it = list()[n];
      for (const until = Date.now() + 5000; !list().length && Date.now() < until && siteInFront(shot) === site && !this.starting?.stopped; it = list()[n]) { await sleep(150); shot = await look(); }
      // In a small window the third one is below the edge, or only a sliver of it shows. They are counted from the top while it scrolls.
      const order = list().map((e) => e.name), whole = (e: { rect: number[] } | undefined) => !!e && e.rect[3]! >= 14;
      // A row of Shorts in between fills the page for a while, so the place to scroll at stays the same.
      const [x, y, w, h] = list()[0]?.rect ?? [0, 0, 0, 0];
      for (let i = 0; !whole(it) && w && i < 14 && siteInFront(shot) === site && !this.starting?.stopped; i++) {
        await this.helper.call('scroll', { x: x + w / 2, y: y + h / 2, dx: 0, dy: 16 }); await sleep(260); shot = await look();
        for (const e of list()) if (!order.includes(e.name)) order.push(e.name);
        it = list().find((e) => e.name === order[n])!;
      }
      if (!it || siteInFront(shot) !== site || isBlockedApp(shot.app, this.store.settings.blockedApps) || this.starting?.stopped) return false;
      const title = titleOf(it.name), say = site === 'youtube' ? 'Playing' : 'Opening'; this.set({ status: `${say} ${title.slice(0, 40)}` });
      await this.helper.call('click', { element: it.id, button: 'left', count: 1, restorePointer: true });
      let there = false; for (const until = Date.now() + 4000; !there && Date.now() < until && !this.starting?.stopped; await sleep(60)) there = (await this.inFront()).window !== shot.window;
      if (!there) return false;
      const ms = Date.now() - started, reply = `${site === 'youtube' ? 'Playing' : 'Opened'} “${title}”.`;
      this.store.record({ id: randomUUID(), at: started, task: words, outcome: 'done', reply, steps: [{ text: `${say} “${title}”`, ms }], ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone();
      this.answeredAt = Date.now(); this.set({ mode: 'reply', reply, steps: [], ms, cost: 0, canSave: false });
      setTimeout(() => { if (this.state.mode === 'reply' && this.state.reply === reply) this.set({ mode: 'rest', reply: '' }); }, 2400);
      return true;
    } catch { return false; }
  }

  /** The only way to a yes for a message: by itself after a moment when they chose that and it is a simple one, otherwise by asking. */
  private async maySend(text: string, where: string, task: string, place: Place, signal: AbortSignal): Promise<boolean> {
    if (!this.bySound && (this.store.settings.autoSend || this.store.settings.auto) && !wantsAsking(this.store.settings.instructions) && (this.store.settings.auto || simpleMessage(text, task, place))) return this.soon({ text, where }, signal);
    const mine = this.person().approve({ guard: 'send', title: guardNames.send, detail: `To ${where}`, preview: text }, signal), settle = this.settleApproval;
    const { yes } = await mine; if (this.settleApproval === settle) this.settleApproval = null;
    return yes && !signal.aborted;
  }
  /** "Send this in Claude Code: …": written at once and sent after a yes. False, with nothing typed, when the place isn't clear. */
  private async messageNow(words: string, m: Message | null = message(words, this.installed.names)): Promise<boolean> {
    if (!m) return false;
    const s = this.store.settings, mine = s.instructions, host = m.app === 'Claude Code' ? 'Claude' : m.app, off = (app: string) => isBlockedApp(app, s.blockedApps) || !!against(mine, app);
    // What they want for messages in general takes a model to follow. Card numbers are never typed.
    if (off(m.app) || off(host) || touches(mine, [{ do: 'app', name: m.app }]) || /\b(?:send|sending|sent|messag\w*|texts?|texting|chats?|repl(?:y|ies|ying)|dms?|sign)\b/i.test(mine) || hasCardNumber(m.text)) return false;
    const started = Date.now(), quit = new AbortController(), over = () => quit.signal.aborted || !!this.starting?.stopped, where = m.to ? `${m.to} on ${m.app}` : m.app; if (this.starting) this.starting.quit = quit;
    this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: `Writing to ${m.to ?? m.app}`.slice(0, 48) });
    void this.helper.call('watch', { on: true }).catch(() => {});
    const see = () => this.helper.call<Snapshot>('snapshot', { image: false, limit: 400, excludePids: [process.pid] }).catch(() => null), pc = this.computer();
    const rest = () => { if (this.state.mode === 'work' || this.state.mode === 'approve') this.set({ ...structuredClone(restingBar), listening: this.state.listening }); return true; };
    const done = (reply: string, step: string) => {
      const ms = Date.now() - started;
      this.store.record({ id: randomUUID(), at: started, task: words, outcome: 'done', reply, steps: [{ text: step, ms }], ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.agent.told(words, reply); this.onDone();
      this.answeredAt = Date.now(); this.set({ mode: 'reply', reply, approval: null, steps: [], ms, cost: 0, canSave: false }); return true;
    };
    let shot = await see(), box = shot && isPlace(shot.app, m.app) && !off(shot.app) ? writeIn(shot, m.app) : null;
    // A plain shell in front is not where Claude Code is, so its own app comes next.
    if (!shot || !isPlace(shot.app, m.app) || (!box && isTerminal(shot.app))) {
      if (!this.installed.names.some((a) => isPlace(a, host)) || over()) return false;
      this.set({ status: `Opening ${host}` });
      try { await this.helper.call('open_app', { name: host }); } catch { return false; }
      for (const from = Date.now(); !box && Date.now() - from < 4000 && !over(); ) { shot = await see(); box = shot && isPlace(shot.app, host) ? writeIn(shot, m.app) : null; if (!box) await sleep(100); }
    }
    if (!shot || !box || over() || off(shot.app) || (m.to && !theirs(shot, m.to, box))) return false;
    // From here on something may be written, so a model never starts over: it would be there twice.
    const at = shot, here = (now: Snapshot | null): now is Snapshot => !!now && now.pid === at.pid && title(now.window) === title(at.window) && (!m.to || theirs(now, m.to, box));
    const left = (why: string) => done(`**It’s written, but not sent.** ${why}`, `Wrote to ${where}`);
    this.place = at.pid; this.writing = quit; this.startedAt = Date.now() - 700; this.set({ status: `Writing to ${m.to ?? m.app}`.slice(0, 48) });
    try {
      // In short pieces, so Stop and their own mouse and keys are heard in between.
      const all = [...m.text]; for (let i = 0; i < all.length && !over(); i += 60) await pc.type(all.slice(i, i + 60).join(''), i || isTerminal(at.app) ? undefined : box.id);
    }
    catch { this.writing = null; return over() ? rest() : done(`**I stopped writing to ${where}.** Nothing was sent. Look at what is in the box first.`, `Started writing to ${where}`); }
    this.writing = null; if (over()) return rest();
    let now = await see();
    for (let i = 0; i < 5 && !over() && here(now) && !holds(now, m.app, m.text); i++) { await sleep(80); now = await see(); }
    if (over()) return rest();
    if (!here(now) || !holds(now, m.app, m.text)) return left('I can’t see the exact words in the box, so please check them.');
    const yes = await this.maySend(m.text, where, words, { app: at.app, window: at.window, field: box.name, ...(isTerminal(at.app) ? { shows: box.value } : {}) }, quit.signal);
    if (over()) return rest(); if (!yes) return left('It’s still in the box.');
    this.set({ mode: 'work', approval: null, status: 'Sending' });
    // The bar gives the keyboard back first, so what is checked is what gets the Return.
    await this.releaseKeyboard(); this.writing = quit; now = await see();
    if (over()) { this.writing = null; return rest(); }
    if (!here(now) || !holds(now, m.app, m.text)) { this.writing = null; return left('The window or the words changed in the meantime.'); }
    this.place = at.pid; let pressed = true; try { await pc.key('enter'); } catch { pressed = false; }
    this.writing = null; if (!pressed) return left('Another window came to the front.');
    // One Return and never a second: only looking from here on. A new chat may get a title, so the app is enough.
    for (const until = Date.now() + 2500; Date.now() < until; await sleep(100)) { now = await see(); if (now && now.pid === at.pid && writeIn(now, m.app)) return done('**Sent.**', `Sent to ${where}`); if (over()) break; }
    // Too late to take it back, so they have to know.
    if (over()) return done(`**Stopped, but I had already pressed Return.** Please look at ${m.app}.`, `Pressed Return in ${m.app}`);
    return now?.pid === at.pid && holds(now, m.app, m.text) ? left('I pressed Return once, and the words are still in the box.') : done(`**I pressed Return, but I can’t tell whether it was sent.** Please look at ${m.app}.`, `Pressed Return in ${m.app}`);
  }
  /** "Write a packing list" with an empty page in front: typed while the model is still writing it. False when that is not the case, or when nothing came. */
  private async writeNow(words: string): Promise<boolean> {
    const s = this.store.settings, src = fromNotes(words), page = this.page; let inApp = src ? (src.app ? { app: src.app, text: src.ask } : null) : pageIn(words);
    if (page && !src && !inApp && Date.now() - page.at < 1_800_000 && reworks(words)) { const did = await this.rework(words, page); if (did) return true; if (this.starting?.stopped) return true; }
    const ask = src?.ask ?? inApp?.text ?? words, kind = src?.kind ?? piece(ask); if (!kind && !(page && oneMore(words, page.text))) return false;
    const started = Date.now(), see = () => this.helper.call<Snapshot>('snapshot', { image: false, limit: 160, excludePids: [process.pid] }).catch(() => null);
    // "From my notes": they are read first, while they are still where they were, and what they say is all that gets written.
    let notes: Notes | null = null;
    if (src) {
      this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: 'Reading your notes' });
      notes = await this.readNotes(src); if (this.starting?.stopped) return true;
      if (!notes) { this.tell(src.file || src.hint ? `**I can’t find those notes.** Nothing that is open fits “${src.hint || 'notes'}”, and no file by that name is on your Desktop, in Documents or in Downloads. Open them and ask me again.` : '**I don’t see your notes.** Open them in Notes, TextEdit, Word or another app for writing and ask me again, or tell me the name of the file.'); return true; }
      // No app named: a new page in the app the notes are in, or the system's plain editor for a file.
      inApp ??= { app: notes.app && /^(?:notes|textedit|pages|microsoft word|notepad|wordpad)$/i.test(notes.app) ? notes.app : isMac ? 'TextEdit' : 'Notepad', text: src.ask };
    }
    const docs = inApp?.app === 'Google Docs'; let shot = inApp ? null : await see();
    if (docs) {
      if (!kind || against(s.instructions, 'google docs') || touches(s.instructions, [{ do: 'url', url: 'https://docs.new', name: 'Google Docs' }])) return false;
      this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: 'Opening Google Docs' }); await this.openPage('https://docs.new');
      for (const until = Date.now() + 15_000; !shot && Date.now() < until && !this.starting?.stopped; await sleep(150)) if (/^untitled document.*google docs/i.test((await this.inFront()).window)) { await sleep(1800); shot = await see(); }
      if (!shot || this.starting?.stopped || !/^untitled document.*google docs/i.test(shot.window)) return false;
    } else if (inApp) {
      const mine = s.instructions; if (!kind || against(mine, inApp.app) || isBlockedApp(inApp.app, s.blockedApps)) return false;
      this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: `Opening ${inApp.app}` });
      try {
        const name = await this.openNamed(inApp.app); let asked = false;
        for (const from = Date.now(); Date.now() - from < 9000 && !this.starting?.stopped; await sleep(120)) {
          const now = await see(); if (!now || !sameApp(now.app, name)) continue; if (emptyPage(now)) { shot = now; break; }
          // A start page, or a text that is already there: a new one, once the app can take the key.
          if (!asked && Date.now() - from > (now.elements.length > 14 ? 250 : 1200)) { asked = true; await this.helper.call('key', { keys: isMac ? 'cmd+n' : 'ctrl+n', pid: now.pid, own: process.pid }); }
        }
      } catch { return false; }
    }
    if (!shot || isBlockedApp(shot.app, s.blockedApps)) return false;
    if (inApp) await this.beside(shot.pid);
    this.place = shot.pid;
    const pc = this.computer(), done = (reply: string, step: string, who: Who | null, input: number, output: number) => {
      const ms = Date.now() - started, cost = who && input ? costOf(who.model, input, output) : 0;
      this.store.record({ id: randomUUID(), at: started, task: words, outcome: 'done', reply, steps: [{ text: step, ms }], ms, model: who ? who.model : 'no model needed', input, output, cost }); this.agent.told(words, reply); this.onDone();
      this.answeredAt = Date.now(); this.set({ mode: 'reply', reply, steps: [], ms, cost, canSave: false }); return true;
    };
    // One more line under a list he just wrote needs no model.
    const field = shot.elements.filter((e) => e.role === 'textarea').sort((a, b) => b.rect[2] * b.rect[3] - a.rect[2] * a.rect[3])[0];
    const line = page && page.app === shot.app && field && page.text.startsWith(field.value.slice(0, 120)) && field.value.length > 20 ? oneMore(words, page.text) : null;
    if (line) {
      this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: 'Adding it' });
      try { await pc.key(isMac ? 'cmd+down' : 'ctrl+end'); await pc.type(`\n${line}`); } catch { return false; }
      page!.text += `\n${line}`; return done(`**${line.slice(2)}** is on the list.`, 'Added a line', null, 0, 0);
    }
    const sheet = kind ? docs || emptyPage(shot) : null; if (!sheet) return false;
    const who = this.pick(words), quit = new AbortController(); if (this.starting) this.starting.quit = quit;
    this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: who.provider === 'local' && s.provider !== 'local' && Date.now() - this.saidOffline < 20_000 ? 'No internet, using this computer' : who.provider === 'local' && !this.engine.awake(who.model) ? 'Waking up' : `Writing the ${kind}` });
    let text = '', over = false, put = '', used = { input: 0, output: 0, cached: 0 }; this.writing = quit; this.startedAt = started;
    try {
      const facts = [...s.memory.slice(0, 20), ...(s.words.length ? [`names spelled right: ${knownNames(s.words).slice(0, 12).join(', ')}`] : [])].join('; ').slice(0, 900);
      const provider = await this.connect(who); if (quit.signal.aborted) return true;
      const whole = provider.complete({ system: notes ? notesPrompt(kind!, s.instructions) : writerPrompt(s.instructions, facts), tools: [], turns: [{ role: 'user', text: notes ? notesTurn(ask, notes, who.provider === 'local' ? 6000 : 14_000) : ask }], signal: quit.signal, max: 1500, onText: (t) => { text = t; } }).then((r) => { text = r.text; used = r.usage; }).finally(() => { over = true; });
      whole.catch(() => {});
      while (!over || put.length < ready(text, true).length) {
        if (quit.signal.aborted) break;
        // From notes the answer may be the one word that says there was nothing to go on. It is never typed.
        const all = notes && (wroteNothing(text) || !over && text.trim().length < 12) ? '' : ready(text, over); if (all.length <= put.length || !all.startsWith(put)) { if (over) break; await sleep(25); continue; }
        // Word makes a list of its own from a dash.
        const next = all.slice(put.length); if (!put) this.set({ status: `Writing the ${kind}` });
        const front = await this.inFront(); if (front.app !== shot.app) { quit.abort(); break; }
        await this.helper.call('type', { text: /\bword\b/i.test(shot.app) ? next.replace(/^- /gm, '• ') : next, whole: true, ...this.there() }, typingTime(next)); put = all;
      }
      if (quit.signal.aborted) { if (this.state.mode === 'work') this.set({ ...structuredClone(restingBar), listening: this.state.listening }); return true; }
      await whole; if (!put && notes) return done(`**I left the page empty.** Your notes in ${notes.from} say nothing about that, and I don’t make things up.`, 'Read the notes', who, used.input, used.output);
      if (!put) return false;
    } catch (e) { if (quit.signal.aborted) return true; if (!put) return false; return done(`**Only part of the ${kind} is there.** ${e instanceof Error ? e.message : ''}`.trim(), `Started the ${kind}`, who, used.input, used.output); }
    finally { this.writing = null; quit.abort(); }   // the model has nothing left to write for
    this.page = { app: shot.app, text: put, ask, at: Date.now() };
    // Google shows its page to nobody, so it is copied and read before he says that it is there.
    if (docs) { this.place = shot.pid; const read = async () => { const t = await pc.copyAll!().catch(() => null); return t; }; let got = await read();
      // Google drops a word now and then while its new page is still loading. The page holds nothing but this text, so it is written once more.
      if (got?.trim() && !onlyMine(got, put) && !this.starting?.stopped && /^untitled document.*google docs/i.test((await this.inFront()).window)) { await pc.key(isMac ? 'cmd+a' : 'ctrl+a'); await sleep(200); await this.helper.call('type', { text: put, whole: true, ...this.there() }, typingTime(put)); await sleep(900); got = await read(); }
      await pc.key('right').catch(() => {}); if (!got || !onlyMine(got, put)) return done(got?.trim() ? `**Your ${kind} may not be whole.** Please look it over in the document.` : `**I couldn’t write into the document.** It is open, so click in it and ask me again.`, `Tried to write the ${kind}`, who, used.input, used.output); }
    const odd = notes ? notInNotes(put, notes.text, ask) : [];
    return done(notes ? `**Your ${kind} is on the page, written from your notes in ${notes.from}.** It isn’t saved yet.${odd.length ? ` Please check ${odd.map((o) => `“${o}”`).join(', ')}: I don’t find ${odd.length > 1 ? 'them' : 'it'} in your notes.` : ''}` : `**Your ${kind} is on the page.**${/^(?:notes|google keep)$/i.test(shot.app.trim()) || /google docs/i.test(shot.window) ? '' : ' It isn’t saved yet.'}`, notes ? `Wrote the ${kind} from ${notes.from}` : `Wrote the ${kind}`, who, used.input, used.output);
  }
  /** "Make the whole thing shorter": the text he just wrote, once more and in its place. False, with nothing touched, when anything else stands on that page. */
  private async rework(words: string, page: NonNullable<Pilot['page']>): Promise<boolean> {
    const s = this.store.settings, started = Date.now(), front = await this.inFront(); if (!front.pid || front.app !== page.app || isBlockedApp(front.app, s.blockedApps)) return false;
    const read = () => this.helper.call<{ text: string }>('read_text', { pid: front.pid, max: 24_000 }, 5000).then((r) => r?.text ?? '').catch(() => '');
    if (!onlyMine(await read(), page.text)) return false;
    const who = this.pick(words), quit = new AbortController(); if (this.starting) this.starting.quit = quit; this.writing = quit;
    this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: 'Writing it again' });
    try {
      const provider = await this.connect(who), r = await provider.complete({ system: writerPrompt(s.instructions, ''), tools: [], turns: [{ role: 'user', text: reworkTurn(words, page.text) }], signal: quit.signal, max: 1500, onText: () => {} }), text = ready(r.text, true);
      if (quit.signal.aborted) return true; if (text.length < 8 || text.trim() === page.text.trim()) return false;
      // They may have typed or gone elsewhere while it was being thought of.
      if ((await this.inFront()).pid !== front.pid || !onlyMine(await read(), page.text)) return false;
      this.place = front.pid; await this.computer().key(isMac ? 'cmd+a' : 'ctrl+a'); await sleep(80);
      await this.helper.call('type', { text: /\bword\b/i.test(front.app) ? text.replace(/^- /gm, '• ') : text, whole: true, ...this.there() }, typingTime(text));
      this.page = { ...page, text, at: Date.now() }; const ms = Date.now() - started, reply = `**Written again, ${text.split(/\s+/).length} words instead of ${page.text.split(/\s+/).length}.** ${isMac ? 'Command' : 'Control'}+Z brings the old one back.`;
      this.store.record({ id: randomUUID(), at: started, task: words, outcome: 'done', reply, steps: [{ text: 'Wrote it again', ms }], ms, model: who.model, input: r.usage.input, output: r.usage.output, cost: costOf(who.model, r.usage.input, r.usage.output) }); this.agent.told(words, reply); this.onDone();
      this.answeredAt = Date.now(); this.set({ mode: 'reply', reply, steps: [], ms, canSave: false }); return true;
    } catch { return quit.signal.aborted; } finally { this.writing = null; quit.abort(); }
  }
  /** The notes that are meant: a text that is open in an app for writing, front to back, or a file they named. Null when there are none. */
  private async readNotes(src: FromNotes): Promise<Notes | null> {
    const s = this.store.settings, off = (name: string) => isBlockedApp(name, s.blockedApps) || !!against(s.instructions, name);
    if (!src.file) {
      const front = await this.inFront(), desk = await this.desk(), seen = new Set<number>(), open: { app: string; window: string; text: string; pid: number }[] = [];
      for (const w of [...(front.pid ? [{ pid: front.pid, app: front.app }] : []), ...desk.windows]) {
        if (seen.has(w.pid) || w.pid === process.pid || !keepsNotes(w.app) || off(w.app) || open.length >= 4 || this.starting?.stopped) continue; seen.add(w.pid);
        const r = await this.helper.call<{ app: string; window: string; text: string }>('read_text', { pid: w.pid, max: 24_000 }, 5000).catch(() => null); if (r?.text) open.push({ app: r.app || w.app, window: r.window ?? '', text: r.text, pid: w.pid });
      }
      const hit = pickNotes(open, src.hint); if (hit) return hit;
      if (!src.hint) return null;
    }
    const files = (await Promise.all([app.getPath('desktop'), app.getPath('documents'), app.getPath('downloads')].map(listFolder))).flat(), f = notesFile(files, src.hint); if (!f) return null;
    const text = (await notesText(f.path, isMac)).trim(); return text.length >= 20 ? { from: `“${f.name}”`, text } : null;
  }
  /** "Play the most viewed…": compares the views on the page and opens the highest. False when the page doesn't show them. */
  /** Whose videos he showed last, for "his newest one". */
  private creator: (Creator & { at: number }) | null = null;
  /** The newest, the oldest or the most viewed video of one channel, from the channel's own list, with no model. */
  private async fromChannel(words: string, named: string, order: Order, n: number): Promise<boolean> {
    const started = Date.now(), over = () => !!this.starting?.stopped, look = () => this.helper.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] });
    this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: 'Opening the channel' });
    try {
      let shot = await look(); if (isBlockedApp(shot.app, this.store.settings.blockedApps)) return false;
      const kept = this.creator && Date.now() - this.creator.at < 1_800_000 ? this.creator : null; let who: Creator | null = named ? (kept && creatorIn(named, [{ id: 0, role: 'link', name: `Go to channel ${kept.name}`, rect: [0, 0, 1, 1] }]) ? kept : null) : siteInFront(shot) === 'youtube' ? ownerIn(shot.elements) ?? kept : kept;
      if (who && !who.handle && kept?.name === who.name) who = kept;
      const name = named || who?.name; if (!name) return false;
      if (!who?.handle) {
        await this.openPage(`https://www.youtube.com/results?search_query=${encodeURIComponent(name)}`); who = null;
        for (const until = Date.now() + 8000; !who?.handle && Date.now() < until && !over(); await sleep(120)) { shot = await look(); if (siteInFront(shot) === 'youtube' && showsSearch(shot.window, name)) who = creatorIn(name, shot.elements); }
      }
      if (!who?.handle || over()) return false;
      const { handle } = who; this.creator = { name: who.name, handle, at: Date.now() };
      await this.openPage(`https://www.youtube.com/${handle}/videos`);
      const press = (e: { id: number }) => this.helper.call('click', { element: e.id, button: 'left', count: 1, restorePointer: true }), chip = () => shot.elements.find((e) => e.role === 'tab' && e.name === order), mine = () => siteInFront(shot) === 'youtube' && shot.elements.some((e) => e.name.trim() === handle);
      // Under a tall banner the videos are below the edge of the window: first the button, then down to them.
      let seenChip = 0, ready = false; for (const until = Date.now() + 8000; !ready && Date.now() < until && !over(); ready || await sleep(120)) { shot = await look(); const list = results('youtube', shot.elements).length; if (mine() && chip()) seenChip ||= Date.now(); ready = mine() && !!chip() && (list > 0 || Date.now() - seenChip > 900); }
      if (!ready || over()) return false; const names = () => results('youtube', shot.elements).map((e) => e.name);
      if (chip()!.value !== 'on') {
        const before = names().join('|'), pressed = Date.now(); this.set({ status: order === 'Popular' ? 'Sorting by most viewed' : 'Finding the oldest' }); await press(chip()!); let had = '';
        ready = false; for (const until = Date.now() + 6000; !ready && Date.now() < until && !over(); ready || await sleep(200)) { shot = await look(); const now = names().join('|'); ready = mine() && chip()?.value === 'on' && (before ? !!now && now !== before && now === had : Date.now() - pressed > 1200); had = now; }
        if (!ready || over()) return false;
      }
      if (!names().length) {
        const [x, y, , h] = chip()!.rect; await this.helper.call('scroll', { x: x + 160, y: y + h / 2, dx: 0, dy: 26 }); let had = '';
        for (const until = Date.now() + 4000; Date.now() < until && !over(); await sleep(200)) { shot = await look(); const now = names().join('|'); if (now && now === had) break; had = now; }
        if (!names().length || siteInFront(shot) !== 'youtube' || over()) return false;
      }
      const seen = names();
      for (let i = 0; seen.length < n && i < 4 && !over(); i++) { const [x, y, w, h] = results('youtube', shot.elements)[0]!.rect; await this.helper.call('scroll', { x: x + w / 2, y: y + h / 2, dx: 0, dy: 30 }); await sleep(350); shot = await look(); for (const t of names()) if (!seen.includes(t)) seen.push(t); }
      const it = results('youtube', shot.elements).find((e) => e.name === seen[n - 1]); if (!it || over()) return false;
      const title = titleOf(it.name); this.set({ status: `Playing ${title.slice(0, 40)}` }); const old = tubeTitle(shot.window); await press(it);
      let there = false; for (const until = Date.now() + 5000; !there && Date.now() < until && !over(); await sleep(60)) { const now = await this.inFront(), t = tubeTitle(now.window); there = siteInFront(now) === 'youtube' && !!t && t !== old; }
      if (!there) return false;
      const ms = Date.now() - started, place = n > 1 ? `${placeName(n)} ` : '', reply = `Playing **“${title}”**, the ${place}${order === 'Popular' ? 'most viewed' : order === 'Latest' ? 'newest' : 'oldest'} video from ${who.name}.`; this.skipAds();
      this.store.record({ id: randomUUID(), at: started, task: words, outcome: 'done', reply, steps: [{ text: `Played “${title}”`, ms }], ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone();
      this.answeredAt = Date.now(); this.set({ mode: 'reply', reply, steps: [], ms, cost: 0, canSave: false }); return true;
    } catch { return false; }
  }
  private async playTop(words: string, what: string, n = 1): Promise<boolean> {
    const started = Date.now(); this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: what ? 'Searching YouTube' : 'Comparing the views' });
    try {
      let deep = 0; const on = new Map<string, number>(), steps: LogStep[] = []; let mark = started; const step = (text: string) => { steps.push({ text, ms: Date.now() - mark }); mark = Date.now(); };
      let shot: Snapshot | null = null, top: Watched | null = null, sought = what, again = '', input = 0, output = 0;
      const who = this.pick(words), s = this.store.settings, quit = new AbortController(); if (this.starting) this.starting.quit = quit;
      const look = () => this.helper.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] }), here = (now: Snapshot) => siteInFront(now) === 'youtube' && (!sought || now.window.toLowerCase().includes(sought.toLowerCase()));
      for (let round = 0; round < 2; round++) {
        if (sought) { await this.openPage(`https://www.youtube.com/results?search_query=${encodeURIComponent(sought)}`); if (this.starting?.stopped) return false; this.set({ status: 'Comparing the views' }); }
        let had = -1, list: Watched[] = []; shot = null;
        for (const until = Date.now() + 5000; Date.now() < until && !this.starting?.stopped; await sleep(140)) {
          const now = await look(); if (!here(now)) continue;
          shot = now; list = watched(now.elements);
          // The list grows while it loads, so it has to stay the same for a moment.
          if (list.length && list.length === had) break; had = list.length;
        }
        if (!shot || this.starting?.stopped || isBlockedApp(shot.app, s.blockedApps)) return false;
        for (const x of list) on.set(x.it.name, 0); deep = 0; step(again ? 'Searched again' : 'Opened the search');
        // The most viewed one is often further down, so a few screens count, not only the first.
        for (let i = 0; what && list.length && i < 2 && !this.starting?.stopped; i++) {
          const [x, y, w, h] = results('youtube', shot.elements)[0]?.rect ?? list[0]!.it.rect; await this.helper.call('scroll', { x: x + w / 2, y: y + h / 2, dx: 0, dy: 16 }); deep++; await sleep(120);
          const now = await look(); if (!here(now)) return false; shot = now; const fresh = watched(now.elements).filter((r) => !list.some((o) => o.it.name === r.it.name)); if (!fresh.length) break; for (const x of fresh) on.set(x.it.name, deep); list.push(...fresh);
        }
        top = topViewed(again || what, list, n); step(`Compared ${list.length} videos`);
        // When every word they said fits the top one, nobody has to think about it. Otherwise a model says which ones are meant.
        if (!what || (top && fits(again || what, top.title)) || (who.provider === 'local' && (top || round))) break;
        let said: ReturnType<typeof fitting> = null;
        try {
          // Waking a model on this computer can take long too, so the limit and Stop count for both.
          const signal = AbortSignal.any([quit.signal, AbortSignal.timeout(who.provider === 'local' ? 6000 : 5000)]), late = new Promise<never>((_, no) => signal.addEventListener('abort', () => no(signal.reason), { once: true }));
          const r = await Promise.race([late, this.connect(who).then((it) => it.complete({ system: 'You pick videos for someone. Answer in the one line asked for.', tools: [], turns: [{ role: 'user', text: fitQuestion(words, sought, list, new Date().toDateString()) }], signal, max: 400 }))]);
          input += r.usage.input; output += r.usage.output; said = fitting(r.text, list, n);
        } catch { /* the views on the page still count */ }
        if (this.starting?.stopped) return false;
        if (said && 'play' in said) { top = said.play; break; }
        if (!said || round || said.search.toLowerCase() === sought.toLowerCase()) break;
        again = sought = said.search; this.set({ status: `Searching again: ${again.slice(0, 40)}` });
      }
      if (!top || !shot) return false;
      // The page may have moved, or they may have gone somewhere else, while the model was thinking.
      const name = top.it.name; let it: Snapshot['elements'][number] | undefined, up = deep - (on.get(name) ?? deep);
      for (let i = 0; i < 8 && !this.starting?.stopped; i++) {
        shot = await look(); if (!here(shot)) return false;
        const shown = results('youtube', shot.elements); it = shown.find((e) => e.name === name) as typeof it; if (it || !what || !shown.length) break;
        const [x, y, w, h] = shown[0]!.rect; await this.helper.call('scroll', { x: x + w / 2, y: y + h / 2, dx: 0, dy: up > 0 ? -16 * up : -8 }); up = 0; await sleep(120);
      }
      if (!it || this.starting?.stopped || isBlockedApp(shot.app, s.blockedApps)) return false;
      const title = titleOf(name); this.set({ status: `Playing ${title.slice(0, 40)}` });
      await this.helper.call('click', { element: it.id, button: 'left', count: 1, restorePointer: true });
      let there = false; for (const until = Date.now() + 4000; !there && Date.now() < until && !this.starting?.stopped; await sleep(60)) { const now = await this.inFront(); there = siteInFront(now) === 'youtube' && now.window !== shot.window; }
      if (!there || this.starting?.stopped) return false;
      this.skipAds(); const ms = Date.now() - started, reply = `**Playing “${title}”.** ${again ? `The first results didn't fit, so I searched for “${again}”. ` : ''}It has the ${n > 1 ? `${placeName(n)} ` : ''}most views of those that fit: ${top.seen}.`;
      this.store.record({ id: randomUUID(), at: started, task: words, outcome: 'done', reply, steps: (step(`Played “${title}”`), steps), ms, model: input ? who.model : 'no model needed', input, output, cost: input ? costOf(who.model, input, output) : 0 }); this.onDone();
      this.answeredAt = Date.now(); this.set({ mode: 'reply', reply, steps: [], ms, cost: input ? costOf(who.model, input, output) : 0, canSave: false });
      setTimeout(() => { if (this.state.mode === 'reply' && this.state.reply === reply) this.set({ mode: 'rest', reply: '' }); }, 6000);
      return true;
    } catch { return false; }
  }
  /** "Connect my earphones", "turn off Wi-Fi", "sound through the speakers": the page in System Settings, and what a person would press there. */
  /** The picture quality of the YouTube video in front, through the player's own gear menu. False hands the request on to the model. */
  private async quality(words: string, want: QualityWant): Promise<boolean> {
    const started = Date.now(), did: string[] = [], stopped = () => !!this.starting?.stopped, h = this.helper;
    const look = () => h.call<Snapshot>('snapshot', { image: false, elements: true, limit: 900, excludePids: [process.pid] });
    const press = (e: { id: number }) => h.call('click', { element: e.id, button: 'left', count: 1, restorePointer: true });
    const end = (reply: string, ok = true) => { const ms = Date.now() - started; this.store.record({ id: randomUUID(), at: started, task: words, outcome: ok ? 'done' : 'failed', reply, steps: did.map((text) => ({ text, ms: 0 })), ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone(); this.tell(reply); return true; };
    const until = async <T>(find: (s: Snapshot) => T | null, ms = 2500): Promise<T | null> => { for (const end = Date.now() + ms; Date.now() < end && !stopped(); await sleep(140)) { const got = find(await look()); if (got) return got; } return null; };
    let shot = await look(); if (!/youtube/i.test(shot.window) || isBlockedApp(shot.app, this.store.settings.blockedApps)) { console.error('[quality] not a YouTube window:', shot.app, '|', shot.window); return false; }
    this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: 'Opening the video’s settings' });
    try {
      let cog = gear(shot.elements);
      // The player hides its buttons until the pointer is over the film.
      // A page that was opened a moment ago is still loading: give it a few seconds before giving up.
      for (const until2 = Date.now() + 7000; !cog && Date.now() < until2 && !stopped(); ) { const film = shot.elements.find((e) => /video|player/i.test(e.role + ' ' + e.name) && e.rect[2] > 300 && e.rect[3] > 160); if (film) { await h.call('hover', { x: Math.round(film.rect[0] + film.rect[2] / 2), y: Math.round(film.rect[1] + film.rect[3] * 0.8) }).catch(() => {}); cog = await until((s) => gear(s.elements), 1200); } if (!cog) { await sleep(500); shot = await look(); cog = gear(shot.elements); } }
      if (!cog) { console.error('[quality] no gear among', shot.elements.length, 'elements:', shot.elements.filter((e) => /settings|subtitles|theater|full ?screen|video|player/i.test(e.name)).map((e) => `${e.role}:${e.name.slice(0, 30)}@${e.rect.join(',')}`).slice(0, 14).join(' ; ')); return false; }
      await press(cog); did.push('Opened the video’s settings');
      let line = await until((s) => qualityLine(s.elements));
      // A second press closes the menu when the first one had opened it late.
      if (!line) { await press(cog); line = await until((s) => qualityLine(s.elements), 1800); }
      if (!line) { await h.call('key', { keys: 'escape' }).catch(() => {}); return end('**I opened the video’s settings, but I don’t see Quality there.** This video may have only one quality.', false); }
      const now = current(line); this.set({ status: 'Choosing the quality' }); await press(line); did.push('Opened Quality');
      // The Quality line itself names a size, so one size is not the list yet: wait for the list, then take what there is.
      const list = await until((s) => { const r = pickQuality(s.elements, want, now), n = new Set(s.elements.map((e) => /^\s*(\d{3,4})p/i.exec(e.name)?.[1]).filter(Boolean)).size; return n < 2 || 'problem' in r && r.problem === 'none' ? null : { r }; }, 2500)
        ?? await until((s) => { const r = pickQuality(s.elements, want, now); return 'problem' in r && r.problem === 'none' ? null : { r }; }, 600);
      if (!list) { await h.call('key', { keys: 'escape' }).catch(() => {}); return end('**I opened Quality, but I can’t read its list.** Please pick one there.', false); }
      const r = list.r;
      if ('problem' in r) {
        await h.call('key', { keys: 'escape' }).catch(() => {}); const has = r.sizes.map(sizeName).join(', ');
        if (r.problem === 'top') return end(`**It is already at ${sizeName(now!)}, the best this video has.**`);
        if (r.problem === 'bottom') return end(`**It is already at ${sizeName(now!)}, the lowest this video has.**`);
        return end(`**This video doesn’t have ${typeof want === 'number' ? sizeName(want) : 'that'}.** It has ${has}.`, false);
      }
      if (stopped()) return true;
      await press(r.press); did.push(`Chose ${sizeName(r.size)}`); await sleep(500);
      // The menu closes by itself when the choice took. Still open means it did not.
      shot = await look(); if (qualityLine(shot.elements) || shot.elements.some((e) => /^\d{3,4}p\b/.test(e.name) && /menu|radio/i.test(e.role))) await h.call('key', { keys: 'escape' }).catch(() => {});
      return end(`**The video is now set to ${sizeName(r.size)}.**${now && r.size ? ` It was ${sizeName(now)}.` : ''}`);
    } catch { return false; } finally { if (this.state.mode === 'work' && !this.agent.running) this.set({ status: '' }); }
  }
  private async devices(words: string, a: DeviceAsk): Promise<boolean> {
    if (!isMac) return this.devicesOnWindows(words, a);
    const started = Date.now(), did: string[] = [], stopped = () => !!this.starting?.stopped, h = this.helper;
    const look = () => h.call<Snapshot>('snapshot', { image: false, elements: true, limit: 400, excludePids: [process.pid] });
    const said = (e: { name: string; value: string }) => (e.value || e.name).trim();
    const open = async (url: string, title: RegExp): Promise<Snapshot | null> => { await shell.openExternal(url); for (const until = Date.now() + 7000; Date.now() < until && !stopped(); await sleep(160)) { const s = await look(); if (/settings/i.test(s.app) && title.test(s.window) && s.elements.length > 20) { await sleep(250); return look(); } } return null; };
    const press = (e: Snapshot['elements'][number], point = false) => (point ? h.call('click', { x: Math.round(e.rect[0] + Math.min(e.rect[2], 120) / 2), y: Math.round(e.rect[1] + e.rect[3] / 2), button: 'left', count: 1, restorePointer: true }) : h.call('click', { element: e.id, button: 'left', count: 1, restorePointer: true }));
    const end = (reply: string, ok = true) => { const ms = Date.now() - started; this.store.record({ id: randomUUID(), at: started, task: words, outcome: ok ? 'done' : 'failed', reply, steps: did.map((text) => ({ text, ms: 0 })), ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone(); this.tell(reply); return true; };
    this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: 'Opening Settings' });
    try {
      if (a.do === 'switch') {
        const name = a.what === 'wifi' ? 'Wi-Fi' : 'Bluetooth', s = await open(pane[a.what], a.what === 'wifi' ? /wi.?fi|network/i : /bluetooth/i); if (!s) return false; did.push(`Opened ${name} in Settings`);
        const sw = mainSwitch(s.elements); if (!sw) return end(`**The ${name} page is open, but I don’t see its switch.** Please press it there.`, false);
        if (isOn(sw) === a.on) return end(`**${name} is already ${a.on ? 'on' : 'off'}.**`);
        this.set({ status: `Turning ${name} ${a.on ? 'on' : 'off'}` }); await press(sw); did.push(`Pressed the ${name} switch`);
        let now = sw; for (const until = Date.now() + 4000; Date.now() < until && isOn(now) !== a.on; await sleep(200)) now = mainSwitch((await look()).elements) ?? now;
        return isOn(now) === a.on ? end(`**${name} is ${a.on ? 'on' : 'off'}.**`) : end(`**I pressed the ${name} switch, but it didn’t change.** The page is open, so please look.`, false);
      }
      const sound = async (name: string): Promise<string | null> => {
        const s = await open(pane.sound, /sound/i); if (!s) return null; did.push('Opened Sound in Settings'); let now = s;
        const tab = now.elements.find((e) => e.role === 'tab' && /^output$/i.test(e.name) && !/^(?:1|on)$/i.test(e.value)); if (tab) { await press(tab); await sleep(350); now = await look(); }
        let row = outputRow(now.elements, name); for (const until = Date.now() + 3000; !row && Date.now() < until; await sleep(250)) row = outputRow((now = await look()).elements, name);
        if (!row) return null; await press(row, true); did.push(`Chose “${said(row)}” for the sound`); return said(row);
      };
      if (a.do === 'output') { const to = await sound(a.name); return to ? end(`**The sound now plays through “${to}”.**`) : end(`**I don’t see “${a.name}” among the places sound can go.** The Sound page is open. If it is a Bluetooth device, say “connect my ${a.name}”.`, false); }
      if (a.do === 'network') {
        let s = await open(pane.wifi, /wi.?fi|network/i); if (!s) return false; did.push('Opened Wi-Fi in Settings');
        const sw = mainSwitch(s.elements); if (sw && !isOn(sw)) { this.set({ status: 'Turning Wi-Fi on' }); await press(sw); did.push('Turned Wi-Fi on'); await sleep(3500); s = await look(); }
        let row = networkRow(s.elements, a.name); for (const until = Date.now() + 5000; !row && Date.now() < until && !stopped(); await sleep(400)) row = networkRow((s = await look()).elements, a.name);
        for (let i = 0; !row && i < 3 && !stopped(); i++) { const mid = s.elements.find((e) => e.role === 'text' && e.rect[0] > Math.min(...s!.elements.map((x) => x.rect[0])) + 200); if (!mid) break; await h.call('scroll', { x: Math.round(mid.rect[0] + 80), y: Math.round(mid.rect[1] + 200), dx: 0, dy: 12 }); await sleep(500); row = networkRow((s = await look()).elements, a.name); }
        if (!row) return end(`**I don’t see a network called “${a.name}”.** The Wi-Fi page is open with the ones in reach.`, false);
        const name = said(row); this.set({ status: `Joining ${name.slice(0, 40)}` });
        let button = lineButton(s.elements, { name: row }, 'connect');
        if (!button) { await h.call('hover', { x: Math.round(row.rect[0] + 60), y: Math.round(row.rect[1] + row.rect[3] / 2) }); for (const until = Date.now() + 2500; !button && Date.now() < until; await sleep(200)) { s = await look(); button = lineButton(s.elements, { name: networkRow(s.elements, a.name) ?? row }, 'connect'); } }
        if (!button) return end(`**“${name}” is on the page, but no Connect button showed.** It may be the network you are on already.`);
        await press(button); did.push(`Pressed Connect for “${name}”`); await sleep(2500); const after = await look();
        if (after.elements.some((e) => /secure|password/i.test(`${e.role} ${e.name}`) && /field|text/i.test(e.role))) return end(`**“${name}” asks for its password.** That part is yours: type it and press Join.`);
        return end(`**I pressed Connect for “${name}”.** It shows at the top of the Wi-Fi page once it has joined.`);
      }
      let s = await open(pane.bluetooth, /bluetooth/i); if (!s) return false; did.push('Opened Bluetooth in Settings');
      const sw = mainSwitch(s.elements); if (sw && !isOn(sw)) { if (a.do === 'disconnect') return end('**Bluetooth is off, so nothing is connected.**'); this.set({ status: 'Turning Bluetooth on' }); await press(sw); did.push('Turned Bluetooth on'); await sleep(2500); s = await look(); }
      let row = deviceRow(s.elements, a.name, { status: true }); for (const until = Date.now() + 3500; !row && Date.now() < until && !stopped(); await sleep(300)) row = deviceRow((s = await look()).elements, a.name, { status: true });
      // A long list: the device may be further down.
      for (let i = 0; !row && i < 3 && !stopped(); i++) { const mid = s.elements.find((e) => e.role === 'text' && /^(?:not connected|connected)/i.test(said(e))); if (!mid) break; await h.call('scroll', { x: Math.round(mid.rect[0] + 80), y: Math.round(mid.rect[1]), dx: 0, dy: 12 }); await sleep(450); row = deviceRow((s = await look()).elements, a.name, { status: true }); }
      if (!row) { const all = deviceNames(s.elements); if (all.length && (!a.name || all.filter((n) => a.name.split(' ').some((w) => w.length > 2 && n.toLowerCase().includes(w))).length > 1 || !a.name.trim())) return end(`**Which one?** I see ${all.slice(0, 8).map((n) => `“${n}”`).join(', ')}. Say “connect” and its name.`); }
      if (!row) return end(`**I don’t see “${a.name}” among your Bluetooth devices.** The Bluetooth page is open. If they are new, put them in pairing mode and they show up under Nearby Devices.`, false);
      const name = said(row.name), want = a.do === 'connect';
      if (connected(row) !== want) {
        this.set({ status: `${want ? 'Connecting' : 'Disconnecting'} ${name.slice(0, 40)}` });
        // The button only shows while the pointer is on the line, the way it does for a person.
        let button = lineButton(s.elements, row, a.do);
        if (!button) { await h.call('hover', { x: Math.round(row.name.rect[0] + 60), y: Math.round(row.name.rect[1] + 14) }); for (const until = Date.now() + 2500; !button && Date.now() < until; await sleep(200)) { s = await look(); const r = deviceRow(s.elements, name, { status: true }) ?? row; button = lineButton(s.elements, r, a.do); } }
        if (!button) return end(`**I found “${name}”, but its ${want ? 'Connect' : 'Disconnect'} button didn’t show.** The Bluetooth page is open, so please press it there.`, false);
        await press(button); did.push(`Pressed ${want ? 'Connect' : 'Disconnect'} for “${name}”`);
        let now = row; for (const until = Date.now() + 12000; Date.now() < until && connected(now) !== want && !stopped(); await sleep(400)) now = deviceRow((await look()).elements, name, { status: true }) ?? now;
        if (connected(now) !== want) return end(`**I pressed ${want ? 'Connect' : 'Disconnect'} for “${name}”, but it ${want ? 'isn’t connected yet' : 'is still connected'}.** ${want ? 'Check that they are on and near the Mac.' : 'The Bluetooth page is open.'}`, false);
      } else did.push(`“${name}” was ${want ? 'connected already' : 'not connected'}`);
      if (!want) return end(`**“${name}” is disconnected.**`);
      const to = await sound(name);
      return end(to ? `**“${name}” is connected, and the sound plays through it.**` : `**“${name}” is connected.** I couldn’t choose it for the sound, so the Sound page is open.`);
    } catch { return false; }
  }
  /** The same on Windows 10 and 11, in the Settings app. Things are found by what they are called, and where a page can't be read he says what he opened and what is left. */
  private async devicesOnWindows(words: string, a: DeviceAsk): Promise<boolean> {
    const started = Date.now(), did: string[] = [], stopped = () => !!this.starting?.stopped, h = this.helper; let inSettings = false;
    const look = () => h.call<Snapshot>('snapshot', { image: false, elements: true, limit: 400, excludePids: [process.pid] });
    const said = (e: { name: string; value: string }) => (e.name || e.value).trim();
    const open = async (url: string, page: 'bluetooth' | 'wifi' | 'sound'): Promise<Snapshot | null> => {
      await shell.openExternal(url);
      for (const until = Date.now() + 8000; Date.now() < until && !stopped(); await sleep(180)) { const s = await look(), here = /settings/i.test(`${s.app} ${s.window}`); inSettings ||= here; if (here && winOnPage(s.elements, page)) { await sleep(300); return look(); } }
      return null;
    };
    const press = (e: Snapshot['elements'][number], point = false) => (point ? h.call('click', { x: Math.round(e.rect[0] + Math.min(e.rect[2], 120) / 2), y: Math.round(e.rect[1] + e.rect[3] / 2), button: 'left', count: 1, restorePointer: true }) : h.call('click', { element: e.id, button: 'left', count: 1, restorePointer: true }));
    const end = (reply: string, ok = true) => { const ms = Date.now() - started; this.store.record({ id: randomUUID(), at: started, task: words, outcome: ok ? 'done' : 'failed', reply, steps: did.map((text) => ({ text, ms: 0 })), ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone(); this.tell(reply); return true; };
    this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: 'Opening Settings' });
    try {
      if (a.do === 'switch') {
        const name = a.what === 'wifi' ? 'Wi-Fi' : 'Bluetooth', s = await open(winPane[a.what], a.what);
        if (!s) return inSettings ? end(`**Settings is open, but I don’t see ${name} there.** This computer may not have ${name}.`, false) : false;
        did.push(`Opened ${name} in Settings`);
        const sw = winSwitch(s.elements, a.what); if (!sw) return end(`**The ${name} page is open, but I don’t see its switch.** Please press it there.`, false);
        if (isOn(sw) === a.on) return end(`**${name} is already ${a.on ? 'on' : 'off'}.**`);
        this.set({ status: `Turning ${name} ${a.on ? 'on' : 'off'}` }); await press(sw); did.push(`Pressed the ${name} switch`);
        let now = sw; for (const until = Date.now() + 5000; Date.now() < until && isOn(now) !== a.on; await sleep(250)) now = winSwitch((await look()).elements, a.what) ?? now;
        return isOn(now) === a.on ? end(`**${name} is ${a.on ? 'on' : 'off'}.**`) : end(`**I pressed the ${name} switch, but it didn’t change.** The page is open, so please look.`, false);
      }
      if (a.do === 'output') {
        const s = await open(winPane.sound, 'sound'); if (!s) return false; did.push('Opened Sound in Settings');
        // Windows 11: round buttons, one for each place. The list may be folded away.
        let now = s, list = winOutputs(now.elements);
        if (!list.length && !winOutputBox(now.elements)) { const opener = winOutputOpener(now.elements); if (opener) { await press(opener); await sleep(500); now = await look(); list = winOutputs(now.elements); } }
        if (list.length) {
          const it = winOutputPick(list, a.name); if (!it) return end(`**I don’t see “${a.name}” among the places sound can go.** I see ${list.slice(0, 6).map((e) => `“${said(e)}”`).join(', ')}. The Sound page is open.`, false);
          if (isOn(it)) return end(`**The sound already plays through “${said(it)}”.**`);
          await press(it); did.push(`Chose “${said(it)}” for the sound`); await sleep(600);
          const after = winOutputs((await look()).elements).find((e) => e.name === it.name);
          return after && isOn(after) ? end(`**The sound now plays through “${said(it)}”.**`) : end(`**I pressed “${said(it)}”, but I can’t tell whether the sound moved.** The Sound page is open, so please look.`, false);
        }
        // Windows 10: one box. What it offers shows once it is open.
        const box = winOutputBox(now.elements); if (!box) return end('**The Sound page is open, but I can’t read where the sound can go.** Please choose it under Output.', false);
        const before = new Set(now.elements.filter((e) => e.role === 'row').map((e) => e.name)); await press(box); await sleep(500);
        const offered = (await look()).elements.filter((e) => e.role === 'row' && e.name.trim() && !before.has(e.name)), it = winOutputPick(offered, a.name);
        if (!it) { did.push('Opened the list of places for the sound'); return end(offered.length ? `**I don’t see “${a.name}” there.** The list is open with ${offered.slice(0, 6).map((e) => `“${said(e)}”`).join(', ')}, so please pick one.` : '**The Sound page is open.** Please choose where the sound goes under Output.', false); }
        await press(it, true); did.push(`Chose “${said(it)}” for the sound`);
        return end(`**I chose “${said(it)}” for the sound.**`);
      }
      if (a.do === 'network') {
        const s = await open(winPane.wifi, 'wifi'); if (!s) return inSettings ? end('**Settings is open, but I don’t see Wi-Fi there.** This computer may not have Wi-Fi.', false) : false; did.push('Opened Wi-Fi in Settings');
        const sw = winSwitch(s.elements, 'wifi'); if (sw && !isOn(sw)) { this.set({ status: 'Turning Wi-Fi on' }); await press(sw); did.push('Turned Wi-Fi on'); await sleep(4000); }
        // The networks in reach are a list of their own, the one that opens from the corner of the screen.
        this.set({ status: 'Looking for the network' }); await shell.openExternal(winPane.networks); did.push('Opened the list of networks');
        let now = await look(), row = winNetworkRow(now.elements, a.name); for (const until = Date.now() + 7000; !row && Date.now() < until && !stopped(); await sleep(400)) row = winNetworkRow((now = await look()).elements, a.name);
        if (!row) return end(`**I don’t see a network called “${a.name}”.** The list of networks in reach is open.`, false);
        const name = said(row).split(',')[0]!.trim(); this.set({ status: `Joining ${name.slice(0, 40)}` });
        let button = winButton(now.elements, 'connect');
        if (!button) { await press(row); for (const until = Date.now() + 2500; !button && Date.now() < until; await sleep(250)) { now = await look(); button = winButton(now.elements, 'connect'); } }
        if (!button) return end(winButton(now.elements, 'disconnect') ? `**You are on “${name}” already.**` : `**“${name}” is in the list, but no Connect button showed.** The list is open, so please press it there.`, !!winButton(now.elements, 'disconnect'));
        await press(button); did.push(`Pressed Connect for “${name}”`); await sleep(2500);
        if (winAsksKey((await look()).elements)) return end(`**“${name}” asks for its password.** That part is yours: type it and press Next.`);
        return end(`**I pressed Connect for “${name}”.** The list shows it as connected once it has joined.`);
      }
      // A Bluetooth device, in the list of all of them.
      let s = await open(winPane.devices, 'bluetooth') ?? await open(winPane.bluetooth, 'bluetooth'); if (!s) return inSettings ? end('**Settings is open, but I don’t see Bluetooth there.** This computer may not have Bluetooth.', false) : false; did.push('Opened Bluetooth in Settings');
      const sw = winSwitch(s.elements, 'bluetooth'); if (sw && !isOn(sw)) { if (a.do === 'disconnect') return end('**Bluetooth is off, so nothing is connected.**'); this.set({ status: 'Turning Bluetooth on' }); await press(sw); did.push('Turned Bluetooth on'); await sleep(3000); s = await look(); }
      let row = winDeviceRow(s.elements, a.name); for (const until = Date.now() + 3500; !row && Date.now() < until && !stopped(); await sleep(300)) row = winDeviceRow((s = await look()).elements, a.name);
      // A long list: the device may be further down.
      for (let i = 0; !row && i < 3 && !stopped(); i++) { const mid = s.elements.find((e) => e.role === 'text' && e.rect[0] > Math.min(...s!.elements.map((x) => x.rect[0])) + 200); if (!mid) break; await h.call('scroll', { x: Math.round(mid.rect[0] + 80), y: Math.round(mid.rect[1] + 40), dx: 0, dy: 12 }); await sleep(450); row = winDeviceRow((s = await look()).elements, a.name); }
      if (!row) { const all = winDeviceNames(s.elements); if (all.length && (!a.name.trim() || all.filter((n) => a.name.split(' ').some((x) => x.length > 2 && n.toLowerCase().includes(x))).length > 1)) return end(`**Which one?** I see ${all.slice(0, 8).map((n) => `“${n}”`).join(', ')}. Say “${a.do === 'disconnect' ? 'disconnect' : 'connect'}” and its name.`); }
      if (!row) return end(`**I don’t see “${a.name}” among your Bluetooth devices.** The Bluetooth page is open. If it is new, put it in pairing mode and press “Add device” there.`, false);
      const name = said(row.name), want = a.do === 'connect';
      if (connected(row) === want) { did.push(`“${name}” was ${want ? 'connected already' : 'not connected'}`); return end(want ? `**“${name}” is connected already.**` : `**“${name}” is not connected.**`); }
      this.set({ status: `${want ? 'Connecting' : 'Disconnecting'} ${name.slice(0, 40)}` });
      const again = async () => { s = await look(); const r = winDeviceRow(s.elements, name) ?? row!; return winLineButton(s.elements, r, a.do as 'connect' | 'disconnect'); };
      let button = winLineButton(s.elements, row, a.do), menu = false;
      // Windows 10 shows the buttons once the line is pressed. Windows 11 keeps them behind "More options".
      if (!button && row.name.role !== 'text') { await press(row.name); for (const until = Date.now() + 1500; !button && Date.now() < until; await sleep(250)) button = await again(); }
      if (!button) { const more = winMore(s.elements, winDeviceRow(s.elements, name) ?? row); if (more) { await press(more); menu = true; for (const until = Date.now() + 1500; !button && Date.now() < until; await sleep(250)) button = await again(); } }
      if (!button) { if (menu) await h.call('key', { keys: 'esc', pid: s.pid, own: process.pid }).catch(() => {}); return end(`**I found “${name}”, but I don’t see its ${want ? 'Connect' : 'Disconnect'} button.** The Bluetooth page is open, so please press it there.`, false); }
      await press(button); did.push(`Pressed ${want ? 'Connect' : 'Disconnect'} for “${name}”`);
      let now = row; for (const until = Date.now() + 15000; Date.now() < until && connected(now) !== want && !stopped(); await sleep(500)) now = winDeviceRow((await look()).elements, name) ?? now;
      if (connected(now) !== want) return end(`**I pressed ${want ? 'Connect' : 'Disconnect'} for “${name}”, but it ${want ? 'isn’t connected yet' : 'is still connected'}.** ${want ? 'Check that it is on and near the computer.' : 'The Bluetooth page is open.'}`, false);
      // Windows moves the sound to earphones by itself when they connect, so the Sound page is left alone.
      return end(want ? `**“${name}” is connected.**` : `**“${name}” is disconnected.**`);
    } catch { return false; }
  }
  /** A request to a shop, from the search to the cart. Their own mouse and keys end it like Stop, and what was pressed before that is told. */
  private async shopping(words: string, w: Wanted): Promise<boolean> {
    const started = Date.now(), now: NonNullable<Pilot['looking']> = this.looking = { since: started, hands: false, quit: new AbortController() };
    try {
      if (await this.openBest(words, w)) return true;
      const off = !!this.starting?.stopped; if (!now.left && (off || !now.hands)) return false;
      const reply = `${off ? '**Stopped.**' : now.hands ? '**You took over, so I stopped.**' : '**I couldn’t finish this.**'} ${now.left ?? ''}`.trim(), ms = Date.now() - started;
      this.store.record({ id: randomUUID(), at: started, task: words, outcome: off || now.hands ? 'stopped' : 'failed', reply, steps: [{ text: `Looked at ${w.store.name}`, ms }], ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone(); this.tell(reply); return true;
    } finally { this.looking = null; }
  }
  /** "Find the cheapest… on Amazon": compares what the shop shows and opens that product's page, nothing further. False when the page doesn't say enough. */
  private async openBest(words: string, w: Wanted, again = false): Promise<boolean> {
    const started = Date.now(), name = w.store.name, hand = this.looking, stopped = () => !!this.starting?.stopped || !!hand?.hands; this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: `Searching ${name}` });
    try {
      const s = this.store.settings, who = this.pick(words), parts = w.what.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []; let input = 0, output = 0;
      // Only the search that was just opened counts, in a browser Asku may look at.
      const look = async () => { const now = await this.helper.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] }); return atStore(w.shop, w.store, now) && !isBlockedApp(now.app, s.blockedApps) && (!Object.hasOwn(shopName, w.shop) || parts.every((p) => now.window.toLowerCase().includes(p))) ? now : null; };
      if (hostIn(w.url) === 'google.com') return await this.viaWeb(words, w, started);
      await this.openPage(w.url); this.set({ status: 'Comparing them' });
      const vouched = w.shop === 'bestbuy' && /_facet=Condition/.test(decodeURIComponent(w.url)), fits = (o: Offer) => (w.by === 'fit' || o[w.by] !== null) && within(w, vouched ? { ...o, said: true } : o);
      let list: Offer[] = [], had = -1, last: Snapshot | null = null, deep = 0, front = 0, twice = false; const on = new Map<string, number>(), key = (o: Offer) => `${o.title}|${o.price}`;
      const opened = Date.now(); let until = opened + 7000, seen = 0, nudged = 0;
      for (; Date.now() < until && !stopped(); await sleep(list.length ? 140 : 60)) {
        let now = await look();
        // The title can be there a minute before the page is: some shops keep a browser they don't know waiting.
        if (now && (blankPage(now) || now.elements.length < 60 && Date.now() - opened > 3000 && !offers(now.elements, w.shop).length) && Date.now() - opened < 75_000) { until = Math.max(until, Date.now() + 3000); if (Date.now() - opened > 6000) this.set({ status: `Waiting for ${name}` }); continue; }
        if (!now) {
          // A shop that has never seen this browser may send it to its front page first. The second time the search opens.
          if (last || twice) continue; const at = await this.helper.call<Snapshot>('snapshot', { image: false, limit: 250, excludePids: [process.pid] });
          // The shop asks whether a person is there, in place of its results. That is theirs, and then the search goes on.
          if (browsers.test(at.app.trim()) && !isBlockedApp(at.app, s.blockedApps) && checkShowing(at)) { if (!await this.theirCheck(at, stopped)) return !stopped(); this.set({ status: `Searching ${name}` }); until = Date.now() + 9000; continue; }
          // Some shops keep a browser they don't know waiting on an empty page for most of a minute.
          if (atStore(w.shop, w.store, at) && blankPage(at) && Date.now() - opened < 75_000) { until = Math.max(until, Date.now() + 3000); if (Date.now() - opened > 6000) this.set({ status: `Waiting for ${name}` }); front = 0; continue; }
          if (!atStore(w.shop, w.store, at) || !/^(?:https?:\/\/)?[^/]+\/?$/.test(addressOf(at.elements)) || at.elements.length < 60) { front = 0; continue; }
          front ||= Date.now(); if (Date.now() - front > 1200) { twice = true; await this.openPage(w.url); until = Date.now() + 7000; } continue;
        }
        last = now;
        // A page that took long to come needs its time to fill as well.
        if (!seen) { seen = Date.now(); until = seen + 9000; }
        // In a small window the prices can all be below the edge.
        if (!w.only && !list.length && nudged < 5 && Date.now() - seen > 900 + nudged * 500) { const f = now.elements.filter((e) => e.role === 'textfield' && /address|search bar|smart search|location|url/i.test(e.name)).sort((x, y) => x.rect[1] - y.rect[1])[0]?.rect;
          // The middle of the page, below the browser's own field: a link can lie past the edge of a small window.
          const r = f ? [f[0] + f[2] / 2, f[1] + 340, 0, 0] as const : now.elements.filter((e) => e.role === 'link' && e.rect[1] > 250 && e.rect[2] > 60).at(-1)?.rect; if (r) { nudged++; await this.helper.call('scroll', { x: r[0] + r[2] / 2, y: r[1] + Math.min(r[3], 40) / 2, dx: 0, dy: 10 }); continue; } }
        list = offers(now.elements, w.shop).filter(fits); if (list.length && list.length === had) break; had = list.length; }
      if (stopped()) return false;
      if (w.only) {
        if (!last) return false; const ms = Date.now() - started, reply = shows(w); this.store.record({ id: randomUUID(), at: started, task: words, outcome: 'done', reply, steps: [{ text: `Filtered ${name}`, ms }], ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone(); this.tell(reply); return true;
      }
      // Sorted by the shop, a page can begin with things that only mention it, or with none that keep to the limit.
      const plain = async () => { if (again || w.by === 'fit') return false; const url = new URL(w.url), bare = new URL(sorted(w.shop, w.url, {})); for (const k of ['s', 'sort', '_sop', 'sp']) bare.searchParams.delete(k); return url.href !== bare.href && this.openBest(words, { ...w, url: bare.href }, true); };
      if (!list.length && w.must && last) { this.tell(`**I don’t see “${w.what}” as ${w.must} on ${name}.** The search is open, so you can look at the others.`); return true; }
      if (!last && w.buy && Object.hasOwn(shopName, w.shop)) { const reply = `**${name} didn’t show the search for “${w.what}”.** Nothing is in the cart. Ask me once more, or look at the page.`, ms = Date.now() - started; this.store.record({ id: randomUUID(), at: started, task: words, outcome: 'failed', reply, steps: [{ text: `Searching ${name}`, ms }], ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone(); this.tell(reply); return true; }
      // Handing a shop that shows nothing to a model ends in presses nobody asked for.
      if (!list.length && w.buy && Object.hasOwn(shopName, w.shop)) { const reply = `**${name} didn’t show its products for “${w.what}”.** Nothing is in the cart. Ask me once more, or look at the page.`, ms = Date.now() - started; this.store.record({ id: randomUUID(), at: started, task: words, outcome: 'failed', reply, steps: [{ text: `Searching ${name}`, ms }], ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone(); this.tell(reply); return true; }
      if (!list.length) return (w.buy || w.by === 'fit') && !Object.hasOwn(shopName, w.shop) ? this.viaWeb(words, w, started) : plain();
      // The first screen shows only a few. What comes further down counts too.
      for (const o of list) on.set(key(o), 0);
      // Some shops show only two on a screen, and a page that is still loading swallows the first scroll.
      // Sorted by price, or taking the first that fits, what comes further down can't win.
      const known = () => w.by === 'fit' ? alike(w.what, list).length > 0 : w.by === 'price' && !again && Object.hasOwn(shopName, w.shop) && alike(w.what, list).length > 0;
      const lies = (l: Snapshot) => l.elements.slice(0, 400).map((e) => e.rect[1]).join();
      for (let k = 0, none = 0, held = 0; !known() && k < 16 && none < 5 && held < 8 && last && list.length < 16 && Date.now() - (seen || started) < 9000 && !stopped(); k++) {
        // Somebody else's window may be in front by now. Only the shop is scrolled.
        const back = held ? await look() : last; if (!back) { held++; await sleep(230); continue; } last = back;
        const [x, y, wide, high] = list[0]!.it.rect, lay = lies(last); await this.helper.call('scroll', { x: x + wide / 2, y: y + Math.min(high, 60) / 2, dx: 0, dy: 32 });
        // Something new ends the wait. Without it the page gets the whole moment to bring more.
        const from = Date.now(); let now: Snapshot | null, at = 0;
        do { await sleep(Math.min(70, Math.max(1, from + 230 - Date.now()))); at = Date.now(); now = await look(); } while (at - from < 230 && !stopped() && !(now && lies(now) !== lay && offers(now.elements, w.shop).some((o) => fits(o) && !on.has(key(o)))));
        if (!now) { held++; continue; } last = now;
        // Nothing moved: still loading, or the end. That says nothing about what is further down.
        if (lies(last) === lay) { held++; continue; } held = 0; deep++;
        const more = offers(last.elements, w.shop).filter((o) => fits(o) && !on.has(key(o))); none = more.length ? 0 : none + 1;
        for (const o of more) { on.set(key(o), deep); list.push(o); }
      }
      if (stopped()) return false;
      // The names alone often tell what is the thing and what only goes with it. The model is asked when they don't.
      const sure = alike(w.what, list); let fit: Offer[] | null = sure.length >= (w.by === 'fit' || w.by === 'price' ? 1 : 3) ? sure : null;
      if (!fit) try {
        const quit = new AbortController(); if (this.starting) this.starting.quit = quit;
        const signal = AbortSignal.any([quit.signal, ...(hand ? [hand.quit.signal] : []), AbortSignal.timeout(who.provider === 'local' ? 6000 : 5000)]), late = new Promise<never>((_, no) => signal.addEventListener('abort', () => no(signal.reason), { once: true }));
        const r = await Promise.race([late, this.connect(who).then((it) => it.complete({ system: 'You tell which products are really what someone wants. Answer in the one line asked for.', tools: [], turns: [{ role: 'user', text: realQuestion(words, w.what, list) }], signal, max: 400 }))]);
        input = r.usage.input; output = r.usage.output; fit = real(r.text, list);
      } catch { /* the names on the page still tell something */ }
      const top = best(w.by, fit ?? alike(w.what, list)); if (stopped()) return false; if (!top) { if (await plain()) return true; if (stopped() || !w.buy && !w.must) return false; this.tell(`**I searched ${name} for “${w.what}”${w.must ? `, ${w.must}` : ''}, but none of the ${list.length} I see is clearly that.** The results are open. Tell me which one.`); return true; }
      // The page may have moved meanwhile, so the same title at the same price has to be there still.
      let shot = await look(), it: Offer['it'] | undefined; const deeper = on.get(key(top.offer)) ?? 0;
      const here = () => { it = shot ? offers(shot.elements, w.shop).find((o) => key(o) === key(top.offer))?.it : undefined; return !!it; };
      const by = async (dy: number, wait: number) => { shot = await look(); if (!shot) { await sleep(wait); return; } const r = shot.elements.find((e) => e.role === 'link' && e.rect[3] > 20 && e.rect[1] > 250)?.rect ?? list[0]!.it.rect; await this.helper.call('scroll', { x: r[0] + r[2] / 2, y: r[1] + Math.min(r[3], 60) / 2, dx: 0, dy });
        // Found, and at rest: the same place twice. A page that still glides would take the press somewhere else.
        const from = Date.now(); let was = '', at = 0; do { await sleep(Math.min(60, Math.max(1, from + wait - Date.now()))); at = Date.now(); shot = await look(); const now = here() ? String(it!.rect) : ''; if (now && now === was) break; was = now; } while (at - from < wait && !stopped()); };
      // Pages grow while pictures load, so counting back is not enough: up to the top, down to where it was, and then in small steps.
      if (!here()) { await by(-32 * (deep + 3), 280); if (deeper && !here()) await by(32 * deeper - 18, 280); for (let i = 0; i < 9 && !here() && !stopped(); i++) await by(12, 170); }
      // Shops shuffle their pages. Its own name in the search box brings it back to the top.
      if (!it && shot && !stopped()) {
        const url = new URL(w.url), box = [...url.searchParams].find(([, v]) => v.toLowerCase().includes(parts[0] ?? ' '))?.[0], name = top.offer.title.split(/\s+/).slice(0, 9).join(' ');
        if (box) { url.searchParams.set(box, name); await this.openPage(url.href); for (const until = Date.now() + 5000; !it && Date.now() < until && !stopped(); it || await sleep(80)) { const now = await this.helper.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] }); if (!atStore(w.shop, w.store, now)) continue; shot = now; it = offers(now.elements, w.shop).find((o) => o.title === top.offer.title)?.it; } }
      }
      if (stopped()) return false;
      // What was found out is worth more than a model pressing around for it again.
      if (!shot || !it) { if (list.length < 3) return false; this.tell(`**“${top.offer.title.slice(0, 80)}” on ${name}** has ${top.why}, of the ${list.length} I compared. I couldn’t open its page.`); return true; }
      const title = top.offer.title.slice(0, 80); this.set({ status: `Opening ${title.slice(0, 40)}` });
      await this.helper.call('click', { element: it.id, button: 'left', count: 1, restorePointer: true });
      let there = false; for (const until = Date.now() + 5000; !there && Date.now() < until && !stopped(); await sleep(60)) { const now = await this.helper.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] }); there = now.app === shot.app && !!now.window && now.window !== shot.window && atStore(w.shop, w.store, now); }
      if (!there) return false;
      const bought = w.buy ? await this.toCart(w, top.offer) : null; if (stopped()) return false;
      const ms = Date.now() - started, cost = costOf(who.model, input, output), reply = bought ?? (w.by === 'fit' ? `**Opened “${title}” on ${name}**, ${top.offer.shown}.` : `**Opened “${title}” on ${name}.** Of the ${list.length} I compared, it has ${top.why}.`);
      this.store.record({ id: randomUUID(), at: started, task: words, outcome: 'done', reply, steps: [{ text: `Compared ${list.length} and opened “${title}”`, ms }], ms, model: input ? who.model : 'no model needed', input, output, cost }); this.onDone();
      this.answeredAt = Date.now(); this.set({ mode: 'reply', reply, steps: [], ms, cost, canSave: false });
      // A page that was only opened leaves by itself. What happened to their cart stays until they have read it.
      if (!bought) setTimeout(() => { if (this.state.mode === 'reply' && this.state.reply === reply) this.set({ mode: 'rest', reply: '' }); }, 8000);
      return true;
    } catch { return false; }
  }
  /**
   * A check that a person is there came up in something he does by himself. He says that it is theirs and waits, touching
   * nothing (src/core/human.ts). Gives the page once it is gone. Null when they stopped him, or when it is still there
   * after three minutes, which he then says.
   */
  private async theirCheck(first: Snapshot, stopped: () => boolean, signIn = '', quiet = false): Promise<Snapshot | null> {
    // Their own mouse and keys are wanted now, so they don't count as taking over.
    const hand = this.looking; this.looking = null; this.set({ mode: 'work', status: signIn || handOver });
    try {
      const r = await waitForPerson(first, { stopped: () => !!this.starting?.stopped, look: () => this.helper.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] }).catch(() => null), ...(signIn ? { showing: (l) => !!checkShowing(l) || signInWall(l as Snapshot) } : {}) });
      if (r.how === 'still' && !quiet) this.tell(stillThere);
      return r.how === 'done' && !stopped() ? r.shot as Snapshot : null;
    } finally { if (hand) { hand.since = Date.now(); this.looking = hand; } }
  }
  /** A list that is being told, thing by thing, until "that's all". */
  private listing: { b: Basket; at: number; timer: NodeJS.Timeout | null } | null = null; private listed: Basket | null = null;
  /** While they still speak, the list does not start by itself. */
  private listSoon(): void { const l = this.listing; if (!l) return; if (l.timer) clearTimeout(l.timer); l.timer = l.b.items.length ? setTimeout(() => { if (this.listing === l && !this.busy) this.listMore('that’s all'); }, 12_000) : null; }
  /** More things for the list, the end of it, or never mind. False when the words are for something else by now. */
  private listMore(text: string): boolean {
    const l = this.listing!, m = moreItems(text); if (l.timer) clearTimeout(l.timer);
    if (Date.now() - l.at > 120_000 || !m.items.length && !m.done && !m.dropped) { this.listing = null; return false; }
    if (m.dropped) { this.listing = null; this.tell('Okay, I left the list.'); return true; }
    l.b.items.push(...m.items); l.at = Date.now(); const things = l.b.items.map((i: Item) => searchFor(i));
    if (!m.done) { this.tell(`**${things.length} so far:** ${things.join(', ')}. What else?`); this.listSoon(); return true; }
    this.listing = null; if (!things.length) { this.tell('I didn’t hear any things for the list, so I left it.'); return true; }
    this.listed = { ...l.b, open: false }; void this.run(`add ${things.join(', ')} to my ${l.b.site.name} cart${l.b.store ? ` from ${l.b.store}` : ''}`); return true;
  }
  /** A spoken list into a cart. He never checks out, orders or pays: the cart is where he stops, and he says what really went in. */
  private async toBasket(words: string, b: Basket, mine: string): Promise<boolean> {
    const s = this.store.settings, buys = aboutBuying(mine), rule = against(mine, b.site.name) ?? (b.store ? against(mine, b.store) : null) ?? (buys === 'ask' ? null : buys);
    if (rule) { this.clear(); this.tell(`**I left that alone.** Your instructions say “${rule}”. You can change that in Settings, under Instructions.`); return true; }
    if (buys === 'ask') return false;
    if (b.open) { this.listing = { b: { ...b, items: [] }, at: Date.now(), timer: null }; this.tell(`**Go ahead, tell me the things for your ${b.site.name} cart.** Say “that’s all” when you’re done. What is the first one?`); return true; }
    const started = Date.now(), hand: NonNullable<Pilot['looking']> = this.looking = { since: started, hands: false, quit: new AbortController() }, stopped = () => !!this.starting?.stopped || hand.hands; let pid = 0, input = 0, output = 0, cost: number | null = 0, model = 'no model needed';
    this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: `Opening ${b.site.name}` });
    const look = async () => { const l = await this.helper.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] }); pid = l.pid; return l; };
    try {
      const r = await fill(b, {
        look, stopped, sleep: async (ms) => { await sleep(ms); }, open: (url) => this.openPage(url), status: (status) => this.set({ mode: 'work', status }), safe: (l) => !isBlockedApp(l.app, s.blockedApps) && atStore(b.site.id, b.site, l),
        click: async (e) => { await this.helper.call('click', { element: e.id, button: 'left', count: 1, restorePointer: true }); },
        scroll: async (e, dy) => { await this.helper.call('scroll', { x: e.rect[0] + e.rect[2] / 2, y: e.rect[1] + e.rect[3] / 2, dx: 0, dy }); },
        // Keys go to this browser or nowhere, as in openPage.
        search: async (box, text) => { await this.helper.call('click', { element: box.id, button: 'left', count: 1, restorePointer: true }); const pc = this.computer(), was = this.place; this.place = pid; try { await pc.key(isMac ? 'cmd+a' : 'ctrl+a'); await pc.type(text); await pc.key('enter'); } finally { this.place = was; } },
        theirs: (first, why) => this.theirCheck(first, stopped, why === 'signin' ? `${b.site.name} wants you to sign in or say where to deliver. Please do that, and I’ll carry on.` : '', true),
        // One thing at a time for a model, where the page can't be read by rule. Its own steps are no hands of theirs.
        model: async (task) => {
          this.looking = null; const who = this.pick(task); this.task = task; this.startedAt = Date.now(); void this.helper.call('watch', { on: true }).catch(() => {});
          try { const out = await this.ask(task, who, this.releaseKeyboard()); this.settleApproval = this.settleQuestion = this.settleMore = null; this.cursor(null); input += out.input; output += out.output; cost = cost === null || out.cost === null ? null : cost + (who.provider === 'local' ? 0 : out.cost); model = who.model; return out.outcome === 'done' ? out.reply : null; }
          finally { hand.since = Date.now(); this.looking = hand; this.set({ mode: 'work' }); }
        },
      });
      // Stopped before anything was pressed: there is nothing to tell.
      if (r.end === 'stopped' && this.starting?.stopped && r.lines.every((l) => l.how === 'stopped')) return false;
      const reply = report(b, r), ms = Date.now() - started, steps = r.lines.map((l) => ({ text: `${l.how === 'added' ? 'Added' : l.how === 'model' ? 'Added step by step' : l.how === 'missing' ? 'Did not find' : l.how === 'unsure' ? 'Not sure about' : 'Left'} ${l.title ? `“${l.title.slice(0, 60)}”` : searchFor(l.item)}`, ms: 0 }));
      this.store.record({ id: randomUUID(), at: started, task: words, outcome: r.end === 'done' ? 'done' : r.end === 'stopped' ? 'stopped' : 'failed', reply, steps, ms, model, input, output, cost }); this.agent.told(words, reply); this.onDone();
      this.answeredAt = Date.now(); this.aloud = this.hushed = false; this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'reply', reply, steps, ms, cost, canSave: false }); return true;
    } catch (e) { console.error('[basket]', e); this.tell(`**Something went wrong while I filled your ${b.site.name} cart, so I stopped.** Look at the cart to see what is in it. I have not checked out.`); return true; } finally { this.looking = null; }
  }
  /** A shop whose own search isn't known: a web search for that shop alone, and its first page that really is the thing. */
  private async viaWeb(words: string, w: Wanted, started: number): Promise<boolean> {
    const hand = this.looking, stopped = () => !!this.starting?.stopped || !!hand?.hands, name = w.store.name, look = () => this.helper.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] }), human = (l: Snapshot) => browsers.test(l.app.trim()) && (checksHuman.test(l.window) || !!checkShowing(l));
    this.set({ status: `Finding ${w.what.slice(0, 40)} at ${name}` }); await this.openPage(webFor(w.store, w.what)); let shot: Snapshot | null = null, it: Snapshot['elements'][number] | undefined;
    for (let until = Date.now() + 6000; !it && Date.now() < until && !stopped(); it || await sleep(80)) {
      shot = await look(); if (isBlockedApp(shot.app, this.store.settings.blockedApps)) return false; if (human(shot)) { if (!await this.theirCheck(shot, stopped)) return !stopped(); until = Date.now() + 6000; continue; }
      if (siteInFront(shot) === 'web') it = webHit(w, shot.elements);
    }
    if (stopped() || !shot) return false; if (!it) { if (!w.buy) return false; this.tell(`**I don’t see “${w.what}” at ${name}.** The search is open. It may be called something else there.`); return true; } const from = shot.window; this.set({ status: `Opening ${name}` });
    await this.helper.call('click', { element: it.id, button: 'left', count: 1, restorePointer: true });
    let there = false; for (const until = Date.now() + 8000; !there && Date.now() < until && !stopped(); await sleep(200)) { shot = await look(); there = shot.window !== from && atStore(w.shop, w.store, shot); }
    if (stopped()) return false; if (!there) return false;
    if (human(shot)) { const now = await this.theirCheck(shot, stopped); if (!now) return !stopped(); shot = now; }
    // The first price on a page can be anything's, so none is named.
    const title = pageTitle(shot.window, name) || w.what, offer: Offer = { it, title, price: null, currency: '', rating: null, reviews: null, shown: '' };
    const reply = w.buy ? await this.toCart(w, offer) : `**Opened “${title.slice(0, 80)}” on ${name}.**`; if (stopped()) return false; const ms = Date.now() - started;
    this.store.record({ id: randomUUID(), at: started, task: words, outcome: 'done', reply, steps: [{ text: `Opened ${title.slice(0, 80)}`, ms }], ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone(); this.tell(reply); return true;
  }
  /**
   * "Find this product": takes its name from the page in front, or asks a model once what the picture shows, and opens the
   * pages that sell it, each in a tab of its own. False when the words should go to the model as before.
   */
  private async findSeen(words: string, q: Shown): Promise<boolean> {
    const started = Date.now(), h = this.helper, s = this.store.settings, mine = s.instructions, stopped = () => !!this.starting?.stopped || !!this.rejoined;
    const rule = against(mine, 'google') ?? (q.shop ? against(mine, q.shop) : null) ?? (q.then === 'buy' ? against(mine, 'buy') : null);
    if (rule) { this.clear(); this.tell(`**I left that alone.** Your instructions say “${rule}”. You can change that in Settings, under Instructions.`); return true; }
    if (touches(mine, [{ do: 'url', url: 'https://www.google.com', name: '' }])) return false;
    this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: q.from === 'camera' ? 'Looking at the camera' : 'Looking at the product' });
    const quit = new AbortController(); if (this.starting) this.starting.quit = quit;
    const who = this.pick(words), steps: LogStep[] = []; let mark = started, asked = false, input = 0, output = 0; const step = (text: string) => { steps.push({ text, ms: Date.now() - mark }); mark = Date.now(); };
    const finish = (reply: string, outcome: LogEntry['outcome'] = 'done'): true => {
      const ms = Date.now() - started, cost = !asked || who.provider === 'local' ? 0 : costOf(who.model, input, output);
      this.store.record({ id: randomUUID(), at: started, task: words, outcome, reply, steps, ms, model: asked ? who.model : 'no model needed', input, output, cost }); if (!this.part) this.agent.told(words, reply); this.onDone(); this.answeredAt = Date.now();
      if (!stopped()) this.set({ mode: 'reply', reply, steps, ms, cost, canSave: false }); return true;
    };
    const check = () => { if (stopped()) throw new Error('over'); };
    const look = (image = false, maxEdge = 1280) => h.call<Snapshot>('snapshot', { image, limit: 600, excludePids: [process.pid], hideApps: hiddenApps(s.blockedApps), ...(image ? { maxEdge, quality: 0.75 } : {}) });
    try {
      // First without a picture: an app they blocked is never looked at.
      let shot = await look(); check(); if (isBlockedApp(shot.app, s.blockedApps)) return finish(`**I don’t look at ${shot.app}.** Put the product somewhere else on the screen and ask me again.`, 'failed');
      const camera = q.from === 'camera' || /^(?:photo booth|(?:windows )?camera)$/i.test(shot.app.trim()) || this.camera.open && !browsers.test(shot.app.trim());
      const address = addressIn(shot.elements), page = !camera && browsers.test(shot.app.trim()) ? productIn(shot.window, address) : null, kind = q.hint?.split(' ').at(-1)?.replace(/s$/, '');
      // "This jacket" on the page of a shoe is another thing on it.
      let name = page && (!kind || page.toLowerCase().includes(kind)) ? page : null;
      if (name && q.then === 'buy') {
        const shop = sellerIn(shot.window, address);
        // It is open already, so there is nothing to look for.
        if (!q.shop || shop.toLowerCase().replace(/[^a-z]/g, '').includes(q.shop.toLowerCase().replace(/[^a-z]/g, ''))) { const bought = await this.buySeen({ title: name, shop, shown: '' }); return bought ? finish(bought) : false; }
      }
      if (name) step('Read the name on the page');
      else {
        let image: Picture | undefined;
        if (camera) {
          const w = await h.call<{ id?: number; rect?: Rect; covered?: boolean }>('window', { app: 'camera', excludePids: [process.pid] }); check();
          if (!w.id || !w.rect) return finish('**The camera isn’t open.** Say “open the camera”, hold the product up and ask me again.', 'failed');
          if (w.covered) return finish('**Something is in front of the camera window.** Bring it to the front, hold the product up and ask me again.', 'failed');
          shot = await look(true, 1920); if (shot.image) { const c = await cut((js) => this.overlay.webContents.executeJavaScript(js) as Promise<unknown>, shot.image, w.rect, shot.display, 0, 1000); if (!empty(c)) image = { jpeg: c.jpeg, w: c.w, h: c.h }; }
        } else image = (shot = await look(true)).image;
        check(); if (isBlockedApp(shot.app, s.blockedApps)) return finish(`**I don’t look at ${shot.app}.**`, 'failed');
        if (!image) return finish(isMac ? '**I can’t see the picture.** Asku Pilot needs Screen Recording in System Settings.' : '**I can’t see the picture.** Windows gave me no picture of this window. Some apps don’t let theirs be read.', 'failed');
        if (who.provider === 'local' && !this.engine.awake(who.model)) this.set({ status: 'Waking up' });
        asked = true; const signal = AbortSignal.any([quit.signal, AbortSignal.timeout(90_000)]), late = new Promise<never>((_, no) => signal.addEventListener('abort', () => no(signal.reason), { once: true })); late.catch(() => {});
        const r = await Promise.race([late, this.connect(who).then((it) => { if (!stopped()) this.set({ status: 'Naming the product' }); return it.complete({ system: seenSystem, tools: [], turns: [{ role: 'user', text: seenQuestion(camera ? { ...q, from: 'camera' } : q), image }], signal, max: who.provider === 'local' ? 48 : 2000 }); })]);
        input = r.usage.input; output = r.usage.output; check(); name = seenName(r.text); step(name ? `Saw “${name}”` : 'Looked for a product');
        if (!name) return finish(camera ? '**I don’t see a product in the camera.** Hold it closer, with some light on it, and ask me again.' : '**I don’t see a product there.** Make its picture bigger and ask me again, or tell me what it is called.', 'failed');
      }
      const called = name, most = q.then === 'buy' ? 1 : 3, whole = q.shop ? `${called} ${q.shop}` : called;
      /** Opens the results in a new tab, so what they were looking at stays, and waits until `enough` says so. */
      const search = async (plain: boolean, enough: (l: Find[]) => boolean): Promise<{ shot: Snapshot; list: Find[] }> => {
        check(); const asked = plain ? `buy ${whole}` : whole; await h.call('open_url', { url: googled(asked, plain) }); let last: { shot: Snapshot; list: Find[] } | null = null, had = -1; const begin = asked.toLowerCase().split(' ').slice(0, 3).join(' ');
        for (const until = Date.now() + 9000; Date.now() < until; await sleep(200)) {
          check(); const now = await look(); if (!browsers.test(now.app.trim())) continue; if (isBlockedApp(now.app, s.blockedApps)) throw new Error('blocked');
          const stands = wall(now.window, now.elements, addressIn(now.elements)); if (stands) throw new Error(stands);
          if (siteInFront(now) !== 'web' || !now.window.toLowerCase().includes(begin)) continue;
          // The list grows while it loads, so it has to stay the same for a moment.
          last = { shot: now, list: finds(now.elements, plain) }; if (enough(last.list) && last.list.length === had) break; had = last.list.length;
          if (Date.now() > until - 4500 && !enough(last.list) && last.list.length) break;
        }
        if (!last) throw new Error('nothing'); return last;
      };
      this.set({ status: `Searching for ${called.slice(0, 40)}` });
      // The plain results come first: their links say where they go. A shopping card only opens a panel, with paid shops on top.
      let plain = true, best: Find[] = [], at: { shot: Snapshot; list: Find[] } | null = null;
      for (const way of q.shop ? [true] : [true, false]) { plain = way; at = await search(way, (l) => bestOf(called, l, most, q.shop).length > 0); best = bestOf(called, at.list, most, q.shop); if (best.length) break; }
      step(`Searched Google for “${whole}”`);
      if (!best.length) return finish(`**This looks like “${called}”.** ${q.shop ? `I don’t see it at ${q.shop}` : 'No page I found is clearly that one'}, so I left the Google results open.`);
      const opened: { title: string; shop: string; shown: string }[] = [];
      for (const [i, f] of best.entries()) {
        check(); this.set({ status: `Opening ${f.title.slice(0, 40)}` });
        // Each one starts from results of its own, and so ends up in a tab of its own.
        const same = (l: Find[]) => l.find((x) => x.title === f.title); if (i) at = await search(plain, (l) => !!same(l)); const it = same(at!.list)?.it, before = at!.shot; if (!it) continue;
        await h.call('click', { element: it.id, button: 'left', count: 1, restorePointer: true });
        let there: Snapshot | null = null, pressed = false;
        for (const from = Date.now(); !there && Date.now() - from < 7000; await sleep(200)) {
          check(); const now = await look(); if (now.app !== before.app) continue; const stands = wall(now.window, now.elements, addressIn(now.elements)); if (stands) throw new Error(stands);
          if (now.window && now.window !== before.window && siteInFront(now) !== 'web' && siteInFront(now) !== 'new tab' && !/^(?:untitled|loading|about:|(?:https?:\/\/)?(?:www\.)?google\.)/i.test(now.window.trim())) { there = now; break; }
          const way = pressed || plain || Date.now() - from < 700 ? null : toShop(before.elements, now.elements); if (way) { pressed = true; await h.call('click', { element: way.id, button: 'left', count: 1, restorePointer: true }); }
        }
        if (there) { opened.push({ title: f.title.slice(0, 80), shop: sellerIn(there.window, addressIn(there.elements)), shown: f.shown }); step(`Opened “${f.title.slice(0, 60)}”`); }
      }
      check(); if (!opened.length) return finish(`**This looks like “${called}”.** I couldn’t open the shops’ pages, so I left the Google results open.`, 'failed');
      const say = (o: (typeof opened)[number]) => `“${o.title}”${o.shop ? ` at ${o.shop}` : ''}${o.shown ? `, ${o.shown}` : ''}`;
      if (q.then === 'buy') return finish(await this.buySeen(opened[0]!) ?? `**Opened ${say(opened[0]!)}.** Look it over. I haven’t bought anything.`);
      return finish(`**This looks like “${called}”.** I opened ${opened.length === 1 ? 'one page' : `${opened.length} pages`}:\n${opened.map((o) => `- ${say(o)}`).join('\n')}`);
    } catch (e) {
      const why = e instanceof Error ? e.message : ''; if (stopped()) return finish('Stopped.', 'stopped');
      if (e instanceof ProviderProblem) return finish(`**I couldn’t look at the product.** ${e.message}`, 'failed');
      // On Windows the helper says what stands in the way: a window that runs as administrator, or a screen that takes no input.
      if (e instanceof HelperProblem && e.code === 'permission') return finish(isMac ? '**I can’t see your screen yet.** Turn on Asku Pilot in System Settings, under Screen Recording and Accessibility.' : `**Windows doesn’t let me work here.** ${e.message}`, 'failed');
      return finish(why === 'robot' ? '**Google wants to know that you are not a robot.** That part is yours. Do it on the page, then ask me again.' : why === 'consent' ? '**Google asks about its cookies first.** Choose what you want on the page, then ask me again.' : why === 'blocked' ? '**Your browser is on your list of blocked apps, so I stopped.**' : why === 'nothing' ? '**Google’s results didn’t come up.** Check the internet and ask me again.' : '**I couldn’t find the product.** Please ask me again.', 'failed');
    }
  }
  /** The page of the product they want to buy is in front. Gives what to tell them, or null as long as nothing here can go on. */
  private async buySeen(o: { title: string; shop: string; shown: string }): Promise<string | null> {
    // On the page of a product the address says which shop it is, whatever it calls itself.
    const shot = await this.helper.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] }), host = hostIn(addressOf(shot.elements)), hit = storeNamed(host || o.shop, true); if (!hit) return null;
    const own = (Object.keys(known) as Shop[]).find((k) => host.endsWith(known[k].host)) ?? Object.entries(stores).find(([, x]) => host && host.endsWith(x.host))?.[0], store = own ? (known as Record<string, typeof hit.store>)[own] ?? stores[own]! : { ...hit.store, name: o.shop || hit.store.name };
    const cost = o.shown || (shot.elements.map((e) => price(e.name)).find(Boolean)?.shown ?? ''), rule = against(this.store.settings.instructions, 'cart') ?? against(this.store.settings.instructions, 'buy'); if (rule) return `**Opened “${o.title.slice(0, 80)}”.** Your instructions say “${rule}”, so I left the cart alone.`;
    return await this.toCart({ shop: own ?? hit.id, store, what: o.title, by: 'fit', url: '', buy: 'order' }, { it: shot.elements[0]!, title: o.title, price: null, currency: '', rating: null, reviews: null, shown: cost }) || null;
  }
  /** "Sort by price" and "only under $50" on a shop's results that are open: the shop's own sorting, by its address. */
  private async refine(words: string, mine: string): Promise<boolean> {
    if (words.length > 90 || !/^\W*(?:\w+ ){0,3}?(?:sort|order|arrange|filter|show|put|find|give|keep|see|set|only|just|cheapest|lowest|highest|newest|between|under|below|over|above|less|more|up to|at (?:most|least))\b/i.test(words) || !/\d|price|cheap|expensive|rat(?:ed|ing)|review|popular|sell|new|cost/i.test(words)) return false;
    try {
      const site = siteInFront(await this.stillInFront()); if (!site || !Object.hasOwn(shopName, site)) return false; const shop = site as Shop, started = Date.now();
      const shot = await this.helper.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] }), bar = addressOf(shot.elements);
      const to = bar ? refined(words, shop, bar) : null; if (!to || siteInFront(shot) !== site || isBlockedApp(shot.app, this.store.settings.blockedApps) || touches(mine, [{ do: 'url', url: to.url, name: '' }])) return false;
      this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: to.said }); if (this.starting?.stopped) return false; await this.openPage(to.url);
      const want = [...new URL(to.url).searchParams], shown = (at: string) => { try { const p = new URL(/^https?:/i.test(at) ? at : `https://${at}`).searchParams; return want.every(([k, v]) => p.getAll(k).includes(v)); } catch { return false; } }; let there = false;
      for (const until = Date.now() + 5000; !there && Date.now() < until && !this.starting?.stopped; there || await sleep(90)) { const now = await this.helper.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] }); there = siteInFront(now) === site && shown(addressOf(now.elements)); }
      if (this.starting?.stopped) return false; const ms = Date.now() - started, reply = there ? `**${to.said}** on ${shopName[shop]}.` : `I asked ${shopName[shop]} for “${to.said.toLowerCase()}”, but I can’t see that page yet.`;
      this.store.record({ id: randomUUID(), at: started, task: words, outcome: 'done', reply, steps: [{ text: to.said, ms }], ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone(); this.tell(reply); return true;
    } catch { return false; }
  }
  /** From the open page of a product into the cart, and on to the checkout. The order itself is never placed here. Gives what to tell them. */
  private async toCart(w: Wanted, o: Offer): Promise<string> {
    const name = w.store.name, title = o.title.slice(0, 80), cost = o.shown ? `, ${o.shown},` : '', said = o.shown ? `, ${o.shown}.` : '.', hand = this.looking, stopped = () => !!this.starting?.stopped || !!hand?.hands, look = () => this.helper.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] });
    const safe = (l: Snapshot) => !isBlockedApp(l.app, this.store.settings.blockedApps) && atStore(w.shop, w.store, l), find = (l: Snapshot, r: RegExp) => l.elements.filter((e) => /^(?:button|link)$/.test(e.role) && e.enabled !== false && e.rect[3] > 12 && r.test(e.name.trim())).sort((a, b) => b.rect[2] * b.rect[3] - a.rect[2] * a.rect[3])[0];
    // Only on the page of this very product: they may have gone to another tab of the same shop. Further down its name is out of sight, but the title stays.
    this.set({ status: 'Putting it in the cart' }); let shot = await look(), page = '', late = false, put: ReturnType<typeof toAdd<Snapshot['elements'][number]>> = { sold: false };
    const read = () => { put = { sold: false }; if (!safe(shot)) return false; if (stands(o.title, [...onPage(shot.elements), { id: 0, role: '', name: shot.window, rect: [0, 0, 0, 0] }])) page = shot.window; if (!page || shot.window !== page) return false; put = toAdd(o.title, shot.elements, late); return true; };
    let on = read(), slow = false; const began = Date.now(); for (let until = began + 9000; !put.add && !put.sold && Date.now() < until && !stopped();) {
      // A page that is still empty has shown nothing yet, so its time has not begun.
      if (blankPage(shot) && safe(shot) && Date.now() - began < 75_000) { slow = true; until = Date.now() + 9000; this.set({ status: `Waiting for ${name}` }); await sleep(300); shot = await look(); on = read(); continue; }
      if (on && Date.now() - until > -6500) { const r = shot.elements.find((e) => e.role === 'link' && e.rect[1] > 250)?.rect; if (r) await this.helper.call('scroll', { x: r[0] + r[2] / 2, y: r[1] + 10, dx: 0, dy: 8 }); }
      late = Date.now() - until > -6500; await sleep(late ? 250 : 90); shot = await look(); on = read();
    }
    // A page that came this slowly shows its button before the button does anything. Pressed twice it could add two, so it gets a moment instead.
    if (slow && put.add && !stopped()) { await sleep(3000); shot = await look(); read(); }
    if (stopped()) return ''; const add = put.add; if (!add) return `**Opened “${title}” on ${name}**${said} ${put.sold ? 'It is sold out there.' : 'I don’t see a button for the cart. It may be sold out, or a size or color comes first.'}`;
    // From here on a second try could put it in twice, so whatever happens next is told and not repeated.
    if (hand) hand.left = `I had already pressed “Add to cart” for “${title}” on ${name}, so look at your cart. Nothing was ordered.`;
    const had = onBadge(shot.elements); await this.helper.call('click', { element: add.id, button: 'left', count: 1, restorePointer: true });
    const added = /\b(?:added to|now in) (?:your |the )?(?:shopping )?(?:cart|basket|bag)\b/i, told = /\b(?:view|go to|see) (?:your )?(?:shopping )?(?:cart|basket|bag)\b/i; let sure = false;
    const wait = async () => { let moved = false;
      for (const from = Date.now(); Date.now() - from < 5000 && !stopped(); await sleep(90)) { shot = await look(); sure = safe(shot) && shot.elements.some((e) => added.test(e.name)); if (!sure && had !== null && safe(shot) && (onBadge(shot.elements) ?? 0) > had) { moved = true; await sleep(250); shot = await look(); break; } if (sure || Date.now() - from > 1000 && safe(shot) && shot.elements.some((e) => told.test(e.name))) { moved = true; break; } }
      return moved || sure; };
    const seen = await wait();
    const toBag = async () => { this.set({ status: 'Opening the cart' }); const bag = safe(shot) ? find(shot, viewCart) : undefined; if (w.store.cart) await this.openPage(w.store.cart); else if (bag) await this.helper.call('click', { element: bag.id, button: 'left', count: 1, restorePointer: true }); };
    if (stopped()) return ''; await toBag(); let there = false;
    // The page of the product has its name too, so it counts only in the cart, or in the panel a shop slides in after "Added".
    const inIt = async () => { for (const until = Date.now() + 8000; !there && Date.now() < until && !stopped(); there || await sleep(90)) { shot = await look(); const way = !!find(shot, checkoutButton); there = safe(shot) && !emptyCart(shot.elements) && inBag(o.title, shot.elements) && (shot.window !== page ? way || cartOpen(shot.window, o.title) : sure && way && !w.store.cart); } };
    await inIt();
    // The cart is open and it is not there, and the page gave no sign either: the press went nowhere, as on a page that was not ready.
    // Now that the cart itself says so, the button can be pressed once more, this time with the pointer, without putting in two.
    if (!there && !seen && !stopped() && safe(shot) && shot.window !== page && cartOpen(shot.window, o.title) && shot.elements.length > 40 && !inBag(o.title, shot.elements)) {
      this.set({ status: 'Trying once more' }); await this.helper.call('key', { keys: isMac ? 'cmd+[' : 'alt+left', pid: shot.pid, own: process.pid }).catch(() => {});
      let again: ReturnType<typeof toAdd<Snapshot['elements'][number]>>['add']; for (const until = Date.now() + 12_000; !again && Date.now() < until && !stopped(); again || await sleep(250)) { shot = await look(); if (safe(shot) && shot.window === page) again = toAdd(o.title, shot.elements, Date.now() > until - 9000).add; }
      if (again && !stopped()) { await sleep(1200); shot = await look(); const now = safe(shot) && shot.window === page ? toAdd(o.title, shot.elements, true).add : undefined; if (now) { await this.helper.call('click', { x: now.rect[0] + now.rect[2] / 2, y: now.rect[1] + now.rect[3] / 2, pid: shot.pid, button: 'left', count: 1, restorePointer: true }); await wait(); if (!stopped()) { await toBag(); await inIt(); } } }
    }
    if (stopped()) return ''; if (!there) return `**Opened “${title}” on ${name}**${said} I pressed “Add to cart”, but I don’t see it in the cart, so please look there. It may need a size, a color or a sign-in first.`;
    // The title is there before the rest of the cart. The way to the checkout needs its button and the count.
    for (const until = Date.now() + 1000; w.buy === 'order' && (inCart(shot.elements) === null || !find(shot, checkoutButton)) && Date.now() < until && !stopped();) { await sleep(90); const now = await look(); if (safe(now) && inBag(o.title, now.elements)) shot = now; }
    if (stopped()) return ''; const many = inCart(shot.elements), out = find(shot, checkoutButton);
    if (w.buy === 'cart' || !out || many !== 1) return `**“${title}”${cost} is in your ${name} cart.**${w.buy === 'cart' ? '' : many && many > 1 ? ` There are ${many} things in it, so look it over. Say “check out” to go on.` : ' Say “check out” to go on.'}`;
    this.set({ status: 'Going to the checkout' }); const from = shot.window, app = shot.app; if (hand) hand.left = `“${title}” is in your ${name} cart, and I had pressed the button for the checkout. Please look at the page.`;
    await this.helper.call('click', { element: out.id, button: 'left', count: 1, restorePointer: true });
    // Some shops have their checkout at another address. Then its title has to say what it is.
    on = false; for (const until = Date.now() + 7000; !on && Date.now() < until && !stopped(); await sleep(250)) { shot = await look(); on = shot.app === app && !!shot.window && shot.window !== from && (safe(shot) || /\b(?:check ?out|payment|shipping|delivery|sign[- ]?in|log[- ]?in)\b/i.test(shot.window)); }
    if (stopped()) return ''; if (on && ordered(shot.window, shot.elements)) return `**${name} may have placed the order at once.** I only pressed the button for the checkout. Please look at the page.`;
    if ((on || shot.window === from) && (signIn.test(shot.window) || shot.elements.some((e) => e.role === 'button' && /^(?:sign|log)[- ]?in$/i.test(e.name.trim())))) return `**“${title}”${cost} is in your ${name} cart.** ${name} wants you to sign in before the checkout. Do that part yourself.`;
    return on ? `**“${title}”${cost} is at the ${name} checkout.** Look over the address and the payment. I haven’t ordered it: say “place the order” and I ask you once more.` : `**“${title}”${cost} is in your ${name} cart.** Say “check out” to go on.`;
  }
  /**
   * "Sign me up here" and "fill this in with my details": the code reads the form, types what it knows and looks whether it
   * is really there. Their password, the terms and a captcha are theirs, and the last button waits for a yes. False, with
   * nothing typed, when there is no form to be found.
   */
  private async signUp(words: string, w: SignUp, on: Pilot['signing'] = null): Promise<boolean> {
    const s = this.store.settings, mine = s.instructions, started = Date.now(), quit = new AbortController(), stopped = () => !!this.starting?.stopped, over = () => quit.signal.aborted || stopped();
    // What they want about accounts and their details in general takes someone to read it.
    if (/\b(?:sign(?:ing)?[ -]?(?:me )?up|accounts?|register(?:ing)?|forms?|(?:my|personal) (?:details|info\w*|data|address|phone|email))\b/i.test(mine)) return false;
    const see = () => this.helper.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] }).catch(() => null), off = (l: Snapshot) => isBlockedApp(l.app, s.blockedApps);
    const front = await see(); if (!front || off(front) || on && (front.pid !== on.pid || front.window !== on.window)) return false;
    const ruled = against(mine, w.url && !on ? siteName(w.url) : (on ? null : w.site) ?? siteInFront(front) ?? front.app); if (ruled) { this.clear(); this.tell(`**I left that alone.** Your instructions say “${ruled}”. You can change that in Settings, under Instructions.`); return true; }
    let url = on ? undefined : w.url; if (!on && w.site && !front.window.toLowerCase().includes(w.site.toLowerCase())) { const q = this.quick(`open ${w.site}`) ?? this.quick(`open the ${w.site} website`); if (q?.length !== 1 || q[0]!.do !== 'url') return false; url = q[0]!.url; }
    if (url ? touches(mine, [{ do: 'url', url, name: '' }]) : w.goal === 'account' && !browsers.test(front.app.trim())) return false;
    if (this.starting) this.starting.quit = quit;
    this.signing = null; this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: url ? `Opening ${siteName(url)}`.slice(0, 48) : 'Reading the form' });
    void this.helper.call('watch', { on: true }).catch(() => {});

    const kept = () => detailsWith(this.store.settings.details, this.store.settings.memory), d: Details = { ...kept(), ...(w.email ? { email: w.email } : {}) };
    const steps: LogStep[] = [], filled = new Map<string, string>(), skipped = new Set<Detail>(), saved: string[] = [], given = new Map<string, string>(), guessed = new Map<string, Detail>(); let mark = started, input = 0, output = 0, who: Who | null = null, asked = false, touched = false;
    const step = (text: string) => { steps.push({ text: hide(text, d), ms: Date.now() - mark }); mark = Date.now(); };
    const done = (reply: string, outcome: LogEntry['outcome'] = 'done'): true => {
      this.writing = null; this.asksDetail = false; const ms = Date.now() - started, cost = who && input ? costOf(who.model, input, output) : 0, more = saved.length ? ` I’ll remember your ${named(saved)} for next time. You find it in Settings, under Instructions.` : '', text = hide(reply, d) + more, task = hide(words, d);
      this.store.record({ id: randomUUID(), at: started, task, outcome, reply: text, steps, ms, model: input && who ? who.model : 'no model needed', input, output, cost }); this.agent.told(task, text); this.onDone();
      this.answeredAt = Date.now(); this.set({ mode: 'reply', reply: text, approval: null, question: '', choices: [], steps: [], ms, cost, canSave: false }); return true;
    };
    const what = () => named([...filled.keys()]), had = () => (filled.size ? ` Your ${what()} ${filled.size > 1 ? 'are' : 'is'} filled in.` : '');
    const ended = (): true => { if (!stopped()) return done(`**You took over, so I stopped.**${had()}`, 'stopped'); if (filled.size) done(`Stopped.${had()} Nothing was sent.`, 'stopped'); else this.set({ ...structuredClone(restingBar), listening: this.state.listening }); return true; };
    // Their own mouse and keys end it, but not in the moment they pressed Return in the bar.
    const hands = (yes: boolean) => { this.writing = yes ? quit : null; this.startedAt = Date.now(); };
    const press = async (e: Snapshot['elements'][number]) => { touched = true; await this.helper.call('click', { element: e.id, button: 'left', count: 1, restorePointer: true }); };
    const read = (l: Snapshot, pressed = false): Page => {
      const p = readPage(l.elements, l.window, w, pressed); for (const f of p.fields) if (f.kind === null && guessed.has(f.label)) f.kind = guessed.get(f.label)!; return p;
    };

    // The form, or the button that leads to it, once the page stands still.
    let shot: Snapshot = front, page = read(front, !!on), opened = !!on;
    const find = async (ms: number, from = '', pressed = false): Promise<boolean> => {
      let had = -1; const begun = Date.now();
      for (let first = true; Date.now() - begun < ms && !over(); first = false) {
        if (!first || from) await sleep(160); const now = await see(); if (!now || off(now) || from && now.window === from && Date.now() - begun < 2500 && !(pressed && read(now, true).open)) continue;
        shot = now; page = read(now, pressed); const n = now.elements.length; if ((page.open || page.opener && !pressed || pressed && page.byMail) && n === had) return true; had = n;
      }
      return page.open || !!page.opener;
    };
    try {
      if (url) await this.openPage(url);
      const there = on ? page.open || page.fields.length + page.passwords.length + page.consents.length > 0 || !!page.go || !!page.code : await find(url ? 9000 : 1500, url ? front.window : ''); if (over()) return ended(); if (!there) return false;
      this.place = shot.pid; const at = shot.pid;
      if (!page.open && !on) {
        if (w.goal !== 'account' || !page.opener) return false;
        const door = page.opener; this.set({ status: 'Opening the sign-up' }); const was = shot.window; await press(door); opened = true; await find(7000, was, true); if (over()) return ended(); step(`Pressed “${door.name.trim()}”`);
        // Some sites ask first how: the email way needs nobody else's account.
        if (!page.open && page.byMail) { const by = page.byMail; await press(by); await find(5000, shot.window, true); if (over()) return ended(); step(`Pressed “${by.name.trim()}”`); }
        if (!page.open) return done(page.human ? '**The site wants to check that you’re human.** That part is yours. Then say “sign me up here”.' : `**I pressed “${door.name.trim()}”, but I don’t see a form I can fill in.** It may only take a sign-in with Google or Apple, which is yours to choose.`, 'failed');
      }
      await this.releaseKeyboard();

      for (let go = 0; go < 6; go++) {
        // One step of the form: what is on the screen first, then further down until its button shows.
        if (go && !page.fields.length && !page.passwords.length && !page.consents.length && !page.code && !page.go && !page.human) return done('**The sign-up went on, and there is nothing left to fill in here.** Look at the page to see whether your account is ready.');
        this.set({ mode: 'work', status: 'Filling in your details' });
        const lost = (): true => done(`**Another window came to the front, so I stopped.**${had()} Nothing was sent.`, 'stopped');
        let deep = 0; const got: { pass: Snapshot['elements'][number] | null; code: { e: Snapshot['elements'][number]; mailed: boolean } | null; button: Page['go']; human: boolean; agrees: boolean } = { pass: null, code: null, button: null, human: false, agrees: false }, failed = new Map<string, string>(), short = new Map<string, Field>(), theirs = new Set<string>(), agree = new Set<string>();
        const fill = async (): Promise<'ok' | 'lost'> => {
          const tries = new Map<string, number>(), put = new Map<string, { f: Field; values: string[] }>(); let lay = '', still = 0;
          for (let k = 0; k < 40 && !over(); k++) {
            const now = await see(); if (over()) return 'ok'; if (!now || now.pid !== at || off(now)) return 'lost'; shot = now; page = read(now, opened);
            const wants = (f: Field) => (given.has(f.key) ? [given.get(f.key)!] : valueFor(f, d, now.elements)), todo: { f: Field; values: string[]; again: boolean }[] = [];
            for (const f of page.fields) {
              const p = put.get(f.key), values = p?.values ?? wants(f), n = tries.get(f.key) ?? 0;
              if (p && took(f, f.e.value ?? '', p.values)) { put.delete(f.key); failed.delete(f.key); short.delete(f.key); const v = f.e.role === 'popup' ? f.e.value : p.values[0]!; filled.set(kindName(f), v); continue; }
              if (values && (f.empty || p) && n < 2) { todo.push({ f, values, again: !!p }); continue; }
              if (values && (f.empty || p)) { failed.set(f.key, kindName(f)); put.delete(f.key); continue; }
              if (f.empty && !values) short.set(f.key, f); else short.delete(f.key);
            }
            // The page may need a moment to say what it holds.
            if (todo.length && todo.every((t) => t.again) && [...put.keys()].length && still++ < 2) { await sleep(120); continue; } still = 0;
            for (const t of todo) { if (over()) return 'ok'; tries.set(t.f.key, (tries.get(t.f.key) ?? 0) + 1); put.set(t.f.key, t); if (!await this.putIn(t.f, t.values, t.again)) return 'lost'; touched = true; }
            if (todo.length) { await sleep(40); continue; }
            got.pass ??= page.passwords[0] ?? null; if (page.code) got.code = { e: page.code, mailed: page.mailed }; got.human = page.human; got.agrees ||= page.agrees; for (const t of page.theirs) theirs.add(t); for (const c of page.consents) agree.add(c);
            if (page.go) { got.button = page.go; return 'ok'; }
            const here = now.elements.slice(0, 400).map((e) => e.rect[1]).join(); if (here === lay || deep >= 10) return 'ok'; lay = here;
            const r = page.fields.at(-1)?.e.rect ?? now.elements.find((e) => e.role === 'text' && e.rect[1] > now.display[1] + 200)?.rect ?? now.display;
            await this.helper.call('scroll', { x: r[0] + Math.min(r[2] / 2, 200), y: r[1] + Math.min(r[3], 60) / 2, dx: 0, dy: 12 }); deep++; await sleep(160);
          }
          return 'ok';
        };
        const back = async () => { if (!deep) return; const r = page.fields[0]?.e.rect ?? shot.display; await this.helper.call('scroll', { x: r[0] + Math.min(r[2] / 2, 200), y: r[1] + Math.min(r[3], 60) / 2, dx: 0, dy: -12 * (deep + 1) }); deep = 0; await sleep(200); };
        hands(true); let how = await fill(); if (over()) return ended(); if (how === 'lost') return lost();

        // Labels nobody here knows: one short question to the model, about the labels only.
        const odd = [...short.values()].filter(puzzling).map((f) => f.label);
        if (odd.length && !asked) {
          asked = true; hands(false);
          try {
            who = this.pick(words); const by = who, signal = AbortSignal.any([quit.signal, AbortSignal.timeout(by.provider === 'local' ? 6000 : 5000)]), late = new Promise<never>((_, no) => signal.addEventListener('abort', () => no(signal.reason), { once: true }));
            const r = await Promise.race([late, this.connect(by).then((it) => it.complete({ system: 'You read the labels of a form. Answer in the one line asked for.', tools: [], turns: [{ role: 'user', text: fieldQuestion(odd) }], signal, max: 400 }))]);
            input += r.usage.input; output += r.usage.output; for (const [l, k] of fieldAnswer(r.text, odd)) guessed.set(l, k);
          } catch { /* they are asked for instead */ }
          if (over()) return ended(); if (guessed.size) { await back(); hands(true); how = await fill(); if (over()) return ended(); if (how === 'lost') return lost(); }
        }
        // What is missing is asked for by name, and nothing else.
        const needed = [...short.values()].filter((f) => f.needed), lack = [...new Set(needed.flatMap((f) => lacks(f, d)))].filter((k) => !skipped.has(k)).slice(0, 8), other = needed.filter((f) => f.kind === null && f.e.role === 'textfield' && !given.has(f.key)).slice(0, 3); let news = false;
        if (lack.length || other.length) {
          hands(false); this.asksDetail = true;
          const ask = async (question: string): Promise<string> => { const mineIt = this.person().ask(question, [], quit.signal), settle = this.settleQuestion, a = await mineIt; if (this.settleQuestion === settle) this.settleQuestion = null; return a; };
          for (const k of lack) {
            if (d[k]) continue;
            let a = readAnswer(k, await ask(askFor(k))); if (over()) return ended(); if (a === null) { a = readAnswer(k, await ask(`That doesn’t look like ${/^[aeiou]/.test(detailNames[k]) ? 'an' : 'a'} ${detailNames[k]}. ${askFor(k)}`)); if (over()) return ended(); }
            if (!a || a === 'skip') { skipped.add(k); continue; } d[k] = a; news = true; saved.push(detailNames[k]); 
            // A whole address in one answer saves them the next questions.
            const more = k === 'street' ? readAddress(a) : null; if (more) Object.assign(d, more); this.store.set({ details: { ...this.store.settings.details, [k]: a, ...more } });
          }
          for (const f of other) { const a = (await ask(`What should I put in “${f.label.slice(0, 60)}”? Say “skip” to leave it empty.`)).trim(); if (over()) return ended(); if (a && !/^(?:skip|none|no|nothing)\b/i.test(a) && !hasCardNumber(a)) { given.set(f.key, a); news = true; } }
          this.asksDetail = false; this.onDone();
          if (news) { this.set({ mode: 'work', question: '', status: 'Filling in your details' }); await this.releaseKeyboard(); await back(); hands(true); how = await fill(); if (over()) return ended(); if (how === 'lost') return lost(); }
        }
        hands(false); if (filled.size) step(`Filled in ${what()}`);

        // What is theirs, all of it at once, so they have to come back only one time.
        const { pass, code, human, agrees } = got; let button = got.button; const now = stepOf(page, shot.window), typed = on?.step === now && !!on.step, left: string[] = [];
        const empty = [...short.values()].filter((f) => f.needed).map(kindName), wait = (reply: string): true => { if (w.goal === 'account' || w.send) this.signing = { at: Date.now(), pid: at, window: shot.window, step: pass || code ? now : '', w }; return done(reply); };
        if (theirs.size) left.push(`I never type ${named([...theirs].map((t) => `“${t.slice(0, 40)}”`))}: that is yours.`);
        if (failed.size) left.push(`I couldn’t fill in your ${named([...failed.values()])}.`); if (empty.length) left.push(`Still empty: ${named(empty)}.`);
        if (agree.size) left.push(`Tick ${named([...agree].map((c) => `“${c}”`))} yourself if you agree.`);
        if (human) left.push('The check that you’re human is yours too.');
        if (w.goal !== 'account' && !w.send && (!button || button.what !== 'next' || !/^next\b/i.test(button.e.name.trim()) || w.goal === 'address' || left.length || pass)) {
          if (!filled.size && !left.length) return touched ? done('**There was nothing left for me to fill in.**') : done('**These fields are filled in already.** I changed nothing.');
          const lines = [filled.size ? `**Filled in your ${what()}.**` : '**I couldn’t fill in anything here.**', ...left, ...(pass ? ['The password is yours to type.'] : []), ...(button ? [`I haven’t pressed “${button.e.name.trim().slice(0, 40)}”.`] : [])]; return done(lines.join(' '), filled.size ? 'done' : 'failed');
        }
        if (code && !typed) {
          const why = await this.codeIn(code.e, code.mailed, at, quit.signal); if (over()) return ended(); if (why) return wait(`**${why}** Then say “go on”.`); step('Typed the code from Messages');
          const was = stepOf(page, shot.window); let went = false; for (const until = Date.now() + 1500; !went && Date.now() < until && !over(); await sleep(200)) { const l = await see(); if (l && l.pid === at) { shot = l; page = read(l, true); went = stepOf(page, l.window) !== was; } }
          if (went) continue; button = page.go; if (!button || button.what !== 'next') return wait('**The code is in.** Look it over and press the button yourself.');
        }
        if (pass && !typed) {
          // Last, so the keyboard is there when they, or their browser, fill it in.
          let there = false; try { await this.releaseKeyboard(); await press(pass); const l = await see(); there = !!l?.elements.some((e) => e.role === 'password' && e.focused); } catch { /* said below */ }
          return wait([`**${filled.size ? `Your ${what()} ${filled.size > 1 ? 'are' : 'is'} filled in. ` : ''}The password is yours.**`, there ? 'The cursor is in its field: type one, or let your browser fill it in.' : 'Click its field and type one, or let your browser fill it in.', ...left, 'Then say “go on”.'].join(' '));
        }
        if (left.length) return wait([`**${filled.size ? `Your ${what()} ${filled.size > 1 ? 'are' : 'is'} filled in, but` : 'This'} ${filled.size ? 'the form isn’t finished' : 'needs you first'}.**`, ...left, 'Then say “go on”.'].join(' '));
        const last = button; if (!last) return wait(`**${filled.size ? `Your ${what()} ${filled.size > 1 ? 'are' : 'is'} filled in.` : 'I see nothing left to fill in.'}** I don’t see a button to go on with, so please look it over.`);
        const label = last.e.name.trim().slice(0, 40); if (last.what === 'pay') return wait(`**Everything I know is filled in.** “${label}” may cost money, so I left it to you.`);
        if (last.e.enabled === false) return wait(`**“${label}” can’t be pressed yet.** Something on this page is still missing. Look it over, then say “go on”.`);
        const final = last.what === 'final' || agrees; if (go >= 5 && !final) return wait('**This form has more steps than I go through in one go.** Say “go on” and I carry on.');
        if (final) {
          // Always asked, whatever is switched off in Settings: an account is made in their name.
          const join = w.goal === 'account' && last.what === 'final', mineIt = this.person().approve({ guard: 'send', yes: join ? 'Yes, create it' : 'Yes, go on', title: join ? 'Create this account?' : w.goal === 'account' ? 'Go on with this sign-up?' : guardNames.send, detail: `Press “${label}” on ${shot.window.slice(0, 70)}${agrees ? '. With that you agree to its terms' : ''}`, preview: [...filled].map(([k, v]) => `${k}: ${v}`).join('\n') }, quit.signal), settle = this.settleApproval;
          const { yes } = await mineIt; if (this.settleApproval === settle) this.settleApproval = null; if (over()) return ended(); if (!yes) { step('You said no'); return wait(`**I haven’t pressed “${label}”.**${had()} Change what you like, then say “go on”.`); } step('You said yes');
        }
        this.set({ mode: 'work', approval: null, status: final ? 'Sending it' : 'Going on' });
        // The yes was for what they saw: the same page and the same button.
        const fresh = await see(); if (over()) return ended(); if (!fresh || fresh.pid !== at || fresh.window !== shot.window) return lost();
        const p = read(fresh, true), it = p.go && p.go.e.name === last.e.name ? p.go.e : null; if (!it || stepOf(p, fresh.window) !== now || p.consents.length) return wait(`**The page changed, so I didn’t press “${label}”.** Look it over, then say “go on”.`);
        await press(it); step(`Pressed “${label}”`); let moved = false; const was = stepOf(p, fresh.window), begun = Date.now();
        for (; !moved && Date.now() - begun < 8000 && !over();) { await sleep(200); const l = await see(); if (!l || l.pid !== at || !l.elements.length) continue; shot = l; page = read(l, true); moved = stepOf(page, l.window) !== was || page.human || !!page.problem && page.problem !== p.problem; }
        if (over()) return ended(); const same = stepOf(page, shot.window) === was;
        if (page.human) return wait('**The site wants to check that you’re human.** That part is yours. Then say “go on”.');
        if (same || page.problem && page.problem !== p.problem) return wait(page.problem ? `**The page didn’t go on.** It says: “${page.problem.slice(0, 120)}”` : `**I pressed “${label}”, and the page is still the same.** Look it over for something that is missing.`);
        filled.clear();
        if (last.what === 'final' && !page.code) { const mail = shot.elements.some((e) => e.role === 'text' && /\b(?:check your (?:e-?mail|inbox)|verify your e-?mail|confirm your e-?mail|sent (?:you )?an? (?:\w+ )?(?:e-?mail|link))\b/i.test(e.name)); return done(`**I pressed “${label}”, and the page went on.**${mail ? ' It sent you an email to confirm. Open that yourself.' : w.goal === 'account' ? ' Look at it to see whether your account is ready.' : ''}`); }
        opened = true; await find(2000, '', true); if (over()) return ended();
      }
      return done('**I went through five steps and stopped there.** Say “sign me up here” to go on.');
    } catch { if (over()) return ended(); if (!touched) return false; return done(`**That didn’t work to the end.**${had()} Look it over before you go on.`, 'failed'); }
    finally { this.writing = null; this.asksDetail = false; }
  }
  /** One value into one field. False when another window has the keyboard. What came of it is read from the page afterwards. */
  private async putIn(f: Field, values: string[], again: boolean): Promise<boolean> {
    const h = this.helper, e = f.e, click = () => h.call('click', { element: e.id, button: 'left', count: 1, restorePointer: true }), type = (text: string, element?: number) => h.call('type', { text, ...(element === undefined ? {} : { element }), ...this.there() }, typingTime(text)), key = (keys: string) => h.call('key', { keys, ...this.there() });
    if (values.some(hasCardNumber)) return true;
    try {
      if (e.role !== 'popup') {
        if (e.role === 'slider') { await click(); await type(values.find((v) => /^\d{2,}$/.test(v)) ?? values[0]!); return true; }
        // What was there before was only a hint or half a word, so it goes.
        if (again || e.value && e.value !== e.name) { await click(); await key('cmd+a'); await type(values[0]!); } else await type(values[0]!, e.id); return true;
      }
      const look = () => h.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] }), before = new Set((await look()).elements.map((x) => `${x.role}|${x.name}`)); await click(); let pick: Snapshot['elements'][number] | undefined, open = false;
      for (let i = 0; i < 3 && !pick; i++) { await sleep(180); const options = (await look()).elements.filter((x) => x.name && !/^(?:textfield|popup|password)$/.test(x.role) && !before.has(`${x.role}|${x.name}`)); open ||= options.length > 0; pick = choiceFor(values, options); }
      if (pick) await h.call('click', { element: pick.id, button: 'left', count: 1, restorePointer: true });
      // An open menu jumps to what is typed. The second time, the other way of writing it.
      else if (open || !again) { await type(values[again && values[1] ? 1 : 0]!); await sleep(180); await key('enter'); } else await key('esc');
      await sleep(200); return true;
    } catch (x) { return !(x instanceof HelperProblem && x.code === 'moved'); }
  }
  /** A code that was texted to them, the way the one_time_code tool does it: found in Messages, typed after a yes, seen by nobody. Gives what to tell them when it stays theirs. */
  private async codeIn(field: Snapshot['elements'][number], mailed: boolean, pid: number, signal: AbortSignal): Promise<string | null> {
    const s = this.store.settings, stop = () => signal.aborted || !!this.starting?.stopped;
    if (mailed) return 'The code is in your email. Type it in yourself.'; const rows = this.computer().messages; if (!rows || isBlockedApp('Messages', s.blockedApps) || against(s.instructions, 'Messages')) return 'The site wants the code it sent you. Type it in yourself.';
    this.set({ mode: 'work', status: 'Waiting for the code' }); let found: ReturnType<typeof newestCode> = null;
    for (const until = Date.now() + 40_000; !found && Date.now() < until && !stop();) { found = newestCode(await rows().catch(() => []), new Date()); if (!found) await sleep(1500); }
    if (stop()) return ''; if (!found) return 'No code came in the last ten minutes. Type it in when it’s there.'; if (found === 'money') return 'That code is for a payment. Only you type those.';
    const mine = this.person().approve({ guard: 'system', yes: 'Yes, type it', title: 'Type the code from your messages?', detail: `From ${found.from || 'your messages'}, into ${(await this.inFront()).window || 'this page'}`.slice(0, 160), preview: found.words }, signal), settle = this.settleApproval, { yes } = await mine; if (this.settleApproval === settle) this.settleApproval = null;
    if (stop()) return ''; if (!yes) return 'I left the code to you.'; this.set({ mode: 'work', approval: null, status: 'Typing the code' }); await this.releaseKeyboard();
    const now = await this.helper.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] }), it = now.elements.find((e) => e.id === field.id) ?? now.elements.find((e) => e.role === field.role && e.name === field.name); if (now.pid !== pid || !it) return 'The page changed, so I didn’t type the code.';
    try { await this.helper.call('type', { text: found.code, element: it.id, ...this.there() }); return null; } catch { return 'The code could not be typed. Type it in yourself.'; }
  }
  /** The search a task starts with, on the screen before a model has read a word. Returns what to tell the model about it. */
  private async search(l: Lead, front: Promise<void>): Promise<{ note: string; missing: boolean }> {
    this.set({ status: l.say });
    try {
      await front;
      let shown = l, missing = false;
      for (const one of [l, ...(l.shorter ?? [])]) {
        if (this.starting?.stopped) return { note: '', missing: false };
        await this.openPage(one.url);
        const there = await this.arrived(one); if (there === 'yes') return { note: one.note, missing: false };
        shown = one; missing = there === 'other';
        if (!l.shorter) break;
      }
      return siteInFront(await this.inFront()) === 'youtube' ? { note: shown.note, missing } : { note: '', missing: false };
    } catch { return { note: '', missing: false }; }
  }
  /** Waits for the page of a search: its title has the words in it, and for a name, someone by that name is on it. 'other' is a page full of others. */
  private async arrived(l: Lead): Promise<'yes' | 'other' | 'no'> {
    let since = 0, until = Date.now() + 5000; const from = Date.now(), host = hostIn(l.url);
    for (; Date.now() < until && !this.starting?.stopped; await sleep(80)) {
      // A slow line: while the browser is still on its way to that very site, the page gets up to half a minute.
      if (!since && host && until - Date.now() < 400 && Date.now() - from < 30_000) { const now = await this.helper.call<Snapshot>('snapshot', { image: false, limit: 120, excludePids: [process.pid] }), at = hostIn(addressOf(now.elements)); if (at === host || at.endsWith(`.${host}`)) { until = Date.now() + 1500; this.set({ status: 'Waiting for the page' }); } }
      const s = since ? await this.helper.call<Snapshot>('snapshot', { image: false, limit: 220, excludePids: [process.pid] }) : await this.inFront();
      if (!since && s.window.toLowerCase().includes(l.what.toLowerCase()) && siteInFront(s) === 'youtube') since = Date.now();
      if (since && !l.shorter && Date.now() - since > 700) return 'yes';
      if (since && !l.shorter && 'elements' in s && results('youtube', (s as Snapshot).elements).length > 1) return 'yes';
      if (since && l.shorter && 'elements' in s && listed(l.what, (s as Snapshot).elements)) return 'yes';
      if (since && Date.now() - since > 1800) return 'elements' in s && (s as Snapshot).elements.some((e) => e.role === 'link') ? 'other' : 'no';
    }
    return 'no';
  }

  /** Once more, whether it was typed or said. */
  again(): void { if (this.lastWords && !this.busy) void this.run(this.lastWords); }
  /** The whole sentence, when more of it came after Asku had begun. */
  private rejoined = '';
  private async run(words: string, note = ''): Promise<void> {
    if (this.starting || this.teach) return;   // while he watches, he does nothing himself
    if (this.lastRoute) this.lastRoute = { ...this.lastRoute, loose: false };
    const shown = this.shownWay(words); if (shown === false) return;
    const now = this.starting = { stopped: false, words: [] as string[] }; this.lastWords = words; this.seen = null;
    const aloud = this.byVoice;
    // Whatever goes wrong on the way is said. Without this the bar would go on saying that he is working, for nothing.
    try { await this.start(shown ?? words, note); } catch (e) { console.error('[task]', e); this.cursor(null); if (now.stopped) this.set({ ...structuredClone(restingBar), listening: this.state.listening }); else if (this.state.mode === 'work') this.tell('**That didn’t work.** Please ask me again.'); } finally { this.starting = null; this.shownAs = null; void this.helper.call('watch', { on: false }).catch(() => {}); this.lookAround(1500); }
    const again = this.rejoined; this.rejoined = '';
    if (again) { this.byVoice = true; return this.run(again, this.quick(again) ? '' : pausedNote); }
    // Said while the first part was being done, too quickly for a model to hear it: that part is still to do.
    const more = now.stopped ? '' : now.words.join(' ').trim(); if (!more) return;
    this.byVoice = aloud;
    if (!goesOn(more)) return this.submit(more);
    const whole = `${words} ${more}`; await this.run(whole, this.quick(whole) ? '' : pausedNote);
  }
  private async start(words: string, note = ''): Promise<void> {
    const aloud = this.aloud = this.byVoice; this.byVoice = false; this.hushed = false; this.drawn = null; this.place = 0;
    // "Write this prompt in Claude: …": into its app when there is one, else its website in the browser, with the words in it.
    const prompt = findRoute(this.store.settings.routes, words) ? null : promptAsk(words);
    if (prompt) {
      const app = this.installed.names.find((n) => prompt.apps.includes(n.toLowerCase()));
      if (app) words = `ask ${app} ${prompt.text}`;
      else if (!against(this.store.settings.instructions, prompt.name)) {
        const started = Date.now(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: `Opening ${prompt.name}` });
        try { await this.openPage(prompt.url); } catch { /* the model may still do it */ }
        const reply = `**Opened ${prompt.name} with your words in it.** There is no ${prompt.name} app here, so I used the browser. If it waits, press Enter there.`, ms = Date.now() - started;
        this.store.record({ id: randomUUID(), at: started, task: words, outcome: 'done', reply, steps: [{ text: `Opened ${prompt.name} in the browser`, ms }], ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone(); return this.tell(reply);
      }
    }
    // The calendar, displays, the home and a file for the phone (plans.ts): plain code, with a model only where nothing is saved.
    const plan = findRoute(this.store.settings.routes, words) ? null : plans(words, this.planHost(), this.plansState), planned = plan ? await plan() : false;
    if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
    if (planned === true) return; if (planned) note += planned.note;
    // "How much space is left", "the biggest file in my downloads": this computer's own numbers, and no guess.
    const about = findRoute(this.store.settings.routes, words) ? null : mineAsk(words);
    if (about) {
      const started = Date.now(), reply = await answerMine(about); if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
      if (reply) { const ms = Date.now() - started; this.store.record({ id: randomUUID(), at: started, task: words, outcome: 'done', reply, steps: [{ text: 'Looked at this computer', ms }], ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone(); return this.tell(reply); }
    }
    // "Close that prompt", "what does this pop-up say": the small window that is in front, and nothing else.
    const popup = findRoute(this.store.settings.routes, words) ? null : popupAsk(words);
    if (popup) {
      const started = Date.now(), p = await this.promptIn((await this.inFront()).app);
      if (p) {
        const press = popup === 'read' ? null : popupPress(p, popup), reply = popup === 'read' ? `**${p.app} says:** ${popupSays(p)} You can choose ${p.buttons.map((b) => `“${b.name}”`).join(' or ')}.` : press ? await this.pressIn(p, press) : await this.settlePrompt(p.app, true), ms = Date.now() - started;
        this.store.record({ id: randomUUID(), at: started, task: words, outcome: 'done', reply, steps: [{ text: 'Looked at the prompt', ms }], ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.agent.told(words, reply); this.onDone(); return this.tell(reply);
      }
    }
    // Words for someone else come first: what they say may sound like a task for Asku.
    const post = findRoute(this.store.settings.routes, words) ? null : message(words, this.installed.names);
    if (post) {
      if (await this.messageNow(words, post)) return;
      if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
    }
    // "Search this on Google": a product they see. Before the quick ways, which would look for the word "this".
    const seen = findRoute(this.store.settings.routes, words) ? null : seenProduct(words);
    if (seen) {
      if (await this.findSeen(words, seen)) return;
      if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
      note += `\n\n(They mean the product they are looking at. Look at the screen and take its name from there. Never search for the word “this”.${seen.then === 'buy' ? ' Never place the order without their yes.' : ' Only find and open it: never buy or add to a cart.'})`;
    }
    // "Summarise this video", "explain it with a drawing", and a part of a video he has read.
    if (!seen && !findRoute(this.store.settings.routes, words) && this.study.wants(words)) {
      if (await this.study.take(words)) return;
      if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
    }
    // A place in the video in front. Without a player there, the words mean something else.
    if (!seen && !findRoute(this.store.settings.routes, words)) {
      const m = moment(words), time = m ? null : at(words);
      if ((m || time !== null || this.found && (another(words) || whereabouts(words))) && await this.findMoment(words, m, time)) return;
      if (m && !m.spoken && !this.starting?.stopped && await this.sceneOnTube(words, m)) return;
      if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
    }
    // Signing up and forms: the details stay here, so a model could not do it.
    const own = findRoute(this.store.settings.routes, words) ? null : signup(words), on = own || !this.signing || Date.now() - this.signing.at > 600_000 || !goesOnSigning(words) ? null : this.signing;
    if (own || on) {
      if (await this.signUp(words, own ?? on!.w, on)) return;
      if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
      if (own) note += `\n\n(${own.goal === 'account' ? 'They want an account on this site. Find where one signs up and open that form' : 'They want this form filled in with their own details'}. You don’t have their details: tell them to say “${own.goal === 'account' ? 'sign me up here' : 'fill this in with my details'}” once the form is in front. Never make any up, never type a password, and leave the boxes with terms to them.)`;
    }
    if (!seen && noticesAsk(words) && !findRoute(this.store.settings.routes, words)) {
      const started = Date.now(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: 'Clearing notifications' });
      // On Windows `left` says that Clear all was pressed and something is still there, or can't be read.
      const r = await this.helper.call<{ cleared: number; found: boolean; left?: boolean }>('clear_notices', {}, 40_000).catch(() => null);   // up to forty groups, half a second each
      if (r?.found) {
        const reply = r.left ? '**I pressed Clear all, but some notifications may still be there.** Please open them and look.' : r.cleared ? '**Cleared your notifications.**' : '**There were no notifications to clear.**', ms = Date.now() - started;
        const step = isMac ? (r.cleared ? `Cleared ${r.cleared} ${r.cleared === 1 ? 'group' : 'groups'} in Notification Center` : 'Opened Notification Center') : r.cleared || r.left ? 'Pressed Clear all in the notification center' : 'Opened the notification center';
        this.store.record({ id: randomUUID(), at: started, task: words, outcome: r.left ? 'failed' : 'done', reply, steps: [{ text: step, ms }], ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone(); return this.tell(reply);
      }
    }
    const sharper = seen || findRoute(this.store.settings.routes, words) ? null : qualityAsk(words); if (/quality/i.test(words)) console.error("[quality] ask:", JSON.stringify(sharper), "seen:", !!seen); if (sharper !== null && await this.quality(words, sharper)) return;
    const device = seen || findRoute(this.store.settings.routes, words) ? null : deviceAsk(words);
    if (device && await this.devices(words, device)) return;
    if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
    // "Open Brave and play a movie trailer on YouTube": one sentence, and the browser they named.
    const tube = seen || findRoute(this.store.settings.routes, words) ? null : tubeIn(words);
    if (tube) {
      const mine = this.store.settings.instructions, via = browserNamed(tube.browser, this.installed.names), rule = against(mine, 'youtube') ?? (via ? against(mine, via) : null);
      if (rule) { this.clear(); return this.tell(`**I left that alone.** Your instructions say “${rule}”. You can change that in Settings, under Instructions.`); }
      if (!via) { this.clear(); return this.tell(`**I can’t find ${tube.browser[0]!.toUpperCase()}${tube.browser.slice(1)} on this computer.** Say it without the browser and I’ll use the one you have.`); }
      if (!isBlockedApp(via, this.store.settings.blockedApps) && !touches(mine, [{ do: 'app', name: via }, { do: 'url', url: 'https://www.youtube.com', name: '' }]) && await this.playNamed(words, tube.clip, via)) return;
      if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
      note += `\n\n(They want this in ${via}, not in another browser: open that app first. Then search YouTube for “${tube.clip.what}” there and click the title of ${tube.clip.any ? 'a result that really is one, not an ad' : 'the one that fits'}.)`;
    }
    // "Play some relaxing music": a kind of music and no song, played where their music is, without asking where.
    const tune = seen || tube || findRoute(this.store.settings.routes, words) ? null : tuneAsk(words);
    if (tune) {
      const sent = await this.playTune(words, tune); if (sent === true) return;
      if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
      note += sent;
    }
    let quick = seen ? null : this.quick(words), site: Site | null = null;
    // A question wants an answer and not only a page of results. The model on this computer reads the page for it.
    const onlyPage = () => quick?.length === 1 && quick[0]!.do === 'url' && /google\.com\/search\?q=/.test(quick[0]!.url) && !!lookUp(words) && this.pick(words).provider === 'local';
    if (onlyPage()) quick = null;
    if (!quick) { this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: 'On it' }); const front = await this.stillInFront(); site = siteInFront(front); if (front.app && !seen) quick = this.quick(words, site, front.app.trim());
      // "Close it", right after he opened an app: that app, while it is still the one in front. In a browser "it" is a page.
      const mine = this.openedApp; if (!quick && !seen && mine && Date.now() - mine.at < 600_000 && sameApp(front.app, mine.name) && !browsers.test(front.app.trim()) && /^(?:(?:ok|okay|now|please|can you|could you|and|asku)[, ]+)*(?:close|quit|exit) (?:it|that|this|the app|this app|that app)(?: (?:now|please|again))?[.!]*$/i.test(words.trim())) quick = [{ do: 'quit', name: mine.name }]; if (onlyPage()) quick = null; }
    const mine = this.store.settings.instructions, ruled = quick?.map((q) => (q.do === 'app' ? against(mine, q.name) : q.do === 'window' && q.app ? against(mine, q.app) : q.do === 'url' ? against(mine, siteName(q.url)) : null)).find(Boolean) ?? ((lead(words, site) || site === 'youtube' && pick(words, site) !== null) && against(mine, 'youtube'));
    if (ruled) { this.clear(); return this.tell(`**I left that alone.** Your instructions say “${ruled}”. You can change that in Settings, under Instructions.`); }
    // A list for a cart: each thing is searched, added and looked at, and the cart is where it ends (src/core/basket.ts).
    const basket = seen || findRoute(this.store.settings.routes, words) ? null : this.listed ?? readBasket(words); this.listed = null;
    if (basket && await this.toBasket(words, basket, mine)) return;
    if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
    // Before the quick way, which would only search for "the cheapest mouse", word for word.
    const shop = seen || findRoute(this.store.settings.routes, words) ? null : wanted(words);
    if (!shop && await this.refine(words, mine)) return;
    if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
    if (shop) {
      const buys = shop.buy ? aboutBuying(mine) : null, rule = against(mine, siteName(shop.url)) ?? against(mine, shop.store.name) ?? (buys === 'ask' ? null : buys); if (rule) { this.clear(); return this.tell(`**I left that alone.** Your instructions say “${rule}”. You can change that in Settings, under Instructions.`); }
      if (!buys && !touches(mine, [{ do: 'url', url: shop.url, name: '' }, ...(shop.store.host ? [{ do: 'url' as const, url: `https://${shop.store.host}`, name: '' }] : [])])) {
        if (await this.shopping(words, shop)) return;
        if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
        // The shop wants to see a person first. That is theirs to do, and a model would only say that the page is open.
        const there = await this.helper.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] }).catch(() => null);
        if (there && atStore(shop.shop, shop.store, there) && checkShowing(there)) return this.tell(`**${shop.store.name} wants to check that you’re human, and I’m not.** Please do the check on the page, then ask me again.`);
        note += `\n\n(${shop.store.name} may already show the results for "${shop.what}". ${shop.by === 'fit' ? 'Take the first that really is it' : `Compare them by ${shop.by}`}, scroll if you need to, leave out ads and accessories, and open the page of the one that wins. ${shop.buy ? 'Then put it in the cart. Never place the order.' : 'Only open it: never buy, add to a cart or sign in.'})`;
      }
    }
    if (quick && !shop && !touches(mine, quick) && await this.fast(words, quick)) return;
    const s = this.store.settings, route = findRoute(s.routes, words), nth = quick || route ? null : pick(words, site);
    if (route) this.lastRoute = { id: route.id, loose: true };
    // What they showed once is done again the same way, without a model. Only when that can't go on does a model get the steps.
    let shownSays = '';
    if (route?.shown?.length) { const as = this.shownAs; this.shownAs = null; const r = as?.model ? shownNote(as.steps, { change: as.change }) : await this.playShown(route, as); if (r === true) return; shownSays = r; }
    if (nth !== null) {
      if (!touches(mine, [{ do: 'url', url: site === 'youtube' ? 'https://www.youtube.com' : 'https://www.google.com', name: '' }]) && await this.choose(words, site!, nth)) return;
      if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
      note += `\n\n(The results are on the page in front. Click the title of number ${nth + 1} from the top, not an ad. Search for nothing new.)`;
    }
    const last = this.row && Date.now() - this.row.at < 1_800_000 ? this.row : null, rank = quick || route || shop ? null : ranked(words, site, last);
    const top = quick || route || shop ? null : rank ? rank.what : mostViewed(words, site), place = rank?.n ?? 1, theirWay = top !== null && touches(mine, [{ do: 'url', url: 'https://www.youtube.com', name: '' }]);
    if (top !== null) {
      if (against(mine, 'youtube')) return this.tell('**I left that alone.** Your instructions say not to use YouTube.');
      const from = rank && last && rank.what === last.what ? last.words : words; this.row = { what: top || (last && rank ? last.what : ''), n: place, words: from, at: Date.now() };
      // A channel has a list of its own, and a search shows other people's videos too.
      const channel = /\bchannel\b|\b(?:his|her|their)\b/i.test(`${top} ${from}`) || (!!rank && !top);
      if (!theirWay && channel && await this.fromChannel(words, (top || (last && rank ? last.what : '')).replace(/\b(?:(?:you ?tube )?channel|his|her|their|this|the|videos?|on|from|of|in)\b/gi, ' ').replace(/['’]s(?=\s*$)/, '').replace(/\s+/g, ' ').trim(), 'Popular', place)) return;
      if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
      if (!theirWay && !channel && await this.playTop(words, top, place)) return;
      if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
      if (channel) note += `\n\n(They want the video with the ${place > 1 ? `${placeName(place)} ` : ''}most views on one channel.${from !== words ? ` The channel is the one they asked for before this: “${from.slice(0, 200)}”. The video playing now is an earlier one, not the answer.` : ' If they name no channel, it is the one whose video or page is open now.'} Open that channel’s own page, then its Videos tab, press Popular, and click video number ${place} from the top left, counting along the row. Check that a different video plays than before.)`;
      else note += '\n\n(They want the video with the ' + (place > 1 ? `${placeName(place)} ` : '') + 'most views. If YouTube is not open with the results, search there first. Compare the view counts, scroll if you need to, and click the title with the ' + (place > 1 ? `${placeName(place)} ` : '') + 'most views that fits.)';
    }
    // Before the search for a title: a search shows what is popular, the channel's own list what is new.
    const theirs = route || shop || top !== null || nth !== null ? null : namedChannel(words);
    if (theirs && !against(mine, 'youtube') && !touches(mine, [{ do: 'url', url: 'https://www.youtube.com', name: '' }]) && await this.fromChannel(words, theirs.who, theirs.order, 1)) return;
    if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
    const most = quick || route || shop || top !== null || nth !== null ? null : hisMost(words), order: Order | null = most ? 'Popular' : quick || route || shop || top !== null || nth !== null ? null : ofChannel(words);
    if (order && (site === 'youtube' || this.creator) && !against(mine, 'youtube') && !touches(mine, [{ do: 'url', url: 'https://www.youtube.com', name: '' }]) && await this.fromChannel(words, '', order, most ?? 1)) return;
    if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
    // A small model gets one thing at a time, and only what nothing here can do by itself.
    const small = !quick && !route && !shop && nth === null && top === null && this.pick(words).provider === 'local';
    const list = (small || !quick && !route && !shop && nth === null && parts(words).some((p) => moment(p) || at(p) !== null)) && !note && !this.part && !sceneFrom(words) && !fromNotes(words) && !(isMac && videoAsk(words)) ? gather(parts(words), (w) => !!this.quick(w)) : [];
    if (list.length > 1) return this.oneByOne(words, list, aloud);
    if (!quick && !route && !shop && nth === null && top === null && await this.writeNow(words)) return;
    const video = small ? lead(words, site) : null, clip = small && !this.starting?.stopped ? clipAsk(words, site) ?? (video && !video.shorter ? { what: video.what } : null) : null;
    if (clip && against(mine, 'youtube')) return this.tell(`**I left that alone.** Your instructions say “${against(mine, 'youtube')}”. You can change that in Settings, under Instructions.`);
    const onTube = async (): Promise<boolean> => !!clip && !touches(mine, [{ do: 'url', url: 'https://www.youtube.com', name: '' }]) && this.playNamed(words, clip);
    if (!clip?.loose && await onTube()) return;
    if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
    const other = quick || route || shop || nth !== null || top !== null || (clip ? !clip.loose : lead(words, site)) ? null : maybeApp(words);
    if (other && !against(mine, other.name) && !isBlockedApp(other.name, s.blockedApps)) {
      this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: `Looking for ${other.name}` });
      if (await this.fast(words, [{ do: 'app', name: other.name }])) return;
      if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
      if (other.sure) return this.tell(`**I can’t find an app called “${other.name}” on this computer.** If it has a website, say “open the ${other.name} website”.`);
    }
    // "Open Avengers" on YouTube: no app is called that, so it is a video.
    if (clip?.loose && await onTube()) return;
    if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
    if (clip) note += `\n\n(They most likely mean a video on YouTube: “${clip.what}”. Search there if the results are not open yet, then click the title of the one that fits.)`;
    this.task = route?.task ?? words; this.startedAt = Date.now(); this.clear();
    this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: 'Looking at the screen' });
    void this.helper.call('watch', { on: true }).catch(() => {});
    const front = this.releaseKeyboard();
    let task = route?.hints.length ? `${route.task}\n\n(${shownSays || `You have done this before. The steps were: ${route.hints.join('; ')}.`})` : `${this.task}${note}${this.part ? context(this.part.whole, this.part.done, words) : ''}`;
    const first = route || top !== null ? null : lead(words, site);
    const found = first && await this.search(first, front); if (found) task += found.note;
    // A model on this computer makes up numbers that change, so it gets the page with the answer first.
    const asked = small && !first && !clip && !note ? lookUp(words) : null, sheetFront = asked && /\b(?:prices?|costs?|how much|total)\b/i.test(words) && !/\b(?:today|right now|online|on the web|gold|silver|bitcoin|stocks?|shares?|petrol|dollar)\b/i.test(words) ? await this.inFront() : null;
    // With a sheet in front, "what is the price of milk" is about the sheet.
    const fact = sheetFront && inSheet(sheetFront.app, sheetFront.window) ? null : asked;
    if (fact) {
      this.set({ status: 'Looking it up' }); await front; await this.openPage(`https://www.google.com/search?q=${encodeURIComponent(fact)}`);
      let there = false; for (const until = Date.now() + 6000; !there && Date.now() < until && !this.starting?.stopped; await sleep(120)) there = siteInFront(await this.inFront()) === 'web';
      if (this.starting?.stopped) return this.set({ ...structuredClone(restingBar), listening: this.state.listening });
      const abroad = /^translate (.+) to (\w+)$/i.exec(fact); if (abroad) task = `How do you say “${abroad[1]}” in ${abroad[2]}?`;
      if (there) task += '\n\n(This page shows what the web says about it. Answer in one or two sentences, with the number, name or date from this page. When they ask for a guess, work it out from the numbers here and call it a guess. If the page says nothing about it, answer from what you know and say that it is from memory.)';
    }
    let who = this.pick(this.task);
    if (who.provider === 'local' && Date.now() - this.saidOffline < 20_000 && s.provider !== 'local') this.set({ status: 'No internet, using this computer' });
    const film = who.provider === 'local' && isMac && !route ? videoAsk(words) : null;
    if (film) { this.set({ status: 'Editing the video' }); await front; const reply = await editVideo(film, this.helper).catch((e: Error) => `Not made: ${e.message}`), ms = Date.now() - this.startedAt; this.store.record({ id: randomUUID(), at: Date.now(), task: words, outcome: 'done', reply, steps: [{ text: 'Edited the video', ms }], ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone(); this.cursor(null); this.set({ mode: 'reply', reply, steps: [], ms, cost: 0, canSave: false }); return; }
    const scene = who.provider === 'local' && !route ? sceneFrom(words) ?? sceneFrom(words, true) : null;
    if (scene) { await front; const d = await this.own('illustration', { title: scene.title, ...scene.scene }) as Drawn, ms = Date.now() - this.startedAt, reply = d.path ? `**Here is your drawing.** It is in Pictures, in the folder Asku Pilot, as a picture and as an SVG you can edit.${scene.left.length ? ` I couldn’t draw this part without an API key: “${scene.left.slice(0, 8).join(' ')}”.` : ''}` : d.text; if (d.path) void shell.openPath(`${d.path}.png`); this.store.record({ id: randomUUID(), at: Date.now(), task: words, outcome: 'done', reply, steps: [{ text: `Drew “${scene.title.slice(0, 60)}”`, ms }], ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone(); this.cursor(null); this.set({ mode: 'reply', reply, steps: [], ms, cost: 0, canSave: false }); return; }
    // A model on this computer would open the wrong one rather than none.
    if (found?.missing && who.provider === 'local') { const reply = `**I can’t find a channel called ${first!.what} on YouTube.** What is its handle, or another name for it?`; this.cursor(null); this.store.record({ id: randomUUID(), at: Date.now(), task: words, outcome: 'done', reply, steps: [{ text: first!.say, ms: Date.now() - this.startedAt }], ms: Date.now() - this.startedAt, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone(); this.set({ mode: 'reply', reply, steps: [], canSave: false }); return; }
    if (aloud && who.provider !== 'local') task += heardNote;
    let result = await this.ask(task, who, front);
    // The provider would not take the conversation as it stands. The task alone often goes through, so try once from a clean start.
    if (result.outcome === 'failed' && !result.steps.length && result.problem?.kind === 'refused' && result.problem.detail !== 'declined') { this.agent.forget(); result = await this.ask(task, who, front); }
    // No internet, no credit or a crowded provider is no reason to stop when there is a model right here.
    const spare = this.spare();
    if (result.outcome === 'failed' && !result.steps.length && who.provider !== 'local' && spare && ['offline', 'credit', 'busy'].includes(result.problem?.kind ?? '')) {
      this.set({ status: result.problem!.kind === 'offline' && result.problem!.detail !== 'no answer in time' ? 'No internet, using this computer' : 'Using this computer instead' });
      who = { provider: 'local', model: spare }; result = await this.ask(task, who, front);
    }
    // A model on this computer that fell silent would do so again. The next task gets a new one.
    if (result.outcome === 'failed' && who.provider === 'local' && result.problem?.detail === 'no answer in time') this.engine.stop();
    this.settleApproval = this.settleQuestion = this.settleMore = null;
    this.cursor(null);
    if (this.rejoined) { this.agent.ignore(); this.aloud = false; return; }
    const nothing = this.hushed || (result.outcome === 'done' && !result.steps.length && (notForAsku(result.reply) || (aloud && noRequest(result.reply)))); this.aloud = this.hushed = false;
    if (!nothing) this.answeredAt = Date.now();
    if (this.drawn) void shell.openPath(`${this.drawn}${this.apps.includes('Illustrator') ? '.svg' : '.png'}`);
    if (nothing) { this.agent.ignore(); return this.set({ mode: 'rest', reply: '', status: '' }); }
    if (result.steps.length || result.outcome !== 'stopped') {
      this.store.record({ id: randomUUID(), at: Date.now(), task: words, outcome: result.outcome, reply: result.problem ? `${result.reply} ${result.problem.detail}`.trim() : result.reply, steps: result.steps, ms: result.ms, model: who.model, input: result.input, output: result.output, cost: who.provider === 'local' ? 0 : result.cost });
      this.onDone();
    }
    const common = { approval: null, question: '', choices: [], steps: result.steps, ms: result.ms, cost: who.provider === 'local' ? 0 : result.cost };
    const off = result.outcome === 'failed' ? /^(Screen recording|Accessibility) is off/.exec(result.reply)?.[1] : null;
    if (off) this.set({ ...common, mode: 'problem', problem: { title: off === 'Accessibility' ? 'I can’t click and type yet' : 'I can’t see your screen yet', text: `Turn on Asku Pilot in System Settings, under ${off === 'Accessibility' ? 'Accessibility' : 'Screen Recording'}. Press the button, then Allow.`, page: `allow:${off === 'Accessibility' ? 'control' : 'screen'}` } });
    else if (result.outcome === 'failed') this.set({ ...common, mode: 'problem', problem: { title: result.reply, ...advice(result.problem, who.provider, !!spare) } });
    else if (result.outcome === 'stopped') this.set({ ...common, mode: 'reply', reply: 'Stopped.', canSave: false });
    else this.set({ ...common, mode: 'reply', reply: result.reply + offerAfter(this.plansState, words, result.steps.length > 0), canSave: !route && result.steps.length > 1 });
  }
  // Watch me once (src/core/teach.ts)

  /** Set while he watches the person do a task themselves, and while he asks whether to keep it. Nothing of it leaves this computer. */
  private teach: { name: string; redo?: string; seen: Timed[]; timer: NodeJS.Timeout; says: NodeJS.Timeout; ending: boolean } | null = null;
  /** A shown route asked for a little differently, for the one start that follows. */
  private shownAs: { steps: ShownStep[]; swaps: Adapted['swaps']; change: string; model: boolean } | null = null;
  /** A key, a custom address or a model on this computer: something that can read a request. */
  private hasModel(): boolean { const s = this.store.settings; return s.provider === 'local' ? this.engine.has(s.model) : s.provider === 'custom' ? !!s.customBase : !!this.store.key(s.provider) || !!this.spare(); }

  /** "Watch me", what is said while he watches, and a shown route asked for a little differently. True when the words were for this. */
  private lesson(text: string): boolean {
    if (this.teach) {
      if (this.teach.ending) return false;
      if (teachDrop(text)) void this.endLesson(false); else if (teachEnd(text)) void this.endLesson(true);
      else this.set({ mode: 'work', status: `I’m only watching now. ${watchingSays.replace(/^Watching you\. /, '')}` });
      return true;
    }
    if (this.agent.running || this.starting) return false;
    const routes = this.store.settings.routes;
    if (taughtAsk(routes, text)) { void this.run(text); return true; }
    const r = findRoute(routes, text) ? null : routeSaid(routes, text, this.lastRoute);
    if (r) { void this.routeAsked(r); return true; }
    const ask = findRoute(routes, text) || this.watcher.read(text) ? null : teachAsk(text); if (!ask) return false;
    void this.beginLesson(ask.name); return true;
  }
  /** The route most recently saved or run, for "the same route" and "do it again". */
  private lastRoute: LastRoute | null = null;
  /** A question of his own is open, which Stop and Escape close like any other. */
  private wondering = false;
  /** The prompt an app is showing now, or null. A blocked app is not looked at, and neither is one their instructions keep him out of. */
  private async promptIn(name: string): Promise<Popup | null> {
    const s = this.store.settings; if (!name || browsers.test(name) || isBlockedApp(name, s.blockedApps) || against(s.instructions, name)) return null;
    const p = await this.helper.call<Partial<Snapshot>>('prompt', { name }).catch(() => null); return p?.elements && p.app && !isBlockedApp(p.app, s.blockedApps) ? readPopup(p.app, p.window ?? '', p.elements) : null;
  }
  /** Presses one button of it and looks whether the prompt went away. */
  private async pressIn(p: Popup, b: { id: number; name: string }): Promise<string> {
    await this.helper.call('click', { element: b.id, restorePointer: true }).catch(() => {});
    for (const until = Date.now() + 2500; Date.now() < until; ) { await sleep(200); const now = await this.promptIn(p.app); if (!now || now.text !== p.text) return `**${p.app} showed:** ${popupSays(p)} I pressed “${b.name}”.`; }
    return `**${p.app} still shows:** ${popupSays(p)} I pressed “${b.name}”, but it stayed. Please have a look.`;
  }
  /** In auto mode he answers an ordinary prompt and says so. Anything that matters, and everything without auto mode, is asked. */
  private async settlePrompt(name: string, ask = false): Promise<string> {
    const said: string[] = [];
    for (let i = 0; i < 3; i++) {
      const p = await this.promptIn(name); if (!p) break;
      let b = !ask && this.store.settings.auto && !this.bySound ? popupAlone(p) : null;
      if (!b) {
        const answer = await this.wonder(`${p.app} shows a message: ${popupSays(p)} What should I press?`, [...p.buttons.map((x) => x.name), 'Leave it']); b = popupChoice(p, answer);
        this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: 'On it' });
        // It may have been answered by hand meanwhile, or be another one now.
        const now = await this.promptIn(name); if (!now || now.text !== p.text) { if (b) said.push(`**${p.app}’s message is already gone.**`); break; }
        if (!b) { said.push(`**I left ${p.app}’s message open:** ${popupSays(p)}`); break; } b = now.buttons.find((x) => x.name === b!.name) ?? null; if (!b) break;
      }
      const line = await this.pressIn(p, b); said.push(line); if (line.includes('still shows')) break;
    }
    return said.join('\n');
  }
  /** An app that was just opened may start with a prompt. He looks for it for a while, until something else is asked of him. */
  private promptTurn = 0;
  private async watchPrompt(name: string): Promise<void> {
    const turn = ++this.promptTurn, idle = () => turn === this.promptTurn && !this.starting && !this.agent.running && !this.waiting() && /^(?:rest|reply)$/.test(this.state.mode);
    for (const until = Date.now() + 25_000; Date.now() < until; ) {
      await sleep(1200); if (!idle()) return;
      if (!sameApp((await this.inFront()).app, name) || !await this.promptIn(name) || !idle()) continue;
      const started = Date.now(), reply = await this.settlePrompt(name); if (!reply) continue;
      const ms = Date.now() - started; this.store.record({ id: randomUUID(), at: started, task: `A message in ${name}`, outcome: 'done', reply, steps: [{ text: 'Answered the prompt', ms }], ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.agent.told(`A message in ${name}`, reply); this.onDone(); return this.tell(reply);
    }
  }
  /** What he did with a prompt while a script waited behind it, for the answer of that task. */
  private promptNote = '';
  private promptOpen = false;
  /** A script gets no answer while the app shows a prompt, so he deals with that meanwhile. */
  private async scriptIn(name: string, code: string): Promise<string> {
    this.promptNote = ''; let over = false, busy: Promise<unknown> = Promise.resolve(); const work = runScript(name, code).finally(() => { over = true; });
    void (async () => {
      for (await sleep(1500); !over; await sleep(1000)) { if (!await this.promptIn(name) || over) continue; this.promptOpen = true; const now = this.settlePrompt(name).then((x) => { if (x) this.promptNote = x; return x; }).finally(() => { this.promptOpen = false; }); busy = now.catch(() => {}); const said = await now; if (/I left|still shows/.test(said)) return; }
    })().catch(() => { this.promptOpen = false; });
    // The script goes on the moment the prompt is gone. What was done with it belongs in the same answer.
    try { return await work; } finally { await busy; }
  }
  private async wonder(question: string, choices: string[] = []): Promise<string> {
    if (!this.bar.isVisible()) this.bar.showInactive();
    this.wondering = true;
    const answer = await new Promise<string>((done) => { this.settleQuestion = done; this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'ask', question, choices }); });
    this.wondering = false; return answer.trim();
  }
  /** The Route button: starts watching, and pressed again it ends the way "done" does. */
  record(): void { if (this.teach) { if (!this.teach.ending) void this.endLesson(true); } else void this.beginLesson(''); }
  /** "Record a route", "do the route", "the same route for Ravi": routes asked for without their name (src/core/routes.ts). */
  private async routeAsked(r: NonNullable<ReturnType<typeof routeSaid>>): Promise<void> {
    const rest = () => this.set({ ...structuredClone(restingBar), listening: this.state.listening });
    const go = (route: Route, change: string) => void this.run(!change ? route.name : route.shown?.length ? `${route.name} ${change}` : `${route.task} This time: ${change}`);
    if (r.do === 'none') return this.tell('**You have no routes yet.** Say “record a route”, do the task once yourself, and say “done”.');
    if (r.do === 'list') return this.tell(`**Your routes:** ${listedNames(r.names, 12)}. Say a name and I do it.`);
    if (r.do === 'run') return go(r.route, r.change);
    if (r.do === 'which') {
      const said = await this.wonder(`Which route? You have ${listedNames(r.names)}.`, r.names.length <= 4 ? r.names : []), routes = this.store.settings.routes;
      if (!said || teachDrop(said) || /^(?:stop|cancel|none|no|nothing|skip)\b/i.test(said)) return rest();
      const route = findRoute(routes, said) ?? routes.find((x) => said.toLowerCase().includes(x.name.toLowerCase()));
      return route ? go(route, r.change) : this.tell(`**I have no route called “${said.slice(0, 60)}”.** You have ${listedNames(r.names)}.`);
    }
    // "Save this as a route" right after a task: that task is the route. Otherwise he watches them do it.
    // Typed, the field has taken the answer's place by now, and it is the same answer still.
    if (!r.kept || !this.state.canSave || !(this.state.mode === 'reply' || this.state.mode === 'type' && this.state.reply)) return this.beginLesson(r.name);
    const last = this.lastTask(), said = await this.wonder('What should I call this route?'), wanted = !said || teachDrop(said) ? '' : nameSaid(said);
    if (!wanted) return this.tell('Okay, I did not save it.');
    const routes = this.store.settings.routes, taken = (n: string) => routes.some((x) => x.name.toLowerCase() === n.toLowerCase()), id = randomUUID();
    let name = wanted; for (let i = 2; taken(name); i++) name = `${wanted.slice(0, 56)} ${i}`;
    this.store.set({ routes: [...routes, { id, name, ...last }] }); this.onDone(); this.lastRoute = { id, loose: true };
    this.tell(`**Saved as “${name}”.** Say “${name.toLowerCase()}” and I do it again.`);
  }
  /** From Settings: the same route, shown once more. */
  watchAgain(id: string): void { const r = this.store.settings.routes.find((x) => x.id === id); if (r) void this.beginLesson(r.name, r.id); }
  private async beginLesson(name: string, redo?: string): Promise<void> {
    if (this.agent.running || this.starting || this.teach || this.settleApproval || this.settleSoon || this.settleQuestion || this.settleMore) return;
    // The bar says that he is watching for as long as he does, also after they closed it or typed something into it.
    const says = setInterval(() => { const now = this.teach; if (!now || now.ending) return; if (!this.bar.isVisible()) this.bar.showInactive(); if (this.state.mode === 'rest') this.set({ mode: 'work', status: watchingSays }); }, 1000);
    const s = this.store.settings, t = this.teach = { name, redo, seen: [] as Timed[], ending: false, says, timer: setTimeout(() => void this.endLesson(true, `I watched for ${Math.round(mostMs / 60_000)} minutes, so I stopped there.`), mostMs) };
    this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: watchingSays });
    try { await this.helper.call('teach', { on: true, own: process.pid, blocked: hiddenApps(s.blockedApps) }); }
    catch (e) {
      clearTimeout(t.timer); clearInterval(t.says); this.teach = null;
      if (e instanceof HelperProblem && e.code === 'permission') return isMac ? this.set({ mode: 'problem', problem: { title: 'I can’t watch yet', text: 'Turn on Asku Pilot in System Settings, under Accessibility. Press the button, then Allow.', page: 'allow:control' } }) : this.tell(`**I can’t watch here.** ${e.message}`);
      return this.tell('**I can’t watch right now.** Please try again.');
    }
    // Their keys belong to their own app from here on, not to the bar.
    void this.releaseKeyboard();
  }
  /** One thing the person did, as the helper tells it. Only what may be kept is kept. */
  private sawShown(raw: unknown): void {
    const t = this.teach, e = readSeen(raw); if (!t || !e) return;
    const step = keep(e, this.store.settings.blockedApps, app.getName()); if (!step) return;
    t.seen.push({ ...step, at: Date.now() });
    if (!t.ending && tidy(t.seen).length >= mostSteps) void this.endLesson(true, `That was ${mostSteps} steps, so I stopped there.`);
  }
  private stopLesson(): void { if (this.teach?.ending) this.answerApproval(false); else void this.endLesson(true); }
  /** Shows in plain words what he saw and keeps it as a route, if they want that. */
  private async endLesson(save: boolean, why = ''): Promise<void> {
    const t = this.teach; if (!t || t.ending) return; t.ending = true; clearTimeout(t.timer); clearInterval(t.says);
    // What the last box held is told before the helper answers.
    await this.helper.call('teach', { on: false }).catch(() => {});
    const steps = tidy(t.seen), s = this.store.settings, done = (reply: string) => { this.teach = null; this.tell(reply); };
    if (!save) return done('Okay, I forgot what I saw.');
    if (!steps.some((x) => x.do !== 'app')) return done(`**I didn’t see anything I could learn.** ${why || 'Say “watch me” and do it once.'} I can only follow apps that tell me what their buttons are called.`);
    const old = t.redo ? s.routes.find((r) => r.id === t.redo) : undefined, first = t.name || `Shown in ${steps[0]!.app}`;
    if (!this.bar.isVisible()) this.bar.showInactive();
    const answer = await new Promise<{ yes: boolean; words: string }>((settle) => { this.settleApproval = settle; this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'approve', approval: { guard: 'system', yes: 'Save it', title: 'Here is what I saw', detail: `${why ? `${why} ` : ''}${old ? `Save it as “${old.name}” again?` : t.name ? `Save it as “${first}”?` : 'Press Save, or type a name for it.'}`, preview: shownList(steps) } }); });
    this.settleApproval = null;
    // "Save it" and "done" are a yes here. Any other words are the name they want for it.
    const go = runsRoute(answer.words), yes = answer.yes || go || teachEnd(answer.words), named = !yes && answer.words && !teachDrop(answer.words) ? nameSaid(answer.words) : '';
    if (!yes && !named) return done('Okay, I forgot what I saw.');
    const routes = this.store.settings.routes, wanted = old?.name ?? (named || first), taken = (n: string) => routes.some((r) => r.id !== old?.id && r.name.toLowerCase() === n.toLowerCase());
    let name = wanted; for (let i = 2; taken(name); i++) name = `${wanted.slice(0, 56)} ${i}`;
    const r = routeFrom(name, steps), id = old?.id ?? randomUUID();
    this.store.set({ routes: old ? routes.map((x) => (x.id === old.id ? { ...x, task: r.task, hints: r.hints, shown: steps } : x)) : [...routes, { id, ...r }] }); this.onDone(); this.lastRoute = { id, loose: true };
    done(`**Saved as “${r.name}”.** Say “${r.name.toLowerCase()}” and I do it the same way.${steps.some((x) => x.do === 'type') ? ' You can also ask for it a little differently, the way you would say it: with one word instead of another, or for someone else.' : ''}`);
    // "Do the route", said to the question whether to save it: saved, and done once more.
    if (go) void this.run(r.name);
  }

  /** "Weekly report for Ravi". The name to start with, null when the words are no shown route, false when he has said why not. */
  private shownWay(words: string): string | null | false {
    const t = taughtAsk(this.store.settings.routes, words); if (!t) return null;
    const a = adapt(t.route.shown!, t.change), model = this.hasModel();
    if (!a && !model) { this.tell(`**I can’t tell what to change in “${t.route.name}”.** Say it like “${t.route.name.toLowerCase()} but change Maya to Ravi”, with the old word and the new one. With a key or a model on this computer I can work out more.`); return false; }
    // A model reads the request itself and may change more than one word. Without one, the new value goes where the old one was typed.
    this.shownAs = { steps: a?.steps ?? t.route.shown!, swaps: a?.swaps ?? [], change: t.change, model };
    return t.route.name;
  }
  private player(signal: AbortSignal): Replayer {
    const h = this.helper, pc = this.computer(), s = this.store.settings;
    return {
      look: async () => { const shot = await h.call<Snapshot>('snapshot', { image: false, elements: true, limit: 400, excludePids: [process.pid], hideApps: hiddenApps(s.blockedApps) }); this.coverDisplay(shot.display); return shot; },
      click: async (e, o) => { const [x, y] = middle(e.rect); await pc.point(Math.round(x), Math.round(y)); await pc.click({ element: e.id, button: o.right ? 'right' : 'left', count: o.count }); },
      // What the box held goes: a search box still has the words of last time.
      type: async (text, e) => { if (!e?.value) return pc.type(text, e?.id); await pc.click({ element: e.id, button: 'left', count: 1 }); await sleep(120); await pc.key(isMac ? 'cmd+a' : 'ctrl+a'); await pc.type(text); },
      key: (keys) => pc.key(keys), openApp: (name) => pc.openApp(name), openUrl: (url) => pc.openUrl(url),
      scroll: (shot, dy) => { const [x, y] = middle(shot.display); return pc.scroll(Math.round(x), Math.round(y), 0, dy * 10); },
      approve: (approval: Approval) => new Promise<boolean>((done) => {
        if (signal.aborted) return done(false);
        if (!this.bar.isVisible()) this.bar.showInactive();
        this.settleApproval = (r) => done(r.yes); signal.addEventListener('abort', () => { this.settleApproval = null; done(false); }, { once: true });
        this.set({ mode: 'approve', approval });
      }),
      wait: async (ms) => { await sleep(ms); }, status: (text) => { if (this.state.mode === 'work') this.set({ status: text }); }, stopped: () => signal.aborted,
    };
  }
  /** Does a shown route again, step by step. True when the person has their answer, otherwise what a model should know to go on. */
  private async playShown(route: Route, as: Pilot['shownAs']): Promise<true | string> {
    const s = this.store.settings, steps = as?.steps ?? route.shown!, started = Date.now(), quit = new AbortController();
    const ruled = steps.map((x) => against(s.instructions, x.app)).find(Boolean);
    if (ruled) { this.clear(); this.tell(`**I left that alone.** Your instructions say “${ruled}”. You can change that in Settings, under Instructions.`); return true; }
    if (this.starting) this.starting.quit = quit;
    this.task = route.task; this.startedAt = started; this.clear();
    this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: `Doing “${route.name}”` });
    await this.releaseKeyboard();
    let r: Played, from = 0;
    for (;;) {
      r = await replay(steps, this.player(quit.signal), { askFor: s.askFor, blockedApps: s.blockedApps, from });
      if (r.end !== 'yours' || r.why === 'pay' || quit.signal.aborted) break;
      // Their password is theirs to type. He waits until they say it is in.
      const what = { password: 'your password', card: 'your card number', code: 'the code' }[r.why ?? ''] ?? 'the next part';
      if (!this.bar.isVisible()) this.bar.showInactive();
      const answer = await new Promise<string>((done) => { this.settleQuestion = done; quit.signal.addEventListener('abort', () => { this.settleQuestion = null; done(''); }, { once: true }); this.set({ mode: 'ask', question: `Type ${what} yourself in ${steps[r.at]!.app}, then say “go on”.`, choices: ['Go on', 'Stop'] }); });
      if (quit.signal.aborted) break;
      if (!goesOnPlaying(answer)) { r = { ...r, end: 'no' }; break; }
      from = r.at + 1; this.set({ mode: 'work', status: 'Carrying on' });
    }
    this.settleApproval = this.settleQuestion = null; this.cursor(null);
    if (quit.signal.aborted) r = { ...r, end: 'stopped' };
    const log = (reply: string) => { if (r.done) { this.store.record({ id: randomUUID(), at: started, task: route.name, outcome: r.end === 'done' ? 'done' : r.end === 'lost' ? 'failed' : 'stopped', reply, steps: steps.slice(0, r.done).map((x) => ({ text: said(x).replace(/\.$/, ''), ms: 0 })), ms: Date.now() - started, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone(); } };
    if (r.end === 'stopped') { log('Stopped.'); this.set({ ...structuredClone(restingBar), listening: this.state.listening }); return true; }
    // A control that is not there today: a model can look for another way, when there is one.
    if (r.end === 'lost' && this.hasModel()) { this.set({ mode: 'work', status: 'Looking at the screen' }); return shownNote(steps, { change: as?.change, done: r.done, stuck: r.why }); }
    const reply = playedSays(route.name, steps, r, as?.swaps), ms = Date.now() - started;
    log(reply);
    this.answeredAt = Date.now();
    this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'reply', reply, steps: [], ms, cost: 0, canSave: false });
    return true;
  }
  /** The part of a longer request that is being done now, and what would have been shown about it. */
  private part: { whole: string; done: string[]; shown: Partial<BarState> } | null = null;
  /** The last search on YouTube, for "play the trailer" after it. */
  private sought = { what: '', at: 0 };
  /** The most viewed ones they are going through, for "now the second highest". */
  private row: (Rank & { words: string; at: number }) | null = null;
  /** Several commands in one sentence, each done as a request of its own. One Stop, one entry in the log and one answer for all of them. */
  private async oneByOne(words: string, list: string[], aloud: boolean): Promise<void> {
    const started = Date.now(), entries: LogEntry[] = [], over = () => !!this.starting?.stopped || !!this.rejoined; let problem: BarState['problem'] | undefined;
    this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: 'On it' });
    const one = async (part: string, done: string[]): Promise<Did> => {
      if (over()) return { how: 'stopped', reply: '' };
      const front = await this.inFront(), last = this.quick(part, siteInFront(front), front.app.trim())?.at(-1), got: LogEntry[] = this.store.gathered = [], now = this.part = { whole: words, done, shown: {} as Partial<BarState> };
      try { this.byVoice = aloud; await this.start(part); } finally { this.store.gathered = null; this.part = null; this.byVoice = false; }
      entries.push(...got); if (now.shown.mode === 'problem') problem = now.shown.problem;
      const did = verdict(got, now.shown.reply || now.shown.problem?.title || '', over());
      if (did.how === 'done' && done.length + 1 < list.length) { this.set({ mode: 'work', status: 'Next' }); if (last) await this.settled(last, over);
        // The button for the whole screen comes with the player.
        else if (/^\W*Playing /.test(did.reply)) for (const from = Date.now(); Date.now() - from < 3000 && !over(); await sleep(200)) { const s = await this.helper.call<Snapshot>('snapshot', { image: false, limit: 400, excludePids: [process.pid] }).catch(() => null); if (!s || s.elements.some((e) => e.role === 'button' && /full ?screen\b/i.test(e.name))) break; }
      }
      return over() ? { how: 'stopped', reply: '' } : did;
    };
    const r = await inOrder(list, one); if (this.rejoined) return;
    const reply = summary(r), sum = (f: (e: LogEntry) => number) => entries.reduce((n, e) => n + f(e), 0), ms = Date.now() - started, model = entries.findLast((e) => e.model !== 'no model needed')?.model ?? 'no model needed', steps = entries.flatMap((e) => e.steps), cost = entries.some((e) => e.cost === null) ? null : sum((e) => e.cost ?? 0);
    this.store.record({ id: randomUUID(), at: started, task: words, outcome: r.end?.how ?? 'done', reply, steps, ms, model, input: sum((e) => e.input), output: sum((e) => e.output), cost }); this.agent.told(words, reply); this.onDone();
    this.answeredAt = Date.now(); this.aloud = this.hushed = false; this.cursor(null);
    if (problem) return this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'problem', problem: { ...problem, text: `${problem.text}${r.done.length ? ` Done before that: ${r.done.map((p) => `“${p}”`).join(', ')}.` : ''}` }, steps, ms });
    this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'reply', reply, steps, ms, cost, canSave: false });
    if (!r.end && model === 'no model needed') setTimeout(() => { if (this.state.mode === 'reply' && this.state.reply === reply) this.set({ mode: 'rest', reply: '' }); }, 4000);
  }
  /** Waits until what was just opened is in front, so the next part meets it and not what was there before. */
  private async settled(q: Quick, over: () => boolean): Promise<void> {
    if (q.do !== 'app' && q.do !== 'url' && q.do !== 'folder') return;
    const site = q.do === 'url' ? siteInFront({ app: 'Safari', window: `${/^https?:/.test(q.url) ? new URL(q.url).hostname : ''}/` }) : null, sought = q.do === 'url' && /^https?:/.test(q.url) ? searched(q.url).toLowerCase() : '', sheet = q.do === 'app' && /\bexcel\b/i.test(q.name); let asked = false;
    for (const from = Date.now(); Date.now() - from < (sheet ? 9000 : 4000) && !over(); await sleep(120)) {
      const now = await this.inFront(), there = q.do === 'app' ? sameApp(now.app, q.name) : q.do === 'url' && site ? siteInFront(now) === site && now.window.toLowerCase().includes(sought) : Date.now() - from > 800;
      if (!there) continue; if (!sheet) { await sleep(300); return; }
      // Excel begins with a page of templates. A new book, once it can take the key, as a person would.
      const shot = await this.helper.call<Snapshot>('snapshot', { image: false, limit: 160, excludePids: [process.pid] }).catch(() => null); if (!shot || shot.elements.some((e) => e.role === 'cell')) return;
      if (!asked && Date.now() - from > 1200) { asked = true; await this.helper.call('key', { keys: isMac ? 'cmd+n' : 'ctrl+n', pid: shot.pid, own: process.pid }).catch(() => {}); }
    }
  }
  /** "Search for Avengers and show me the Thor scene", with no video open: a video of that scene. A second one waits in a tab beside it, so the first goes on. */
  private async sceneOnTube(words: string, m: Moment): Promise<boolean> {
    const front = await this.inFront(); if (siteInFront(front) !== 'youtube' || against(this.store.settings.instructions, 'youtube')) return false;
    const first = this.part?.done.some((p) => moment(p)) ?? false, base = Date.now() - this.sought.at < 600_000 ? this.sought.what : tubeTitle(front.window); if (!base) return false;
    const said = `${m.what}${/ (?:scenes?|fights?|moments?|battles?)$/i.test(m.what) ? '' : ' scene'}`, what = said.toLowerCase().includes(base.toLowerCase()) ? said : `${base} ${said}`; if (!first) return this.playNamed(words, { what });
    const started = Date.now(), reply = `Another tab shows “${what}”.`; await this.helper.call('open_url', { url: `https://www.youtube.com/results?search_query=${encodeURIComponent(what)}` });
    this.store.record({ id: randomUUID(), at: started, task: words, outcome: 'done', reply, steps: [{ text: `Opened “${what}” in another tab`, ms: Date.now() - started }], ms: Date.now() - started, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone(); this.tell(reply); return true;
  }
  private adWatch = 0;
  /**
   * After a video was put on: an ad in front of it is skipped the moment YouTube offers that, for three quarters of a minute.
   * It ends as soon as the film itself plays, another task begins or another page is in front.
   */
  private skipAds(): void {
    const mine = ++this.adWatch, from = Date.now();
    void (async () => {
      for (let clear = 0; Date.now() - from < 45_000 && mine === this.adWatch; await sleep(400)) {
        if (this.agent.running || this.starting || this.looking) continue;
        const shot = await this.helper.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] }); if (mine !== this.adWatch) return;
        if (siteInFront(shot) !== 'youtube' || isBlockedApp(shot.app, this.store.settings.blockedApps)) { if (Date.now() - from > 4000) return; continue; }
        const p = player(shot.elements, shot.display), skip = skipButton(shot);
        if (skip && (!p || p.ad)) { await this.helper.call('click', { element: skip.id, button: 'left', count: 1, restorePointer: true }); clear = 0; continue; }
        // The film has been on for a few looks in a row, with no ad over it.
        if (p && !p.ad) { if (++clear > 8 && Date.now() - from > 6000) return; } else clear = 0;
        if (!p && !skip && Date.now() - from > 8000) return;
      }
    })().catch(() => {});
  }
  /** "Put on the Avengers trailer", "the Telugu one": the video on the page that goes best with the name, or the first good one of a search. */
  private async playNamed(words: string, clip: Clip, via = ''): Promise<boolean> {
    const started = Date.now(), over = () => !!this.starting?.stopped, look = () => this.helper.call<Snapshot>('snapshot', { image: false, limit: 600, excludePids: [process.pid] });
    this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: 'Finding it' });
    try {
      // In a browser they named, the search opens there, whatever is in front and whichever browser this computer uses otherwise.
      let shot = await look(); const tube = !via && siteInFront(shot) === 'youtube', before = Date.now() - this.sought.at < 600_000 ? this.sought.what : tube ? tubeTitle(shot.window) : '';
      if (clip.last && !before) return false;
      // In a player of its own, a song is meant there.
      if (!via && (/^(?:spotify|music|tv|vlc|quicktime player|netflix|podcasts|deezer|tidal)$/i.test(shot.app.trim()) || siteInFront(shot) === 'netflix')) return false;
      const what = clip.last ? wider(clip.what, before) : clip.what, searchedIt = (w: string) => tube && w.toLowerCase().includes(what.toLowerCase());
      // "Open Mr Who's the Boss" is his channel, "open his video" the first one that is his. No title has the name in it.
      const goes = !via && /^(?:(?:hey|asku|please|can you|could you|will you|now|and|then|ok|okay)[, ]+)*(?:open|go to|show(?: me)?|take me to|visit)\b/i.test(words.trim()) && !/\b(?:videos?|songs?|trailers?|clips?|movies?|teasers?)\b/i.test(words); let page = '';
      const theirs = (list: Snapshot['elements']) => { const c = clip.last || clip.any ? null : creatorIn(what, list); if (!c) return null; this.creator = { name: c.name, handle: c.handle || (this.creator?.name === c.name ? this.creator.handle : ''), at: Date.now() }; if (goes && c.id !== undefined) { page = c.name; return list.find((e) => e.id === c.id) ?? null; } return videoOf(c.name, list); };
      let it = tube ? theirs(shot.elements) ?? closest(what, results('youtube', shot.elements)) : null;
      if (over() || !via && !it && (tube ? control(clip.what, shot.elements) : !clip.last && !(!browsers.test(shot.app.trim()) && /\b(?:trailers?|teasers?|songs?|videos?|youtube)\b/i.test(words)) && onScreen(what, shot.elements.filter((e) => e.role !== 'tab')))) return false;   // a tab where it was open once may be anywhere by now
      if (!it) {
        const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(what)}`; this.set({ status: 'Searching YouTube' });
        // The results of this very search may only be loading still.
        if (via) {
          this.set({ status: `Opening ${via}`.slice(0, 48) }); if (!await this.openIn(via, url)) return false; let there = false;
          for (const until = Date.now() + 12_000; !there && Date.now() < until && !over(); there || await sleep(150)) { shot = await look(); there = siteInFront(shot) === 'youtube' && sameApp(shot.app, via) && showsSearch(shot.window, what); }
          if (!there) return false; this.set({ status: 'Searching YouTube' });
        } else if (!searchedIt(shot.window)) { await this.openPage(url); if (await this.arrived({ url, what, note: '', say: '' }) !== 'yes') return false; }
        this.sought = { what, at: Date.now() };
        // A clear match counts at once. When the page stays without one, half of the name is enough.
        // "A movie trailer" names none: the first that is one, once the list stands still.
        let had = -1;
        for (const from = Date.now(); !it && Date.now() - from < 7000 && !over(); it || await sleep(80)) { shot = await look(); if (siteInFront(shot) !== 'youtube') return false; const list = results('youtube', shot.elements); it = clip.any ? (list.length && list.length === had ? anyOf(what, list) : null) : theirs(shot.elements) ?? closest(what, list) ?? (Date.now() - from > 1500 ? closest(what, list, true) : null); had = list.length; }
      }
      if (!it || over() || isBlockedApp(shot.app, this.store.settings.blockedApps)) return false;
      const title = page || titleOf(it.name); this.set({ status: `${page ? 'Opening' : 'Playing'} ${title.slice(0, 40)}` });
      await this.helper.call('click', { element: it.id, button: 'left', count: 1, restorePointer: true });
      let there = false; const old = tubeTitle(shot.window);
      // The count of notifications in front of a title changes by itself, so only the title counts.
      for (const until = Date.now() + 4000; !there && Date.now() < until && !over(); await sleep(60)) { const now = await this.inFront(), title = tubeTitle(now.window); there = siteInFront(now) === 'youtube' && !!title && title !== old; }
      if (!there) return false;
      const ms = Date.now() - started, reply = page ? `**${page}’s channel is open.**` : `Playing “${title}”${via ? ` in ${via}` : ''}.`; if (!page) this.skipAds();
      this.store.record({ id: randomUUID(), at: started, task: words, outcome: 'done', reply, steps: [{ text: page ? `Opened the channel of ${page}` : `Played “${title}”`, ms }], ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone();
      this.answeredAt = Date.now(); this.set({ mode: 'reply', reply, steps: [], ms, cost: 0, canSave: false });
      setTimeout(() => { if (this.state.mode === 'reply' && this.state.reply === reply) this.set({ mode: 'rest', reply: '' }); }, 2400);
      return true;
    } catch { return false; }
  }
  /** True when it plays. Otherwise what a model should know to go on: the place where their music is. */
  private async playTune(words: string, t: Tune): Promise<true | string> {
    const s = this.store.settings, mine = s.instructions, started = Date.now();
    for (const place of tunePlaces(t, `${mine} ${s.memory.join(' ')}`, this.installed.names, isMac)) {
      if (this.starting?.stopped) return '';
      if (place.at === 'theirs') return against(mine, place.name) || isBlockedApp(place.name, s.blockedApps) ? '' : tuneNote(t, place.name);
      if (place.at === 'music') {
        if (against(mine, 'Music') || isBlockedApp('Music', s.blockedApps)) continue;
        this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: 'Looking through your playlists' });
        const r = await osa(playlistScript(t.lists), [], 14_000), plays = r.ok ? playlistPlays(r.out) : null; if (!plays) continue;
        const ms = Date.now() - started, reply = `Playing “${plays.song}”${plays.list ? ` from your playlist “${plays.list}”` : ''} in Music.`;
        this.store.record({ id: randomUUID(), at: started, task: words, outcome: 'done', reply, steps: [{ text: `Played the playlist “${plays.list}” in Music`, ms }], ms, model: 'no model needed', input: 0, output: 0, cost: 0 }); this.onDone();
        this.answeredAt = Date.now(); this.set({ mode: 'reply', reply, steps: [], ms, cost: 0, canSave: false }); return true;
      }
      if (against(mine, 'youtube') || touches(mine, [{ do: 'url', url: 'https://www.youtube.com', name: '' }])) return '';
      return await this.playNamed(words, { what: t.what, sure: true, any: true }) ? true : `\n\n(They did not say where. Search YouTube for “${t.what}” and play a result that fits. Don’t ask which one.)`;
    }
    return '';
  }
  /**
   * "Go to where Thor is fighting": goes through the video in front, shows the pictures to a model on numbered sheets, looks
   * closer around the best ones, and plays from where the scene begins. False when no player is in front, with nothing touched.
   */
  private async findMoment(words: string, m: Moment | null, time: number | null): Promise<boolean> {
    const started = Date.now(), h = this.helper, blocked = this.store.settings.blockedApps, stopped = () => !!this.starting?.stopped || !!this.rejoined;
    const look = (image: boolean, elements = true) => h.call<Snapshot>('snapshot', { image, elements, limit: 600, excludePids: [process.pid], hideApps: hiddenApps(blocked), ...(image ? { maxEdge: 1280, quality: 0.7 } : {}) });
    const screens = (s: Snapshot) => browsers.test(s.app.trim()) || /^quicktime player$/i.test(s.app.trim());
    let shot = await look(false).catch(() => null); if (!shot || !screens(shot) || isBlockedApp(shot.app, blocked)) return false;
    let p = player(shot.elements, shot.display);
    // A video that was opened a moment ago brings its controls a little later.
    for (const until = Date.now() + (this.part?.done.length ? 4000 : 0); !p && Date.now() < until && !stopped(); p = player(shot.elements, shot.display)) { await sleep(250); shot = await look(false); }
    const title = tubeTitle(shot.window) || shot.window.trim(), more = !m && time === null;
    if (more && p && !stopped() && siteInFront(shot) === 'youtube' && !this.found) { this.clear(); this.tell('**Which part of the video do you mean?** Say it like “go to where the car explodes”.'); return true; }
    if (!p || stopped() || siteInFront(shot) !== 'youtube' && (!p.of || !p.button) || more && (!this.found || this.found.title !== title || Date.now() - this.found.at > 1_200_000)) return false;
    const tube = siteInFront(shot) === 'youtube', rule = against(this.store.settings.instructions, siteInFront(shot) ?? shot.app), pid = shot.pid, name = shot.app, display = shot.display;
    if (rule) { this.clear(); this.tell(`**I left that alone.** Your instructions say “${rule}”. You can change that in Settings, under Instructions.`); return true; }
    this.clear(); this.set({ ...structuredClone(restingBar), listening: this.state.listening, mode: 'work', status: 'Looking at the video' });
    const now = this.looking = { since: Date.now(), hands: false, quit: new AbortController() }; if (this.starting) this.starting.quit = now.quit;
    const over = () => now.hands || stopped(), check = () => { if (over()) throw new Error('over'); }, status = (text: string) => { if (!over()) this.set({ status: text }); };
    let skip: number[] = [], range: [number, number] | null = null; const steps: LogStep[] = []; let mark = started; const step = (text: string) => { steps.push({ text, ms: Date.now() - mark }); mark = Date.now(); };
    let who = this.pick(words), input = 0, output = 0, asked = false;
    const finish = (reply: string, outcome: LogEntry['outcome'] = 'done'): true => {
      const ms = Date.now() - started, cost = !asked || who.provider === 'local' ? 0 : costOf(who.model, input, output);
      this.store.record({ id: randomUUID(), at: started, task: words, outcome, reply, steps, ms, model: asked ? who.model : 'no model needed', input, output, cost }); if (!this.part) this.agent.told(words, reply); this.onDone(); this.answeredAt = Date.now();
      if (!stopped()) this.set({ mode: 'reply', reply, steps, ms, cost, canSave: false }); return true;
    };
    // Moving in the video. A key goes only to this very page, and never while a text box there has the keyboard.
    let here = p.at, bar: Rect | null = p.bar, same = 0, seen = -1;
    const still = (s: Snapshot) => s.app === name && (tubeTitle(s.window) || s.window.trim()) === title;
    const hears = () => tube && shot!.elements.length > 0 && !shot!.elements.some((e) => e.focused && /^(?:textfield|textarea|password)$/.test(e.role));
    const press = (keys: string) => h.call('key', { keys, pid, own: process.pid });
    const seek = async (to: number, of: number, near: number, most: number, goes: () => void = check): Promise<void> => {
      to = Math.min(Math.max(0, to), Math.max(0, of - 0.5)); if (Math.abs(to - here) < 0.3) return;
      const r = route(to, of, here < 0 ? null : here, most);   // below zero: nobody knows where it stopped
      if (hears() && (!bar || r.keys.length <= most && Math.abs(r.lands - to) <= near)) { for (const k of r.keys) { goes(); await press(k); } here = r.lands; }
      else if (bar) { goes(); await h.call('click', { x: Math.round(bar[0] + (bar[2] * to) / of), y: Math.round(bar[1] + bar[3] / 2), button: 'left', count: 1, restorePointer: true, pid, own: process.pid }); here = to; }
      else throw new Error('typing');
    };
    let toggled = 0; const toggle = async (button: Player['button']) => { toggled = Date.now(); if (hears()) await press('k'); else if (button) await h.call('click', { element: button.id, button: 'left', count: 1, restorePointer: true }); };
    const page = (js: string) => this.overlay.webContents.executeJavaScript(js) as Promise<unknown>;
    let was = p.at, ran = false, paused = false, of = p.of, origin: { x: number; y: number } | null = null;
    /** Plays or not, as it should be at the end. The page is read again, because a button that was pressed twice does the opposite. */
    const play = async (on: boolean) => { if (!paused) return; await sleep(Math.max(0, toggled + 400 - Date.now())); shot = await look(false); const b = player(shot.elements, shot.display); if (!still(shot) || !b) return; if (b.playing === null ? on && toggled : b.playing !== on) await toggle(b.button); paused = false; };
    const pointerBack = async () => { const o = origin; origin = null; if (o && !now.hands) await h.call('hover', o).catch(() => {}); };
    try {
      await this.releaseKeyboard(); this.place = pid; void h.call('watch', { on: true }).catch(() => {});
      for (const until = Date.now() + 60_000; p?.ad && Date.now() < until; await sleep(400)) { check(); status('Waiting for the ad to end'); shot = await look(false); if (!still(shot)) check(); p = player(shot.elements, shot.display) ?? p;
        // YouTube's own button for it, once it is offered.
        const past = p.ad && skipButton(shot); if (past) await h.call('click', { element: past.id, button: 'left', count: 1, restorePointer: true });
      }
      if (p.ad) return finish('**An ad is still playing.** Ask me again when the video is on.', 'failed');
      check(); here = was = p.at; bar = p.bar ?? bar; ran = p.playing !== false; of ||= p.of;
      // The next video may just be starting, and says how long it is a moment later.
      for (const until = Date.now() + 3000; !of && Date.now() < until; await sleep(250)) { check(); shot = await look(false); const q = player(shot.elements, shot.display); if (q) { p = q; bar = q.bar ?? bar; of = q.of; here = was = q.at; } }
      if (!of && bar && hears()) {
        // The page doesn't say how long it is, but nine tenths of it is a place the slider does name.
        await press('9'); await sleep(350); shot = await look(false); const far = player(shot.elements, shot.display)?.at ?? 0; if (far > was + 1 || far > 3) of = far / 0.9; here = far; paused = true;
      }
      if (of < 3) return finish('**I can’t see how long this video is, so I can’t look through it.**', 'failed');
      /** Goes there and plays. False when the player still shows the time from before, so nothing is said that isn't so. */
      const goTo = async (to: number): Promise<boolean> => {
        const from = here; await seek(to, of, 0.6, 8); await play(true); if (from < 0 || Math.abs(to - from) < 8) { step(`Went to ${clock(to)}`); return true; }
        for (const until = Date.now() + 1500; ; await sleep(200)) { const s = await look(false), q = still(s) ? player(s.elements, s.display) : null; if (over() || !q || !q.slider || Math.abs(q.at - from) > 4 || Math.abs(q.at - to) < 8) { step(`Went to ${clock(to)}`); return true; } if (Date.now() > until) { step(`Pressed for ${clock(to)}`); return false; } }
      };
      const stayed = (to: number) => finish(`**I skipped to ${clock(to)}, but the player still shows the old time.** An ad may be playing. Ask me again in a moment.`, 'failed');
      if (time !== null) { if (time > of) return finish(`**The video is only ${clock(of)} long.**`, 'failed'); paused = true; const ok = await goTo(time); return ok ? finish(`**At ${clock(here)}.**`) : stayed(time); }
      if (more) {
        const f = this.found!, near = whereabouts(words), last = f.said.at(-1) ?? 0, next = near ? undefined : f.places.shift(); if (near) range = near === 'before' ? [0, Math.max(3, last - 2)] : near === 'after' ? [last + 2, Infinity] : near;
        // No more places from that search: once more through the video, leaving out what they said no to.
        if (next === undefined) { m = f.m; skip = f.said; } else {
        paused = true; f.at = Date.now(); const ok = await goTo(Math.max(0, next - 3)); f.said.push(next); if (!ok) return stayed(next); return finish(`**This may be ${f.m.say}, at ${clock(next)}.**`);
        }
      }
      const inside = (t: number) => !range || t >= range[0] && t <= range[1], fresh = (l: number[]) => l.filter((t) => inside(t) && !skip.some((x) => Math.abs(x - t) < (range ? 3 : 7))), it = m!, arrive = async (best: number, rest: number[]) => { status('Going there'); await pointerBack(); const ok = await goTo(Math.max(0, best - 3)); if (!ok) return stayed(best); this.found = { title, m: it, places: rest, said: [...skip, best], at: Date.now() }; return finish(`**This looks like ${it.say}, at ${clock(best)}.**`); };
      if (ran) { await toggle(p.button); } paused = true;
      const told = fresh(written(it, lines(shot.elements, of))); if (told.length) { step('Read the captions'); return await arrive(told[0]!, apart(told, 5).slice(1)); }

      // The model wakes while the first pictures are taken.
      if (who.provider === 'local' && !this.engine.awake(who.model)) status('Waking up');
      const model = this.connect(who); model.catch(() => {});
      const ask = async (cells: Cell[]): Promise<number[]> => {
        asked = true; const signal = AbortSignal.any([now.quit.signal, AbortSignal.timeout(90_000)]), late = new Promise<never>((_, no) => signal.addEventListener('abort', () => no(signal.reason), { once: true })); late.catch(() => {});
        const image: Picture = await sheet(page, cells);
        const r = await Promise.race([late, model.then((it) => it.complete({ system: lookSystem, tools: [], turns: [{ role: 'user', text: lookQuestion(m!, cells.length), image }], signal, max: who.provider === 'local' ? 48 : 2000 }))]);
        input += r.usage.input; output += r.usage.output; return chosen(r.text, cells.length).map((n) => cells[n - 1]!.t);
      };
      let last: number[] = [];
      /** Goes somewhere and waits until the picture there has come and stays, at most 700 ms. */
      const see = async (t: number): Promise<Cell> => {
        await seek(t, of, 0.8, 4); let cell: Cell | null = null, before: number[] = [];
        for (const from = Date.now(); ; await sleep(35)) {
          const first = !cell, s = await look(true, first); check(); if (!still(s)) throw new Error('gone'); if (!s.image) throw new Error('blind');
          if (first) { shot = s; const q = player(s.elements, s.display); if (q) { p = q; bar = q.bar ?? bar; if (q.at === seen) same++; else same = 0; seen = q.at; if (same > 3) throw new Error('stuck'); } }
          cell = await cut(page, s.image, p!.rect, display, here); const spent = Date.now() - from;
          if (spent >= 700 || before.length && apartness(before, cell.sign) < 1.5 && (apartness(last, cell.sign) > 3 || spent > 450)) break; before = cell.sign;
        }
        last = cell.sign; return cell;
      };
      /** The little picture YouTube and others show above the seek bar, under the pointer. It needs no loading. Null when there is none. */
      const previews = async (): Promise<((t: number) => Promise<Cell>) | null> => {
        if (!bar) return null; const b = bar, y = Math.round(b[1] + b[3] / 2), r = p!.rect;
        try {
          origin = await h.call<{ x: number; y: number }>('hover', { x: Math.round(r[0] + r[2] / 2), y: Math.round(r[1] + r[3] / 3) }); await sleep(350); const without = await look(true, false);
          await h.call('hover', { x: Math.round(b[0] + b[2] / 2), y }); await sleep(600); const shown = await look(true, false); check(); if (!still(shown) || !without.image || !shown.image) return null;
          const above: Rect = [b[0], Math.max(r[1], y - 340), b[2], y - 10 - Math.max(r[1], y - 340)], box = await differs(page, without.image, shown.image, above, display);
          if (!box || box[2] < 100 || box[2] > 460 || box[3] < 55 || Math.abs(box[0] + box[2] / 2 - b[0] - b[2] / 2) > 40) { await pointerBack(); return null; }
          let before: number[] = [];
          return async (t) => {
            const x = b[0] + (b[2] * t) / of, left = Math.min(Math.max(x - box[2] / 2, r[0] + 12), r[0] + r[2] - 12 - box[2]); let cell: Cell | null = null; await h.call('hover', { x: Math.round(x), y });
            for (const from = Date.now(); ; ) { await sleep(45); const s = await look(true, false); check(); if (!still(s)) throw new Error('gone'); if (!s.image) throw new Error('blind'); cell = await cut(page, s.image, [left, box[1], box[2], box[3]], display, t, 320); if (Date.now() - from > 170 || apartness(before, cell.sign) > 3) break; }
            before = cell.sign; return cell;
          };
        } catch (e) { await pointerBack(); check(); if (e instanceof Error && /^(?:gone|blind)$/.test(e.message)) throw e; return null; }
      };
      /** The helper goes through a whole list by itself, about five times as fast as one question at a time. */
      let quickly = !!bar && !!await h.call<{ count?: number }>('film', { stops: [] }).then((r) => r?.count === 0, () => false), reel = 0;
      const film = async (times: number[]): Promise<((t: number) => Promise<Cell>) | null> => {
        if (!quickly || !bar) return null; const b = bar, r = p!.rect, n = ++reel, wait = times.map(() => { let done!: (c: Cell) => void, fail!: (e: Error) => void; const it = new Promise<Cell>((d, f) => { done = d; fail = f; }); it.catch(() => {}); return { it, done, fail }; });
        // Keys where they land close enough: they need no pointer. Otherwise a press on the seek bar.
        let spot = here; const at: number[] = [], ways = times.map((t) => { const way = route(t, of, spot, 4), near = hears() && Math.abs(way.lands - t) <= 1.3; spot = near ? way.lands : t; at.push(spot); return near ? { keys: way.keys } : { x: Math.round(b[0] + (b[2] * t) / of) }; });
        // The live picture starts with the first look at the screen.
        await look(true, false); check();   // stopped by now, nobody would tell the helper any more
        const got = (e: { n: number; i: number; jpeg: string; w: number; h: number; sign: number[] }) => { if (e.n === n) wait[e.i]?.done({ t: at[e.i]!, jpeg: e.jpeg, w: e.w, h: e.h, sign: e.sign }); };
        const quit = () => { void h.call('film_stop').catch(() => {}); }; h.on('film', got); now.quit.signal.addEventListener('abort', quit, { once: true });
        h.call('film', { n, pid, own: process.pid, stops: ways, y: Math.round(b[1] + b[3] / 2), rect: r, display, rest: [Math.round(r[0] + r[2] / 2), Math.round(r[1] + r[3] / 3)], excludePids: [process.pid], hideApps: hiddenApps(blocked) }, 90_000)
          .then(() => { here = at.at(-1)!; for (const w of wait) w.fail(new Error('missed')); }, (e) => { const why = e instanceof HelperProblem && e.code === 'moved' ? 'gone' : e instanceof HelperProblem && e.code === 'stopped' ? 'over' : 'missed'; here = -1; quit(); for (const w of wait) w.fail(new Error(why)); })
          .finally(() => { h.off('film', got); now.quit.signal.removeEventListener('abort', quit); });
        return async (t) => { try { return await wait[times.indexOf(t)]!.it; } catch (e) { check(); if (e instanceof Error && e.message === 'missed') { quickly = false; return see(t); } throw e; } };
      };
      let shown = 0, kept = 0;
      /** Looks at these places, asks about a sheet as soon as it is full, and says which ones show it, best first. */
      const through = async (times: number[], one: (t: number) => Promise<Cell>, says: string, last = false): Promise<number[]> => {
        const asks: Promise<number[]>[] = [], all: Cell[] = [], size = Math.min(12, Math.ceil(times.length / Math.ceil(times.length / 12))); let full: Cell[] = [], prior: Cell | null = null;
        const send = () => { if (!full.length) return; const a = ask(full); a.catch(() => {}); asks.push(a); full = []; };
        if (one === see) one = await film(times) ?? see;
        for (const [i, t] of times.entries()) {
          check(); status(`${says}, ${i + 1} of ${times.length}`); const c = await one(t); shown++;
          // A black picture, or the same one again, tells the model nothing.
          if (empty(c) || prior && apartness(prior.sign, c.sign) < 1.2) continue; prior = c; kept++; full.push(c); all.push(c); if (full.length === size) send();
        }
        if (times.length > 8 && kept === 1) throw new Error('stuck');
        send(); if (!all.length) return []; status('Comparing the pictures'); const lists = (await Promise.all(asks)).filter((l) => l.length); check(); if (lists.length < 2) return lists[0] ?? [];
        // The closer look goes to the best three places anyway, so up to three sheets need no comparing before it.
        if (!last && lists.length < 4) return apart(woven(lists), 0.1);
        // The best of several sheets have to be seen side by side.
        const some = apart(woven(lists), 0.1).slice(0, 12), final = await ask(some.map((t) => all.find((c) => c.t === t)!).sort((a, b) => a.t - b.t)); check();
        return [...final, ...some.filter((t) => !final.includes(t))];
      };
      const ordered = (l: number[]) => (it.order === 'best' ? l : [...l].sort((a, b) => (it.order === 'first' ? a - b : b - a)));
      // They said where it is, so that stretch gets a much closer look.
      if (range && range[1] <= 1) range = [range[0] * of, range[1] * of];
      let peek = quickly ? null : await previews(), plan = range ? { times: Array.from({ length: Math.min(30, Math.max(3, Math.floor((Math.min(of, range[1]) - range[0]) / 2))) }, (_, i) => range![0] + 1 + i * Math.max(2, (Math.min(of, range![1]) - range![0]) / 30)), gap: Math.max(2, (Math.min(of, range[1]) - range[0]) / 30) } : stops(of, !!peek), gap = plan.gap, hits = await through(fresh(plan.times), peek ?? see, skip.length ? 'Looking for another one' : 'Looking through the video');
      step(`Looked at ${shown} pictures${peek ? ' above the seek bar' : ''}`);
      if (!hits.length) {
        // Once more in between, and with real pictures when the first ones were only the small ones.
        await pointerBack(); if (peek) { peek = null; plan = stops(of, false); gap = plan.gap; hits = await through(fresh(plan.times), see, 'Looking again'); } else { hits = await through(fresh(plan.times.map((t) => t + gap / 2)).filter((t) => t < of - 0.3), see, 'Looking again'); }
        step('Looked again');
      }
      await pointerBack(); if (!kept) throw new Error('blind');
      if (!hits.length) { await seek(was, of, 0.6, 8); await play(ran); step('Put it back'); return finish(`**I didn’t find ${skip.length ? 'another place for ' : ''}${it.say} in this video.** I looked at ${shown} pictures from all of it and put it back to ${clock(was)}.`, 'failed'); }
      while (gap > 8) { const near = await through(closer(apart(ordered(hits), gap / 2).slice(0, 2), gap, gap / 5, of, 12), see, 'Looking closer'); gap /= 3; if (near.length) hits = [...near, ...hits.filter((t) => !near.some((n) => Math.abs(n - t) < gap))]; }
      const top = apart(ordered(hits), gap * 1.1), fine = await through(fresh(closer(top.slice(0, 3), gap, 1.5, of, 21)), see, 'Looking closer', true); step('Looked closer');
      const best = fine.length ? ordered(fine)[0]! : top[0]!, start = fine.length ? begins(best, fine, Math.max(1.5, (2 * gap) / 7)) : best;
      return await arrive(start, apart([start, ...ordered(fine), ...top], Math.max(5, gap)).slice(1).filter((t) => Math.abs(t - best) > 5));
    } catch (e) {
      const why = e instanceof HelperProblem && e.code === 'moved' ? 'gone' : e instanceof Error ? e.message : ''; await pointerBack();
      // Theirs now: nothing is pressed any more. After Stop, and when something went wrong, the video goes back to where it was.
      if (!now.hands && why !== 'gone') try { const goes = () => { if (now.hands) throw new Error('over'); }; if (paused) { shot = await look(false); if (still(shot)) { await seek(was, of, 0.6, 8, goes); goes(); await play(ran); } } } catch { /* it stays where it is */ }
      if (now.hands && !stopped()) return finish('**You took over, so I stopped looking.**', 'stopped');
      if (stopped()) return finish('Stopped.', 'stopped');
      if (e instanceof ProviderProblem) return finish(`**I couldn’t look through the video.** ${e.message}`, 'failed');
      return finish(why === 'gone' ? '**The video is no longer in front, so I stopped looking.**' : why === 'blind' ? (isMac ? '**I can’t see the picture of this video.** Some films don’t let their picture be read, and Asku Pilot needs Screen Recording in System Settings.' : '**I can’t see the picture of this video.** Some films don’t let their picture be read.') : why === 'stuck' ? '**The video doesn’t move when I skip in it.** An ad may be playing. Ask me again in a moment.' : '**I couldn’t look through the video.** Please ask me again.', 'failed');
    } finally { this.looking = null; this.place = 0; this.takeKeyboardBack(); }
  }
  /** A key comes first. A model on this computer takes short tasks only if the person chose that. */
  private pick(task: string): Who {
    const s = this.store.settings, spare = this.spare();
    // "I'm offline": the model on this computer, at once.
    if (useLocal(Date.now() - this.saidOffline < 20_000, s.provider, spare)) return { provider: 'local', model: spare! };
    return s.provider !== 'local' && s.short === 'local' && spare && !isHeavy(task) ? { provider: 'local', model: spare } : { provider: s.provider, model: s.model };
  }
  private spare(): string | null { const have = this.engine.installed(), best = bestLocal(totalmem() / 2 ** 30); return have.includes(best) ? best : have.findLast((id) => !localModels.find((m) => m.id === id)?.retired) ?? have.at(-1) ?? null; }
  private async ask(task: string, who: Who, front: Promise<void>): Promise<Outcome> {
    try {
      if (who.provider === 'local' && !this.engine.awake(who.model)) this.set({ status: 'Waking up' });
      const provider = await this.connect(who);
      await front;
      if (this.starting?.stopped) return { outcome: 'stopped', reply: '', steps: [], ms: 0, input: 0, output: 0, cost: null };
      const going = this.agent.run(task, provider, who.model, this.brief(who), this.rules(who));
      for (const w of this.starting?.words.splice(0) ?? []) this.agent.add(w);
      return await going;
    } catch (e) {
      return { outcome: 'failed', reply: e instanceof Error ? e.message : 'Something went wrong.', steps: [], ms: 0, input: 0, output: 0, cost: null, problem: e instanceof ProviderProblem ? e : undefined };
    }
  }
  private async connect(who: Who): Promise<Provider> {
    const s = this.store.settings, at = who.provider === 'local' ? await this.engine.use(who.model) : { key: this.store.key(who.provider), base: who.provider === 'custom' ? s.customBase : undefined };
    const c = { ...who, ...at }, id = JSON.stringify(c);
    if (this.provider?.key !== id) this.provider = { key: id, it: connect(c) };
    return this.provider.it;
  }
  private brief(who: Who): string { const s = this.store.settings; return (who.provider === 'local' ? smallPrompt : systemPrompt)({ platform: isMac ? 'mac' : 'win', instructions: s.instructions, memory: [...s.memory, ...(s.learn ? habits(this.store.log) : []), ...(s.words.length ? [`Names and addresses they use, spelled right: ${knownNames(s.words).join(', ')}`] : [])], poster: this.apps.includes('Photoshop') }); }
  private rules(who: Who): Rules { const s = this.bySound ? careful(this.store.settings) : this.store.settings, small = who.provider === 'local'; return { askFor: s.auto ? { ...s.askFor, send: true, delete: true, pay: true, system: true, install: false } : s.askFor, autoSend: s.autoSend || s.auto, autoAll: s.auto, blockedApps: s.blockedApps, instructions: s.instructions, heard: this.aloud, pauseAfter: small ? 25 : 60, small, extra: [...(this.apps.includes('Photoshop') ? [posterTool] : []), ...(small ? [] : [scheduleTool, cameraTool, drawTool]), ...(isMac ? [videoTool] : []), ...(isMac ? [codeTool] : []), ...(!small && this.apps.length ? [scriptTool(this.apps)] : [])] }; }
  /** The bar opened or the microphone is on: a model on this computer can already load and read the screen. */
  prepare(): void {
    void this.helper.call('wake').catch(() => {});
    void this.installed.refresh();
    const who = this.pick('');
    if (who.provider === 'local') this.warm(who);
  }

  /** A model on this computer loads when he starts, not when the first task is waiting for it. */
  wake(): void { const who = this.pick(''); if (who.provider === 'local' && this.engine.has(who.model) && !this.engine.awake(who.model)) void this.connect(who).catch(() => {}); }
  /** The words and steps of the last task, for saving it as a route. */
  lastTask(): { task: string; hints: string[] } { return { task: this.task, hints: this.state.steps.map((x) => x.text) }; }

  private person(): Person {
    return {
      status: (status) => this.set({ status }),
      saying: (reply) => { if (!(this.aloud ? mayBeNothing(reply) : /^\W*NOTH/.test(reply))) this.set({ reply }); },
      approve: (approval, signal) => new Promise((done) => { this.settleApproval = done; signal.addEventListener('abort', () => done({ yes: false, words: '' }), { once: true }); this.set({ mode: 'approve', approval }); }),
      soon: (m, signal) => this.soon(m, signal),
      ask: (question, choices, signal) => new Promise((done) => { if (this.aloud && !this.agent.hands && noRequest(question)) { this.hushed = true; done(''); return this.agent.stop(); } this.settleQuestion = done; signal.addEventListener('abort', () => done(''), { once: true }); this.set({ mode: 'ask', question, choices }); }),
      own: (tool, args) => this.own(tool, args),
      keepGoing: (steps, signal) => new Promise((done) => {
        const go = (v: boolean) => { this.set({ mode: 'work' }); done(v); };
        this.settleMore = go; signal.addEventListener('abort', () => done(false), { once: true });
        this.set({ mode: 'more', status: `${steps} steps so far` });
      }),
      draw: (marks, color) => {
        const flat = marks.map((m) => ({ ...m, rect: m.rect && this.localRect(m.rect), from: m.from && this.local(...m.from), to: m.to && this.local(...m.to) }));
        this.send(this.overlay, 'overlay:marks', flat, color);
      },
      remember: (fact) => { this.store.set({ memory: keepFact(this.store.settings.memory, fact) }); this.onDone(); },
    };
  }

  /** An SVG as a picture. */
  private async paint(svg: string, w: number, h: number, as = 'image/png'): Promise<string> {
    return String(await this.overlay.webContents.executeJavaScript(`new Promise((done, fail) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = ${Math.round(w)}; c.height = ${Math.round(h)}; const g = c.getContext('2d'); if (${as !== 'image/png'}) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); } g.drawImage(i, 0, 0, c.width, c.height); done(c.toDataURL('${as}', 0.8)); }; i.onerror = () => fail(new Error('not a picture')); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(${JSON.stringify(svg)}); })`));
  }
  private computer(): Computer {
    const h = this.helper;
    return {
      look: async ({ image }) => {
        const see = () => h.call<Snapshot>('snapshot', { maxEdge: 1280, quality: 0.68, image, elements: true, limit: 220, excludePids: [process.pid], hideApps: hiddenApps(this.store.settings.blockedApps) });
        // Looking changes nothing, so a helper that has just started again is asked once more.
        const s = await see().catch((e) => { if (e instanceof HelperProblem && e.code === 'failed') return see(); throw e; }).catch((e) => {
          // Everything is closed or minimized. That is an empty screen to open something on, and no reason to give up.
          if (e instanceof HelperProblem && e.code === 'not_found') return this.emptyScreen(); throw e;
        });
        // Reading ahead, before there is a task, leaves everything else as it is.
        if (this.agent.running) { this.coverDisplay(s.display); this.place = s.pid; }
        return s;
      },
      at: (x, y) => h.call('element_at', { x, y }),
      point: async (x, y) => {
        const f = flight[this.store.settings.speed];
        this.cursor([x, y], f.ms);
        if (f.wait) await sleep(f.wait);
      },
      click: async (o) => { this.place = 0; await h.call('click', { ...o, restorePointer: true }); this.send(this.overlay, 'overlay:cursor', { tap: true }); },
      drag: async (a, b) => { this.cursor(b, 300); await h.call('drag', { fromX: a[0], fromY: a[1], toX: b[0], toY: b[1] }); },
      scroll: async (x, y, dx, dy) => { await h.call('scroll', { x, y, dx, dy }); },
      type: async (text, element) => { await this.releaseKeyboard(); try { await h.call('type', { text, element, ...this.there() }, typingTime(text)); } catch (e) { throw this.moved(e); } finally { this.takeKeyboardBack(); } },
      key: async (keys) => { await this.releaseKeyboard(); try { await h.call('key', { keys: isMac ? keys : winKeys(keys), ...this.there() }); } catch (e) { throw this.moved(e); } finally { this.takeKeyboardBack(); } if (leaves.test(keys)) this.place = 0; },
      openApp: async (name) => {
        this.place = 0;
        const folder = ({ downloads: 'downloads', documents: 'documents', desktop: 'desktop', pictures: 'pictures', music: 'music', videos: 'videos', movies: 'videos' } as const)[name.toLowerCase().replace(/^my | folder$/g, '')];
        if (!folder) return this.openNamed(name);
        const problem = await shell.openPath(app.getPath(folder));
        if (problem) throw new Error(problem);
        // Its window is there once the title has the folder's name.
        const called = app.getPath(folder).split(/[\\/]/).pop()!.toLowerCase(); for (const from = Date.now(); Date.now() - from < 350 && !(await this.inFront()).window.toLowerCase().includes(called); ) await sleep(40);
        return name;
      },
      openUrl: (url) => { this.place = 0; return this.openPage(url); },
      free: async () => { for (const until = Date.now() + 8000; Date.now() - this.touchedAt < 900 && Date.now() < until; ) await sleep(100); },
      script: (name, code) => this.scriptIn(name, code),
      prompted: () => ({ open: this.promptOpen, note: this.promptNote }),
      copyAll: async () => {
        const { clipboard } = electron, was = await clipboard.read().catch(() => []), had = await clipboard.readText().catch(() => ''), mark = `asku ${randomUUID()}`;
        try {
          await clipboard.writeText(mark); await h.call('key', { keys: isMac ? 'cmd+a' : 'ctrl+a', ...this.there() }); await sleep(120); await h.call('key', { keys: isMac ? 'cmd+c' : 'ctrl+c', ...this.there() });
          for (const until = Date.now() + 1500; Date.now() < until; ) { await sleep(60); const now = await clipboard.readText().catch(() => mark); if (now !== mark) return now; }
          return null;
        } finally { await h.call('key', { keys: 'esc', ...this.there() }).catch(() => {}); await (was.length ? clipboard.write(was) : clipboard.writeText(had)).catch(() => clipboard.writeText(had).catch(() => {})); }
      },
      ...(isMac ? { messages: async () => (await h.call<{ rows: string[] }>('messages')).rows } : {}),
      // Drawn as an image, where an SVG can neither run code nor load anything.
      picture: async (svg) => {
        const url = await this.paint(svg, 1400, 1400);
        const file = join(app.getPath('temp'), `asku-${randomUUID()}.png`); await writeFile(file, Buffer.from(String(url).split(',')[1]!, 'base64')); setTimeout(() => void rm(file, { force: true }), 180_000); return file;
      },
    };
  }

  /** What there is to see when no app has a window: nothing, on the main display. */
  private emptyScreen(): Snapshot {
    const d = screen.getPrimaryDisplay(), b = isMac ? d.bounds : screen.dipToScreenRect(null, d.bounds);
    return { app: '', pid: 0, window: '', display: [b.x, b.y, b.width, b.height], elements: [] };
  }
  /** Opens an app through the helper. Office on Windows is listed as "Word" and "Excel", without the "Microsoft" that people and models say. */
  private async openNamed(name: string): Promise<string> {
    const open = async (n: string) => (await this.helper.call<{ app: string }>('open_app', { name: n })).app;
    try { return await open(name); } catch (e) {
      const short = name.replace(/^(?:microsoft|ms) (?=\S)/i, '');
      if (isMac || short === name || !(e instanceof HelperProblem) || e.code !== 'not_found') throw e;
      return open(short);
    }
  }
  /** The app that was looked at last. Text goes there or nowhere. */
  private there(): { pid?: number; own: number } { return { ...(this.place ? { pid: this.place } : {}), own: process.pid }; }
  /** Another window is in front. If they went there themselves, he waits until they hand the screen back. */
  private moved(e: unknown): unknown {
    if (!(e instanceof HelperProblem) || e.code !== 'moved') return e;
    this.place = 0;
    if (this.agent.running && !this.agent.paused && Date.now() - this.lastTouch < 5000) { this.agent.pause(); this.set({ mode: 'paused', status: 'You have control' }); }
    return e;
  }
  /** Keys go to whoever has the keyboard, so the bar lets go of it while Asku types. */
  private async releaseKeyboard(): Promise<void> {
    if (!this.bar.isFocused()) return;
    const back = this.front;
    this.releasing = true;
    this.bar.setFocusable(false);
    if (isMac) { this.bar.hide(); this.bar.showInactive(); } else this.bar.blur();
    // Without this, Windows gives the keyboard to whichever window is on top, which may not be the one the person came from.
    if (back) await this.helper.call('focus', { pid: back }).catch(() => { /* the app has closed; the next step says so */ });
    this.releasing = false;
    this.bar.setFocusable(true);
  }
  private takeKeyboardBack(): void { if (this.typing && this.store.settings.keepTyping) { this.bar.focus(); this.bar.webContents.focus(); } }

  // Drawing

  private coverDisplay(d: [number, number, number, number]): void {
    const a = toDip(d[0] + 1, d[1] + 1), b = screen.getDisplayNearestPoint(a).bounds, now = this.overlay.getBounds();
    if (now.x !== b.x || now.y !== b.y || now.width !== b.width || now.height !== b.height) this.overlay.setBounds(b);
    if (!this.overlay.isVisible()) this.overlay.showInactive();
  }
  private local(x: number, y: number): [number, number] { const p = toDip(x, y), b = this.overlay.getBounds(); return [p.x - b.x, p.y - b.y]; }
  private localRect(r: [number, number, number, number]): [number, number, number, number] { const a = this.local(r[0], r[1]), b = this.local(r[0] + r[2], r[1] + r[3]); return [a[0], a[1], b[0] - a[0], b[1] - a[1]]; }
  private cursor(at: [number, number] | null, ms = 200): void {
    if (this.hideCursor) clearTimeout(this.hideCursor);
    if (!at) { this.send(this.overlay, 'overlay:cursor', { home: this.barHome() }); return; }
    const [x, y] = this.local(...at);
    this.send(this.overlay, 'overlay:cursor', { x, y, ms, from: this.barHome() });
  }
  /** Where Asku's head sits, in the overlay's space: the pointer leaves from there and goes back to it. */
  private barHome(): [number, number] { const b = this.bar.getBounds(), o = this.overlay.getBounds(), p = this.store.settings.position; return [b.x - o.x + (p === 'left' ? 37 : p === 'right' ? b.width - 37 : b.width / 2), b.y - o.y + 29]; }

  onState: (state: BarState) => void = () => {};
  set(change: Partial<BarState>): void {
    // Whatever put a video on, an ad in front of it is skipped as soon as it can be.
    if (change.mode === 'reply' && !this.part) void this.inFront().then((f) => { if (siteInFront(f as Snapshot) === 'youtube') this.skipAds(); }).catch(() => {});
    if (process.env.ASKU_TRACE && (change.status || change.reply || change.mode)) console.log('  bar:', change.mode ?? '', change.status ?? '', (change.reply ?? '').slice(0, 200));
    // The end of one part is not the end of the request, so it is kept and not shown.
    if (this.part && change.mode && /^(?:reply|problem|rest)$/.test(change.mode)) { this.part.shown = { ...this.part.shown, ...change }; return; }
    this.state = { ...this.state, ...change, recording: !!this.teach && !this.teach.ending, notes: this.notes?.since ?? 0 }; this.onState(this.state); this.send(this.bar, 'bar:state', this.state);
  }
  private send(w: BrowserWindow, name: string, ...args: unknown[]): void { if (!w.isDestroyed()) w.webContents.send(name, ...args); }
}

