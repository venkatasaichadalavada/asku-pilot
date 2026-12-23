import { I, asku, knot } from './shared.ts';

const pointer = '<svg viewBox="0 0 44 44"><path d="M5 5 L39 19 L23 24 L17 39 Z"/><path class="fold" d="M5 5 L23 24 L17 39 Z"/></svg>';
const letters = (t: string) => [...t].map((c, i) => `<i style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</i>`).join('');

/** The name: Asku flies in on a dotted line, lands, and the words come after him. */
export const openPage = () => `<div id="open"><div class="sky"><svg class="trail" viewBox="0 0 940 660"><mask id="reveal"><path class="draw-on" pathLength="1" d="M-60 560C130 600 190 470 300 430S470 520 520 400S480 220 470 193"/></mask><path mask="url(#reveal)" class="dots" d="M-60 560C130 600 190 470 300 430S470 520 520 400S480 220 470 193"/></svg><div class="flier"><div class="lean">${asku('fly')}</div></div></div><h1><span class="limeline">${letters('Asku Pilot')}</span><span class="inkline">Asku Pilot</span></h1><div class="byline">by ${knot(30, 'draw')} <b>rentuku</b></div></div>`;

/** The intro shows the real thing in small: a request, Asku's pointer at work, and a poster that builds itself. */
export const introPage = () => `<div id="film"><div class="desk"><div class="mb"><i></i><i></i><i></i></div>
<div class="win"><div class="tb"><i></i><i></i><i></i></div><div class="paper"><span class="glow"></span><span class="ring"></span><b class="l1">MUSIC</b><b class="l2">NIGHT</b><em>Live bands until late</em></div></div>
<div class="who"><span class="hd"><span class="a1">${asku('hear')}</span><span class="a2">${asku('work')}</span><span class="a3">${asku('yay')}</span></span><span class="mic">${I.mic}</span></div>
<div class="ln q1"><span>Make a poster for our music night</span></div><div class="ln q2">Designing it</div><div class="ln q3">Done. It’s ready.</div>
<div class="ptr">${pointer}</div></div><p class="cap">Say it. Asku does it.</p><button class="b" id="skip" data-to="welcome">Skip</button></div>`;

export const openTime = 4100, introTime = 7600;
