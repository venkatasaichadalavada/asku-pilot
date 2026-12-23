import { Menu, Tray, app, nativeImage } from 'electron';
import { join } from 'node:path';
import type { BarState } from '../core/state.ts';
import { isMac } from './windows.ts';

interface Actions { open(): void; settings(): void; mic(): void; stop(): void }

/**
 * Asku's cap in the menu bar, or the notification area on Windows. It turns lime while he works or looks at the screen,
 * so nobody has to wonder. The system shows a sign of its own only for apps that record all the time, which he never does.
 */
export class Sign {
  private actions: Actions; private tray: Tray; private was = '';
  private image = (name: string) => nativeImage.createFromPath(join(__dirname, 'tray', name));
  private idle = this.image(isMac ? 'capTemplate.png' : 'win.png'); private busy = this.image(isMac ? 'working.png' : 'win-working.png');
  constructor(actions: Actions, state: BarState) {
    this.actions = actions;
    if (isMac) this.idle.setTemplateImage(true);
    this.tray = new Tray(this.idle); this.show(state);
    if (!isMac) this.tray.on('click', () => this.actions.open());
    app.on('before-quit', () => this.tray.destroy());
  }
  show(s: BarState): void {
    const busy = s.mode === 'work' || s.mode === 'approve' || s.mode === 'ask', key = `${busy}${s.listening}`;
    if (key === this.was || this.tray.isDestroyed()) return;
    this.was = key;
    const now = busy ? 'Working, and looking at your screen when needed' : s.listening ? 'Listening' : 'Resting, not looking at your screen';
    this.tray.setImage(busy ? this.busy : this.idle); this.tray.setToolTip(`Asku Pilot: ${now}`);
    this.tray.setContextMenu(Menu.buildFromTemplate([
      { label: now, enabled: false }, { type: 'separator' },
      ...(busy ? [{ label: 'Stop', click: () => this.actions.stop() }] : []),
      { label: 'Show Asku', click: () => this.actions.open() }, { label: s.listening ? 'Turn the microphone off' : 'Turn the microphone on', click: () => this.actions.mic() },
      { label: 'Settings…', click: () => this.actions.settings() }, { type: 'separator' }, { label: 'Quit Asku Pilot', click: () => app.quit() },
    ]));
  }
}
