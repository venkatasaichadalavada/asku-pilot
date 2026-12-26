import type { BarState } from '../core/state.ts';
import { restingBar } from '../core/state.ts';
import { bold } from '../core/personal.ts';
import { enters, escStep, walk } from '../core/keys.ts';
import { glass, type Piece } from './glass.ts';
import { Life } from './life.ts';
import { notesSign } from './listen.ts';
import { $, I, applyLook, dots, esc, money, pilot, seconds, type Look, type Mood } from './shared.ts';

/**
 * What stays on screen: Asku in a glass circle, and his words under it. The field appears only to type in.
 * The main process owns the state; this page draws it and reports what the person does.
 */
let s: BarState = restingBar, look: Look | null = null, draft = '', sent: string[] = [], back = -1, naming = false, showSteps = false;

const life = new Life();
/** Clear glass for him and his buttons, and more milky glass under words, so they stay easy to read on any background. */
const flow = glass('bar:glass', () => {
  if (!look?.glass || look.surface !== 'glass') return [];
  const clear = look.dark ? '#1c1c1e40' : '#ffffff40', milky = look.dark ? '#1c1c1ecc' : '#ffffffcc', list: Piece[] = [];
  const top = document.querySelector('.top.open'); if (top) list.push(['field', top, milky]); else for (const h of document.querySelectorAll('.head')) list.push(['asku', h, clear]);
  document.querySelectorAll<HTMLElement>('.side .rb').forEach((b, i) => list.push([`b${i}`, b, clear]));
  const say = document.querySelector('.say'); if (say) list.push(['say', say, milky]); return list;
});
const mood = (): Mood => (s.mode === 'approve' || s.mode === 'soon' || s.mode === 'ask' || s.mode === 'more' ? 'ask' : s.mode === 'paused' ? 'wait' : s.mode === 'problem' ? 'sad' : s.mode === 'reply' ? (s.wave ? 'wave' : s.reply === 'Stopped.' ? 'idle' : 'yay') : s.listening ? 'hear' : s.mode === 'work' ? 'work' : 'idle');
const button = (act: string, label: string, icon: string, c = '') => `<button class="rb ${c}" data-act="${act}" aria-label="${label}" title="${label}">${icon}</button>`;
const mic = () => button('mic', s.listening ? 'Microphone is on. Click to turn it off' : 'Microphone is off. Click to turn it on', s.listening ? I.mic : I.micoff, s.listening ? 'live' : 'deaf');
/** Record a route. Green while he watches, and then it stops the way “done” does. */
const route = () => button('route', s.recording ? 'Stop recording' : 'Record a route', s.recording ? I.recstop : I.rec, s.recording ? 'live' : '');
/** Seen without pointing at him: green while he listens, red and crossed out while he can't hear a thing. */
const ear = () => `<i class="ear ${s.listening ? 'on' : 'off'}">${s.listening ? I.mic : I.micoff}</i>`;

