// Stands in for the app behind the pages, with an invented person's settings, so no real data can end up in a picture.
const { contextBridge, ipcRenderer } = require('electron');
const now = Date.now(), days = [1, 2, 3, 4, 5];
const settings = {
  ready: true, provider: 'anthropic', model: 'claude-haiku-5-5', customBase: '', short: 'key', opens: 'listen', shortcut: '', position: 'center', speed: 'balanced', keepTyping: true, openAtLogin: true,
  color: '#fb9d4a', surface: 'glass', theme: 'system', language: 'en-US', listen: true, learn: true, keysFirst: true, askFor: { send: true, delete: true, pay: true, system: true, install: true }, blockedApps: ['Bank'],
  instructions: 'Keep answers short. Put new files on the desktop.', ownModels: [], words: [{ heard: 'Lucia O', means: 'Lucia Ortega' }], memory: ['Their name is Ana', 'They prefer short emails', 'Their favorite music is jazz'],
  routes: [{ id: 'r', name: 'Morning tabs', task: 'Open my email, calendar and the news', hints: [] }],
  watches: [{ id: 'w', what: 'this video', kind: 'number', goal: 100000, compare: 'atLeast', of: 'views', said: '100K views', until: 'it reaches 100K views', day: false, again: false, everyMinutes: 2, stopAt: new Date().setHours(23, 30, 0, 0), url: 'https://example.com/song', title: 'Evening ragas, live in Pune', value: '98,543', checked: now, next: now, fails: 0 },
    { id: 'x', what: 'Check for new mail from Ravi', kind: 'task', goal: null, compare: 'atLeast', of: '', said: '', until: '', day: false, again: false, everyMinutes: 10, stopAt: new Date().setHours(23, 0, 0, 0), url: '', title: '', value: 'No new mail from Ravi.', checked: now, next: now, fails: 0 }],
  automations: [{ id: 'a', task: 'Open my email and calendar', time: '09:00', days, on: true, last: now, reminder: false }, { id: 'b', task: 'Play a jazz playlist', time: '17:30', days: [5], on: true, last: now, reminder: false }, { id: 'c', task: 'Remind me to stretch', time: '15:00', days, on: false, last: now, reminder: true }],
};
const entry = (id, ago, task, reply, model, ms, cost) => ({ id, at: now - ago * 60000, task, outcome: 'done', reply, steps: [], ms, model, input: 0, output: 0, cost });
const log = [entry('1', 4, 'Open Brave and search for jazz concerts', 'Searching for jazz concerts.', 'no model needed', 110, 0), entry('2', 12, 'Open YouTube', 'Opened YouTube.', 'no model needed', 40, 0)];
const answers = {
  'home:info': { platform: 'mac', version: '1.0.0', settings, shortcut: 'Control+Space', memoryGB: 16, chip: 'Apple M1 Pro', hasKey: { anthropic: true }, log },
  permissions: { screen: 'granted', control: 'granted', speech: 'granted' }, 'local:state': { able: true, have: ['qwen3-vl-4b'], best: 'qwen3-vl-4b' }, 'models:list': ['claude-haiku-5-5', 'claude-sonnet-5-6', 'claude-opus-5-6'],
};
contextBridge.exposeInMainWorld('pilot', { call: async (n) => ({ ok: n in answers ? answers[n] : settings }), send() {}, on: (n, f) => ipcRenderer.on(n, (_e, ...a) => f(...a)) });
