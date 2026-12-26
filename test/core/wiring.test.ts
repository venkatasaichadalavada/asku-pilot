import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The parts of the app talk to each other by name: a window to the main process, the main process to the helper.
 * A name that one side uses and the other does not know fails silently, as a button that does nothing. These tests read
 * the sources and fail when the two sides disagree.
 */
const root = join(import.meta.dirname, '..', '..'), read = (...path: string[]) => readFileSync(join(root, ...path), 'utf8');
const files = (dir: string) => readdirSync(join(root, dir)).filter((f) => f.endsWith('.ts')).map((f) => ({ name: `${dir}/${f}`, text: read(dir, f) }));
const ui = files('src/ui'), main = files('src/main'), preload = read('src/preload/preload.ts');
const all = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map((m) => m[1]!);
const list = (name: string) => { const m = new RegExp(`const ${name} = \\[([^\\]]*)\\]`).exec(preload); assert.ok(m, `preload.ts has no list called ${name}`); return all(m[1]!, /'([^']+)'/g); };
const calls = list('calls'), sends = list('sends'), hears = list('hears');

/** Said by a window when it has loaded. The main process waits for did-finish-load instead, so nothing listens. */
const unanswered = ['bar:ready', 'overlay:ready'];

test('every message a window sends is let through by the preload and handled by the main process', () => {
  const handled = main.flatMap((f) => all(f.text, /\bhandle\('([^']+)'/g)), listened = main.flatMap((f) => all(f.text, /\bon\('([a-z]+:[^']+)'/g));
  for (const f of ui) {
    // A channel may also be handed on as the first word of glass(…), which sends it later.
    for (const name of [...all(f.text, /pilot\.send\(\s*'([^']+)'/g), ...all(f.text, /\bglass\(\s*'([^']+)'/g)]) { assert.ok(sends.includes(name), `${f.name} sends “${name}”, which preload.ts does not let through`); assert.ok(listened.includes(name) || unanswered.includes(name), `${f.name} sends “${name}”, which the main process never listens for`); }
    for (const name of all(f.text, /pilot\.call\(\s*'([^']+)'/g)) { assert.ok(calls.includes(name), `${f.name} calls “${name}”, which preload.ts does not let through`); assert.ok(handled.includes(name), `${f.name} calls “${name}”, which the main process does not handle`); }
    for (const name of all(f.text, /pilot\.on\(\s*'([^']+)'/g)) assert.ok(hears.includes(name), `${f.name} waits for “${name}”, which preload.ts does not let through`);
  }
  // Nothing is sent through a name that is only known when the app runs, where this test could not see it.
  for (const f of ui) for (const m of f.text.matchAll(/pilot\.(send|call|on)\(\s*([^'\s][^,)]*)/g)) assert.ok(f.name.endsWith('/glass.ts') && m[2] === 'channel', `${f.name}: pilot.${m[1]}(${m[2]}…) hides its name from this test`);
});

test('everything the main process handles can be reached, and everything it sends can be heard', () => {
  const used = (pattern: RegExp) => ui.flatMap((f) => all(f.text, pattern));
  const sent = [...used(/pilot\.send\(\s*'([^']+)'/g), ...used(/\bglass\(\s*'([^']+)'/g)], called = used(/pilot\.call\(\s*'([^']+)'/g), heard = used(/pilot\.on\(\s*'([^']+)'/g);
  for (const f of main) {
    for (const name of all(f.text, /\bhandle\('([^']+)'/g)) assert.ok(calls.includes(name), `${f.name} handles “${name}”, which preload.ts does not let through`);
    for (const name of all(f.text, /\bon\('([a-z]+:[^']+)'/g)) assert.ok(sends.includes(name), `${f.name} listens for “${name}”, which preload.ts does not let through`);
    // To a window: webContents.send('name'), everyone('name') and Pilot's own send(window, 'name').
    for (const name of [...all(f.text, /webContents\.send\(\s*'([^']+)'/g), ...all(f.text, /\beveryone\(\s*'([^']+)'/g), ...all(f.text, /this\.send\(this\.\w+,\s*'([^']+)'/g)]) { assert.ok(hears.includes(name), `${f.name} sends “${name}” to a window, which preload.ts does not let through`); assert.ok(heard.includes(name), `${f.name} sends “${name}” to a window, and no window waits for it`); }
  }
  // A name in the preload that nothing uses any more is a door left open.
  for (const name of calls) assert.ok(called.includes(name), `preload.ts lets “${name}” through, and no window calls it`);
  for (const name of sends) assert.ok(sent.includes(name) || name === 'home:close', `preload.ts lets “${name}” through, and no window sends it`);
});

/** The methods the main process asks of the helper, with the names of what it hands over when that is written out in place. */
function asked(): { file: string; method: string; keys: string[] }[] {
  const out: { file: string; method: string; keys: string[] }[] = [];
  for (const f of main) for (const m of f.text.matchAll(/\.(?:call|fresh)(?:<[^()]*?>)?\(\s*((?:[\w.]+ \? )?'[a-z_]+'(?: : '[a-z_]+')?)\s*(,\s*\{)?/g)) {
    const keys: string[] = [];
    if (m[2]) {
      // The object's own keys: whatever sits one level deep, before a colon, a comma or the end.
      let depth = 1, i = m.index + m[0].length, part = '';
      const take = () => { const k = /^\s*(?:\.\.\.[\s\S]*|([A-Za-z_]\w*)\s*(?::[\s\S]*)?)$/.exec(part); if (k?.[1]) keys.push(k[1]); part = ''; };
      for (; i < f.text.length && depth > 0; i++) { const c = f.text[i]!; if ('{[('.includes(c)) depth++; else if ('}])'.includes(c)) { if (--depth === 0) break; } if (c === ',' && depth === 1) take(); else part += c; }
      take();
    }
    for (const method of all(m[1]!, /'([a-z_]+)'/g)) out.push({ file: f.name, method, keys });
  }
  return out;
}
const methods = (text: string) => new Set(all(text, /case "([a-z_]+)"\s*:/g));

test('the Mac helper knows every method the app asks of it, and reads what it is given', () => {
  const swift = read('native/mac/main.swift') + read('native/mac/Video.swift') + read('native/mac/Notes.swift') + read('native/mac/Sounds.swift'), known = methods(swift.slice(swift.indexOf('private func take(_ line: String)'))), every = asked();
  // Checked by hand: these calls sit where isMac is false. A new name here needs the same look before it is added.
  const winOnly = ['opens_with'], list = every.filter((c) => !winOnly.includes(c.method));
  assert.deepEqual([...new Set(every.map((c) => c.method).filter((m) => !known.has(m)))].sort(), winOnly);
  assert.ok(list.length > 100 && known.has('snapshot'), 'this test no longer finds the calls or the helper’s methods');
  for (const c of list) assert.ok(known.has(c.method), `${c.file} asks the helper for “${c.method}”, which native/mac/main.swift does not have`);
  // A value under a name the helper never reads is dropped without a word.
  const reads = new Set([...all(swift, /\["(\w+)"\]/g), ...all(swift, /\b(?:str|num|int|bool|list|rect)\("(\w+)"/g)]);
  for (const c of list) for (const k of c.keys) assert.ok(reads.has(k), `${c.file} hands “${k}” to “${c.method}”, which native/mac/main.swift never reads`);
});

test('what the Windows helper lacks is only asked for on a Mac', () => {
  const cs = read('native/win/AskuHelper.cs'), known = methods(cs.slice(cs.indexOf('static object Run(string method, Params p)')));
  assert.ok(known.has('snapshot'), 'this test no longer finds the Windows helper’s methods');
  const missing = [...new Set(asked().map((c) => c.method).filter((m) => !known.has(m)))].sort();
  // Each of these was checked by hand: the call sits behind isMac. A new name here needs the same look before it is added.
  assert.deepEqual(missing, ['browser_page', 'messages', 'notes_start', 'notes_stop', 'sound_watch', 'speech_check', 'video', 'video_about']);
  const text = Object.fromEntries(main.map((f) => [f.name, f.text]));
  // On the same line, or the condition right above it.
  const guarded = (file: string, at: RegExp) => { const lines = text[file]!.split('\n'), i = lines.findIndex((l) => at.test(l)); assert.ok(i >= 0 && /\bisMac\b/.test(lines.slice(Math.max(0, i - 2), i + 1).join('\n')), `${file}: ${at} is no longer behind isMac`); };
  guarded('src/main/pilot.ts', /'messages'/); guarded('src/main/pilot.ts', /'browser_page'/);
  // The second listener is asked only where main.ts found Whisper, and that is a Mac.
  guarded('src/main/main.ts', /pilot\.ears = /); assert.match(text['src/main/pilot.ts']!, /if \(clear \|\| !this\.ears \|\|/);
  // Notes of a call and sound triggers: the Mac helper only, for now.
  for (const at of [/'notes_start'/, /'notes_stop'/]) guarded('src/main/notes.ts', at);
  guarded('src/main/sounds.ts', /'sound_watch'/);
  assert.match(text['src/main/studio.ts']!, /export async function editVideo\([^)]*\): Promise<string> \{\s*if \(!isMac\) return/, 'editVideo no longer stops on Windows before it asks the helper');
});

test('what both helpers do is asked of both, and the Windows helper reads what it is given', () => {
  const cs = read('native/win/AskuHelper.cs'), known = methods(cs.slice(cs.indexOf('static object Run(string method, Params p)')));
  for (const m of ['clear_notices', 'quit_app', 'film', 'film_stop']) assert.ok(known.has(m), `native/win/AskuHelper.cs no longer has “${m}”`);
  // Stopping a look through a video must not wait in line behind the look it stops.
  assert.match(cs, /r\.Method == "film_stop"\) Answer\(r\)/, 'film_stop waits in the queue on Windows');
  const text = Object.fromEntries(main.map((f) => [f.name, f.text])), lines = text['src/main/pilot.ts']!.split('\n');
  // Nothing may shut these out on Windows again: not on the line of the call, nor in the condition above it.
  for (const at of [/'clear_notices'/, /'quit_app'/, /'film', \{ stops: \[\] \}/]) { const i = lines.findIndex((l) => at.test(l)); assert.ok(i >= 0 && !/\bisMac &&|&& isMac\b/.test(lines.slice(Math.max(0, i - 2), i + 1).join('\n')), `src/main/pilot.ts: ${at} is behind isMac again`); }
  assert.doesNotMatch(read('src/core/instant.ts'), /k\.mac && [^\n]*do: 'quit'/, '“quit” is a Mac-only word in instant.ts again');
  // What the app hands to these methods has to be read on Windows too. Asku’s own windows keep themselves out of every picture there, so excludePids is not needed.
  const reads = new Set([...all(cs, /p\.(?:Str|StrOr|Int|IntOr|Num|NumOr|BoolOr|Has|Handle|Words|Pids|Numbers|Objects)\("(\w+)"/g), ...all(cs, /TryGetValue\("(\w+)"/g)]);
  for (const c of asked().filter((c) => ['clear_notices', 'quit_app', 'film'].includes(c.method))) for (const k of c.keys) if (k !== 'excludePids') assert.ok(reads.has(k), `${c.file} hands “${k}” to “${c.method}”, which native/win/AskuHelper.cs never reads`);
});

test('the Windows helper knows the key names the Mac helper knows', () => {
  const swift = read('native/mac/main.swift'), cs = read('native/win/AskuHelper.cs');
  // A name the model or the app uses on one system and the other does not know ends as “Unknown key”.
  const names = (table: RegExp) => { const m = table.exec(swift); assert.ok(m, `native/mac/main.swift no longer has ${table}`); return all(m[1]!, /"([a-z]+)":/g).filter((n) => n.length > 1); };
  const known = new Set(all(cs, /case "([a-z]+)"\s*:/g));
  const modifiers = names(/static let modifiers: \[String: CGEventFlags\] = \[(.*)\]/), keys = names(/static let codes: \[String: CGKeyCode\] = \[([\s\S]*?)\n {4}\]/), media = names(/static let media: \[String: Int\] = \[(.*)\]/);
  assert.ok(modifiers.includes('control') && keys.includes('pagedown') && media.includes('mute'), 'this test no longer finds the Mac helper’s key names');
  for (const n of [...modifiers, ...keys]) assert.ok(known.has(n), `native/win/AskuHelper.cs does not know the key “${n}”, which native/mac/main.swift does`);
  // A Windows keyboard has no keys for the screen's light. The app only sends these on a Mac (see instant.ts).
  assert.deepEqual(media.filter((n) => !known.has(n)).sort(), ['brightnessdown', 'brightnessup']);
});