function words(): string {
  if (s.mode === 'soon' && s.sending) return `<div class="say card" role="alertdialog" aria-label="Sending in two seconds"><div class="going"><span class="ring" aria-hidden="true"></span><div><h3>Sending this</h3><p class="q">${esc(s.sending.where)}</p></div></div><div class="quote">${esc(s.sending.text)}</div><div class="row"><button class="b p" data-act="unsend">Don’t send</button><button class="b" data-act="sendnow">Send now</button></div></div>`;
  if (s.listening && s.heard) return `<div class="say heard" role="status" aria-label="Heard">${esc(s.heard)}</div>`;
  switch (s.mode) {
    case 'work': return `<div class="say small has" role="status"><span>${esc(s.status || 'Working')}${dots}</span><button class="halt" data-act="stop" aria-label="Stop" title="Stop"></button></div>`;
    case 'paused': return `<div class="say" role="alertdialog" aria-label="You have control"><p>You have control. I’ll wait.</p><div class="row"><button class="b p" data-act="resume">Continue</button><button class="b" data-act="stop">Stop here</button></div></div>`;
    case 'approve': {
      const a = s.approval!;
      return `<div class="say card" role="alertdialog" aria-label="${esc(a.title)}"><h3>${esc(a.title)}</h3>${a.detail ? `<p class="q">${esc(a.detail)}</p>` : ''}${a.preview ? `<div class="quote">${esc(a.preview)}</div>` : ''}<div class="row"><button class="b p" data-act="yes">${esc(a.yes) || { send: 'Send', delete: 'Delete', pay: 'Yes, go ahead', system: 'Change it', install: 'Install' }[a.guard]}</button><button class="b" data-act="no">Don’t</button><button class="b" data-act="type">Change something</button></div></div>`;
    }
    case 'ask': if (s.soon) return `<div class="say card" role="alertdialog" aria-label="Starting soon"><h3>${esc(s.soon)}</h3><p class="q">Your automation starts in 10 seconds</p><div class="row"><button class="b p count" data-answer="start">Start now</button><button class="b" data-answer="skip">Skip</button></div></div>`;
      return `<div class="say card" role="alertdialog" aria-label="${esc(s.question)}"><h3>${esc(s.question)}</h3><div class="row">${s.choices.map((c, i) => `<button class="b ${i ? '' : 'p'}" data-answer="${esc(c)}" title="${c.length > 40 ? esc(c) : ''}">${esc(c)}</button>`).join('')}<button class="b" data-act="type">${s.choices.length ? 'Something else' : 'Answer'}</button></div></div>`;
    case 'more': return `<div class="say card" role="alertdialog" aria-label="Keep going?"><h3>This is taking a while. Keep going?</h3><p class="q">${esc(s.status)}</p><div class="row"><button class="b p" data-act="more">Keep going</button><button class="b" data-act="enough">Stop</button></div></div>`;
    case 'problem': return `<div class="say card" role="alert"><h3>${esc(s.problem?.title)}</h3><p class="q">${esc(s.problem?.text)}</p><div class="row"><button class="b p" data-page="${esc(s.problem?.page)}">${s.problem?.page.startsWith('allow:') ? 'Turn it on' : 'Open settings'}</button><button class="b" data-act="again">Try again</button><button class="b" data-act="close">Close</button></div></div>`;
    case 'reply': {
      if (naming) return `<div class="say card"><button class="x" data-act="unname" aria-label="Cancel" title="Cancel">${I.x}</button><h3>Name this route</h3><p class="q">Say or type its name to run it again.</p><div class="name"><input id="name" maxlength="60" placeholder="Morning tabs" aria-label="Route name"><button class="b p" data-act="name">Save</button></div></div>`;
      const meta = [s.steps.length ? seconds(s.ms) : '', s.steps.length ? money(s.cost) : ''].filter(Boolean).join(', ');
      return `<div class="say answer" role="status"><button class="x" data-act="close" aria-label="Close" title="Close">${I.x}</button><p>${bold(esc(s.reply))}</p>${s.steps.length ? `<div class="foot"><button data-act="steps" aria-expanded="${showSteps}">${s.steps.length} ${s.steps.length === 1 ? 'step' : 'steps'}, ${meta}</button>${s.canSave ? '<button data-act="save">Save as a route</button>' : ''}</div>` : ''}${showSteps ? `<ul>${s.steps.map((x) => `<li>${esc(x.text)}<span>${(x.ms / 1000).toFixed(1)} s</span></li>`).join('')}</ul>` : ''}</div>`;
    }
    default: return '';   // the green ring already says that he is listening
  }
}

let shown = '', told = '';
function draw(): void {
  const typing = s.mode === 'type' || open, busy = s.mode === 'work' || s.mode === 'paused' || s.mode === 'approve' || s.mode === 'soon' || s.mode === 'ask' || s.mode === 'more';
  const hint = busy ? (s.mode === 'approve' ? 'Say yes, or what to change' : s.mode === 'ask' ? 'Your answer' : 'Add or change something') : 'Tell Asku what to do';
  const field = $<HTMLInputElement>('#ask'), had = field && document.activeElement === field, at = field?.selectionStart ?? 0;
  const html = `<div class="top ${typing ? 'open' : ''} ${busy ? 'busy-now' : ''}"><button class="head ${s.listening ? 'ears' : ''}" data-act="type" aria-label="Asku. Click to type" title="${typing ? '' : 'Click to type'}"></button>${typing ? '' : ear()}${typing ? `<input id="ask" autocomplete="off" aria-label="Tell Asku what to do" placeholder="${hint}">${mic()}${busy ? button('stop', 'Stop', '', 'stop') : button('go', 'Start', I.up, 'go')}` : `<span class="side">${button('type', 'Type', I.pen)}${mic()}${s.recording ? route() : busy ? button('stop', 'Stop', '', 'stop') : `${route()}${button('settings', 'Settings', I.gear)}${button('hide', 'Hide', I.x)}`}</span>`}</div>`, say = words(), root = $('#root');
  // What has not changed stays as it is, so a button never disappears from under the mouse while words come in.
  // The words too: drawn again they would drop in again, and flicker with every word he hears.
  if (html !== shown || !root.firstElementChild) { root.innerHTML = html + say; shown = html; } else if (say !== told || !root.querySelector(':scope > .say') !== !say) { root.querySelector(':scope > .say')?.remove(); root.insertAdjacentHTML('beforeend', say); }
  told = say;
  flow(); document.querySelector('.head')!.append(life.el); life.be(mood());
  if (typing) {
    const i = $<HTMLInputElement>('#ask'); i.value = draft;
    if (had || fresh) { i.focus(); i.setSelectionRange(fresh ? draft.length : at, fresh ? draft.length : at); }
    fresh = false;
  }
  $<HTMLInputElement>('#name')?.focus();
}
/** The field can be opened over any state, for example to change something while Asku works. */
let open = false, fresh = false;
const openField = () => { if (s.mode === 'rest') { fresh = true; pilot.send('bar:open'); return; } open = true; fresh = true; pilot.send('bar:open'); draw(); };

