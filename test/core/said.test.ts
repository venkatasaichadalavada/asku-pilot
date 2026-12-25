import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

/**
 * What is read in src/core has to be asked in the main process, or it is understood and nothing happens. These tests
 * read the sources, the way wiring.test.ts does, for the sentences that are said one after another in a first session.
 */
const read = (...path: string[]) => readFileSync(join(import.meta.dirname, '..', '..', ...path), 'utf8'), pilot = read('src', 'main', 'pilot.ts');
const submit = pilot.slice(pilot.indexOf('  submit(words: string): void {'), pilot.indexOf('  private withCamera('));

test('his name alone, a goodbye and the talk before a request are read before anything is started', () => {
  const at = (s: string) => { const i = submit.indexOf(s); assert.ok(i >= 0, s); return i; };
  // The name alone never answers a card or a question, and never starts a task.
  assert.ok(at('if (called(text)) return this.waiting() || this.agent.running || this.starting || this.teach ? undefined : this.attend();') < at('if (this.settleApproval)'));
  // A card, a message on its way out and a question get the words as they were said.
  assert.ok(at('if (this.settleQuestion) return this.answerQuestion(text);') < at('farewell(text)')); assert.ok(at('farewell(text)') < at('toThePoint(text)')); assert.ok(at('toThePoint(text)') < at('this.other(text)'));
  // A goodbye heard by an open microphone counts only when it is said to him.
  assert.match(submit, /if \(bye && \(bye\.toHim \|\| !this\.byVoice\)\) return this\.goodbye\(\);/);
});
test('a goodbye turns the microphone off, waves and starts nothing', () => {
  const bye = pilot.slice(pilot.indexOf('  private goodbye(): void {'), pilot.indexOf('  /** Sends the words to the camera view'));
  assert.match(bye, /this\.mic\(false\)/); assert.match(bye, /wave: true/); assert.doesNotMatch(bye, /this\.run\(|helper\.call|agent\./);
  assert.match(read('src', 'ui', 'bar.ts'), /s\.mode === 'reply' \? \(s\.wave \? 'wave'/);
});
test('"I\'m offline" goes to the model on this computer, and the bar says so', () => {
  assert.match(pilot, /if \(useLocal\(Date\.now\(\) - this\.saidOffline < 20_000, s\.provider, spare\)\) return \{ provider: 'local', model: spare! \};/);
  assert.match(pilot, /this\.set\(\{ status: 'No internet, using this computer' \}\)/);
});
test('a video in a named browser opens in that browser and in no other', () => {
  const start = pilot.slice(pilot.indexOf('  private async start(words: string'), pilot.indexOf('  // Watch me once'));
  // Read before the quick ways, which know nothing of the one-breath sentence.
  assert.ok(start.indexOf('tubeIn(words)') > 0 && start.indexOf('tubeIn(words)') < start.indexOf('let quick = seen ? null : this.quick(words)'));
  assert.match(start, /await this\.playNamed\(words, tube\.clip, via\)/); assert.match(start, /if \(!via\) \{ this\.clear\(\); return this\.tell\(`\*\*I can’t find/);
  const play = pilot.slice(pilot.indexOf('  private async playNamed('), pilot.indexOf('  private async findMoment('));
  // With a browser named, the page is opened through openIn and never through the default browser.
  assert.match(play, /if \(via\) \{\s*this\.set\(\{ status: `Opening \$\{via\}`\.slice\(0, 48\) \}\); if \(!await this\.openIn\(via, url\)\) return false;/);
  assert.match(play, /sameApp\(shot\.app, via\) && showsSearch\(shot\.window, what\)/);
});
test('a kind of music is played without asking where, and only read once a browser sentence is not meant', () => {
  const start = pilot.slice(pilot.indexOf('  private async start(words: string'), pilot.indexOf('  // Watch me once'));
  assert.match(start, /const tune = seen \|\| tube \|\| findRoute\(this\.store\.settings\.routes, words\) \? null : tuneAsk\(words\);/);
  const play = pilot.slice(pilot.indexOf('  private async playTune('), pilot.indexOf('  private async findMoment('));
  assert.doesNotMatch(play, /wonder\(|approve\(/); assert.match(play, /osa\(playlistScript\(t\.lists\)/); assert.match(play, /isBlockedApp\('Music', s\.blockedApps\)/);
});
test('writing from notes reads them first, writes nothing without them, and never types the word that says there was nothing', () => {
  const write = pilot.slice(pilot.indexOf('  private async writeNow('), pilot.indexOf('  private async readNotes('));
  const at = (s: string) => { const i = write.indexOf(s); assert.ok(i >= 0, s); return i; };
  // The notes are read before the app to write in is opened, and no notes ends it with an honest answer.
  assert.ok(at('notes = await this.readNotes(src)') < at('await this.openNamed(inApp.app)')); assert.match(write, /if \(!notes\) \{ this\.tell\(/);
  assert.match(write, /system: notes \? notesPrompt\(kind!, s\.instructions\) : writerPrompt/); assert.match(write, /notes && \(wroteNothing\(text\) \|\| !over && text\.trim\(\)\.length < 12\) \? ''/);
  assert.match(write, /notInNotes\(put, notes\.text, ask\)/);
  const reads = pilot.slice(pilot.indexOf('  private async readNotes('), pilot.indexOf('  private async playTop('));
  // Only apps for writing are read, never one the person blocked, and a file only when they said which.
  assert.match(reads, /!keepsNotes\(w\.app\) \|\| off\(w\.app\)/); assert.match(reads, /if \(!src\.hint\) return null;/); assert.match(reads, /'read_text', \{ pid: w\.pid, max: 24_000 \}/);
  for (const helper of [read('native', 'mac', 'main.swift'), read('native', 'win', 'AskuHelper.cs')]) assert.match(helper, /case "read_text":/);
});
