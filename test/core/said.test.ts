import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { Agent, type Computer, type Person } from '../../src/core/agent.ts';
import { cardAnswer } from '../../src/core/safety.ts';
import type { Approval, Provider, Reply, ScreenElement, Snapshot } from '../../src/core/types.ts';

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

// ---- Sending

test('a mail with a file has one way out, and it leads past the card', () => {
  const core = read('src', 'core', 'mailing.ts'), plan = read('src', 'main', 'plans.ts'), flow = core.slice(core.indexOf('export async function mailFile('));
  // One press on Send in the whole file, after the card, and a no or a stop returns before it.
  assert.equal([...core.matchAll(/compose\.send\(/g)].length, 3); assert.equal([...flow.matchAll(/await d\.press\(button\)/g)].length, 1); assert.equal([...core.matchAll(/'Pressed Send'/g)].length, 1);
  const card = flow.indexOf('await d.approve('), no = flow.indexOf('if (!yes || d.stopped()) return end('), press = flow.indexOf('await d.press(button)');
  assert.ok(card > 0 && card < no && no < press); assert.doesNotMatch(core, /key\('(?:cmd|ctrl)\+(?:enter|return)'/); assert.doesNotMatch(core, /\bsend m\b|\bsend theMessage\b/);
  // In the app the card is the bar's own card. The two-second way for simple messages is never used for a mail with a file.
  const mailing = plan.slice(plan.indexOf('async function mailing('));
  assert.match(mailing, /approve: \(card\) => host\.approve\(card\)/); assert.doesNotMatch(mailing, /maySend/); assert.doesNotMatch(plan.slice(plan.indexOf('async function fileToMail('), plan.indexOf('async function mailing(')), /approve|press|'key'|'type'/);
  assert.match(pilot, /approve: \(approval\) => new Promise<boolean>\(\(done\) => \{[^\n]*this\.settleApproval = \(r\) => \{ this\.settleApproval = null; done\(r\.yes\); \};[^\n]*mode: 'approve', approval \}\); \}\),/);
});
test('through the model too: "Looks good. Send it." sends once the card is up, and a doubt does not', async () => {
  for (const [words, sends] of [['Looks good. Send it.', true], ['Looks good, but send it tomorrow', false], ['Hmm, I am not sure. Send it?', false], ['yes', true], ['no', false]] as const) {
    const did: string[] = [], cards: Approval[] = [];
    const el = (id: number, role: string, name: string): ScreenElement => ({ id, role, name, value: '', rect: [id * 10, 100, 40, 20], focused: false, enabled: true });
    const computer = { look: async () => ({ app: 'Brave Browser', pid: 1, window: 'Compose Mail - Gmail', display: [0, 0, 1000, 500], elements: [el(1, 'button', 'Send'), el(2, 'textarea', 'Message Body')] }) as Snapshot, at: async () => ({ role: 'button', name: '', secure: false }), point: async () => {}, click: async (c: { element?: number }) => { did.push(`click ${c.element}`); }, drag: async () => {}, scroll: async () => {}, type: async () => {}, key: async () => {}, openApp: async (n: string) => n, openUrl: async () => {} } as Computer;
    // The person answers the card with these words, the way the main process reads them.
    const person: Person = { status: () => {}, saying: () => {}, approve: async (a) => { cards.push(a); did.push('card'); return { yes: cardAnswer(words, a) === true, words }; }, ask: async () => '', draw: () => {}, remember: () => {}, keepGoing: async () => false };
    const replies: Partial<Reply>[] = [{ calls: [{ id: 'c', name: 'act', args: { say: 'Sending', steps: [{ do: 'click', id: 1 }] } }] }];
    const model: Provider = { complete: async () => ({ text: '', calls: [], usage: { input: 1, output: 1, cached: 0 }, ...(replies.shift() ?? { text: 'Done.' }) }) };
    await new Agent(computer, person).run('email it to Jane', model, 'gpt-6.1-terra', 'system', { askFor: { send: true, delete: true, pay: true, system: true, install: true }, blockedApps: [], pauseAfter: 50 });
    assert.equal(cards.length, 1, words); assert.equal(cards[0]!.guard, 'send'); assert.deepEqual(did, sends ? ['card', 'click 1'] : ['card'], words);
  }
});
test('the wave ends with the goodbye, and only one window goes beside the one that was put on a side', () => {
  assert.match(read('src', 'core', 'state.ts'), /notes: 0, wave: false,\n\};/);
  const beside = pilot.slice(pilot.indexOf('  private async beside('), pilot.indexOf('  private async inFront('));
  assert.match(beside, /if \(!free\) return;\n\s+this\.sided = null;/); assert.match(beside, /Date\.now\(\) - this\.sided\.at > 600_000/);
});
