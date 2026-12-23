import { execFile } from 'node:child_process';
import { existsSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Apps that can be worked from the inside: Adobe's take JavaScript on both systems, and on a Mac many others take AppleScript. */
const adobe = { Photoshop: { id: 'com.adobe.Photoshop', com: 'Photoshop.Application' }, Illustrator: { id: 'com.adobe.illustrator', com: 'Illustrator.Application' }, 'After Effects': { id: 'com.adobe.AfterEffects', com: '' } } as const;
type Adobe = keyof typeof adobe;
const others = ['Keynote', 'Pages', 'Numbers', 'Notes', 'Reminders', 'Calendar', 'Mail', 'Music', 'Microsoft Excel', 'Microsoft Word', 'Microsoft PowerPoint'];
const mac = process.platform === 'darwin';

const run = (file: string, args: string[], timeout: number) => new Promise<string>((done, fail) => execFile(file, args, { timeout, maxBuffer: 1 << 20, windowsHide: true }, (e, out, err) => {
  if (!e) return done(out.trim());
  const why = String(err || e.message).trim();
  fail(new Error(/-1743|not authori[sz]ed/i.test(why) ? 'macOS has not allowed Asku Pilot to control that app. The person can allow it in System Settings, Privacy & Security, Automation.' : (e as { killed?: boolean }).killed ? 'the app took too long to answer. It may be showing a dialog.' : why.slice(-400)));
}));

let found: string[] | null = null;
export async function scriptable(): Promise<string[]> {
  if (found) return found;
  if (mac) {
    const here = ['/Applications', '/System/Applications'].flatMap((d) => (existsSync(d) ? readdirSync(d) : [])).join('\n');
    found = [...(Object.keys(adobe) as Adobe[]).filter((a) => new RegExp(`^Adobe ${a}`, 'm').test(here)), ...others.filter((a) => here.includes(`${a}.app`))];
  } else {
    const has = await Promise.all((Object.keys(adobe) as Adobe[]).map((a) => (adobe[a].com ? run('reg', ['query', `HKCR\\${adobe[a].com}`, '/ve'], 5000).then(() => a, () => null) : null)));
    found = has.filter((a) => a !== null);
  }
  return found;
}

/** Runs a script inside an app and gives back what it returned. */
export async function runScript(app: string, code: string): Promise<string> {
  const name = (await scriptable()).find((a) => a.toLowerCase() === app.toLowerCase().replace(/^adobe | 20\d\d$/g, ''));
  if (!name) throw new Error(`${app} can't be worked with scripts here. Use its windows and menus.`);
  if (!(name in adobe)) return run('osascript', ['-e', 'with timeout of 90 seconds', '-e', `tell application "${name}"`, '-e', code, '-e', 'end tell', '-e', 'end timeout'], 95_000);
  const a = adobe[name as Adobe], file = join(tmpdir(), `asku-${process.pid}-${Date.now()}.jsx`);
  writeFileSync(file, `\ufeff${code}`, { mode: 0o600 });
  try {
    if (!mac) return await run('powershell', ['-NoProfile', '-Command', `$a = New-Object -ComObject '${a.com}'; $a.DoJavaScriptFile('${file.replace(/'/g, "''")}')`], 150_000);
    const inside = `$.evalFile('${file}')`, call = name === 'After Effects' ? `DoScript "${inside}"` : `do javascript "${inside}"`;
    return await run('osascript', ['-e', 'with timeout of 140 seconds', '-e', `tell application id "${a.id}"`, '-e', 'activate', '-e', call, '-e', 'end tell', '-e', 'end timeout'], 150_000);
  } finally { try { unlinkSync(file); } catch { /* already gone */ } }
}