function submit(): void {
  const t = draft.trim();
  if (!t) return;
  sent = [t, ...sent.filter((x) => x !== t)].slice(0, 30); back = -1; draft = ''; open = false; naming = false; showSteps = false;
  pilot.send('bar:typing', false); pilot.send('bar:submit', t);
}

pilot.on('look', (l: Look) => { look = l; applyLook(l); life.repaint(); draw(); });
const sounds = { true: new Audio('sounds/start.m4a'), false: new Audio('sounds/stop.m4a') }; for (const a of Object.values(sounds)) { a.preload = 'auto'; a.volume = 0.6; }
const chime = (on: boolean) => { if (look?.sounds === false) return; for (const a of Object.values(sounds)) a.pause(); const a = sounds[`${on}`]; a.currentTime = 0; void a.play().catch(() => { /* no speaker, no sound */ }); };
pilot.on('bar:state', (n: BarState) => {
  const was = s; s = n; if (was.listening !== n.listening) chime(n.listening);
  if (n.mode === 'type' && was.mode !== 'type') fresh = true;
  if (n.mode !== was.mode && (n.mode === 'reply' || n.mode === 'rest' || n.mode === 'problem')) { open = false; naming = false; showSteps = false; }
  // Only the words change while Asku works, so the head and field are left alone and nothing flickers.
  if (was.mode === n.mode && was.listening === n.listening && was.recording === n.recording && !naming && n.mode !== 'reply') { const old = document.querySelector('.say'); const html = words(); if (old && html) { if (told !== html) { old.outerHTML = html; told = html; flow(); } } else draw(); } else draw();
});
/** The shortcut asks for the field while something else is on screen, a question for example. */
pilot.on('bar:type', () => { if (s.mode === 'type' || open) return $<HTMLInputElement>('#ask')?.focus(); open = true; fresh = true; draw(); });
notesSign(() => s.notes);
pilot.on('bar:level', (v: number) => document.documentElement.style.setProperty('--level', String(v)));

document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
  if (dragged) return;
  if (b.dataset.answer !== undefined) return pilot.send('bar:answer', b.dataset.answer);
  if (b.dataset.page) return pilot.send('bar:settings', b.dataset.page);
  switch (b.dataset.act) {
    case 'type': return openField();
    case 'go': return submit();
    case 'mic': return pilot.send('bar:mic');
    case 'route': return pilot.send('bar:route');
    case 'stop': open = false; return pilot.send('bar:stop');
    case 'resume': return pilot.send('bar:resume');
    case 'yes': return pilot.send('bar:approve', true);
    case 'no': return pilot.send('bar:approve', false);
    case 'unsend': return pilot.send('bar:soon', false);
    case 'sendnow': return pilot.send('bar:soon', true);
    case 'more': return pilot.send('bar:more', true);
    case 'enough': return pilot.send('bar:more', false);
    case 'again': return pilot.send('bar:again');
    case 'close': return pilot.send('bar:close');
    case 'settings': return pilot.send('bar:settings', 'General');
    case 'hide': return pilot.send('bar:hide');
    case 'steps': showSteps = !showSteps; return draw();
    // The keyboard only: the answer stays, because the name is asked for on top of it.
    case 'save': naming = true; pilot.send('bar:open', true); return draw();
    case 'unname': naming = false; return draw();
    case 'name': return void saveName();
  }
});
async function saveName(): Promise<void> { const n = $<HTMLInputElement>('#name').value.trim(); if (!n) return; await pilot.call('route:save', n); naming = false; draw(); }

