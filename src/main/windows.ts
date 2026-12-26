import { BrowserWindow, app, screen, shell, type BrowserWindowConstructorOptions, type Display } from 'electron';
import { join } from 'node:path';
import type { Settings } from '../core/state.ts';

export const isMac = process.platform === 'darwin';
export const barSize = { w: 520, h: 640 };

function make(page: string, o: BrowserWindowConstructorOptions): BrowserWindow {
  const w = new BrowserWindow({ show: false, ...o, webPreferences: { preload: join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false } });
  // The windows only ever show the app's own pages.
  w.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e) => e.preventDefault());
  void w.loadFile(join(__dirname, `${page}.html`));
  return w;
}

const floating: BrowserWindowConstructorOptions = {
  frame: false, transparent: true, hasShadow: false, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true,
  backgroundColor: '#00000000', ...(isMac ? { type: 'panel' } : {}),   // a panel takes the keyboard without making the app in front give up its place
};
function float(w: BrowserWindow, level: number): void {
  // "Close window" while he has the keyboard only puts him away. Without his window he would be gone until the next start.
  w.on('close', (e) => { e.preventDefault(); w.hide(); });
  w.setAlwaysOnTop(true, 'screen-saver', level);
  if (isMac) w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  else w.setContentProtection(true);   // on Windows this is what keeps Asku out of its own pictures
  w.setIgnoreMouseEvents(true, { forward: true });
}

export function makeBar(): BrowserWindow { const w = make('bar', { ...floating, width: barSize.w, height: barSize.h, title: 'Asku Pilot' }); float(w, 2); return w; }
export function makeOverlay(): BrowserWindow { const w = make('overlay', { ...floating, width: 800, height: 600, focusable: false, title: 'Asku Pilot pointer' }); float(w, 1); return w; }

export function makeHome(page: string, glass: boolean): BrowserWindow {
  const w = make('home', {
    width: 940, height: 660, minWidth: 720, minHeight: 540, title: 'Asku Pilot', backgroundColor: '#00000000', ...(glass ? { vibrancy: 'under-window' as const, visualEffectState: 'active' as const } : {}),
    ...(isMac ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 16, y: 17 } } : { autoHideMenuBar: true, icon: join(__dirname, 'icon.png') }),
  });
  if (!isMac) w.setContentProtection(true);
  w.webContents.once('did-finish-load', () => { w.webContents.send('home:page', page); w.show(); });
  return w;
}

/** The whiteboard: a sheet of its own size, so the mouse is free everywhere around it. It takes the keyboard for the arrow keys and Esc, without the app in front giving up its place. */
export function makeBoard(): BrowserWindow { const w = make('board', { ...floating, width: 1228, height: 778, title: 'Asku Pilot board' }); w.on('close', (e) => { e.preventDefault(); w.hide(); }); w.setAlwaysOnTop(true, 'floating'); if (isMac) w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); else w.setContentProtection(true); return w; }

/** A clear sheet over the camera app's window. It lets every click through. */
export function makeCamera(): BrowserWindow { const w = make('camera', { ...floating, width: 400, height: 300, focusable: false, title: 'Asku Pilot names' }); w.setAlwaysOnTop(true, 'floating'); if (isMac) w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); else w.setContentProtection(true); w.setIgnoreMouseEvents(true); return w; }

/** Where the bar goes on a display. The menu bar and a MacBook's camera are outside the work area, so it clears both. */
export function placeBar(w: BrowserWindow, display: Display, position: Settings['position']): void {
  const a = display.workArea, gap = 10;
  const x = position === 'left' ? a.x + gap : position === 'right' ? a.x + a.width - barSize.w - gap : a.x + (a.width - barSize.w) / 2;
  w.setBounds({ x: Math.round(x), y: Math.round(a.y + 6), width: barSize.w, height: barSize.h });
}

/** The helper speaks in points on a Mac and in physical pixels on Windows; windows are always placed in points. */
export function toDip(x: number, y: number): { x: number; y: number } { return isMac ? { x, y } : screen.screenToDipPoint({ x, y }); }

/** Whisper, the second listener on a Mac: its program, model and license. */
export const earsPath = () => join(app.isPackaged ? process.resourcesPath : app.getAppPath(), 'ears');
export const enginePath = () => join(app.isPackaged ? process.resourcesPath : app.getAppPath(), 'engine', isMac ? 'llama-server' : 'llama-server.exe');

export const helperPath = () => {
  const name = isMac ? 'asku-helper' : 'asku-helper.exe';
  return app.isPackaged ? join(process.resourcesPath, 'helper', name) : join(app.getAppPath(), 'native', isMac ? 'mac' : 'win', 'bin', name);
};
