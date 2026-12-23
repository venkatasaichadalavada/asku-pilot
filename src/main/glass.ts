import { app, nativeTheme, type BrowserWindow } from 'electron';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { isMac } from './windows.ts';

/** Apple's own Liquid Glass (macOS 26 and later), placed behind the pieces a page names. Elsewhere the page draws its glass. */
interface Native { place(): boolean; place(window: Buffer, what: string): boolean }
let native: Native | null = null;
if (isMac) try {
  native = createRequire(__filename)(app.isPackaged ? join(process.resourcesPath, 'helper', 'glass.node') : join(app.getAppPath(), 'native/mac/bin/glass.node')) as Native;
  if (!native.place()) native = null;
} catch { native = null; }

export const hasGlass = (): boolean => !!native && !nativeTheme.prefersReducedTransparency;
/** `pieces` is the page's own JSON list: where each piece is, how round, and its tint. */
export function placeGlass(w: BrowserWindow | null, pieces: string): void {
  if (!native || !w || w.isDestroyed() || pieces.length > 8000) return;
  native.place(w.getNativeWindowHandle(), `{"dark":${nativeTheme.shouldUseDarkColors},"pieces":${hasGlass() ? pieces : '[]'}}`);
}
