import { localModels, providers, sizeOf, suggestions, type ProviderId } from '../core/models.ts';
import type { HomeInfo, Settings } from '../core/state.ts';
import type { Guard } from '../core/types.ts';
import { introPage, playIntro } from './intro.ts';
import { $, I, applyLook, asku, colors, esc, keyCaps, knot, lockup, money, pilot, seconds, tint, type Look } from './shared.ts';

/** First steps and settings, in one window. */
let info: HomeInfo, page = '', timers: number[] = [];
let source: 'key' | 'local' = 'key', choice: { provider: ProviderId; model: string } | null = null, permissions: Record<string, string> = {}, all: string[] | null = null;
let local: { able: boolean; have: string[]; best: string } | null = null, pulling: { model: string; done: number; total: number } | null = null, openEntry = '';
const later = (ms: number, f: () => void) => { timers.push(window.setTimeout(f, ms)); };
const save = async (c: Partial<Settings>) => { const r = await pilot.call('settings:set', c); if (r.ok) info.settings = r.ok; };
const mac = () => info.platform === 'mac';

// Pieces

const li = (icon: string, title: string, small: string, end: string) => `<div class="li">${icon ? `<span class="ic">${icon}</span>` : ''}<div><b>${title}</b>${small ? `<small>${small}</small>` : ''}</div>${end}</div>`;
const sw = (key: string, on: boolean, label: string, locked = false) => `<button class="sw" role="switch" aria-checked="${on}" aria-label="${esc(label)}" data-switch="${key}" ${locked ? 'disabled title="Always on"' : ''}></button>`;
const seg = (key: string, options: [string, string][], now: string) => `<div class="seg" role="group">${options.map(([v, t]) => `<button data-set="${key}" data-value="${v}" aria-pressed="${v === now}">${t}</button>`).join('')}</div>`;
const to = (p: string, t: string, main = false) => `<button class="b ${main ? 'p' : ''}" data-to="${p}">${t}</button>`;
const store = () => (mac() ? 'your Mac’s keychain' : 'Windows’ own key store');
const chosen = () => choice ?? { provider: info.settings.provider, model: info.settings.model };
const have = (id: string) => local?.have.includes(id) ?? false, gb = (n: number) => `${(n / 1e9).toFixed(1)} GB`;

function onlineList(): string {
  const c = chosen();
  return suggestions.map((s) => `<button class="md" data-provider="${s.provider}" data-model="${esc(s.model)}" aria-pressed="${c.provider === s.provider && c.model === s.model}"><span><b>${esc(s.name)}</b><small>${providers[s.provider].name}. ${esc(s.note)}</small></span>${s.best ? '<em class="tag">Recommended</em>' : ''}</button>`).join('');
}
/** Open models this computer can hold, each with its own download. */
function localList(): string {
  if (!local) return `<div class="wait">${knot(34, 'loop')}</div>`;
  if (!local.able) return '<p class="fine">Models on this computer need a Mac with Apple silicon or a 64-bit Windows PC.</p>';
  const c = chosen();
  return `<p class="fine">Open source, free and private. Your computer: ${esc(info.chip)}, ${info.memoryGB} GB of memory.</p>${[...localModels].sort((a, b) => Number(b.id === local!.best) - Number(a.id === local!.best)).map((m) => {
    const here = have(m.id), on = c.provider === 'local' && c.model === m.id && here, fits = m.memory <= info.memoryGB + 0.5, busy = pulling?.model === m.id, k = busy && pulling!.total ? pulling!.done / pulling!.total : 0;
    const end = busy ? '<button class="b" data-act="nopull">Pause</button>' : here ? `${on ? '<span class="ok">In use</span>' : `<button class="b p" data-uselocal="${m.id}">Use</button>`}<button class="b" data-drop="${m.id}">Remove</button>` : fits ? `<button class="b ${m.id === local!.best ? 'p' : ''}" data-get="${m.id}" ${pulling ? 'disabled' : ''}>Download</button>` : '';
    return `<div class="lm ${fits ? '' : 'off'}"><div><b>${esc(m.name)}</b>${m.id === local!.best ? ' <em class="tag">Best for this computer</em>' : ''}<small>${gb(sizeOf(m))}. ${esc(m.note)}. ${fits ? '' : `Needs ${m.memory} GB of memory. `}<button class="link" data-link="${m.page}">About it</button></small>${busy ? `<div class="bar"><i style="width:${(k * 100).toFixed(1)}%"></i></div><small>${pulling!.total ? (k >= 1 ? 'Checking the file' : `${gb(pulling!.done)} of ${gb(pulling!.total)}`) : 'Starting'}</small>` : ''}</div>${end}</div>`;
  }).join('')}<p class="fine bad" id="localnote"></p>`;
}
function keyField(): string {
  const p = providers[chosen().provider];
  if (!p.needsKey) return '';
  return `<div class="field"><input id="key" type="password" autocomplete="off" spellcheck="false" placeholder="${info.hasKey[p.id] ? `${p.name} key saved. Paste a new one to replace it` : `Paste your ${p.name} API key`}" aria-label="API key"><button class="b" data-act="key">${info.hasKey[p.id] ? 'Replace' : 'Check and save'}</button></div><p class="fine" id="keynote">Saved in ${store()}. It goes only to ${p.name}. <button class="link" data-link="${p.keyPage}">Get a key</button></p>`;
}
const usable = () => { const c = chosen(), p = providers[c.provider]; return p.needsKey ? !!info.hasKey[p.id] : c.provider !== 'local' || have(c.model); };

