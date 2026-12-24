import { app, safeStorage } from 'electron';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readSettings, type Settings } from '../core/state.ts';
import { setOwnModels } from '../core/models.ts';
import type { LogEntry } from '../core/types.ts';
import { count, readUsage, type Usage } from '../core/usage.ts';

const file = (name: string) => join(app.getPath('userData'), name);
const read = (name: string): any => { try { return JSON.parse(readFileSync(file(name), 'utf8')); } catch { return undefined; } };
/** Written beside the old file and swapped in, so a crash cannot leave half a file. */
function write(name: string, value: unknown): void {
  mkdirSync(app.getPath('userData'), { recursive: true });
  writeFileSync(file(`${name}.new`), JSON.stringify(value, null, 2), { mode: 0o600 });
  renameSync(file(`${name}.new`), file(name));
}

export class Store {
  settings: Settings = readSettings(read('settings.json'));
  constructor() { setOwnModels(this.settings.ownModels); }
  log: LogEntry[] = Array.isArray(read('logbook.json')) ? read('logbook.json') : [];
  private keys: Record<string, string> = read('keys.json') ?? {};

  set(change: Partial<Settings>): Settings { this.settings = readSettings({ ...this.settings, ...change }); write('settings.json', this.settings); setOwnModels(this.settings.ownModels); return this.settings; }

  /** Keys are encrypted with the system's own key store: the Keychain on a Mac, DPAPI on Windows. */
  setKey(provider: string, key: string): void {
    if (!key) delete this.keys[provider];
    else {
      if (!safeStorage.isEncryptionAvailable()) throw new Error('This computer cannot store the key safely.');
      this.keys[provider] = safeStorage.encryptString(key).toString('base64');
    }
    write('keys.json', this.keys);
  }
  key(provider: string): string {
    const k = this.keys[provider];
    if (!k) return '';
    try { return safeStorage.decryptString(Buffer.from(k, 'base64')); } catch { return ''; }
  }
  hasKey(): Record<string, boolean> { return Object.fromEntries(Object.keys(this.keys).map((k) => [k, true])); }

  /** While the parts of one request are being done, their entries wait here and become one. */
  gathered: LogEntry[] | null = null;
  /** Numbers only, by day and model, for the Usage page. It starts from what the logbook still holds. */
  usage: Usage = (() => { const had = read('usage.json'); return had ? readUsage(had) : [...this.log].reverse().reduce(count, {} as Usage); })();
  record(entry: LogEntry): void {
    if (this.gathered) { this.gathered.push(entry); return; }
    this.log = [entry, ...this.log].slice(0, 200); write('logbook.json', this.log);
    try { this.usage = count(this.usage, entry); write('usage.json', this.usage); } catch { /* the task itself is saved */ }
  }
  clearUsage(): void { this.usage = {}; write('usage.json', {}); }
  clearLog(): void { this.log = []; write('logbook.json', []); }
}
