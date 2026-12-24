import { execFile } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const notAnApp = /uninstall|readme|help$|website|release notes/i;
/**
 * What `Get-StartApps | ConvertTo-Json` prints on Windows: every app of the Start menu by the name shown there. Apps from the
 * Store (Calculator, Photos, WhatsApp, Spotify) have no shortcut file, so this is the only list they are on.
 */
export function startApps(json: string): string[] {
  let list: unknown; try { list = JSON.parse(json.replace(/^\uFEFF/, '').trim() || '[]'); } catch { return []; }
  const names: string[] = [];
  for (const a of (Array.isArray(list) ? list : [list]) as { Name?: unknown; AppID?: unknown }[]) {
    const name = typeof a?.Name === 'string' ? a.Name.trim() : '', id = typeof a?.AppID === 'string' ? a.AppID.trim() : '';
    // Web links and manuals are listed there too.
    if (!name || name.length > 80 || !id || /:\/\//.test(id) || /\.(?:html?|chm|txt|url|pdf|rtf|md)$/i.test(id) || notAnApp.test(name)) continue;
    names.push(name);
  }
  return names;
}
/** The names that are not on the list yet. Capitals do not make a second app. */
export function unlisted(have: Iterable<string>, more: string[]): string[] {
  const seen = new Set([...have].map((n) => n.toLowerCase()));
  return more.filter((n) => !seen.has(n.toLowerCase()) && !!seen.add(n.toLowerCase()));
}
const askStart = (): Promise<string[]> => new Promise((done) => {
  const shell = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  execFile(shell, ['-NoProfile', '-NonInteractive', '-Command', '[Console]::OutputEncoding = [Text.Encoding]::UTF8; Get-StartApps | ConvertTo-Json -Compress'], { timeout: 15_000, maxBuffer: 4 << 20, windowsHide: true }, (e, out) => done(e ? [] : startApps(String(out))));
});

/** Every app on this computer by name, kept ready so "open Photoshop" does not have to look for it. */
export class Apps {
  private paths = new Map<string, string>();
  private at = 0;
  /** Store apps on Windows, asked for less often because the question starts a program. */
  private store: string[] = []; private storeAt = 0;
  constructor() { void this.refresh(); }
  get names(): string[] { return [...this.paths.keys()]; }
  /** Where its file is. An app from the Store has none, and the helper opens it by its name. */
  path(name: string): string | undefined { return this.paths.get(name) || undefined; }
  async refresh(): Promise<void> {
    if (Date.now() - this.at < 60_000) return;
    this.at = Date.now();
    const found = new Map<string, string>(), mac = process.platform === 'darwin', end = mac ? '.app' : '.lnk';
    const walk = async (dir: string, deep: number): Promise<void> => {
      for (const f of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
        const path = join(dir, f.name), name = f.name.slice(0, -end.length);
        if (f.name.toLowerCase().endsWith(end)) { if (!notAnApp.test(name) && !found.has(name)) found.set(name, path); }
        else if (f.isDirectory() && deep > 0) await walk(path, deep - 1);
      }
    };
    const dirs = mac ? ['/Applications', join(homedir(), 'Applications'), '/System/Applications', '/System/Library/CoreServices'] : [join(process.env.APPDATA ?? '', 'Microsoft\\Windows\\Start Menu\\Programs'), join(process.env.ProgramData ?? '', 'Microsoft\\Windows\\Start Menu\\Programs')];
    for (const d of dirs) await walk(d, d.includes('CoreServices') ? 0 : mac ? 1 : 3);
    if (mac) for (const n of found.keys()) if (found.get(n)!.includes('CoreServices') && n !== 'Finder') found.delete(n);
    const withStore = () => { const all = new Map(found); for (const n of unlisted(found.keys(), this.store)) all.set(n, ''); return all; };
    if (found.size) this.paths = withStore();
    if (mac || Date.now() - this.storeAt < 10 * 60_000) return;
    this.storeAt = Date.now();
    const store = await askStart(); if (store.length) { this.store = store; if (found.size) this.paths = withStore(); }
  }
}
