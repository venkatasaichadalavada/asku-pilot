import { Menu, Tray, app, nativeImage } from 'electron';
import { join } from 'node:path';
import type { BarState } from '../core/state.ts';
import { isMac } from './windows.ts';

interface Actions { open(): void; settings(): void; mic(): void; stop(): void }

/**
 * Asku's cap in the menu bar, or the notification area on Windows. It turns lime while he works or looks at the screen,
 * so nobody has to wonder. macOS adds its own purple sign during a task.
 */
export class Sign {
  private actions: Actions; private tray: Tray; private was = '';
  private image = (name: string) => nativeImage.createFromPath(join(__dirname, 'tray', name));
  private idle = this.image(isMac ? 'capTemplate.png' : 'win.png'); private busy = this.image(isMac ? 'working.png' : 'win-working.png');
  constructor(actions: Actions, state: BarState, checking: number) {
    this.actions = actions;
    if (isMac) this.idle.setTemplateImage(true);
    this.tray = new Tray(this.idle); this.show(state, checking);
    if (!isMac) this.tray.on('click', () => this.actions.open());
    app.on('before-quit', () => this.tray.destroy());
  }
  /** `checking` is how many pages and tasks he goes back to by himself. */
  show(s: BarState, checking: number): void {
    const busy = s.mode === 'work' || s.mode === 'approve' || s.mode === 'soon' || s.mode === 'ask', key = `${busy}${s.listening}${checking}`;
    if (key === this.was || this.tray.isDestroyed()) return;
    this.was = key;
    const now = busy ? 'Working, and looking at your screen when needed' : s.listening ? 'Listening' : 'Resting, not looking at your screen';
    this.tray.setImage(busy ? this.busy : this.idle); this.tray.setToolTip(`Asku Pilot: ${now}`);
    this.tray.setContextMenu(Menu.buildFromTemplate([
      { label: now, enabled: false }, ...(checking ? [{ label: `Checking ${checking} ${checking === 1 ? 'thing' : 'things'}`, enabled: false }] : []), { type: 'separator' },
      ...(busy ? [{ label: 'Stop', click: () => this.actions.stop() }] : []),
      { label: 'Show Asku', click: () => this.actions.open() }, { label: s.listening ? 'Turn the microphone off' : 'Turn the microphone on', click: () => this.actions.mic() },
      { label: 'Settings…', click: () => this.actions.settings() }, { type: 'separator' }, { label: 'Quit Asku Pilot', click: () => app.quit() },
    ]));
  }
}