// First steps

const steps: Record<string, () => string> = {
  open: () => `<div class="splash"><div class="stack"><div class="lime">${lockup(58, 'draw')}</div><div class="ink">${lockup(58)}</div></div><p>Asku Pilot</p></div>`,
  intro: introPage,
  welcome: () => `<div class="setup"><div class="hero full">${asku('wave')}</div><h2>Say it, and Asku does it on your computer</h2><p>Asku clicks, types and scrolls in the apps you already use. You can watch every step and stop it at any time.</p><div class="row mid">${to('access', 'Set up Asku Pilot', true)}</div><div class="by">by ${lockup(20)}</div><p class="fine">Free and open source</p></div>`,
  access: () => {
    const end = (k: string) => (permissions[k] === 'granted' ? '<span class="ok">Allowed</span>' : `<button class="b ${k === 'speech' ? '' : 'p'}" data-ask="${k}">Allow</button>`), ready = permissions.screen === 'granted' && permissions.control === 'granted';
    return `<div class="setup"><div class="hero">${asku('idle')}</div><h2>Let Asku see and use your screen</h2><p>${mac() ? 'Turn on Asku Pilot in System Settings when it opens. After allowing the screen, your Mac may ask to reopen the app.' : 'Windows lets Asku use the screen without a separate permission.'}</p><div class="list">${li(I.screen, 'See the screen', 'To find the right buttons and read what is there', end('screen'))}${li(I.hand, 'Click and type', mac() ? 'Listed as Accessibility in System Settings' : 'In the apps you use', end('control'))}${li(I.mic, 'Hear you', 'Optional. Only after you turn on the microphone', end('speech'))}</div><div class="row end">${to('model', ready ? 'Continue' : 'Later', ready)}</div></div>`;
  },
  model: () => `<div class="setup top"><h2>What should Asku think with?</h2><div class="pick"><button data-source="key" aria-pressed="${source === 'key'}"><b>Your API key</b><small>Fastest. The provider bills you directly</small></button><button data-source="local" aria-pressed="${source === 'local'}"><b>This computer</b><small>A free, open model. Works offline</small></button></div><div class="list">${source === 'local' ? localList() : onlineList()}</div>${source === 'local' ? '' : keyField()}<div class="row end">${usable() ? '<button class="b p" data-act="finish">Start using Asku</button>' : '<button class="b" data-act="finish">Skip for now</button>'}</div></div>`,
};

// Settings

const guardTexts: [Guard, string][] = [['send', 'Sending a message or post'], ['delete', 'Deleting anything'], ['pay', 'Buying or paying'], ['system', 'Changing system settings'], ['install', 'Installing apps']];
const languages: [string, string][] = [['en-US', 'English (US)'], ['en-IN', 'English (India)'], ['en-GB', 'English (UK)'], ['hi-IN', 'हिन्दी'], ['te-IN', 'తెలుగు'], ['ta-IN', 'தமிழ்'], ['es-US', 'Español'], ['fr-FR', 'Français'], ['de-DE', 'Deutsch'], ['pt-BR', 'Português'], ['ja-JP', '日本語'], ['zh-CN', '中文']];
const when = (t: number) => { const d = new Date(t), same = d.toDateString() === new Date().toDateString(); return `${same ? 'Today' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`; };

