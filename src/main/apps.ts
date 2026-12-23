import { readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

/** Every app on this computer by name, kept ready so "open Photoshop" does not have to look for it. */
export class Apps {
  private paths = new Map<string, string>();
  private at = 0;
  constructor() { void this.refresh(); }
  get names(): string[] { return [...this.paths.keys()]; }
  path(name: string): string | undefined { return this.paths.get(name); }
  async refresh(): Promise<void> {
    if (Date.now() - this.at < 60_000) return;
    this.at = Date.now();
    const found = new Map<string, string>(), mac = process.platform === 'darwin', end = mac ? '.app' : '.lnk';
    const walk = async (dir: string, deep: number): Promise<void> => {
      for (const f of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
        const path = join(dir, f.name), name = f.name.slice(0, -end.length);
        if (f.name.toLowerCase().endsWith(end)) { if (!/uninstall|readme|help$|website|release notes/i.test(name) && !found.has(name)) found.set(name, path); }
        else if (f.isDirectory() && deep > 0) await walk(path, deep - 1);
      }
    };
    const dirs = mac ? ['/Applications', join(homedir(), 'Applications'), '/System/Applications', '/System/Library/CoreServices'] : [join(process.env.APPDATA ?? '', 'Microsoft\\Windows\\Start Menu\\Programs'), join(process.env.ProgramData ?? '', 'Microsoft\\Windows\\Start Menu\\Programs')];
    for (const d of dirs) await walk(d, d.includes('CoreServices') ? 0 : mac ? 1 : 3);
    if (mac) for (const n of found.keys()) if (found.get(n)!.includes('CoreServices') && n !== 'Finder') found.delete(n);
    if (found.size) this.paths = found;
  }
}
