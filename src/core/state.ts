import { keepWords, type Word } from './words.ts';
import { readAutomations, type Automation } from './automation.ts';
import { readWatches, type Watching } from './watch.ts';
import { readOwnModels, type LocalModel, type ProviderId } from './models.ts';
import { cleanDetails, noDetails, type Details } from './personal.ts';
import { readShown } from './teach.ts';
import { readTriggers, type Trigger } from './triggers.ts';
import { cleanName } from './name.ts';
import { readHomeCommands, type HomeCommand } from './smarthome.ts';
import type { Approval, Guard, LogEntry, LogStep, Route } from './types.ts';

/** Asku listens and answers in English, the way it is spoken where the person lives. */
export const languages: [code: string, name: string][] = [['auto', 'Automatic, any accent'], ['en-US', 'United States'], ['en-IN', 'India'], ['en-GB', 'United Kingdom'], ['en-AU', 'Australia'], ['en-BD', 'Bangladesh'], ['en-CA', 'Canada'], ['en-GH', 'Ghana'], ['en-HK', 'Hong Kong'], ['en-ID', 'Indonesia'], ['en-IE', 'Ireland'], ['en-JM', 'Jamaica'], ['en-KE', 'Kenya'], ['en-MY', 'Malaysia'], ['en-NP', 'Nepal'], ['en-NZ', 'New Zealand'], ['en-NG', 'Nigeria'], ['en-PK', 'Pakistan'], ['en-PH', 'Philippines'], ['en-SA', 'Saudi Arabia'], ['en-SG', 'Singapore'], ['en-ZA', 'South Africa'], ['en-LK', 'Sri Lanka'], ['en-AE', 'United Arab Emirates']];
/** Countries the computer's own recognizer has no English for, and the nearest one it has. Whisper needs none: it hears every accent the same way. */
const nearest: Record<string, string> = { BD: 'IN', NP: 'IN', PK: 'IN', LK: 'IN', HK: 'SG', MY: 'SG', GH: 'GB', KE: 'GB', NG: 'GB', JM: 'GB' };
/** The country this computer is set to, filled in when the app starts. */
export const here = { country: '' };
/** The English to listen for: what they chose, or with "Automatic" the one of the country this computer is set to. */
export function englishOf(language: string, country = here.country): string {
  const c = (language === 'auto' ? country : language.slice(3)).toUpperCase(), n = nearest[c] ?? c;
  return n !== '' && languages.some(([x]) => x === `en-${n}`) ? `en-${n}` : 'en-US';
}

/** What the person has chosen. Kept in one readable JSON file; API keys live elsewhere, encrypted. */
export interface Settings {
  ready: boolean;
  provider: ProviderId; model: string; customBase: string;
  /** With a key and a model on this computer: who does short tasks. Longer ones always go to the key. */
  short: 'key' | 'local';
  /** What the shortcut opens Asku for. */
  opens: 'listen' | 'type';
  shortcut: string; position: 'left' | 'center' | 'right'; speed: 'deliberate' | 'balanced' | 'fast';
  keepTyping: boolean; openAtLogin: boolean;
  color: string; surface: 'glass' | 'white' | 'dark'; theme: 'system' | 'light' | 'dark';
  language: string;
  /** What the person calls him instead of Asku. Empty for Asku alone: src/core/name.ts */
  name: string;
  /** The microphone was left on, so it comes back on with the bar. */
  listen: boolean;
  /** Asku may notice habits in the logbook and use them. */
  learn: boolean;
  /** Asku gets his shortcut even when another app uses the same keys (macOS). */
  keysFirst: boolean;
  /** Option or Alt with Space closes the app completely. */
  quitKeys: boolean;
  /** Two short sounds: when Asku starts listening and when he stops. */
  sounds: boolean;
  /** Short messages in the person's own words go out by themselves, two seconds after they are shown. */
  autoSend: boolean;
  /** Auto mode: nothing is asked but paying and deleting. What sends shows for two seconds first. */
  auto: boolean;
  /** A reminder also goes into Apple Reminders, or into Microsoft To Do or the calendar on Windows. */
  alsoRemind: boolean;
  /** What is said for a device at home, and what it runs: src/core/smarthome.ts */
  homeCommands: HomeCommand[];
  askFor: Record<Guard, boolean>; blockedApps: string[];
  /** For forms. Typed by Asku himself and never part of what a model is told. */ details: Details;
  instructions: string; memory: string[]; /** Names, and what was misheard: src/core/words.ts */ words: Word[]; /** Open models they added themselves. */ ownModels: LocalModel[]; routes: Route[]; automations: Automation[]; /** What he goes back to until it is so. */ watches: Watching[];
  /** A sound and the task it starts: src/core/triggers.ts */ triggers: Trigger[]; /** The first-time sentences about notes and about sound triggers were shown. */ notesTold: boolean; triggersTold: boolean;
}

export const defaults: Settings = {
  ready: false, provider: 'openai', model: 'gpt-6.1-terra', customBase: '', short: 'key', opens: 'listen',
  shortcut: '', position: 'center', speed: 'balanced', keepTyping: true, openAtLogin: false,
  color: '#fb9d4a', surface: 'glass', theme: 'system', language: 'auto', name: '', listen: false, learn: true, keysFirst: true, quitKeys: true, sounds: true, autoSend: false, auto: false, alsoRemind: true, homeCommands: [],
  askFor: { send: true, delete: true, pay: true, system: true, install: true }, blockedApps: [],
  details: noDetails, instructions: '', memory: [], words: [], ownModels: [], routes: [], automations: [], watches: [], triggers: [], notesTold: false, triggersTold: false,
};

