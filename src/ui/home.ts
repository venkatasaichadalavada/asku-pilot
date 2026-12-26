import { glass } from './glass.ts';
import { bold, detailNames, habits, noDetails, type Detail } from '../core/personal.ts';
import { algorithm } from '../core/algorithm.ts';
import { money as about, spent } from '../core/usage.ts';
import { describeWhen, nextRun } from '../core/automation.ts';
import { enters, shortcutOf } from '../core/keys.ts';
import { named, often, shown, timeOf, type Watching } from '../core/watch.ts';
import { localModels, providers, setOwnModels, sizeOf, suggestions, type ProviderId } from '../core/models.ts';
import type { HomeInfo, Settings } from '../core/state.ts';
import { languages } from '../core/state.ts';
import type { Guard, Route } from '../core/types.ts';
import { said } from '../core/teach.ts';
import { introPage, introTime, openPage, openTime } from './intro.ts';
import { Life } from './life.ts';
import { notesNote, soundsPage } from './listen.ts';
import { remindRow, smartHomeClick, smartHomePage } from './smarthome.ts';
import { $, I, applyLook, asku, colors, esc, keyCaps, knot, lockup, money, pilot, seconds, tint, type Look } from './shared.ts';

/** First steps and settings, in one window. */
let info: HomeInfo, page = '', timers: number[] = [];
const labels: [ProviderId, string][] = [['openai', 'ChatGPT'], ['anthropic', 'Claude'], ['google', 'Gemini'], ['xai', 'Grok'], ['openrouter', 'OpenRouter']];
/** Which key is being looked at, and what each key offers. */
let tab: ProviderId = 'openai'; const offers: Partial<Record<ProviderId, string[]>> = {};
let auto = { task: '', time: '09:00', days: [0, 1, 2, 3, 4, 5, 6] };
let source: 'key' | 'local' = 'key', choice: { provider: ProviderId; model: string } | null = null, permissions: Record<string, string> = {};
let local: { able: boolean; have: string[]; best: string } | null = null, pulling: { model: string; done: number; total: number } | null = null, openEntry = '';
const later = (ms: number, f: () => void) => { timers.push(window.setTimeout(f, ms)); };
const save = async (c: Partial<Settings>) => { const r = await pilot.call('settings:set', c); if (r.ok) info.settings = r.ok; };
const mac = () => info.platform === 'mac';

// Pieces

/** A route the person showed once: its steps in words, the way Asku saw them. */
const shownRoute = (r: Route) => { const steps = r.shown ?? [], first = steps.slice(0, 10); return `${li('', esc(r.name), `You showed me this once, in ${steps.length} ${steps.length === 1 ? 'step' : 'steps'}`, `<button class="b p" data-route="${r.id}">Start</button><button class="b" data-reroute="${r.id}">Watch me again</button><button class="b" data-unroute="${r.id}">Delete</button>`)}<div class="detail"><ul>${first.map((x, i) => `<li>${i + 1}. ${esc(said(x))}</li>`).join('')}${steps.length > first.length ? `<li>And ${steps.length - first.length} more</li>` : ''}</ul></div>`; };
const li = (icon: string, title: string, small: string, end: string) => `<div class="li">${icon ? `<span class="ic">${icon}</span>` : ''}<div><b>${title}</b>${small ? `<small>${small}</small>` : ''}</div>${end}</div>`;
const sw = (key: string, on: boolean, label: string, locked = false) => `<button class="sw" role="switch" aria-checked="${on}" aria-label="${esc(label)}" data-switch="${key}" ${locked ? 'disabled title="Always on"' : ''}></button>`;
const seg = (key: string, options: [string, string][], now: string) => `<div class="seg" role="group">${options.map(([v, t]) => `<button data-set="${key}" data-value="${v}" aria-pressed="${v === now}">${t}</button>`).join('')}</div>`;
const to = (p: string, t: string, main = false) => `<button class="b ${main ? 'p' : ''}" data-to="${p}">${t}</button>`;
const store = () => (mac() ? 'your Mac’s keychain' : 'Windows’ own key store');
const chosen = () => choice ?? { provider: info.settings.provider, model: info.settings.model };
const have = (id: string) => local?.have.includes(id) ?? false, gb = (n: number) => `${(n / 1e9).toFixed(1)} GB`;