const pages: Record<string, () => string> = {
  General: () => { const s = info.settings; return `<h2>General</h2><div class="list">${li('', 'Open Asku Pilot', 'Press it again to hide him. Click the keys to change them', `<button class="keys" data-act="shortcut">${info.shortcut ? keyCaps(info.shortcut, mac()) : 'Choose keys'}</button>`)}${li('', 'Where Asku sits', 'Or drag him to either top corner', seg('position', [['left', 'Left'], ['center', 'Center'], ['right', 'Right']], s.position))}${li('', 'Pointer speed', 'Deliberate is easier to follow, Fast finishes sooner', seg('speed', [['deliberate', 'Deliberate'], ['balanced', 'Balanced'], ['fast', 'Fast']], s.speed))}${li('', 'Keep typing in the bar', 'Your cursor stays in the bar while Asku works', sw('keepTyping', s.keepTyping, 'Keep typing in the bar'))}${li('', 'Open at login', 'Asku waits in the background', sw('openAtLogin', s.openAtLogin, 'Open at login'))}</div><h3>Permissions</h3><div class="list flat">${(['screen', 'control'] as const).map((k) => li('', k === 'screen' ? 'See the screen' : 'Click and type', '', permissions[k] === 'granted' ? '<span class="ok">Allowed</span>' : `<button class="b" data-ask="${k}">Allow</button>`)).join('')}</div>`; },
  Look: () => { const s = info.settings; return `<h2>Look</h2><p>Make Asku yours. His color shows on screen and on the app icon.</p><div class="stage">${asku('idle')}</div><h3>Asku’s color</h3><div class="dots">${colors.map(([n, c]) => `<button class="dot" data-color="${c}" aria-pressed="${c === s.color.toLowerCase()}" aria-label="${n}" title="${n}" style="--c:${c}"></button>`).join('')}<label class="own" title="Any color"><input id="own" type="color" value="${s.color}" aria-label="Pick any color"></label></div><div class="list">${li('', 'What his words sit on', 'Asku’s head and everything he writes under it', seg('surface', [['glass', 'Glass'], ['white', 'White'], ['dark', 'Dark']], s.surface))}${li('', 'Light or dark', 'For glass and for this window', seg('theme', [['system', 'Match my computer'], ['light', 'Light'], ['dark', 'Dark']], s.theme))}</div>`; },
  Model: () => {
    const s = info.settings, c = chosen(), known = suggestions.some((x) => x.model === s.model) || s.provider === 'local';
    return `<h2>Model</h2><p>Asku thinks with the model you choose. Switch any time.</p>${known ? '' : `<div class="tell"><b>In use: ${esc(s.model || 'none')}</b><p>${esc(providers[s.provider].name)}</p></div>`}<h3>Online, with your API key</h3>${onlineList()}${keyField()}<h3>On this computer, no internet needed</h3>${localList()}<h3>Something else</h3><div class="list flat">${li('', 'Every model', `From ${esc(providers[c.provider].name)}`, `<button class="b" data-act="all">Show</button>`)}${all ? `<div class="field"><select id="any" aria-label="Every model"><option value="">Choose a model</option>${all.map((m) => `<option ${m === s.model ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></div>` : ''}${li('', 'OpenRouter', 'One key for models from many makers', `<button class="b" data-provider="openrouter" data-model="">Use</button>`)}${li('', 'Your own server', 'Any address that speaks the OpenAI format, such as Ollama, LM Studio or vLLM', `<button class="b" data-act="custom">${s.provider === 'custom' ? 'Change' : 'Add'}</button>`)}<div id="customform" ${s.provider === 'custom' ? '' : 'hidden'}><div class="field"><input id="base" value="${esc(s.customBase || providers.custom.base)}" aria-label="Server address"><input id="basekey" type="password" placeholder="Key, if it needs one" aria-label="Server key"><button class="b" data-act="connect">Connect</button></div><p class="fine" id="customnote"></p></div>${li('', 'Speed check', '<span id="speed">Times one real step with your model</span>', '<button class="b" data-act="speed">Run</button>')}</div>`;
  },
  Voice: () => `<h2>Voice</h2><p>Speak to Asku, and he answers in text on your screen.</p><div class="list">${li('', 'Microphone', 'Press it once on Asku and he keeps listening until you turn it off, also next time. A green ring shows he is listening', permissions.speech === 'granted' ? '<span class="ok">Allowed</span>' : '<button class="b" data-ask="speech">Allow</button>')}${li('', 'Switch between speaking and typing', 'While the bar is open', `<span>${keyCaps(mac() ? 'Command+D' : 'Control+D', mac())}</span>`)}${li('', 'Language you speak', mac() ? 'Turned into text on this Mac when the language allows it, otherwise by Apple' : 'Turned into text on this computer. Windows needs the language’s speech pack', `<select id="language" aria-label="Language">${languages.map(([v, t]) => `<option value="${v}" ${v === info.settings.language ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}</div>`,
  Safety: () => { const s = info.settings; return `<h2>Safety</h2><p>Asku stops and asks before these.</p><div class="list">${guardTexts.map(([g, t]) => li('', t, g === 'pay' ? 'Always on' : '', sw(`askFor.${g}`, s.askFor[g], t, g === 'pay'))).join('')}</div><h3>Apps Asku never touches</h3><p>He doesn’t look at them either. Password managers are always on this list.</p><div class="chips">${s.blockedApps.map((a, i) => `<button data-unblock="${i}" title="Remove">${esc(a)} ✕</button>`).join('')}</div><div class="field"><input id="block" maxlength="60" placeholder="App name, such as Photos" aria-label="App to keep out of"><button class="b" data-act="block">Add</button></div><h3>Always on</h3><p>Asku never types passwords or card numbers. Move your mouse and he lets go. Press Esc twice to stop him at any moment.</p>`; },
  Instructions: () => { const s = info.settings; return `<h2>Instructions and memory</h2><p>Tell Asku how you like things done.</p><textarea id="ci" maxlength="4000" aria-label="Your instructions" placeholder="Use Apple Mail for email. Save reports in Documents/Reports. Keep emails short.">${esc(s.instructions)}</textarea><h3>What Asku remembers</h3>${s.memory.length ? `<div class="list flat">${s.memory.map((m, i) => li('', esc(m), '', `<button class="b" data-forget="${i}">Forget</button>`)).join('')}</div><div class="row"><button class="b" data-act="forget">Forget everything</button></div>` : '<p>Nothing yet. When you tell him how you like something, he keeps it here, on this computer.</p>'}`; },
  Routes: () => { const s = info.settings; return `<h2>Routes</h2><p>Tasks you repeat. Say or type a route’s name to run it.</p>${s.routes.length ? `<div class="list">${s.routes.map((r) => li('', esc(r.name), esc(r.task.length > 90 ? `${r.task.slice(0, 90)}…` : r.task), `<button class="b p" data-route="${r.id}">Start</button><button class="b" data-unroute="${r.id}">Delete</button>`)).join('')}</div>` : `<div class="empty"><span class="small">${asku('idle')}</span><p>When a task goes well, choose “Save as a route” under Asku’s answer.</p></div>`}`; },
  Logbook: () => `<h2>Logbook</h2><p>Every task and every step, kept only on this computer. No pictures are saved.</p>${info.log.length ? `<div class="list">${info.log.map((e) => `<div class="entry"><button data-entry="${e.id}" aria-expanded="${openEntry === e.id}"><b>${esc(e.task.length > 80 ? `${e.task.slice(0, 80)}…` : e.task)}</b><small>${when(e.at)}. ${e.outcome === 'done' ? 'Done' : e.outcome === 'stopped' ? 'You stopped it' : 'Didn’t finish'}, ${e.steps.length} ${e.steps.length === 1 ? 'step' : 'steps'}, ${seconds(e.ms)}${money(e.cost) ? `, ${money(e.cost)}` : ''}</small></button>${openEntry === e.id ? `<div class="detail">${e.reply ? `<p>${esc(e.reply)}</p>` : ''}<ul>${e.steps.map((x) => `<li>${esc(x.text)}<span>${(x.ms / 1000).toFixed(1)} s</span></li>`).join('')}</ul><p class="fine">${esc(e.model)}, ${(e.input + e.output).toLocaleString()} tokens</p></div>` : ''}</div>`).join('')}</div><div class="row"><button class="b" data-act="clearlog">Clear logbook</button></div>` : `<div class="empty"><span class="small">${asku('wait')}</span><p>No flights yet.</p></div>`}`,
  About: () => `<h2>About</h2><div class="about">${lockup(40)}<p>Asku Pilot ${esc(info.version)}</p><p class="fine">Free and open source. The code is under the MIT license. The Asku character and the Rentuku name and logo belong to Rentuku Technologies LLC.</p><div class="row mid"><button class="b" data-link="https://github.com/venkatasaichadalavada/asku-pilot">Source code</button><button class="b" data-link="https://www.rentuku.com">rentuku.com</button><button class="b" data-to="intro">Play the intro</button></div></div>`,
};
const settingsPage = () => `<div class="set"><div class="side"><div class="who"><span class="icon">${asku('idle')}</span><span>Asku Pilot</span></div>${Object.keys(pages).map((k) => `<button data-to="${k}" aria-current="${k === page}">${k}</button>`).join('')}<div class="by">by ${lockup(18)}</div></div><div class="body">${pages[page]!()}</div></div>`;

function draw(): void {
  const body = document.querySelector('.body'), at = body?.scrollTop ?? 0, field = document.activeElement?.id;
  $('#root').innerHTML = steps[page]?.() ?? settingsPage();
  document.body.dataset.page = steps[page] ? 'steps' : 'settings';
  if (body) $('.body').scrollTop = at;
  if (field && field !== 'own') document.getElementById(field)?.focus();
}
async function go(p: string): Promise<void> {
  timers.forEach(clearTimeout); timers = [];
  const r = await pilot.call('home:info'); info = r.ok;
  if (p !== page) { all = null; choice = null; const b = document.querySelector('.body'); if (b) b.scrollTop = 0; }
  page = steps[p] || pages[p] ? p : 'General';
  if (page === 'model') source = info.settings.provider === 'local' ? 'local' : 'key';
  draw();
  if (page === 'open') later(3900, () => void go('intro'));
  if (page === 'intro') playIntro(() => void go(info.settings.ready ? 'About' : 'welcome'));
  if (['access', 'General', 'Voice'].includes(page)) void watchPermissions();
  if (['model', 'Model'].includes(page)) void checkLocal();
}
/** The person allows things in another window, so this page keeps looking while it is open. */
async function watchPermissions(): Promise<void> {
  const r = await pilot.call('permissions'); if (!['access', 'General', 'Voice'].includes(page)) return;
  if (r.ok && JSON.stringify(r.ok) !== JSON.stringify(permissions)) { permissions = r.ok; draw(); }
  later(1500, () => void watchPermissions());
}
async function checkLocal(): Promise<void> { const r = await pilot.call('local:state'); if (r.ok) local = r.ok; if (['model', 'Model'].includes(page) && document.activeElement?.tagName !== 'INPUT') draw(); }
const note = (id: string, text: string, bad = false) => { const n = document.getElementById(id); if (n) { n.textContent = text; n.classList.toggle('bad', bad); } };

async function choose(provider: ProviderId, model: string): Promise<void> {
  choice = { provider, model: model || (provider === info.settings.provider ? info.settings.model : '') }; all = null;
  if (usable() && choice.model) await save(choice);
  draw(); if (providers[provider].needsKey && !info.hasKey[provider]) $('#key')?.focus();
}
async function saveKey(b: HTMLButtonElement): Promise<void> {
  const key = $<HTMLInputElement>('#key').value.trim(), c = chosen(); if (!key) return $('#key').focus();
  b.innerHTML = knot(22, 'loop'); b.disabled = true;
  const r = await pilot.call('key:check', c.provider, key);
  if (r.error) { b.textContent = 'Check and save'; b.disabled = false; return note('keynote', r.error, true); }
  const kept = await pilot.call('key:set', c.provider, key); if (kept.error) return note('keynote', kept.error, true);
  info.hasKey = kept.ok;
  const models: string[] = r.ok.models;
  if (c.model && !models.includes(c.model)) { all = models; choice = { ...c, model: '' }; draw(); return note('keynote', `The key works, but this account doesn’t offer ${c.model}. Choose another model.`, true); }
  if (c.model) await save(c); else all = models;
  draw(); note('keynote', 'The key works and is saved.');
}
/** The icon in the Dock wears the same color as Asku. */
async function paintIcon(hex: string): Promise<void> {
  const load = (n: string) => new Promise<HTMLImageElement>((done, no) => { const i = new Image(); i.onload = () => done(i); i.onerror = no; i.src = n; });
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!, t = tint(hex);
  const [coat, ...rest] = await Promise.all(['head_rest_coat', 'head_rest', 'head_rest_cap', 'head_rest_mouth_smile', 'head_rest_eyes_open'].map((n) => load(`asku/${n}.webp`)));
  const k = document.createElement('canvas'); k.width = k.height = 512; const q = k.getContext('2d')!; q.drawImage(coat!, 0, 0, 512, 512);
  if (hex.toLowerCase() !== colors[0]![1]) { const px = q.getImageData(0, 0, 512, 512), a = px.data; for (let i = 0; i < a.length; i += 4) { const l = 0.299 * a[i]! + 0.587 * a[i + 1]! + 0.114 * a[i + 2]!; a[i] = l * t[0]; a[i + 1] = l * t[1]; a[i + 2] = l * t[2]; } q.putImageData(px, 0, 0); }
  g.beginPath(); g.roundRect(50, 50, 412, 412, 93); g.clip();
  const sky = g.createLinearGradient(0, 50, 0, 462); sky.addColorStop(0, '#ffe0b2'); sky.addColorStop(1, '#f7a95e'); g.fillStyle = sky; g.fillRect(50, 50, 412, 412);
  const at = [38, 95, 436, 436] as const; g.drawImage(rest[0]!, ...at); g.drawImage(k, ...at); for (const i of rest.slice(1)) g.drawImage(i, ...at);
  void pilot.call('icon', c.toDataURL('image/png'));
}
/** The next keys pressed become the shortcut. */
function recordShortcut(b: HTMLElement): void {
  b.textContent = 'Press the keys';
  const stop = () => { removeEventListener('keydown', hear, true); void go(page); };
  const hear = (e: KeyboardEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape') return stop();
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;
    const mods = [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Command'].filter(Boolean);
    const key = e.code === 'Space' ? 'Space' : /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : /^Digit\d$/.test(e.code) ? e.code.slice(5) : /^F\d+$/.test(e.code) ? e.code : '';
    if (!key || (!mods.length && !/^F\d/.test(key))) { b.textContent = 'Add Control, Option or Command'; return; }
    void save({ shortcut: [...mods, key].join('+') }).then(stop);
  };
  addEventListener('keydown', hear, true);
}

document.addEventListener('click', async (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!b) return; const d = b.dataset, s = info?.settings;
  if (d.to) return go(d.to);
  if (d.link) return void pilot.call('link', d.link);
  if (d.source) { source = d.source as typeof source; if (source === 'key') { const best = suggestions.find((x) => x.best)!; choice = { provider: best.provider, model: best.model }; } else if (local?.have.length) choice = { provider: 'local', model: have(local.best) ? local.best : local.have[0]! }; if (choice && usable()) await save(choice); return draw(); }
  if (d.uselocal) { choice = { provider: 'local', model: d.uselocal }; await save(choice); return draw(); }
  if (d.get) {
    pulling = { model: d.get, done: 0, total: 0 }; draw();
    const r = await pilot.call('local:get', d.get); pulling = null; await checkLocal();
    if (r.ok) { choice = { provider: 'local', model: d.get }; await save(choice); }
    draw(); if (r.error && !/abort/i.test(r.error)) note('localnote', r.error, true); return;
  }
  if (d.drop) { const r = await pilot.call('local:remove', d.drop); if (r.ok) info.settings = r.ok; choice = null; return void checkLocal(); }
  if (d.provider) return choose(d.provider as ProviderId, d.model ?? '');
  if (d.set) { await save({ [d.set]: d.value } as Partial<Settings>); return draw(); }
  if (d.color) { await save({ color: d.color }); void paintIcon(d.color); return draw(); }
  if (d.ask) { b.disabled = true; const r = await pilot.call('permissions', d.ask); if (r.ok) permissions = r.ok; return draw(); }
  if (d.switch) { const on = b.getAttribute('aria-checked') !== 'true', g = d.switch.split('.')[1] as Guard | undefined; b.setAttribute('aria-checked', String(on)); return void save(g ? { askFor: { ...s.askFor, [g]: on } } : ({ [d.switch]: on } as Partial<Settings>)); }
  if (d.unblock) { await save({ blockedApps: s.blockedApps.filter((_, i) => i !== Number(d.unblock)) }); return draw(); }
  if (d.forget) { await save({ memory: s.memory.filter((_, i) => i !== Number(d.forget)) }); return draw(); }
  if (d.route) return void pilot.call('route:start', d.route);
  if (d.unroute) { const r = await pilot.call('route:delete', d.unroute); if (r.ok) s.routes = r.ok; return draw(); }
  if (d.entry) { openEntry = openEntry === d.entry ? '' : d.entry; return draw(); }
  switch (d.act) {
    case 'finish': if (choice?.model && usable()) await save(choice); return pilot.send('home:done');
    case 'key': return saveKey(b);
    case 'nopull': return void pilot.call('local:stop');
    case 'all': { b.innerHTML = knot(20, 'loop'); const r = await pilot.call('models:list', chosen().provider); all = r.ok ?? null; draw(); if (r.error) note('keynote', r.error, true); return; }
    case 'custom': $('#customform').hidden = false; return $('#base').focus();
    case 'connect': {
      const base = $<HTMLInputElement>('#base').value.trim(), key = $<HTMLInputElement>('#basekey').value.trim();
      if (!/^https?:\/\//.test(base)) return note('customnote', 'The address starts with http:// or https://', true);
      const r = await pilot.call('key:check', 'custom', key, base); if (r.error) return note('customnote', r.error, true);
      if (key) await pilot.call('key:set', 'custom', key);
      all = r.ok.models as string[]; await save({ customBase: base, provider: 'custom', model: all[0] ?? '' }); choice = null; draw(); return note('customnote', `Connected. Using ${all[0] ?? 'its model'}.`);
    }
    case 'speed': {
      b.innerHTML = knot(20, 'loop'); b.disabled = true; const r = await pilot.call('speed:check'); b.disabled = false; b.textContent = 'Run again';
      return note('speed', r.error ?? (r.ok.works ? `One step takes ${(r.ok.ms / 1000).toFixed(1)} seconds with ${info.settings.model}` : `${info.settings.model} answered in ${(r.ok.ms / 1000).toFixed(1)} seconds but didn’t use the tool. Try a suggested model`), !!r.error || !r.ok?.works);
    }
    case 'block': { const v = $<HTMLInputElement>('#block').value.trim(); if (v) { await save({ blockedApps: [...s.blockedApps, v] }); draw(); } return; }
    case 'forget': await save({ memory: [] }); return draw();
    case 'clearlog': await pilot.call('log:clear'); info.log = []; return draw();
    case 'shortcut': return recordShortcut(b);
  }
});
document.addEventListener('change', async (e) => {
  const t = e.target as HTMLInputElement;
  if (t.id === 'own') { await save({ color: t.value }); void paintIcon(t.value); draw(); }
  if (t.id === 'language') void save({ language: t.value });
  if (t.id === 'any' && t.value) { const p = chosen().provider; choice = null; await save({ provider: p, model: t.value }); draw(); }
});
let typing = 0;
document.addEventListener('input', (e) => { const t = e.target as HTMLTextAreaElement; if (t.id === 'ci') { clearTimeout(typing); typing = window.setTimeout(() => void save({ instructions: t.value }), 400); } });
document.addEventListener('keydown', (e) => { if (e.key !== 'Enter') return; const id = (e.target as HTMLElement).id, act = { key: 'key', block: 'block', base: 'connect', basekey: 'connect' }[id]; if (act) document.querySelector<HTMLElement>(`[data-act="${act}"]`)?.click(); });

pilot.on('look', (l: Look) => applyLook(l));
pilot.on('home:page', (p: string) => void go(p));
pilot.on('home:changed', () => { if (page === 'Logbook') void go(page); });
pilot.on('local:progress', (p: typeof pulling) => { if (pulling) { pulling = p; if (['model', 'Model'].includes(page) && document.activeElement?.tagName !== 'INPUT') draw(); } });
