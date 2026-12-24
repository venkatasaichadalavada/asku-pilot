import { clock, keptNote } from '../core/notes.ts';
import { firstTime, soundNames, type Trigger } from '../core/triggers.ts';
import { esc, pilot } from './shared.ts';

/**
 * On the bar, for as long as he takes notes of a call: "Taking notes" with the time, and a way to stop. It is its own
 * element, put back under Asku whenever the bar is drawn again, so it never flickers and never goes missing.
 */
export function notesSign(since: () => number): void {
  const el = document.createElement('div'); el.className = 'noting'; el.setAttribute('role', 'status');
  el.innerHTML = '<i aria-hidden="true"></i><span>Taking notes</span><b></b><button class="b" aria-label="Stop taking notes">Stop</button>';
  el.querySelector('button')!.addEventListener('click', (e) => { e.stopPropagation(); pilot.send('bar:submit', 'stop taking notes'); });
  const root = document.querySelector('#root')!, time = el.querySelector('b')!;
  const place = () => {
    const from = since();
    if (!from) { if (el.isConnected) el.remove(); return; }
    time.textContent = clock(Date.now() - from);
    const top = root.querySelector(':scope > .top'); if (top && top.nextElementSibling !== el) top.after(el);
  };
  new MutationObserver(place).observe(root, { childList: true }); setInterval(place, 500); place();
}

/** The sentence about notes on the Voice page: where the words go, by name. */
export const notesNote = (mac: boolean, goesTo: string | null) => `<h3>Notes of a call</h3><p class="fine">${mac ? `Say “take notes of this call” and Asku writes down what this computer plays and what you say, until you say “stop taking notes”, the call’s window closes, or three hours have passed. The bar shows “Taking notes” the whole time, and macOS shows its own sign in the menu bar. Please tell the others that notes are being taken. ${esc(keptNote(goesTo))}` : 'Taking notes of a call works on a Mac for now. On Windows Asku can’t hear what the computer plays yet.'}</p>`;

/** Settings, Sound triggers. `heard` is the last line of the Try area. */
export function soundsPage(o: { mac: boolean; micOn: boolean; triggers: Trigger[]; told: boolean; heard: string }): string {
  if (!o.mac) return '<h2>Sound triggers</h2><p>Start a task with two claps, a finger snap or a whistle.</p><p class="fine">Sound triggers work on a Mac for now. On Windows Asku can’t listen for claps yet.</p>';
  const rows = o.triggers.map((t) => `<div class="li"><div><b>${esc(soundNames[t.sound][0]!.toUpperCase() + soundNames[t.sound].slice(1))}</b><small>${esc(t.task)}</small></div><button class="b" data-untrigger="${esc(t.id)}">Remove</button><button class="sw" role="switch" aria-checked="${t.on}" aria-label="On" data-trigger="${esc(t.id)}"></button></div>`).join('');
  return `<h2>Sound triggers</h2><p>Start a task with a sound. Say it to Asku: “when I clap twice, pause the music”, “if I snap twice, next song”, “when I whistle, lock the screen”. He can listen for two claps, three claps, two finger snaps and a whistle.</p>${o.triggers.length ? `<div class="list">${rows}</div>` : '<p class="fine">No sound triggers yet.</p>'}<h3>Try</h3><p class="fine">Clap, snap or whistle, and see what Asku hears. Nothing starts while this page is open.</p><div class="tell" role="status" aria-live="polite"><b id="heardsound">${esc(o.micOn ? o.heard || 'Listening…' : 'The microphone is off, so Asku hears no sounds. Turn it on with the microphone button on Asku.')}</b></div><p class="fine">${esc(firstTime)} He listens for the pattern only: two sounds evenly apart, with quiet before and after. While the computer plays loudly, a clap has to be loud too. During notes of a call and while a task is running, no trigger starts.${o.told ? '' : ' The sound itself is never kept or sent anywhere.'}</p>`;
}
