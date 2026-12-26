import { existsSync } from 'node:fs';
import { Menu, app, globalShortcut, ipcMain, nativeImage, nativeTheme, powerMonitor, screen, session, shell, type BrowserWindow } from 'electron';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { cpus, totalmem } from 'node:os';
import { join } from 'node:path';
import { due, validTime } from '../core/automation.ts';
import type { CameraDo } from '../core/camera.ts';
import { bestLocal, localModels, modelFrom, providers, repoIn, type ProviderId } from '../core/models.ts';
import { ProviderProblem, connect, listModels } from '../core/providers/index.ts';
import { here } from '../core/state.ts';
import type { HomeInfo, Settings } from '../core/state.ts';
import { tools } from '../core/tools.ts';
import { Engine } from './engine.ts';
import { hasGlass, placeGlass } from './glass.ts';
import { Helper } from './helper.ts';
import { Pilot } from './pilot.ts';
import { Store } from './store.ts';
import { Sign } from './tray.ts';
import { barSize, earsPath, enginePath, helperPath, isMac, makeBar, makeCamera, makeHome, makeOverlay, placeBar, toDip } from './windows.ts';

if (!app.requestSingleInstanceLock()) app.quit();
else void app.whenReady().then(start);

function start(): void {
  const store = new Store(), helper = new Helper(helperPath(), app.isPackaged ? ['--speech'] : []);
  helper.start();
  here.country = app.getLocaleCountryCode();
  const engine = new Engine(join(app.getPath('userData'), 'models'), enginePath());
  const bar = makeBar(), overlay = makeOverlay(), pilot = new Pilot(helper, store, engine, bar, overlay);
  if (isMac && process.arch === 'arm64' && existsSync(join(earsPath(), 'asku-whisper'))) pilot.ears = earsPath();
  setTimeout(() => pilot.wake(), 1500);
  let home: BrowserWindow | null = null, camera: BrowserWindow | null = null, shortcut = '', pulling: AbortController | null = null, dragFrom: number | null = null;

  // Windows

  const look = () => ({ color: store.settings.color, surface: store.settings.surface, dark: nativeTheme.shouldUseDarkColors, position: store.settings.position, platform: isMac ? 'mac' : 'win', shortcut, glass: hasGlass(), sounds: store.settings.sounds });
  const everyone = (name: string, ...args: unknown[]) => { for (const w of [bar, overlay, home, camera]) if (w && !w.isDestroyed()) w.webContents.send(name, ...args); };
  const applyLook = () => { nativeTheme.themeSource = store.settings.theme; everyone('look', look()); };
  /** Leaves by the shortcut: he stops listening first, and his last sound is heard. */
  const goodbye = () => { const wait = pilot.state.listening && store.settings.sounds && bar.isVisible(); pilot.mic(false); bar.hide(); setTimeout(() => app.quit(), wait ? 700 : 0); };
  const showHome = (page: string) => {
    if (home && !home.isDestroyed()) { home.webContents.send('home:page', page); home.show(); home.focus(); }
    else { const w = home = makeHome(page, hasGlass()); w.webContents.prependOnceListener('did-finish-load', () => w.webContents.send('look', look())); home.on('closed', () => { home = null; }); }
    if (isMac) void app.dock?.show();
  };
  /** `stay` keeps what the bar shows, for a card that only needs the keyboard: a name for a route. */
  const showBar = (type: boolean, stay = false) => {
    if (!store.settings.ready) return showHome('open');
    if (!bar.isVisible()) placeBar(bar, screen.getDisplayNearestPoint(screen.getCursorScreenPoint()), store.settings.position);
    if (type && !stay && pilot.state.mode !== 'approve' && pilot.state.mode !== 'ask' && !pilot.state.listening && ['rest', 'reply', 'problem'].includes(pilot.state.mode)) pilot.set({ mode: 'type' });
    if (type) { pilot.prepare(); bar.show(); bar.focus(); bar.webContents.focus(); } else bar.showInactive();
    void resumeMic();
  };
  const hideBar = () => { pilot.mic(false);   // hidden means not listening, but the choice is kept for when he is back
    if (pilot.state.mode === 'type') pilot.set({ mode: 'rest' }); bar.hide(); };
  /** One press: Asku is there and listening, or ready to type if that was chosen. The next press sends him away again. */
  const toggle = () => {
    const free = ['rest', 'type', 'reply', 'problem'].includes(pilot.state.mode), speak = store.settings.opens === 'listen';
    if (bar.isVisible() && free && (speak ? pilot.state.listening || bar.isFocused() : bar.isFocused() || pilot.state.mode === 'rest')) return hideBar();
    // Set to typing, the keys always end in a field to type in: over a question, an answer or a task that is running too.
    if (!speak || !store.settings.ready) { showBar(true); if (store.settings.ready && pilot.state.mode !== 'type') bar.webContents.send('bar:type'); return; }
    showBar(false); if (!pilot.state.listening && !starting) { starting = true; void toggleMic().finally(() => { starting = false; }); }
  };
  let starting = false;

  /** The first free shortcut wins, because another app may already own the usual one. */
  const bindShortcut = () => {
    globalShortcut.unregisterAll(); shortcut = '';
    for (const k of [store.settings.shortcut, ...(isMac ? ['Control+Space', 'Control+Shift+Space', 'Alt+Shift+Space'] : ['Control+Shift+Space', 'Control+Alt+Space', 'Control+Space'])]) {
      try { if (k && globalShortcut.register(k, toggle)) { shortcut = k; break; } } catch { /* not a shortcut this system knows */ }
    }
    // On Windows Alt+Space opens every window's own menu and belongs to other launchers, and Ctrl+Space is used by Excel, editors and input methods.
    const quitWith = isMac ? 'Alt+Space' : 'Alt+Shift+Space', quit = store.settings.quitKeys && shortcut !== quitWith ? quitWith : '';
    try { if (quit) globalShortcut.register(quit, goodbye); } catch { /* another app has it */ }
    // On a Mac several apps can hold the same keys, and the first one gets them. The helper takes them for Asku when it may.
    const keys = shortcut;
    if (isMac && keys) void helper.call<{ on?: boolean }>('shortcut', { keys: store.settings.keysFirst ? keys : '', quit }).then((r) => { if (r.on && keys === shortcut) { globalShortcut.unregister(keys); if (quit) globalShortcut.unregister(quit); } }, () => {});
  };

  pilot.onDone = () => { home?.webContents.send('home:changed'); sign?.show(pilot.state, store.settings.watches.length); };
  let sign: Sign | null = null;
  helper.on('shortcut', (e) => (e.what === 'quit' ? goodbye() : toggle())); helper.on('restarted', bindShortcut);
  bindShortcut(); applyLook(); nativeTheme.on('updated', () => everyone('look', look()));
  const place = () => { if (!bar.isDestroyed()) placeBar(bar, screen.getDisplayMatching(bar.getBounds()), store.settings.position); };
  screen.on('display-metrics-changed', place); screen.on('display-removed', place);
  bar.on('blur', () => { pilot.setTyping(false); if (pilot.state.mode === 'type') setTimeout(() => { if (!bar.isFocused() && pilot.state.mode === 'type') pilot.set({ mode: 'rest' }); }, 250); });

  menu(() => showHome(store.settings.ready ? 'General' : 'open'), () => showBar(true));
  sign = new Sign({ open: () => showBar(true), settings: () => showHome(store.settings.ready ? 'General' : 'open'), mic: () => { showBar(false); void toggleMic(); }, stop: () => pilot.stop() }, pilot.state, store.settings.watches.length);
  pilot.onState = (s) => sign?.show(s, store.settings.watches.length);
  app.on('activate', () => showBar(true)); app.on('second-instance', () => showBar(true));
  app.on('window-all-closed', () => { /* the bar keeps the app alive */ });
  app.on('before-quit', () => { void pilot.notes.quit(); for (const w of [bar, overlay]) w.removeAllListeners('close'); helper.close(); engine.stop(); });
  for (const w of [bar, overlay]) w.webContents.on('did-finish-load', () => { w.webContents.send('look', look()); w.webContents.send('bar:state', pilot.state); });
  if (store.settings.ready) { placeBar(bar, screen.getPrimaryDisplay(), store.settings.position); bar.once('ready-to-show', () => showBar(false)); void needsAccess(); } else showHome('open');

  /** After an update or a reset the system may have forgotten its yes. Better to ask at the start than to fail in the middle of a task. */
  async function needsAccess(): Promise<void> { const p = await helper.call('permissions').catch(() => null); if (p && (p.screen !== 'granted' || p.control !== 'granted')) showHome('access'); }

  // The bar and the overlay

  const on = (name: string, f: (...args: any[]) => void) => ipcMain.on(name, (_e, ...args) => f(...args));
  on('bar:submit', (t: string) => pilot.typed(String(t)));
  on('bar:glass', (pieces: string) => placeGlass(bar, String(pieces)));
  on('home:glass', (pieces: string) => placeGlass(home, String(pieces)));
  on('bar:open', (stay?: boolean) => showBar(true, stay === true));
  on('bar:close', () => { pilot.set({ mode: 'rest', reply: '' }); });
  on('bar:hide', hideBar);
  on('bar:fold', () => { if (pilot.state.mode === 'type') pilot.set({ mode: pilot.state.reply ? 'reply' : 'rest' }); });
  on('bar:mic', () => void toggleMic());
  on('bar:route', () => pilot.record());
  on('bar:again', () => pilot.again());
  on('bar:stop', () => pilot.stop());
  on('bar:resume', () => pilot.resume());
  on('bar:approve', (ok: boolean) => pilot.answerApproval(!!ok));
  on('bar:soon', (go: boolean) => pilot.answerSoon(!!go));
  on('bar:answer', (t: string) => pilot.answerQuestion(String(t)));
  on('bar:more', (go: boolean) => pilot.more(!!go));
  on('bar:typing', (t: boolean) => pilot.setTyping(!!t));
  on('bar:over', (over: boolean) => bar.setIgnoreMouseEvents(!over, { forward: true }));
  on('overlay:over', (over: boolean) => overlay.setIgnoreMouseEvents(!over, { forward: true }));
  on('overlay:clear', () => pilot.clear());
  on('bar:settings', (page: string) => { showHome(page.startsWith('allow:') ? 'access' : String(page || 'General')); });
  pilot.onSettings = (page) => showHome(page ?? 'General');

  // The camera app

  // Asku never opens the camera himself. He opens the computer's own camera app, looks at its window and draws over it.
  session.defaultSession.setPermissionRequestHandler((wc, what, answer) => answer(what === 'display-capture' && !!camera && wc === camera.webContents));
  session.defaultSession.setPermissionCheckHandler((wc, what) => what === 'display-capture' && !!camera && wc === camera.webContents);
  interface Seen { id?: number; rect?: [number, number, number, number]; covered?: boolean }
  let opening = false, watched = 0, cameraReady = false, cameraWaiting: CameraDo[] = [], follow: NodeJS.Timeout | null = null;
  const blind = () => { unwatch(); pilot.set({ mode: 'problem', problem: { title: 'I can’t see your screen yet', text: 'The camera is open. To put names on it, Asku has to see the screen. Press the button, then Allow.', page: 'allow:screen' } }); };
  const unwatch = () => { if (follow) clearTimeout(follow); follow = null; watched = 0; cameraReady = false; cameraWaiting = []; pilot.camera = { open: false, playing: false, faces: 0, labels: 0 }; const w = camera; camera = null; if (w && !w.isDestroyed()) w.destroy(); };
  const ownPids = () => app.getAppMetrics().map((m) => m.pid);
  /** Keeps the sheet on the window while it moves, and hides it while another window lies on top. */
  const track = async () => {
    const id = watched, s = await helper.call<Seen>('window', { id, excludePids: ownPids() }).catch(() => ({}) as Seen);
    if (id !== watched || !camera || camera.isDestroyed()) return;
    if (!s.rect) return unwatch();   // the person closed the camera app
    pilot.camera.away = !!s.covered;
    const a = toDip(s.rect[0], s.rect[1]), b = toDip(s.rect[0] + s.rect[2], s.rect[1] + s.rect[3]), to = { x: Math.round(a.x), y: Math.round(a.y), width: Math.round(b.x - a.x), height: Math.round(b.y - a.y) }, now = camera.getBounds();
    if (!s.covered && (now.x !== to.x || now.y !== to.y || now.width !== to.width || now.height !== to.height)) camera.setBounds(to);
    if (s.covered && camera.isVisible()) camera.hide(); else if (!s.covered && !camera.isVisible()) camera.showInactive();
    follow = setTimeout(() => void track(), 90);
  };
  const watchCamera = async () => {
    if (!process.env.ASKU_CAMERA_TITLE) { if (isMac) await helper.call('open_app', { name: 'Photo Booth' }); else await shell.openExternal('microsoft.windows.camera:'); }
    if (watched || opening) return;
    opening = true;
    try { await findCamera(); } finally { opening = false; }
  };
  const findCamera = async () => {
    let s: Seen = {};
    for (let i = 0; i < 60 && !s.id; i++) { s = await helper.call<Seen>('window', { app: 'camera', excludePids: ownPids() }).catch(() => ({}) as Seen); if (!s.id) await new Promise((r) => setTimeout(r, 150)); }
    if (!s.id) throw new Error('The camera app did not open.');
    if ((await helper.call('permissions')).screen !== 'granted') return blind();
    // The window is named directly: a list of windows can miss one that has only just opened.
    const source = `window:${s.id}:0`;
    watched = s.id; pilot.camera = { open: true, playing: false, faces: 0, labels: 0 }; const w = camera = makeCamera();
    w.webContents.on('did-finish-load', () => { w.webContents.send('look', look()); w.webContents.send('camera:look', source); });
    void track();
  };
  pilot.onCamera = (list) => {
    if (list.some((c) => c.do === 'close')) {
      // They may have opened the camera app themselves, or before Asku was started again.
      const id = watched; unwatch();
      void (id ? Promise.resolve({ id }) : helper.call<Seen>('window', { app: 'camera', excludePids: ownPids() })).then((s) => { if (s.id) return helper.call('close_window', { id: s.id }); }).catch(() => {});
      return;
    }
    cameraWaiting.push(...list.filter((c) => c.do !== 'open'));
    if (cameraReady) camera?.webContents.send('camera:do', cameraWaiting.splice(0));
    if (!watched || list.some((c) => c.do === 'open')) void watchCamera().catch((e) => { unwatch(); pilot.set({ mode: 'reply', reply: e instanceof Error ? e.message : 'The camera app did not open.' }); });
  };
  on('camera:ready', () => { cameraReady = true; if (cameraWaiting.length) camera?.webContents.send('camera:do', cameraWaiting.splice(0)); });
  on('camera:playing', (yes: boolean) => { pilot.camera.playing = !!yes; });
  on('camera:blind', blind);
  on('camera:seen', (faces: number, labels: number) => { pilot.camera.faces = Number(faces) || 0; pilot.camera.labels = Number(labels) || 0; });

  // Automations

  /** Starts what is due. A locked screen waits, and so does anything the person is in the middle of. */
  const tick = () => {
    const list = store.settings.automations, now = new Date(), ready = store.settings.ready && powerMonitor.getSystemIdleState(60) !== 'locked' ? due(list, now) : [];
    if (!ready.length) return;
    // Marked first, so a crash or a restart in the middle cannot run it twice.
    change({ automations: list.map((a) => (ready.includes(a) ? { ...a, last: now.getTime(), on: !a.once } : a)) });
    if (!bar.isVisible()) showBar(false);
    for (const a of ready) void pilot.autorun(a);
    pilot.onDone();
  };
  const timer = setInterval(tick, 10_000); app.on('before-quit', () => clearInterval(timer)); powerMonitor.on('unlock-screen', tick); setTimeout(tick, 4000);
  // What he goes back to by himself. Pages are read in the background, so a locked screen only holds up what needs the screen.
  const round = () => void pilot.watcher.tick(powerMonitor.getSystemIdleState(60) === 'locked');
  const rounds = setInterval(round, 5000); app.on('before-quit', () => clearInterval(rounds)); powerMonitor.on('resume', () => setTimeout(round, 8000));
  pilot.watcher.onNews = () => { if (!bar.isVisible()) showBar(false); };
  on('bar:drag', (dx: number | null) => {
    if (dx !== null) { dragFrom ??= bar.getBounds().x; bar.setPosition(Math.round(dragFrom + dx), bar.getBounds().y); return; }
    if (dragFrom === null) return;
    dragFrom = null;
    const b = bar.getBounds(), a = screen.getDisplayMatching(b).workArea, at = (b.x + barSize.w / 2 - a.x) / a.width;
    change({ position: at < 0.36 ? 'left' : at > 0.64 ? 'right' : 'center' });
  });
  const toggleMic = async () => {
    if (pilot.state.listening) { change({ listen: false }); return pilot.mic(false); }
    const p = await helper.call('permissions').catch(() => null);
    if (p?.speech !== 'granted') { const q = await helper.call('permissions', { request: 'speech' }, 70_000).catch(() => null); if (q?.speech !== 'granted') return pilot.set({ mode: 'problem', problem: { title: 'I can’t hear you yet', text: isMac ? 'Allow the microphone and speech recognition for Asku Pilot in System Settings. Typing always works.' : 'Check that a microphone is connected and allowed in Windows Settings, under Privacy and security, Microphone. Typing always works.', page: 'Voice' } }); }
    change({ listen: true }); pilot.mic(true);
  };
  /** Turned on once, the microphone stays on until the person turns it off, also after a restart. */
  async function resumeMic(): Promise<void> {
    if (!store.settings.listen || pilot.state.listening || starting) return;
    if ((await helper.call('permissions').catch(() => null))?.speech === 'granted' && bar.isVisible()) pilot.mic(true, true);
  }

  // Setup and settings

  function change(c: Partial<Settings>): void {
    const before = store.settings, now = store.set(c);
    if (now.provider !== before.provider || now.model !== before.model) pilot.wake();
    if (now.color !== before.color || now.surface !== before.surface || now.theme !== before.theme || now.position !== before.position || now.sounds !== before.sounds) applyLook();
    if (now.position !== before.position || c.position) place();
    if (now.shortcut !== before.shortcut || now.keysFirst !== before.keysFirst || now.quitKeys !== before.quitKeys) { bindShortcut(); everyone('look', look()); }
    if (now.openAtLogin !== before.openAtLogin) app.setLoginItemSettings({ openAtLogin: now.openAtLogin });
    if (now.triggers !== before.triggers) pilot.sounds.refresh();
  }
  const handle = (name: string, f: (...args: any[]) => unknown) => ipcMain.handle(name, async (_e, ...args) => {
    try { return { ok: await f(...args) }; } catch (e) { return { error: e instanceof Error ? e.message : String(e), kind: e instanceof ProviderProblem ? e.kind : 'failed' }; }
  });
  const connection = (p: ProviderId, key?: string, base?: string) => ({ provider: p, model: '', key: key || store.key(p), base: p === 'custom' ? base || store.settings.customBase : undefined });
  /**
   * macOS ties a permission to the signature of the copy that got it. After another copy is installed the switch still
   * shows on but no longer counts, and asking again changes nothing. So when the person presses Allow and it is not in
   * force, Asku Pilot's own old entry, and only that, is cleared first.
   */
  const services: Record<string, string> = { screen: 'ScreenCapture', control: 'Accessibility' };
  let asked = false;
  async function allow(request?: string): Promise<Record<string, string>> {
    if (!isMac) return helper.call('permissions');
    if (!request) {
      const p = await helper.call('permissions') as Record<string, string>;
      if (p.screen === 'granted' || !asked) return p;
      // A running program keeps the first answer it got about the screen, so a new one asks, and then takes over.
      const now = await helper.fresh('permissions').catch(() => p) as Record<string, string>;
      if (now.screen === 'granted') { asked = false; const on = pilot.state.listening; pilot.mic(false); helper.restart(); if (on) setTimeout(() => pilot.mic(true), 900); }
      return now;
    }
    const service = services[request], before = await helper.fresh('permissions') as Record<string, string>;
    if (service && before[request] !== 'granted' && app.isPackaged) await new Promise<void>((done) => execFile('/usr/bin/tccutil', ['reset', service, 'com.rentuku.askupilot'], () => done()));
    asked = true;
    const p = await helper.fresh('permissions', { request }, 70_000);
    // The system shows its own prompt only once; after that the person needs the right page of System Settings.
    if (p[request] !== 'granted') {
      const page = { screen: 'Privacy_ScreenCapture', control: 'Privacy_Accessibility', speech: 'Privacy_Microphone' }[request];
      if (page) void shell.openExternal(`x-apple.systempreferences:com.apple.preference.security?${page}`);
    }
    return p;
  }
  handle('home:info', (): HomeInfo => ({ platform: isMac ? 'mac' : 'win', version: app.getVersion(), settings: store.settings, shortcut, memoryGB: Math.round(totalmem() / 2 ** 30), chip: (cpus()[0]?.model ?? '').replace(/\(R\)|\(TM\)|CPU|Processor|@.*$/g, '').replace(/\s+/g, ' ').trim(), hasKey: store.hasKey(), log: store.log, usage: store.usage }));
  handle('settings:set', (c: Partial<Settings>) => { change(c); return store.settings; });
  handle('key:check', async (p: ProviderId, key: string, base?: string) => { const models = await listModels(connection(p, String(key).trim(), base)); return { models }; });
  handle('key:set', (p: ProviderId, key: string) => { store.setKey(p, String(key).trim()); return store.hasKey(); });
  handle('models:list', (p: ProviderId) => listModels(connection(p)));
  handle('local:state', () => ({ able: engine.available(), have: engine.installed(), best: bestLocal(totalmem() / 2 ** 30) }));
  handle('local:get', async (id: string) => {
    pulling?.abort(); pulling = new AbortController();
    let last = 0;
    await engine.download(id, pulling.signal, (done, total) => { if (Date.now() - last > 200 || done === total) { last = Date.now(); if (home && !home.isDestroyed()) home.webContents.send('local:progress', { model: id, done, total }); } });
    return true;
  });
  /** Any open model on Hugging Face that llama.cpp can run and that sees pictures, pinned to the version of today. */
  handle('local:add', async (text: string) => {
    const repo = repoIn(String(text)); if (!repo) throw new Error('Paste the link of a model on Hugging Face, such as huggingface.co/Qwen/Qwen3-VL-8B-Instruct-GGUF');
    const get = async (path: string) => { const r = await fetch(`https://huggingface.co/api/models/${repo}${path}`, { signal: AbortSignal.timeout(15_000) }).catch(() => null); if (!r) throw new Error('Hugging Face did not answer. Check your internet connection.'); if (!r.ok) throw new Error('Hugging Face doesn’t show this model. Check the link. Models that need an account can’t be used.'); return r.json() as Promise<any>; };
    const { sha, gated } = await get(''); if (gated) throw new Error('This model needs an account on Hugging Face, so Asku can’t download it.');
    const m = modelFrom(repo, sha, await get(`/tree/${sha}`)); if (typeof m === 'string') throw new Error(m);
    if (localModels.some((x) => !x.own && !x.retired && x.files[0]!.url.startsWith(`https://huggingface.co/${repo}/`))) throw new Error('That one is in the list already.');
    return store.set({ ownModels: [...store.settings.ownModels.filter((x) => x.id !== m.id), m] });
  });
  handle('local:stop', () => { pulling?.abort(); });
  handle('local:remove', (id: string) => { engine.remove(id); if (id.startsWith('own-')) store.set({ ownModels: store.settings.ownModels.filter((m) => m.id !== id) }); if (store.settings.provider === 'local' && store.settings.model === id) change({ provider: 'openai', model: 'gpt-6.1-terra' }); return store.settings; });
  handle('permissions', (request?: string) => allow(request));
  handle('speed:check', async () => {
    const s = store.settings, at = s.provider === 'local' ? await engine.use(s.model) : { key: store.key(s.provider), base: s.provider === 'custom' ? s.customBase : undefined }, it = connect({ provider: s.provider, model: s.model, ...at });
    const shot = await helper.call('snapshot', { maxEdge: 1280, quality: 0.68, image: true, elements: false, excludePids: [] });
    const ask = () => it.complete({ system: 'You work on a computer through the act tool.', tools, turns: [{ role: 'user', text: 'Press cmd+f now, with one act call.', image: shot.image }], signal: AbortSignal.timeout(90_000) });
    if (s.provider === 'local') await ask();   // the first answer also loads the model into memory
    const t = Date.now(), r = await ask();
    return { ms: Date.now() - t, works: r.calls.some((c) => c.name === 'act') };
  });
  handle('log:clear', () => { store.clearLog(); });
  handle('usage:clear', () => { store.clearUsage(); });
  handle('route:save', (name: string) => { const t = pilot.lastTask(); change({ routes: [...store.settings.routes, { id: randomUUID(), name: String(name).trim().slice(0, 60) || 'My route', ...t }] }); pilot.set({ canSave: false }); return store.settings.routes; });
  handle('auto:add', (a: { task: string; time: string; days: number[] }) => {
    const task = String(a.task ?? '').trim().slice(0, 1000), days = (a.days ?? []).map(Number).filter((d) => d >= 0 && d <= 6);
    if (!task) throw new Error('Write what Asku should do.'); if (!validTime(a.time)) throw new Error('Choose a time.'); if (!days.length) throw new Error('Choose at least one day.');
    pilot.plan({ time: a.time, days }, task); return store.settings;
  });
  handle('auto:set', (id: string, on: boolean) => { change({ automations: store.settings.automations.map((a) => (a.id === id ? { ...a, on: !!on, last: Date.now() } : a)) }); return store.settings; });
  handle('auto:delete', (id: string) => { change({ automations: store.settings.automations.filter((a) => a.id !== id) }); return store.settings; });
  handle('sounds:try', (on: boolean) => pilot.sounds.try(!!on, (line) => { if (home && !home.isDestroyed()) home.webContents.send('sounds:heard', line); }));
  handle('watch:stop', (id: string) => { pilot.watcher.end(String(id)); return store.settings; });
  handle('auto:start', (id: string) => { const a = store.settings.automations.find((x) => x.id === id); if (a) { home?.hide(); showBar(false); void pilot.autorun(a); } });
  handle('route:delete', (id: string) => { change({ routes: store.settings.routes.filter((r) => r.id !== id) }); return store.settings.routes; });
  handle('route:again', (id: string) => { if (store.settings.routes.some((x) => x.id === id)) { home?.hide(); showBar(false); pilot.watchAgain(String(id)); } });
  handle('home:try', (id: string) => { const c = store.settings.homeCommands.find((x) => x.id === id); if (c) { home?.hide(); showBar(false); pilot.submit(c.phrase); } });
  handle('route:start', (id: string) => { const r = store.settings.routes.find((x) => x.id === id); if (r) { home?.hide(); showBar(false); pilot.submit(r.name); } });
  handle('link', (url: string) => { if (/^https:\/\//.test(url) || Object.values(providers).some((p) => p.keyPage === url)) return shell.openExternal(url); });
  handle('icon', (png: string) => { const i = nativeImage.createFromDataURL(png); if (isMac) app.dock?.setIcon(i); else for (const w of [home]) w?.setIcon(i); });
  on('home:done', async () => {
    // The microphone was allowed during setup, so he listens from the first moment.
    if (!store.settings.ready && store.settings.opens === 'listen' && (await helper.call('permissions').catch(() => null))?.speech === 'granted') change({ listen: true });
    change({ ready: true }); home?.close(); showBar(true); });
  on('home:close', () => home?.close());
}

function menu(settings: () => void, open: () => void): void {
  const edit: Electron.MenuItemConstructorOptions = { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] };
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: app.name, submenu: [{ role: 'about' }, { type: 'separator' }, { label: 'Settings…', accelerator: 'CommandOrControl+,', click: settings }, { label: 'Open the bar', click: open }, { type: 'separator' }, ...(isMac ? [{ role: 'hide' } as const] : []), { role: 'quit' }] },
    edit, { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'close' }] },
  ]));
  if (isMac) app.dock?.setMenu(Menu.buildFromTemplate([{ label: 'Open the bar', click: open }, { label: 'Settings…', click: settings }]));
  else app.setUserTasks([]);
}