document.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.id === 'ask') { draft = t.value; pilot.send('bar:typing', !!draft); } });
document.addEventListener('keydown', (e) => {
  const field = (e.target as HTMLElement).id;
  if (enters(e) && field === 'name') return void saveName();
  if (enters(e) && field === 'ask') return submit();
  if (e.key.toLowerCase() === 'd' && (look?.platform === 'mac' ? e.metaKey : e.ctrlKey)) { e.preventDefault(); return pilot.send('bar:mic'); }
  if (field === 'ask' && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && sent.length && !e.isComposing) {
    // The main process hears about it like about typed words, so a task that is about to start waits here too.
    e.preventDefault(); back = walk(back, sent.length, e.key === 'ArrowUp'); draft = sent[back] ?? ''; (e.target as HTMLInputElement).value = draft; pilot.send('bar:typing', !!draft); return;
  }
  if (e.key === 'Escape' && !e.isComposing) {
    switch (escStep({ mode: s.mode, naming, draft, open })) {
      case 'unsend': return pilot.send('bar:soon', false);
      case 'unname': naming = false; return draw();
      case 'clear': draft = ''; back = -1; pilot.send('bar:typing', false); return draw();
      case 'shut': open = false; return draw();
      case 'close': return pilot.send('bar:close');
    }
  }
});

/**
 * The window is larger than what it shows, so it lets the mouse through everywhere else. Near Asku his buttons are out. They
 * take up a generous area and stay a moment after the mouse has left, so a hand that is not perfectly straight still gets there.
 */
let over = false, leaving: ReturnType<typeof setTimeout> | null = null;
const reach = (e: MouseEvent, sel: string, by: number) => [...document.querySelectorAll(sel)].some((n) => { const b = n.getBoundingClientRect(); return b.width > 0 && e.clientX > b.left - by && e.clientX < b.right + by && e.clientY > b.top - by && e.clientY < b.bottom + by; });
const near = (yes: boolean) => {
  flow(); if (yes) { if (leaving) clearTimeout(leaving); leaving = null; document.body.classList.add('near'); }
  else if (!leaving && document.body.classList.contains('near')) leaving = setTimeout(() => { leaving = null; document.body.classList.remove('near'); flow(); }, 600);
};
const under = (e: MouseEvent) => {
  const out = document.body.classList.contains('near'), by = reach(e, '.top', 4) || (out && reach(e, '.side', 16)), now = by || !!(e.target as HTMLElement).closest?.('.say,.noting') || drag !== null;
  near(by); if (now !== over) { over = now; pilot.send('bar:over', now); }
};
document.addEventListener('mousemove', (e) => { under(e); if (drag !== null) { const d = e.screenX - drag; if (Math.abs(d) > 4) dragged = true; if (dragged) pilot.send('bar:drag', d); } });
document.addEventListener('mouseleave', () => { near(false); if (over && drag === null) { over = false; pilot.send('bar:over', false); } });

/** Dragging the head or the bar parks it in a corner. */
let drag: number | null = null, dragged = false;
document.addEventListener('mousedown', (e) => { dragged = false; if ((e.target as HTMLElement).closest('.top') && !(e.target as HTMLElement).closest('input,.rb')) drag = e.screenX; });
document.addEventListener('mouseup', () => { if (drag !== null && dragged) pilot.send('bar:drag', null); drag = null; setTimeout(() => { dragged = false; }); });

pilot.send('bar:ready');
draw();

/** An empty field that nobody types in folds back into the circle after four seconds. Words in it, or the mouse on it, keep it open. */
let touched = Date.now(), wasTyping = false;
for (const happening of ['input', 'keydown', 'pointerdown', 'pointermove']) document.addEventListener(happening, () => { touched = Date.now(); }, true);
setInterval(() => {
  const typing = s.mode === 'type' || open; if (typing !== wasTyping) { wasTyping = typing; touched = Date.now(); }
  if (!typing || draft || naming || over || Date.now() - touched < 4000) return;
  touched = Date.now(); open = false; if (s.mode === 'type') pilot.send('bar:fold'); else draw();
}, 500);