/** One key for each maker. With a key saved, every model it offers can be chosen. */
function online(): string {
  const p = providers[tab], c = chosen(), here = c.provider === tab, key = !!info.hasKey[tab], list = offers[tab];
  const good = suggestions.filter((s) => s.provider === tab && (!list || list.includes(s.model)));
  const rows = good.map((s) => `<button class="md" data-model="${esc(s.model)}" aria-pressed="${key && here && c.model === s.model}" ${key ? '' : 'disabled'}><span><b>${esc(s.name)}</b><small>${esc(s.note)}</small></span>${s.best ? '<em class="tag">Start here</em>' : ''}</button>`).join('');
  return `<div class="seg tabs" role="group" aria-label="Whose key">${labels.map(([id, t]) => `<button data-tab="${id}" aria-pressed="${id === tab}">${t}${info.hasKey[id] ? ' ✓' : ''}</button>`).join('')}</div>
  <div class="field"><input id="key" type="password" autocomplete="off" spellcheck="false" placeholder="${key ? `${p.name} key saved. Paste a new one to replace it` : `Paste your ${p.name} API key`}" aria-label="API key"><button class="b ${key ? '' : 'p'}" data-act="key">${key ? 'Replace' : 'Check and save'}</button>${key ? '<button class="b" data-act="nokey">Remove</button>' : ''}</div>
  <p class="fine" id="keynote">${key ? `Asku uses this key first. It is saved in ${store()} and goes only to ${p.name}.` : `Saved in ${store()}. It goes only to ${p.name}. <button class="link" data-link="${p.keyPage}">Get a key</button>`}</p>
  ${key ? `${rows}<div class="field"><select id="any" aria-label="Model"><option value="">${list ? 'Every model of this key' : 'Loading models'}</option>${(list ?? []).map((m) => `<option value="${esc(m)}" ${here && m === c.model ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></div>` : ''}`;
}
async function loadOffers(): Promise<void> {
  const t = tab; if (!info.hasKey[t] || offers[t]) return;
  const r = await pilot.call('models:list', t); if (r.ok) offers[t] = r.ok;
  if (['model', 'Model'].includes(page) && t === tab && !['INPUT', 'SELECT'].includes(document.activeElement?.tagName ?? '')) draw();
  if (r.error) note('keynote', r.error, true);
}
/** Where a task's data goes with the model in use, by name, because a key means it leaves the computer. */
const goesTo = () => (info.settings.provider === 'custom' ? 'the server you added' : providers[info.settings.provider].name);
const dataNote = () => { const s = info.settings;
  if (s.provider === 'local') return 'Your tasks, your screen and what Asku knows about you stay on this computer.';
  return `Each task goes to ${esc(goesTo())}, not only to this computer: what you ask, a picture of your screen, and what Asku knows about you.${s.short === 'local' && local?.have.length ? ' Short tasks stay on this computer.' : ''} ${s.provider === 'custom' ? '' : 'Their privacy terms apply. '}For full privacy, use a model on this computer.`; };
/** Open models this computer can hold, each with its own download. */
function localList(): string {
  if (!local) return `<div class="wait">${knot(34, 'loop')}</div>`;
  if (!local.able) return '<p class="fine">Models on this computer need a Mac with Apple silicon or a 64-bit Windows PC.</p>';
  const c = chosen();
  const room = info.memoryGB + 0.5, order = localModels.filter((m) => !m.retired || local!.have.includes(m.id)).sort((a, b) => Number(b.id === local!.best) - Number(a.id === local!.best) || Number(!!b.own) - Number(!!a.own)), fits = order.filter((m) => m.memory <= room || m.own), big = order.filter((m) => m.memory > room && !m.own), first = (m: (typeof localModels)[number]) => m.id === local!.best || !!m.own || !!m.retired, rest = fits.filter((m) => !first(m));
  const one = (m: (typeof localModels)[number]) => {
    const here = have(m.id), on = c.provider === 'local' && c.model === m.id && here, fits = m.memory <= info.memoryGB + 0.5 || !!m.own, busy = pulling?.model === m.id, k = busy && pulling!.total ? pulling!.done / pulling!.total : 0;
    const end = busy ? '<button class="b" data-act="nopull">Pause</button>' : here ? `${on ? '<span class="ok">In use</span>' : `<button class="b p" data-uselocal="${m.id}">Use</button>`}<button class="b" data-drop="${m.id}">Remove</button>` : fits ? `<button class="b ${m.id === local!.best ? 'p' : ''}" data-get="${m.id}" ${pulling ? 'disabled' : ''}>Download</button>` : '';
    return `<div class="lm ${fits ? '' : 'off'}"><div><b>${esc(m.name)}</b>${m.id === local!.best ? ' <em class="tag">Best for this computer</em>' : ''}<small>${gb(sizeOf(m))}. ${esc(m.note)}. ${fits ? '' : `Needs ${m.memory} GB of memory. `}<button class="link" data-link="${m.page}">About it</button></small>${busy ? `<div class="bar"><i style="width:${(k * 100).toFixed(1)}%"></i></div><small>${pulling!.total ? (k >= 1 ? 'Checking the file' : `${gb(pulling!.done)} of ${gb(pulling!.total)}`) : 'Starting'}</small>` : ''}</div>${end}</div>`;
  };
  return `<p class="fine">Open source, free and private. Your computer: ${esc(info.chip)}, ${info.memoryGB} GB of memory.</p>${fits.filter(first).map(one).join('')}${rest.length ? `<details ${rest.some((m) => have(m.id)) ? 'open' : ''}><summary>Smaller, for less memory</summary>${rest.map(one).join('')}</details>` : ''}<div class="field"><input id="repo" placeholder="Paste any model’s link from Hugging Face" aria-label="Link of a model on Hugging Face" spellcheck="false"><button class="b" data-act="addmodel">Add</button></div><p class="fine">It needs GGUF files and has to see pictures. Asku was not tested with every model, so add ones from makers you trust. <button class="link" data-link="https://huggingface.co/models?pipeline_tag=image-text-to-text&library=gguf&sort=trending">Browse models</button></p>${big.length ? `<details ${big.some((m) => have(m.id)) ? 'open' : ''}><summary>Bigger models, for computers with more memory</summary>${big.map(one).join('')}</details>` : ''}<p class="fine bad" id="localnote"></p>`;
}
const usable = () => { const c = chosen(), p = providers[c.provider]; return p.needsKey ? !!info.hasKey[p.id] && !!c.model : c.provider !== 'local' || have(c.model); };

// First steps

const steps: Record<string, () => string> = {
  open: openPage,
  intro: introPage,
  welcome: () => `<div class="setup"><div class="hero full">${asku('wave')}</div><h2>Say it, and Asku does it on your computer</h2><p>Asku clicks, types and scrolls in the apps you already use. You can watch every step and stop it at any time.</p><div class="row mid">${to('access', 'Set up Asku Pilot', true)}</div><div class="by">by ${lockup(20)}</div><p class="fine">Free and open source</p></div>`,
  access: () => {
    const end = (k: string) => (permissions[k] === 'granted' ? '<span class="ok">Allowed</span>' : `<button class="b p" data-ask="${k}">Allow</button>`), ready = permissions.screen === 'granted' && permissions.control === 'granted' && permissions.speech === 'granted';
    return `<div class="setup"><div class="hero">${asku('idle')}</div><h2>Let Asku see, click and hear</h2><p>${mac() ? 'Press Allow, then turn on Asku Pilot in System Settings. If the switch was already on, turn it on once more.' : 'Windows lets Asku use the screen without a separate permission.'}</p><div class="list">${li(I.screen, 'See the screen', 'To find the right buttons and read what is there', end('screen'))}${li(I.hand, 'Click and type', mac() ? 'Listed as Accessibility in System Settings' : 'In the apps you use', end('control'))}${li(I.mic, 'Hear you', 'So you can just talk. A green microphone on Asku means he is listening, a red one that he is not', end('speech'))}</div><div class="row end">${info.settings.ready ? `<button class="b ${ready ? 'p' : ''}" data-act="finish">${ready ? 'Done' : 'Later'}</button>` : to('model', ready ? 'Continue' : 'Later', ready)}</div></div>`;
  },
  model: () => `<div class="setup top"><h2>What should Asku think with?</h2><div class="pick"><button data-source="key" aria-pressed="${source === 'key'}"><b>Your API key</b><small>Fastest. The provider bills you directly</small></button><button data-source="local" aria-pressed="${source === 'local'}"><b>This computer</b><small>A free, open model. Works offline</small></button></div><div class="list">${source === 'local' ? localList() : online()}</div><div class="row end">${usable() ? '<button class="b p" data-act="finish">Start using Asku</button>' : '<button class="b" data-act="finish">Skip for now</button>'}</div></div>`,
};

// Settings

const guardTexts: [Guard, string][] = [['send', 'Sending a message or post'], ['delete', 'Deleting anything'], ['pay', 'Buying or paying'], ['system', 'Changing system settings'], ['install', 'Installing apps']];
/** What Asku goes back to until it is so. It stands first, because it is running now. */
const watching = (list: Watching[]) => (list.length ? `<h3>Checking now</h3><div class="list flat">${list.map((w) => { const seen = shown(w, w.value), day = new Date(w.stopAt).toDateString() === new Date().toDateString() ? '' : ` ${new Date(w.stopAt).toLocaleDateString('en-US', { weekday: 'short' })}`;
  return li('', esc(named(w).length > 80 ? `${named(w).slice(0, 80)}…` : named(w)), [w.until ? `${w.again ? 'Each time' : 'Until'} ${esc(w.until)}` : '', seen ? `Last: ${esc(seen.replace(/[.]+$/, ''))}` : ''].filter(Boolean).join('. ') + [`<br>${w.checked ? `Checked ${timeOf(w.checked)}, ` : ''}${often(w.everyMinutes)}`, `Ends${day} ${timeOf(w.stopAt)}${w.fails ? '. The page did not answer the last time' : ''}`].join('. '), `<button class="b" data-unwatch="${w.id}">Stop</button>`); }).join('')}</div><h3>At a set time</h3>` : '');
const when = (t: number) => { const d = new Date(t), same = d.toDateString() === new Date().toDateString(); return `${same ? 'Today' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`; };

/** What Asku types into forms. The list stays here: no model is given it. */
const mine: [Detail, string, string][] = [['first', 'First name', 'given-name'], ['last', 'Last name', 'family-name'], ['email', 'Email', 'email'], ['phone', 'Phone', 'tel'], ['street', 'Street address', 'address-line1'], ['apt', 'Apartment or unit', 'address-line2'], ['city', 'City', 'address-level2'], ['state', 'State or region', 'address-level1'], ['zip', 'Postal code', 'postal-code'], ['country', 'Country', 'country-name'], ['birth', 'Date of birth, if you like', 'bday']];
const yours = () => { const d = info.settings.details; return `<h3>Your details</h3><p>For “sign me up here” and “fill this in with my details”. They stay on this computer: Asku types them in himself, and this list is not part of what a model gets. Your password, the terms and the last button stay yours.</p><div class="mine">${mine.map(([k, t, auto]) => `<label>${t}<input data-detail="${k}" id="my-${k}" type="${k === 'birth' ? 'date' : 'text'}" maxlength="120" autocomplete="${auto}" spellcheck="false" value="${esc(d[k])}"></label>`).join('')}</div><p class="fine" id="minenote"></p><div class="row" id="mineclear" ${Object.values(d).some(Boolean) ? '' : 'hidden'}><button class="b" data-act="undetail">Clear my details</button></div>`; };

/** What the Try area of Sound triggers heard last, and whether Asku's microphone is on. */
let heardSound = '', soundMic = false, tryingSounds = false;
async function trySounds(): Promise<void> { const on = page === 'Sound triggers'; tryingSounds = on; if (!on) heardSound = ''; const r = await pilot.call('sounds:try', on); if (r.ok && r.ok.mic !== soundMic) { soundMic = r.ok.mic; if (on) draw(); } if (on) later(20_000, () => void trySounds()); }
pilot.on('sounds:heard', (line: string) => { heardSound = line; const b = document.getElementById('heardsound'); if (b) b.textContent = line; });
const pages: Record<string, () => string> = {
  General: () => { const s = info.settings; return `<h2>General</h2><div class="list">${li('', 'Open Asku Pilot', 'Press it again to hide him. Click the keys to change them', `<button class="keys" data-act="shortcut">${info.shortcut ? keyCaps(info.shortcut, mac()) : 'Choose keys'}</button>`)}${li('', `Close it completely with ${mac() ? 'Option + Space' : 'Alt + Shift + Space'}`, `To use Asku again, open the app from ${mac() ? 'Applications' : 'the Start menu'}`, sw('quitKeys', s.quitKeys, 'Close with a shortcut'))}${li('', 'What you call him', 'Say this name and he answers, the same as Asku. Empty means Asku', `<input id="hisname" maxlength="20" spellcheck="false" autocomplete="off" placeholder="Asku" aria-label="What you call him" value="${esc(s.name)}" style="flex:none;width:150px;height:38px;border:0;border-radius:12px;background:var(--fill);padding:0 12px">`)}${li('', 'The shortcut starts', s.opens === 'listen' ? 'Press it and speak' : 'Press it and type', seg('opens', [['listen', 'Listening'], ['type', 'Typing']], s.opens))}${mac() ? li('', 'Keep these keys for Asku', 'Also when another app uses the same ones', sw('keysFirst', s.keysFirst, 'Keep these keys for Asku')) : ''}${li('', 'Where Asku sits', 'Or drag him to either top corner', seg('position', [['left', 'Left'], ['center', 'Center'], ['right', 'Right']], s.position))}${li('', 'Pointer speed', 'Deliberate is easier to follow, Fast finishes sooner', seg('speed', [['deliberate', 'Deliberate'], ['balanced', 'Balanced'], ['fast', 'Fast']], s.speed))}${li('', 'Keep typing in the bar', 'Your cursor stays in the bar while Asku works', sw('keepTyping', s.keepTyping, 'Keep typing in the bar'))}${li('', 'Open at login', 'Asku waits in the background', sw('openAtLogin', s.openAtLogin, 'Open at login'))}</div><h3>Permissions</h3><div class="list flat">${(['screen', 'control'] as const).map((k) => li('', k === 'screen' ? 'See the screen' : 'Click and type', '', permissions[k] === 'granted' ? '<span class="ok">Allowed</span>' : `<button class="b" data-ask="${k}">Allow</button>`)).join('')}</div>`; },
  Look: () => { const s = info.settings; return `<h2>Look</h2><p>Make Asku yours. His color shows on screen and on the app icon.</p><div class="stage">${asku('idle')}</div><h3>Asku’s color</h3><div class="dots">${colors.map(([n, c]) => `<button class="dot" data-color="${c}" aria-pressed="${c === s.color.toLowerCase()}" aria-label="${n}" title="${n}" style="--c:${c}"></button>`).join('')}<label class="own" title="Any color"><input id="own" type="color" value="${s.color}" aria-label="Pick any color"></label></div><div class="list">${li('', 'What his words sit on', 'Asku’s head and everything he writes under it', seg('surface', [['glass', 'Glass'], ['white', 'White'], ['dark', 'Dark']], s.surface))}${li('', 'Light or dark', 'For glass and for this window', seg('theme', [['system', 'Match my computer'], ['light', 'Light'], ['dark', 'Dark']], s.theme))}</div>`; },
  Model: () => {
    const s = info.settings, both = Object.values(info.hasKey).some(Boolean) && !!local?.have.length;
    const now = s.provider === 'local' ? `${esc(localModels.find((m) => m.id === s.model)?.name ?? s.model)}, on this computer` : `${esc(suggestions.find((x) => x.model === s.model)?.name ?? (s.model || 'nothing yet'))}, ${esc(providers[s.provider].name)}`;
    const none = providers[s.provider].needsKey && !info.hasKey[s.provider];
    return `<h2>Model</h2><div class="tell now"><b>${none ? 'Asku needs something to think with' : `In use: ${now}`}</b><p>${none ? 'Paste a key, or download a model for this computer. Simple things like opening apps work without either.' : s.provider === 'local' ? 'Add a key below for longer and creative tasks. Asku then uses it first.' : both ? 'If there is no internet or no credit, the model on this computer steps in.' : 'Download a model below and Asku keeps working without internet.'}</p>${none ? '' : `<p>${dataNote()}</p>`}</div><h3>Your API key</h3>${online()}${both && s.provider !== 'local' ? `<div class="list flat">${li('', 'Short tasks', 'Long and creative tasks always use your key', seg('short', [['key', 'Your key'], ['local', 'This computer']], s.short))}</div>` : ''}<h3>On this computer, no internet needed</h3>${localList()}<h3>Something else</h3><div class="list flat">${li('', 'Your own server', 'Any address that speaks the OpenAI format, such as Ollama, LM Studio or vLLM', `<button class="b" data-act="custom">${s.provider === 'custom' ? 'Change' : 'Add'}</button>`)}<div id="customform" ${s.provider === 'custom' ? '' : 'hidden'}><div class="field"><input id="base" value="${esc(s.customBase || providers.custom.base)}" aria-label="Server address"><input id="basekey" type="password" placeholder="Key, if it needs one" aria-label="Server key"><button class="b" data-act="connect">Connect</button></div><p class="fine" id="customnote"></p></div>${li('', 'Speed check', '<span id="speed">Times one real step with your model</span>', '<button class="b" data-act="speed">Run</button>')}</div>`;
  },
  Voice: () => `<h2>Voice</h2><p>Speak to Asku, and he answers in text on your screen.</p><div class="list">${li('', 'Microphone', 'Press it once on Asku and he keeps listening until you turn it off, also next time. The small microphone on him is green while he listens, and red and crossed out while he doesn’t', permissions.speech === 'granted' ? '<span class="ok">Allowed</span>' : '<button class="b" data-ask="speech">Allow</button>')}${li('', 'Sounds', 'When he starts listening and when he stops', sw('sounds', info.settings.sounds, 'Sounds'))}${li('', 'Switch between speaking and typing', 'While the bar is open', `<span>${keyCaps(mac() ? 'Command+D' : 'Control+D', mac())}</span>`)}${li('', 'Your English', mac() ? 'Automatic works for every accent. Choosing yours helps with the names of places and shops. Turned into text on this Mac when it can, otherwise by Apple' : 'Automatic goes by the country this computer is set to. Windows needs the speech pack for it', `<select id="language" aria-label="Your English">${languages.map(([v, t]) => `<option value="${v}" ${v === info.settings.language ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}</div>${notesNote(mac(), info.settings.provider === 'local' ? null : goesTo())}`,
  'Sound triggers': () => soundsPage({ mac: mac(), micOn: soundMic, triggers: info.settings.triggers, told: info.settings.triggersTold, heard: heardSound }),
  Safety: () => { const s = info.settings; return `<h2>Safety</h2><div class="list">${li('', 'Auto mode', 'Asku does not stop to ask. What he sends shows for 2 seconds first, so you can still stop it. Paying, deleting, and updating, restarting or erasing the computer always ask', sw('auto', s.auto, 'Auto mode'))}</div><p>${s.auto ? 'Auto mode is on, so only paying, deleting, and updating, restarting or erasing the computer ask. The switches below apply again when it is off.' : 'Asku stops and asks before these.'}</p><div class="list">${guardTexts.map(([g, t]) => li('', t, g === 'pay' ? 'Always on' : '', sw(`askFor.${g}`, s.askFor[g], t, g === 'pay'))).join('')}</div><h3>Simple messages</h3><div class="list">${li('', 'Send simple messages by itself', 'He types it, shows it for 2 seconds, then sends. Anything longer, written by him, by email or public still asks', sw('autoSend', s.autoSend, 'Send simple messages by itself'))}</div><h3>Apps Asku never touches</h3><p>He doesn’t look at them either. Password managers are always on this list.</p><div class="chips">${s.blockedApps.map((a, i) => `<button data-unblock="${i}" title="Remove">${esc(a)} ✕</button>`).join('')}</div><div class="field"><input id="block" maxlength="60" placeholder="App name, such as Photos" aria-label="App to keep out of"><button class="b" data-act="block">Add</button></div><h3>Always on</h3><p>Asku never types passwords or card numbers. ${mac() ? 'A code from Messages is typed only after your yes, and never for a payment. Add Messages above to switch that off.' : ''} Move your mouse and he lets go. Press Esc twice to stop him at any moment.</p>`; },
  Instructions: () => { const s = info.settings, seen = habits(info.log); return `<h2>Instructions and memory</h2><p>Tell Asku how you like things done.</p><textarea id="ci" maxlength="4000" aria-label="Your instructions" placeholder="${mac() ? 'Use Apple Mail for email' : 'Use Outlook for email'}. Save reports in Documents/Reports. Keep emails short.">${esc(s.instructions)}</textarea><h3>What Asku knows about you</h3><p>Tell him, for example “my name is Ana” or “I prefer short emails”. ${s.provider === 'local' ? 'It stays on this computer.' : `It is saved on this computer, and sent to ${esc(goesTo())} with your tasks because that is the model you use.`}</p>${s.memory.length ? `<div class="list">${s.memory.map((m, i) => li('', esc(m.replace(/\btheirs\b/g, 'yours').replace(/\btheir\b/g, 'your').replace(/^Their\b/, 'Your').replace(/^They\b/, 'You').replace(/\bthey\b/g, 'you')), '', `<button class="b" data-forget="${i}">Forget</button>`)).join('')}</div>` : ''}<div class="list ${s.memory.length ? 'flat' : ''}">${li('', 'Learn from my habits', s.learn && seen.length ? esc(seen.join('. ')) : 'The apps and sites you use most, and the names you use', sw('learn', s.learn, 'Learn from my habits'))}</div>${s.memory.length ? '<div class="row"><button class="b" data-act="forget">Forget everything</button></div>' : ''}${yours()}<h3>Names and words</h3><p>If Asku mishears a name, say “no, I said” and the name, or “Sai is spelled S A I”. He gets it right from then on. ${s.provider === 'local' ? 'This stays on this computer.' : `This is saved on this computer. The names go to ${esc(goesTo())} with your tasks, so they are spelled right.`}</p>${s.words.length ? `<div class="list">${s.words.map((w, i) => li('', esc(w.means), w.heard ? `Heard as “${esc(w.heard)}”` : '', `<button class="b" data-unword="${i}">Forget</button>`)).reverse().join('')}</div><div class="row"><button class="b" data-act="unwords">Forget all names and words</button></div>` : ''}`; },
  Algorithm: () => {
    const s = info.settings, a = algorithm(info.log), mine = (m: string) => esc(m.replace(/\btheirs\b/g, 'yours').replace(/\btheir\b/g, 'your').replace(/^Their\b/, 'Your').replace(/^They\b/, 'You').replace(/\bthey\b/g, 'you'));
    const bars = (rows: [string, number][]) => { const most = rows[0]?.[1] ?? 1; return `<div class="list">${rows.map(([n, c]) => li('', esc(n), '', `<span class="meter" aria-label="${c} tasks"><i style="width:${Math.max(8, Math.round((c / most) * 100))}%"></i></span><span class="fine">${c}</span>`)).join('')}</div>`; };
    const empty = !a.tasks && !s.memory.length && !s.words.length;
    return `<h2>Your algorithm</h2><p>What Asku has learned about you, so he gets faster and guesses right. It is kept only on this computer. Nothing here is sent to Rentuku or any server of ours, and you can clear it at any time.</p>${s.provider === 'local' ? '' : `<p class="fine">You use ${esc(goesTo())} as your model. The few lines that matter for a task go along with that task, so the model can use them. With a model on this computer, nothing leaves it.</p>`}<div class="list">${li('', 'Learn about me', 'Off: he stops noticing habits. What you told him yourself stays until you clear it', sw('learn', s.learn, 'Learn about me'))}</div>${empty ? '<p>Nothing yet. Use Asku for a few tasks and this page fills in.</p>' : ''}${a.uses.length ? `<h3>What you use most</h3>${bars(a.uses)}` : ''}${a.does.length ? `<h3>What you ask him to do</h3>${a.when ? `<p>${a.when}, from ${a.tasks} finished tasks.</p>` : ''}${bars(a.does)}` : ''}${s.memory.length ? `<h3>What he knows about you</h3><div class="list">${s.memory.map((m, i) => li('', mine(m), '', `<button class="b" data-forget="${i}">Forget</button>`)).join('')}</div>` : ''}${s.words.length ? `<h3>Names and words he learned</h3><div class="list">${s.words.map((w, i) => li('', esc(w.means), w.heard ? `Heard as “${esc(w.heard)}”` : '', `<button class="b" data-unword="${i}">Forget</button>`)).reverse().join('')}</div>` : ''}${empty ? '' : `<h3>Clear it</h3><p>This forgets what he knows about you, the names and words he learned, and the logbook that the habits are counted from. Your routes, automations and instructions stay.</p><div class="row"><button class="b" data-act="clearalgo">${sure ? 'Yes, clear my algorithm' : 'Clear my algorithm'}</button></div>`}`;
  },
  Usage: () => {
    const u = spent(info.usage ?? {}), tokens = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} million` : n >= 1000 ? `${Math.round(n / 1000)} thousand` : String(n));
    const tile = (name: string, t: typeof u.today) => `<div class="tile"><span>${name}</span><b>${about(t.cost)}</b><span>${t.tasks} ${t.tasks === 1 ? 'task' : 'tasks'}</span></div>`;
    const name = (m: string) => (m === 'no model needed' ? 'No model needed' : suggestions.find((x) => x.model === m)?.name ?? (/^claude-/.test(m) ? m.replace(/^claude-(\w)(\w*)-(\d+)-(\d+)$/, (_all, a: string, b: string, c: string, d: string) => `Claude ${a.toUpperCase()}${b} ${c}.${d}`) : m)), local = (m: string) => localModels.some((x) => x.id === m), name2 = (m: string) => localModels.find((x) => x.id === m)?.name ?? name(m), price = (m: string, i: number, o: number) => { const p = suggestions.find((x) => x.model === m)?.price; return p ? (i * p.input + o * p.output) / 1e6 : 0; };
    // One colour for each model, the same in both charts and in the list.
    const seen = [...new Set(u.byDay.flatMap((d) => d.models.map(([m]) => m)).concat(u.models.map(([m]) => m)))], shades = ['#a6d608', '#fb9d4a', '#4a9dfb', '#b07cf7', '#f76b8a', '#2bb673', '#f2c230'], shade = (m: string) => (m === 'no model needed' ? 'var(--ink2)' : shades[seen.filter((x) => x !== 'no model needed').indexOf(m) % shades.length]!);
    const label = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const chart = (of: (t: typeof u.today) => number, say: (n: number) => string, what: string) => { const most = Math.max(...u.byDay.map((d) => d.models.reduce((n, [, t]) => n + of(t), 0)), 0); return most > 0 ? `<div class="days" role="img" aria-label="${what} for each of the last 14 days, by model">${u.byDay.map((d) => { const sum = d.models.reduce((n, [, t]) => n + of(t), 0); return `<span title="${esc(label(d.day))}: ${say(sum)}${d.models.filter(([, t]) => of(t) > 0).map(([m, t]) => `&#10;${esc(name2(m))}: ${say(of(t))}`).join('')}"><em style="height:${sum > 0 ? Math.max(6, Math.round((sum / most) * 100)) : 0}%">${d.models.filter(([, t]) => of(t) > 0).map(([m, t]) => `<i style="flex:${Math.max(1, Math.round((of(t) / sum) * 1000))};background:${shade(m)}"></i>`).join('')}</em></span>`; }).join('')}</div><div class="axis"><span>${esc(label(u.byDay[0]!.day))}</span><span>Today</span></div>` : ''; };
    const free = u.models.filter(([m, t]) => m === 'no model needed' || (!t.cost && !t.unpriced)).reduce((n, [, t]) => n + t.tasks, 0), paid = u.month.tasks - free;
    const others = suggestions.filter((x) => x.price).map((x) => [x.name, price(x.model, u.work.input, u.work.output)] as const).sort((a, b) => a[1] - b[1]);
    const time = (at: number) => new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    const recent = info.log.slice(0, usageAll ? 200 : 12);
    if (!u.all.tasks) return '<h2>Usage</h2><p>Roughly what your API key has cost, and what was done for free on this computer.</p><p>Nothing yet. This page fills in as you use Asku.</p>';
    return `<h2>Usage</h2><p>Roughly what your API key has cost, and what was done for free on this computer. These are estimates from the words sent and received and each model’s list price. Your provider’s bill is the real number, and it can differ.</p><div class="tiles">${tile('Today', u.today)}${tile('Last 7 days', u.week)}${tile('This month', u.month)}${u.last.tasks ? tile('Last month', u.last) : ''}</div>${u.pace > 0 && u.month.cost > 0 ? `<p>At this pace, this month comes to ${about(u.pace)}.</p>` : ''}<h3>Cost by day</h3>${chart((t) => t.cost, about, 'Estimated cost') || '<p class="fine">No paid tasks in the last 14 days.</p>'}<h3>Tasks by day</h3>${chart((t) => t.tasks, (n) => `${n} ${n === 1 ? 'task' : 'tasks'}`, 'Tasks')}<div class="legend">${seen.map((m) => `<span><i style="background:${shade(m)}"></i>${esc(name2(m))}</span>`).join('')}</div>${u.models.length ? `<h3>This month, by model</h3><div class="list">${u.models.map(([m, t]) => li(`<i class="dot" style="background:${shade(m)}"></i>`, esc(name2(m)), `${t.tasks} ${t.tasks === 1 ? 'task' : 'tasks'}${t.input + t.output ? `, ${tokens(t.input + t.output)} tokens` : ''}${m === 'no model needed' ? ', done at once' : local(m) ? ', on this computer' : ''}`, `<span class="fine">${m === 'no model needed' || (!t.cost && !t.unpriced) ? 'Free' : t.unpriced && !t.cost ? 'Price not known' : about(t.cost)}</span>`)).join('')}</div><p class="fine">${free} of ${u.month.tasks} tasks this month cost nothing, because a model on this computer or no model at all did the work.${paid ? ` ${paid} used your key.` : ''}</p>` : ''}${u.work.input + u.work.output > 0 ? `<h3>The same work on another model</h3><p>The price depends on the model. This is what this month’s ${tokens(u.work.input + u.work.output)} tokens would cost on each one, if every task had gone to it.</p><div class="list">${others.map(([n, c]) => li('', esc(n), '', `<span class="fine">${about(c)}</span>`)).join('')}${li('', 'A model on this computer', 'Slower on hard tasks, and nothing leaves your computer', '<span class="fine">Free</span>')}</div>` : ''}<h3>Task by task</h3><div class="list">${recent.map((e) => li(`<i class="dot" style="background:${shade(e.model)}"></i>`, esc(e.task.length > 60 ? `${e.task.slice(0, 60)}…` : e.task), `${esc(time(e.at))} · ${esc(name2(e.model))}${e.outcome === 'done' ? '' : e.outcome === 'failed' ? ' · did not finish' : ' · stopped'}`, `<span class="fine">${e.model === 'no model needed' || e.cost === 0 ? 'Free' : e.cost === null ? 'Not known' : about(e.cost)}</span>`)).join('')}</div>${info.log.length > 12 ? `<div class="row"><button class="b" data-act="usageall">${usageAll ? 'Show fewer' : `Show all ${info.log.length}`}</button></div>` : ''}<p class="fine">The task list comes from the logbook, which keeps the last 200 tasks. The totals keep only numbers, by day and by model, for a year. All of it stays on this computer.</p><div class="row"><button class="b" data-act="clearusage">Start counting again</button></div>`;
  },
  Routes: () => { const s = info.settings; return `<h2>Routes</h2><p>Tasks you repeat. Say or type a route’s name to run it. To teach Asku a new one, press the Route button next to him or say “record a route”, do it once yourself, and say “done”. Then “do the same route for Ravi” does it again with that one thing changed.</p>${s.routes.length ? `<div class="list">${s.routes.map((r) => (r.shown?.length ? shownRoute(r) : li('', esc(r.name), esc(r.task.length > 90 ? `${r.task.slice(0, 90)}…` : r.task), `<button class="b p" data-route="${r.id}">Start</button><button class="b" data-unroute="${r.id}">Delete</button>`))).join('')}</div>` : `<div class="empty"><span class="small">${asku('idle')}</span><p>When a task goes well, choose “Save as a route” under Asku’s answer. Or say “watch me” and show him once.</p></div>`}`; },
  Automations: () => { const s = info.settings, now = new Date(); return `<h2>Automations</h2><p>Tasks that run by themselves. You can also just say it: “every weekday at 9, open my email”.</p>${watching(s.watches)}<div class="auto"><input id="autotask" maxlength="1000" placeholder="What should Asku do?" aria-label="What should Asku do?" value="${esc(auto.task)}"><div class="autorow"><input id="autotime" type="time" aria-label="Time" value="${auto.time}"><span class="days" role="group" aria-label="Days">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => `<button class="day" data-day="${i}" aria-pressed="${auto.days.includes(i)}" aria-label="${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][i]}">${d}</button>`).join('')}</span><button class="b p" data-act="autoadd">Add</button></div><p class="fine" id="autonote"></p></div>${s.automations.length ? `<div class="list">${s.automations.map((a) => { const n = a.on ? nextRun(a, now) : null; return li('', esc(a.task.length > 90 ? `${a.task.slice(0, 90)}…` : a.task), `${describeWhen(a)}${n ? `. Next: ${n.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}` : a.once ? '. Finished' : '. Off'}`, `<button class="b" data-autostart="${a.id}">Run now</button><button class="b" data-autodrop="${a.id}">Delete</button>${a.once ? '' : `<button class="sw" role="switch" aria-checked="${a.on}" aria-label="On" data-auto="${a.id}"></button>`}`); }).join('')}</div>` : ''}${remindRow(info)}<p class="fine">Asku Pilot has to be open and the computer awake and unlocked. If it was asleep, a task still starts up to 30 minutes late. Asku gives you 10 seconds to skip it, and still asks before sending, deleting or paying.${s.openAtLogin ? '' : ' To have him ready every day, turn on “Open at login” in General.'}</p>`; },
  'Smart home': () => smartHomePage(info),
  Logbook: () => `<h2>Logbook</h2><p>Every task and every step, kept only on this computer. No pictures are saved.</p>${info.log.length ? `<div class="list">${info.log.map((e) => `<div class="entry"><button data-entry="${e.id}" aria-expanded="${openEntry === e.id}"><b>${esc(e.task.length > 80 ? `${e.task.slice(0, 80)}…` : e.task)}</b><small>${when(e.at)}. ${e.outcome === 'done' ? 'Done' : e.outcome === 'stopped' ? 'You stopped it' : 'Didn’t finish'}, ${e.steps.length} ${e.steps.length === 1 ? 'step' : 'steps'}, ${seconds(e.ms)}${money(e.cost) ? `, ${money(e.cost)}` : ''}</small></button>${openEntry === e.id ? `<div class="detail">${e.reply ? `<p>${bold(esc(e.reply))}</p>` : ''}<ul>${e.steps.map((x) => `<li>${esc(x.text)}<span>${(x.ms / 1000).toFixed(1)} s</span></li>`).join('')}</ul><p class="fine">${esc(e.model)}, ${(e.input + e.output).toLocaleString()} tokens</p></div>` : ''}</div>`).join('')}</div><div class="row"><button class="b" data-act="clearlog">Clear logbook</button></div>` : `<div class="empty"><span class="small">${asku('wait')}</span><p>No flights yet.</p></div>`}`,
  About: () => `<div class="about"><span class="flying">${asku('wave')}</span><h1>Asku Pilot</h1><div class="by">by ${lockup(24)}</div><p class="fine">Version ${esc(info.version)}</p><p class="fine">Free and open source. The code is under the MIT license. The Asku character and the Rentuku name and logo belong to Rentuku Technologies LLC.</p>${mac() ? whisperTerms : ''}<div class="row mid"><button class="b" data-link="https://github.com/venkatasaichadalavada/asku-pilot#readme">Read me</button><button class="b" data-link="https://github.com/venkatasaichadalavada/asku-pilot/releases">What’s new</button><button class="b" data-link="https://www.rentuku.com">rentuku.com</button><button class="b" data-to="open">Play the intro</button></div></div>`,
};
/** The license asks for these lines to stay with the model. */
const whisperTerms = `<details class="terms"><summary class="fine">Speech model: Whisper by OpenAI, MIT license</summary><p class="fine">Asku has the open source speech model Whisper large-v3-turbo inside, run by whisper.cpp. It works on this Mac and sends nothing. Both may be used, copied, changed, shared and sold by anyone, as long as this notice stays with them. They come without any warranty.</p><p class="fine">Whisper: Copyright (c) 2022 OpenAI<br>whisper.cpp: Copyright (c) 2023-2026 The ggml authors</p><p class="fine">Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the &quot;Software&quot;), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:</p><p class="fine">The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.</p><p class="fine">THE SOFTWARE IS PROVIDED &quot;AS IS&quot;, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.</p></details>`;
const tabIcons: Record<string, string> = {
  General: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  Look: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor"/>',
  Model: '<rect x="6" y="6" width="12" height="12" rx="2.5"/><path d="M9.5 2.5V6M14.5 2.5V6M9.5 18v3.5M14.5 18v3.5M2.5 9.5H6M2.5 14.5H6M18 9.5h3.5M18 14.5h3.5"/>',
  Voice: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  'Sound triggers': '<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 10.500v3"/>',
  Safety: '<path d="M12 3l7.5 3v5.5c0 4.6-3.1 7.9-7.5 9.5-4.400-1.600-7.500-4.900-7.500-9.500V6z"/><path d="M9 12l2.200 2.200L15.200 10"/>',
  Instructions: '<path d="M6 3.5h9l4 4v13H6z"/><path d="M9.500 11.500h6M9.500 15.500h4"/>',
  Algorithm: '<path d="M4 19.500V11M9.300 19.500V5M14.700 19.500V13.500M20 19.500V8"/>',
  Usage: '<circle cx="12" cy="12" r="8.500"/><path d="M14.500 9.300c-.500-.800-1.400-1.300-2.500-1.300-1.500 0-2.600.800-2.600 2s1 1.700 2.600 2 2.600.800 2.600 2-1.100 2-2.600 2c-1.100 0-2-.500-2.500-1.300M12 6.500V8M12 16v1.500"/>',
  Routes: '<circle cx="6" cy="18" r="2.300"/><circle cx="18" cy="6" r="2.300"/><path d="M8.300 18H15a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h6.700" transform="translate(0 1)"/>',
  Automations: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.300 2"/>',
  'Smart home': '<path d="M4 11l8-6.500 8 6.500"/><path d="M6 10v9h12v-9"/><path d="M10.500 19v-4.500h3V19"/>',
  Logbook: '<path d="M5 4.500h12.500a1.500 1.500 0 0 1 1.500 1.500v13.500H6.500A1.500 1.500 0 0 1 5 18zM5 17.500a1.500 1.500 0 0 1 1.500-1.500H19M9 8.500h6"/>',
  About: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.800v.100"/>',
};
const tabIcon = (k: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${tabIcons[k] ?? ''}</svg>`;
const settingsPage = () => `<div class="set"><div class="side"><div class="who"><span class="icon">${asku('idle')}</span><span>Asku Pilot</span></div>${Object.keys(pages).map((k) => `<button data-to="${k}" aria-current="${k === page}">${tabIcon(k)}${k}</button>`).join('')}<div class="by">by ${lockup(18)}</div></div><div class="body">${pages[page]!()}</div></div>`;

/** The Usage page shows every task of the logbook, not the last few. */
let usageAll = false;
/** The clear button was pressed once and waits for the second press. */
let sure = false;
let life: Life | null = null;
function draw(): void { setOwnModels(info.settings.ownModels);
  const body = document.querySelector('.body'), at = body?.scrollTop ?? 0, now = document.activeElement, field = now?.id, all = () => [...document.querySelectorAll<HTMLElement>('#root :is(button,input,select,textarea,summary)')], nth = now ? all().indexOf(now as HTMLElement) : -1, tag = now?.tagName;
  $('#root').innerHTML = steps[page]?.() ?? settingsPage();
  // The same living figure on every page that shows him whole or large.
  const spot = document.querySelector('.hero.full .asku, .stage .asku, .about .flying .asku'); if (spot) spot.replaceWith((life ??= new Life()).el);
  document.body.dataset.page = steps[page] ? 'steps' : 'settings';
  if (body) $('.body').scrollTop = at;
  // The keyboard stays where it was: on the same field, or on the control in the same place when the list around it changed.
  if (field && field !== 'own') document.getElementById(field)?.focus(); else if (!field && nth >= 0) { const next = all()[nth] ?? all().at(-1); if (next && next.tagName === tag && !(next as HTMLButtonElement).disabled) next.focus(); }
}
async function go(p: string): Promise<void> {
  timers.forEach(clearTimeout); timers = [];
  const r = await pilot.call('home:info'); info = r.ok;
  if (p !== page) { choice = null; const b = document.querySelector('.body'); if (b) b.scrollTop = 0; }
  page = steps[p] || pages[p] ? p : 'General';
  if (page === 'model') source = info.settings.provider === 'local' ? 'local' : 'key';
  draw();
  if (page === 'open') later(openTime, () => void go('intro'));
  if (page === 'intro') later(introTime, () => void go(info.settings.ready ? 'About' : 'welcome'));
  if (['access', 'General', 'Voice'].includes(page)) void watchPermissions();
  if (page === 'Sound triggers' || tryingSounds) void trySounds();
  if (['model', 'Model'].includes(page)) { const online = info.settings.provider; tab = labels.some(([id]) => id === online) ? online : labels.find(([id]) => info.hasKey[id])?.[0] ?? tab; draw(); void checkLocal(); void loadOffers(); }
}
/** The person allows things in another window, so this page keeps looking while it is open. */
async function watchPermissions(): Promise<void> {
  const r = await pilot.call('permissions'); if (!['access', 'General', 'Voice'].includes(page)) return;
  if (r.ok && JSON.stringify(r.ok) !== JSON.stringify(permissions)) { permissions = r.ok; draw(); }
  // Everything is allowed and Asku is already set up, so this window has done its job.
  if (page === 'access' && info.settings.ready && r.ok?.screen === 'granted' && r.ok.control === 'granted') return later(1200, () => pilot.send('home:done'));
  later(1500, () => void watchPermissions());
}
async function checkLocal(): Promise<void> { const r = await pilot.call('local:state'); if (r.ok) local = r.ok; if (['model', 'Model'].includes(page) && document.activeElement?.tagName !== 'INPUT') draw(); }
const note = (id: string, text: string, bad = false) => { const n = document.getElementById(id); if (n) { n.textContent = text; n.classList.toggle('bad', bad); } };

async function use(provider: ProviderId, model: string): Promise<void> { choice = { provider, model }; await save(choice); draw(); }
async function saveKey(b: HTMLButtonElement): Promise<void> {
  const key = $<HTMLInputElement>('#key').value.trim(), t = tab; if (!key) return $('#key').focus();
  b.innerHTML = knot(22, 'loop'); b.disabled = true;
  const r = await pilot.call('key:check', t, key);
  if (r.error) { b.textContent = 'Check and save'; b.disabled = false; return note('keynote', r.error, true); }
  const kept = await pilot.call('key:set', t, key); if (kept.error) { b.textContent = 'Check and save'; b.disabled = false; return note('keynote', kept.error, true); }
  info.hasKey = kept.ok; const list: string[] = offers[t] = r.ok.models;
  // A key is there to be used, so it takes over right away with the suggested model it offers.
  const mine = suggestions.filter((s) => s.provider === t && list.includes(s.model)), model = (mine.find((s) => s.best) ?? mine[0])?.model ?? '';
  if (model) await use(t, model); else draw();
  note('keynote', model ? 'The key works. Asku uses it first from now on. You can pick another model here.' : 'The key works. Choose a model from the list.');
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
let recording: (() => void) | null = null;
/** Listens for the new keys on the button only. Esc, Tab, a click elsewhere or a second press of the button leave it as it was. */
function recordShortcut(b: HTMLElement): void {
  if (recording) return recording();
  b.textContent = 'Press the keys';
  const stop = () => { recording = null; removeEventListener('keydown', hear, true); b.removeEventListener('blur', stop); void go(page); };
  const hear = (e: KeyboardEvent) => {
    if (e.key === 'Tab') return;   // focus moves on, and that ends it
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape') return stop();
    const keys = shortcutOf(e); if (!keys) return;
    if (keys === 'no') { b.textContent = mac() ? 'Add Control, Option or Command' : 'Add Ctrl or Alt'; return; }
    void save({ shortcut: keys }).then(stop);
  };
  recording = stop; addEventListener('keydown', hear, true); b.addEventListener('blur', stop);
}

document.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.id === 'autotask') auto.task = t.value; else if (t.id === 'autotime') auto.time = t.value; });
document.addEventListener('click', async (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!b) return; const d = b.dataset, s = info?.settings;
  if (d.to) return go(d.to);
  if (d.link) return void pilot.call('link', d.link);
  if (d.source) { source = d.source as typeof source; if (source === 'key') choice = info.hasKey[tab] ? { provider: tab, model: suggestions.find((x) => x.provider === tab && x.best)?.model ?? '' } : { provider: tab, model: '' }; else if (local?.have.length) choice = { provider: 'local', model: have(local.best) ? local.best : local.have[0]! }; if (choice && usable()) await save(choice); return draw(); }
  if (d.uselocal) { choice = { provider: 'local', model: d.uselocal }; await save(choice); return draw(); }
  if (d.get) {
    pulling = { model: d.get, done: 0, total: 0 }; draw();
    const r = await pilot.call('local:get', d.get); pulling = null; await checkLocal();
    if (r.ok) { choice = { provider: 'local', model: d.get }; await save(choice); }
    draw(); if (r.error && !/abort/i.test(r.error)) note('localnote', r.error, true); return;
  }
  if (d.drop) { const r = await pilot.call('local:remove', d.drop); if (r.ok) info.settings = r.ok; choice = null; return void checkLocal(); }
  if (d.tab) { tab = d.tab as ProviderId; draw(); return void loadOffers(); }
  if (d.model) return use(tab, d.model);
  if (d.set) { await save({ [d.set]: d.value } as Partial<Settings>); return draw(); }
  if (d.color) { await save({ color: d.color }); void paintIcon(d.color); return draw(); }
  if (d.ask) { b.disabled = true; const r = await pilot.call('permissions', d.ask); if (r.ok) permissions = r.ok; return draw(); }
  if (d.switch) { const on = b.getAttribute('aria-checked') !== 'true', g = d.switch.split('.')[1] as Guard | undefined; b.setAttribute('aria-checked', String(on)); return void save(g ? { askFor: { ...s.askFor, [g]: on } } : ({ [d.switch]: on } as Partial<Settings>)); }
  if (d.unblock) { await save({ blockedApps: s.blockedApps.filter((_, i) => i !== Number(d.unblock)) }); return draw(); }
  if (d.forget) { await save({ memory: s.memory.filter((_, i) => i !== Number(d.forget)) }); return draw(); }
  if (d.unword) { await save({ words: s.words.filter((_, i) => i !== Number(d.unword)) }); return draw(); }
  if (d.day) { const n = Number(d.day); auto.days = auto.days.includes(n) ? auto.days.filter((x) => x !== n) : [...auto.days, n].sort(); b.setAttribute('aria-pressed', String(auto.days.includes(n))); return; }
  if (d.auto) { const r = await pilot.call('auto:set', d.auto, b.getAttribute('aria-checked') !== 'true'); if (r.ok) info.settings = r.ok; return draw(); }
  if (d.trigger) { await save({ triggers: s.triggers.map((t) => (t.id === d.trigger ? { ...t, on: !t.on } : t)) }); return draw(); }
  if (d.untrigger) { await save({ triggers: s.triggers.filter((t) => t.id !== d.untrigger) }); return draw(); }
  if (d.unwatch) { const r = await pilot.call('watch:stop', d.unwatch); if (r.ok) info.settings = r.ok; return draw(); }
  if (d.autodrop) { const r = await pilot.call('auto:delete', d.autodrop); if (r.ok) info.settings = r.ok; return draw(); }
  if (d.autostart) return void pilot.call('auto:start', d.autostart);
  if (d.route) return void pilot.call('route:start', d.route);
  if (d.reroute) return void pilot.call('route:again', d.reroute);
  if (d.unroute) { const r = await pilot.call('route:delete', d.unroute); if (r.ok) s.routes = r.ok; return draw(); }
  if (d.entry) { openEntry = openEntry === d.entry ? '' : d.entry; return draw(); }
  if (await smartHomeClick(d, { info, save, draw })) return;
  switch (d.act) {
    case 'finish': if (choice?.model && usable()) await save(choice); return pilot.send('home:done');
    case 'autoadd': { const r = await pilot.call('auto:add', auto); if (r.error) return note('autonote', r.error, true); info.settings = r.ok; auto.task = ''; return draw(); }
    case 'key': return saveKey(b);
    case 'addmodel': { const v = $<HTMLInputElement>('#repo').value.trim(); if (!v) return $('#repo').focus(); (b as HTMLButtonElement).disabled = true; const r = await pilot.call('local:add', v); (b as HTMLButtonElement).disabled = false; if (r.error) return note('localnote', r.error, true); info.settings = r.ok; return draw(); }
    case 'nopull': return void pilot.call('local:stop');
    case 'nokey': { const r = await pilot.call('key:set', tab, ''); if (r.ok) info.hasKey = r.ok; delete offers[tab]; if (info.settings.provider === tab && local?.have.length) await use('local', have(local.best) ? local.best : local.have[0]!); choice = null; return draw(); }
    case 'custom': $('#customform').hidden = false; return $('#base').focus();
    case 'connect': {
      const base = $<HTMLInputElement>('#base').value.trim(), key = $<HTMLInputElement>('#basekey').value.trim();
      if (!/^https?:\/\//.test(base)) return note('customnote', 'The address starts with http:// or https://', true);
      const r = await pilot.call('key:check', 'custom', key, base); if (r.error) return note('customnote', r.error, true);
      if (key) await pilot.call('key:set', 'custom', key);
      const all = r.ok.models as string[]; await save({ customBase: base, provider: 'custom', model: all[0] ?? '' }); choice = null; draw(); return note('customnote', `Connected. Using ${all[0] ?? 'its model'}.`);
    }
    case 'speed': {
      b.innerHTML = knot(20, 'loop'); b.disabled = true; const r = await pilot.call('speed:check'); b.disabled = false; b.textContent = 'Run again';
      return note('speed', r.error ?? (r.ok.works ? `One step takes ${(r.ok.ms / 1000).toFixed(1)} seconds with ${info.settings.model}` : `${info.settings.model} answered in ${(r.ok.ms / 1000).toFixed(1)} seconds but didn’t use the tool. Try a suggested model`), !!r.error || !r.ok?.works);
    }
    case 'block': { const v = $<HTMLInputElement>('#block').value.trim(); if (v) { await save({ blockedApps: [...s.blockedApps, v] }); draw(); } return; }
    case 'forget': await save({ memory: [] }); return draw();
    case 'usageall': usageAll = !usageAll; return draw();
    case 'clearusage': await pilot.call('usage:clear'); info.usage = {}; return draw();
    case 'clearalgo': if (!sure) { sure = true; setTimeout(() => { if (sure) { sure = false; draw(); } }, 6000); return draw(); } sure = false; await save({ memory: [], words: [] }); await pilot.call('log:clear'); info.log = []; return draw();
    case 'undetail': await save({ details: noDetails }); return draw();
    case 'unwords': await save({ words: [] }); return draw();
    case 'clearlog': await pilot.call('log:clear'); info.log = []; return draw();
    case 'shortcut': return recordShortcut(b);
  }
});
document.addEventListener('change', async (e) => {
  const t = e.target as HTMLInputElement;
  if (t.id === 'own') { await save({ color: t.value }); void paintIcon(t.value); draw(); }
  if (t.dataset.detail) {
    // Only the note and the button change, so Tab goes on to the next field.
    const k = t.dataset.detail as Detail, v = t.value.trim(); await save({ details: { ...info.settings.details, [k]: v } }); const kept = info.settings.details[k];
    note('minenote', v && !kept ? `That doesn’t look like your ${detailNames[k]}, so it isn’t saved.` : '', true); $('#mineclear').hidden = !Object.values(info.settings.details).some(Boolean); return;
  }
  if (t.id === 'hisname') { const v = t.value.trim(); await save({ name: v }); t.value = info.settings.name; t.title = v && !info.settings.name ? 'A name has 2 to 20 letters, at most two words, and is no command word or app.' : ''; return; }
  if (t.id === 'language') void save({ language: t.value });
  if (t.id === 'any' && t.value) await use(tab, t.value);
});
let typing = 0;
document.addEventListener('input', (e) => { const t = e.target as HTMLTextAreaElement; if (t.id === 'ci') { clearTimeout(typing); typing = window.setTimeout(() => void save({ instructions: t.value }), 400); } });
document.addEventListener('keydown', (e) => { if (!enters(e)) return; const id = (e.target as HTMLElement).id, act = { key: 'key', block: 'block', base: 'connect', basekey: 'connect', repo: 'addmodel', autotask: 'autoadd' }[id]; if (act) document.querySelector<HTMLElement>(`[data-act="${act}"]`)?.click(); });

let glassy: Look | null = null;
const flow = glass('home:glass', () => { const side = document.querySelector('.side'); return glassy?.glass && side ? [['side', side, glassy.dark ? '#1c1c1e33' : '#ffffff33']] : []; });
pilot.on('look', (l: Look) => { glassy = l; applyLook(l); life?.repaint(); flow(); });
new MutationObserver(() => flow(400)).observe(document.querySelector('#root')!, { childList: true }); addEventListener('resize', () => flow(200));
pilot.on('home:page', (p: string) => void go(p));
pilot.on('home:changed', () => { if (page === 'Logbook' || page === 'Algorithm' || page === 'Usage' || (page === 'Instructions' && !/^(?:INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '')) || (page === 'Automations' && document.activeElement?.tagName !== 'INPUT') || page === 'Sound triggers') void go(page); });
pilot.on('local:progress', (p: typeof pulling) => { if (pulling) { pulling = p; if (['model', 'Model'].includes(page) && document.activeElement?.tagName !== 'INPUT') draw(); } });
