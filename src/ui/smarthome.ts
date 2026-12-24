import { commandProblem, shortcutHint, type HomeCommand } from '../core/smarthome.ts';
import type { HomeInfo, Settings } from '../core/state.ts';
import { $, esc, pilot } from './shared.ts';

/** The Smart home page of Settings: what is said for a device at home, and what it runs. Also the switch for reminders. */
const form: { id: string; phrase: string; kind: HomeCommand['kind']; target: string; method: 'GET' | 'POST' } = { id: '', phrase: '', kind: 'shortcut', target: '', method: 'GET' };
const kindNames: Record<HomeCommand['kind'], string> = { shortcut: 'Shortcut', web: 'Web address', route: 'Route' };
const does = (c: HomeCommand) => (c.kind === 'shortcut' ? `Runs the Shortcut “${esc(c.target)}”` : c.kind === 'route' ? `Runs your route “${esc(c.target)}”` : `Calls ${esc(c.target)} (${c.method})`);
/** What the boxes hold, kept before the page is drawn again. */
const keep = () => { const p = document.querySelector<HTMLInputElement>('#hcphrase'), t = document.querySelector<HTMLInputElement | HTMLSelectElement>('#hctarget'); if (p) form.phrase = p.value; if (t) form.target = t.value; };

export function smartHomePage(info: HomeInfo): string {
  const s = info.settings, mac = info.platform === 'mac', kinds = (mac ? ['shortcut', 'web', 'route'] : ['web', 'route']) as HomeCommand['kind'][]; if (!kinds.includes(form.kind)) form.kind = kinds[0]!;
  const target = form.kind === 'route' ? `<select id="hctarget" aria-label="Route">${s.routes.length ? s.routes.map((r) => `<option value="${esc(r.name)}" ${r.name === form.target ? 'selected' : ''}>${esc(r.name)}</option>`).join('') : '<option value="">No routes yet</option>'}</select>`
    : `<input id="hctarget" maxlength="600" spellcheck="false" placeholder="${form.kind === 'shortcut' ? 'The Shortcut’s name, such as Lights off' : 'http://192.168.1.20/light/off'}" aria-label="${form.kind === 'shortcut' ? 'Shortcut name' : 'Web address'}" value="${esc(form.target)}" style="flex:1">`;
  return `<h2>Smart home</h2><p>Say “turn off my lights” and Asku runs what you tied to those words. ${mac ? `${shortcutHint} Asku finds a Shortcut with such a name by himself.` : 'Tie what you say to a web address your hub gives you, or to a route you recorded, such as pressing the switch on the Alexa site.'}</p>`
    + `<div class="auto"><input id="hcphrase" maxlength="80" placeholder="What you say, such as “my lights off”" aria-label="What you say" value="${esc(form.phrase)}" style="width:100%;box-sizing:border-box">`
    + `<div class="autorow"><div class="seg" role="group" aria-label="What it runs">${kinds.map((k) => `<button data-hckind="${k}" aria-pressed="${k === form.kind}">${kindNames[k]}</button>`).join('')}</div>${form.kind === 'web' ? `<div class="seg" role="group" aria-label="How it is called">${(['GET', 'POST'] as const).map((m) => `<button data-hcmethod="${m}" aria-pressed="${m === form.method}">${m}</button>`).join('')}</div>` : ''}</div>`
    + `<div class="autorow">${target}<button class="b p" data-act="hcadd">${form.id ? 'Save' : 'Add'}</button>${form.id ? '<button class="b" data-act="hccancel">Cancel</button>' : ''}</div><p class="fine" id="hcnote"></p></div>`
    + (s.homeCommands.length ? `<div class="list">${s.homeCommands.map((c) => `<div class="li"><div><b>${esc(c.phrase)}</b><small style="overflow-wrap:anywhere">${does(c)}</small></div><button class="b p" data-hctry="${esc(c.id)}">Try</button><button class="b" data-hcedit="${esc(c.id)}">Edit</button><button class="b" data-hcdrop="${esc(c.id)}">Remove</button></div>`).join('')}</div>` : '')
    + '<p class="fine">A web address is called exactly as it is written here, with nothing added to it. Addresses of devices on your own network are fine. The first time a command runs, Asku shows what it will do and asks. He says what he ran, not that a light changed, because he cannot see your home.</p>';
}
/** The switch that also puts reminders into the system's own list, for the Automations page. */
export function remindRow(info: HomeInfo): string {
  const mac = info.platform === 'mac', on = info.settings.alsoRemind, title = mac ? 'Also add reminders to Apple Reminders' : 'Also add reminders to Windows';
  return `<div class="list"><div class="li"><div><b>${title}</b><small>${mac ? 'So they reach your phone too. The first time, macOS asks whether Asku Pilot may use Reminders' : 'Into Microsoft To Do when it is installed, otherwise your calendar app opens with it'}</small></div><button class="sw" role="switch" aria-checked="${on}" aria-label="${title}" data-switch="alsoRemind"></button></div></div>`;
}

type Tools = { info: HomeInfo; save(c: Partial<Settings>): Promise<void>; draw(): void };
/** A press on this page. True when it was one of its buttons. */
export async function smartHomeClick(d: DOMStringMap, t: Tools): Promise<boolean> {
  const list = t.info.settings.homeCommands, say = (text: string) => { const n = document.getElementById('hcnote'); if (n) { n.textContent = text; n.classList.add('bad'); } };
  if (d.hckind) { keep(); form.kind = d.hckind as HomeCommand['kind']; form.target = ''; t.draw(); return true; }
  if (d.hcmethod) { keep(); form.method = d.hcmethod === 'POST' ? 'POST' : 'GET'; t.draw(); return true; }
  if (d.hctry) { void pilot.call('home:try', d.hctry); return true; }
  if (d.hcdrop) { await t.save({ homeCommands: list.filter((c) => c.id !== d.hcdrop) }); if (form.id === d.hcdrop) Object.assign(form, { id: '', phrase: '', target: '' }); t.draw(); return true; }
  if (d.hcedit) { const c = list.find((x) => x.id === d.hcedit); if (c) Object.assign(form, { id: c.id, phrase: c.phrase, kind: c.kind, target: c.target, method: c.method }); t.draw(); $('#hcphrase').focus(); return true; }
  if (d.act === 'hccancel') { Object.assign(form, { id: '', phrase: '', target: '' }); t.draw(); return true; }
  if (d.act !== 'hcadd') return false;
  keep(); const c = { phrase: form.phrase.trim(), kind: form.kind, target: form.target.trim() }, bad = commandProblem(c); if (bad) { say(bad); return true; }
  const plain = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\b(?:my|the|please)\b/g, ' ').replace(/\s+/g, ' ').trim();
  if (list.some((x) => x.id !== form.id && plain(x.phrase) === plain(c.phrase))) { say('You have a command for those words already.'); return true; }
  // A change makes it new: it shows what it will do once more.
  const it: HomeCommand = { ...c, id: form.id || crypto.randomUUID(), method: form.method, tried: false };
  await t.save({ homeCommands: form.id ? list.map((x) => (x.id === form.id ? it : x)) : [...list, it] });
  Object.assign(form, { id: '', phrase: '', target: '' }); t.draw(); return true;
}
