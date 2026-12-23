import type { ProviderId } from './models.ts';
import type { Approval, Guard, LogEntry, LogStep, Route } from './types.ts';

/** What the person has chosen. Kept in one readable JSON file; API keys live elsewhere, encrypted. */
export interface Settings {
  ready: boolean;
  provider: ProviderId; model: string; customBase: string;
  shortcut: string; position: 'left' | 'center' | 'right'; speed: 'deliberate' | 'balanced' | 'fast';
  keepTyping: boolean; openAtLogin: boolean;
  color: string; surface: 'glass' | 'white' | 'dark'; theme: 'system' | 'light' | 'dark';
  language: string;
  /** The microphone was left on, so it comes back on with the bar. */
  listen: boolean;
  askFor: Record<Guard, boolean>; blockedApps: string[];
  instructions: string; memory: string[]; routes: Route[];
}

export const defaults: Settings = {
  ready: false, provider: 'openai', model: 'gpt-6.1-terra', customBase: '',
  shortcut: '', position: 'center', speed: 'balanced', keepTyping: true, openAtLogin: false,
  color: '#fb9d4a', surface: 'glass', theme: 'system', language: 'en-US', listen: false,
  askFor: { send: true, delete: true, pay: true, system: true, install: true }, blockedApps: [],
  instructions: '', memory: [], routes: [],
};

/** Takes only what is known and well formed, so an edited or older file can never break the app. */
export function readSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>, s: Settings = structuredClone(defaults);
  const pick = <K extends keyof Settings>(k: K, options: readonly Settings[K][]) => { if (options.includes(r[k])) s[k] = r[k]; };
  for (const k of ['ready', 'keepTyping', 'openAtLogin', 'listen'] as const) if (typeof r[k] === 'boolean') s[k] = r[k];
  for (const k of ['model', 'customBase', 'shortcut', 'language', 'instructions'] as const) if (typeof r[k] === 'string') s[k] = r[k].slice(0, 4000);
  pick('provider', ['openai', 'anthropic', 'google', 'xai', 'openrouter', 'local', 'custom']);
  pick('position', ['left', 'center', 'right']); pick('speed', ['deliberate', 'balanced', 'fast']);
  pick('surface', ['glass', 'white', 'dark']); pick('theme', ['system', 'light', 'dark']);
  if (/^#[0-9a-f]{6}$/i.test(r.color ?? '')) s.color = r.color;
  for (const g of Object.keys(s.askFor) as Guard[]) if (typeof r.askFor?.[g] === 'boolean') s.askFor[g] = r.askFor[g];
  s.askFor.pay = true;   // paying always asks
  const words = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x.trim()).map((x) => x.slice(0, 200)).slice(-max) : []);
  s.blockedApps = words(r.blockedApps, 60); s.memory = words(r.memory, 60);
  if (Array.isArray(r.routes)) s.routes = r.routes.filter((x) => typeof x?.id === 'string' && typeof x.name === 'string' && typeof x.task === 'string').slice(-60).map((x) => ({ id: x.id, name: x.name.slice(0, 60), task: x.task.slice(0, 4000), hints: words(x.hints, 30) }));
  return s;
}

/** "morning tabs", "start morning tabs" and "Run my morning tabs." all find the route called Morning tabs. */
export function findRoute(routes: Route[], words: string): Route | undefined {
  const plain = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim(), said = plain(words);
  const short = said.replace(/^(please )?(run|start|do|fly|open|launch|repeat) (my |the )?/, '');
  return routes.find((r) => [said, short, short.replace(/ route$/, '')].includes(plain(r.name)));
}

export type BarMode = 'rest' | 'type' | 'work' | 'approve' | 'ask' | 'paused' | 'more' | 'reply' | 'problem';

/** Everything the bar draws. The main process owns it; the window only shows it. */
export interface BarState {
  mode: BarMode; listening: boolean; heard: string; status: string;
  approval: Approval | null; question: string; choices: string[];
  reply: string; steps: LogStep[]; ms: number; cost: number | null; canSave: boolean;
  problem: { title: string; text: string; page: string } | null;
}
export const restingBar: BarState = {
  mode: 'rest', listening: false, heard: '', status: '', approval: null, question: '', choices: [], reply: '', steps: [], ms: 0, cost: null, canSave: false, problem: null,
};

export interface HomeInfo {
  platform: 'mac' | 'win'; version: string; settings: Settings; shortcut: string; memoryGB: number; chip: string; hasKey: Record<string, boolean>; log: LogEntry[];
}