/** Takes only what is known and well formed, so an edited or older file can never break the app. */
export function readSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>, s: Settings = structuredClone(defaults);
  const pick = <K extends keyof Settings>(k: K, options: readonly Settings[K][]) => { if (options.includes(r[k])) s[k] = r[k]; };
  for (const k of ['ready', 'keepTyping', 'openAtLogin', 'listen', 'learn', 'keysFirst', 'quitKeys', 'sounds', 'autoSend', 'auto', 'notesTold', 'triggersTold', 'alsoRemind'] as const) if (typeof r[k] === 'boolean') s[k] = r[k];
  for (const k of ['model', 'customBase', 'shortcut', 'language', 'instructions'] as const) if (typeof r[k] === 'string') s[k] = r[k].slice(0, 4000);
  pick('short', ['key', 'local']); pick('opens', ['listen', 'type']); pick('provider', ['openai', 'anthropic', 'google', 'xai', 'openrouter', 'local', 'custom']);
  pick('position', ['left', 'center', 'right']); pick('speed', ['deliberate', 'balanced', 'fast']);
  pick('surface', ['glass', 'white', 'dark']); pick('theme', ['system', 'light', 'dark']);
  if (/^#[0-9a-f]{6}$/i.test(r.color ?? '')) s.color = r.color;
  for (const g of Object.keys(s.askFor) as Guard[]) if (typeof r.askFor?.[g] === 'boolean') s.askFor[g] = r.askFor[g];
  if (!languages.some(([c]) => c === s.language)) s.language = 'auto';
  s.askFor.pay = true;   // paying always asks
  const words = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x.trim()).map((x) => x.slice(0, 200)).slice(-max) : []);
  s.blockedApps = words(r.blockedApps, 60); s.memory = words(r.memory, 60); s.ownModels = readOwnModels(r.ownModels); s.words = keepWords([], (Array.isArray(r.words) ? r.words : []).filter((w: any) => typeof w?.heard === 'string' && typeof w?.means === 'string'));
  s.details = cleanDetails(r.details); s.name = cleanName(r.name);
  s.automations = readAutomations(r.automations); s.watches = readWatches(r.watches); s.triggers = readTriggers(r.triggers); s.homeCommands = readHomeCommands(r.homeCommands);
  if (Array.isArray(r.routes)) s.routes = r.routes.filter((x) => typeof x?.id === 'string' && typeof x.name === 'string' && typeof x.task === 'string').slice(-60).map((x) => { const shown = readShown(x.shown); return { id: x.id, name: x.name.slice(0, 60), task: x.task.slice(0, 4000), hints: words(x.hints, shown.length ? 60 : 30), ...(shown.length ? { shown } : {}) }; });
  return s;
}

/** "morning tabs", "start morning tabs" and "Run my morning tabs." all find the route called Morning tabs. */
export function findRoute(routes: Route[], words: string): Route | undefined {
  const plain = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim(), said = plain(words);
  const short = said.replace(/^(please )?(run|start|do|fly|open|launch|repeat) (my |the )?/, '');
  return routes.find((r) => [said, short, short.replace(/ route$/, '')].includes(plain(r.name)));
}

/** Work that a small model should not be trusted with when there is a stronger one. */
export function isHeavy(task: string): boolean {
  return task.trim().split(/\s+/).length > 12 || /\b(design|create|draw|animate|edit|compose|draft|write|reply|summari[sz]e|translate|compare|research|plan|organi[sz]e|sort|clean up|fill|book|schedule|analy[sz]e|build|code|fix|photoshop|illustrator|premiere|after effects|figma|canva|blender|excel|spreadsheet|sheet|presentation|slides|poster|logo|video|report|email)\b/i.test(task) || / (and then|then) /i.test(task);
}

export type BarMode = 'rest' | 'type' | 'work' | 'approve' | 'soon' | 'ask' | 'paused' | 'more' | 'reply' | 'problem';

/** Everything the bar draws. The main process owns it; the window only shows it. */
export interface BarState {
  mode: BarMode; listening: boolean; /** He is watching the person do a task, to keep it as a route. */ recording: boolean; heard: string; status: string;
  approval: Approval | null; question: string; choices: string[]; /** A scheduled task that starts by itself unless the person says no. */ soon: string; /** A simple message that goes out in two seconds. */ sending: { text: string; where: string } | null;
  reply: string; steps: LogStep[]; ms: number; cost: number | null; canSave: boolean;
  /** When he began taking notes of a call, or 0. Shown the whole time. */ notes: number;
  problem: { title: string; text: string; page: string } | null;
  /** He waves: a goodbye. */ wave?: boolean;
}
export const restingBar: BarState = {
  mode: 'rest', listening: false, recording: false, heard: '', status: '', approval: null, question: '', choices: [], soon: '', sending: null, reply: '', steps: [], ms: 0, cost: null, canSave: false, problem: null, notes: 0, wave: false,
};

export interface HomeInfo {
  platform: 'mac' | 'win'; version: string; settings: Settings; shortcut: string; memoryGB: number; chip: string; hasKey: Record<string, boolean>; log: LogEntry[]; usage?: import('./usage.ts').Usage;
}
