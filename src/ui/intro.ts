import { $, I, asku } from './shared.ts';

/** The intro: five small windows, each finished as Asku flies over it, and then he lands in his place. */
const film: [x: number, y: number, words: string, inside: string][] = [
  [11, 70, 'Checked the list', '<ul><li>Book the room</li><li>Print badges</li><li>Call Maya</li></ul>'],
  [30, 46, 'Added December', '<div class="fb"><s style="--h:45%"></s><s style="--h:58%"></s><s style="--h:70%"></s><s style="--h:96%"></s></div>'],
  [50, 72, 'Booked Friday', `<div class="fg">${'<u></u>'.repeat(11)}<u class="hit"></u>${'<u></u>'.repeat(3)}</div>`],
  [70, 46, 'Sent the email', '<div class="fm"><i></i><i></i><i></i><b>Sent</b></div>'],
  [89, 70, 'Sorted the photos', '<div class="fp"><s></s><s></s><s></s><s></s></div>'],
];

export const introPage = () => `<div id="film"><svg><path/></svg>${film.map((f) => `<div class="fc" style="left:${f[0]}%;top:${f[1]}%"><div class="fw">${f[3]}</div><p>${f[2]}</p></div>`).join('')}<div id="hero">${asku('fly')}</div><div id="land"><span class="head">${asku('idle')}</span><span class="field">Tell Asku what to do</span><span class="rb">${I.mic}</span></div><button class="b" id="skip" data-to="welcome">Skip</button></div>`;

export function playIntro(done: () => void): void {
  const f = $('#film'), hero = $('#hero'), W = f.clientWidth, H = f.clientHeight, up = Math.min(150, H * 0.24);
  const points = film.map((c): [number, number] => [(W * c[0]) / 100, (H * c[1]) / 100 - up]);
  let d = `M-90 ${H * 0.9}`, p: [number, number] = [-90, H * 0.9];
  for (const q of points) { const m = (p[0] + q[0]) / 2; d += `C${m} ${p[1]} ${m} ${q[1]} ${q[0]} ${q[1]}`; p = q; }
  d += `C${p[0] + W * 0.13} ${p[1]} ${p[0] + W * 0.06} 66 ${W / 2 - 180} 66`;
  const path = document.querySelector<SVGPathElement>('#film path')!, cards = [...f.querySelectorAll('.fc')];
  path.setAttribute('d', d);
  const length = path.getTotalLength();
  const near = points.map((q) => { let best = 0, least = Infinity; for (let k = 0; k <= 300; k++) { const a = path.getPointAtLength((length * k) / 300), e = Math.hypot(a.x - q[0], a.y - q[1]); if (e < least) { least = e; best = k / 300; } } return best; });
  const land = () => { cards.forEach((c) => c.classList.add('did')); f.classList.add('landed'); setTimeout(() => { if (f.isConnected) done(); }, 1700); };
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return land();
  const start = performance.now(), ms = 5400;
  let before = path.getPointAtLength(0);
  const step = () => {
    if (!f.isConnected) return;
    const t = Math.min(1, (performance.now() - start) / ms), k = t < 0.5 ? 0.4 * t + 1.2 * t * t : 1 - (0.4 * (1 - t) + 1.2 * (1 - t) ** 2), a = path.getPointAtLength(length * k);
    const lean = Math.max(-24, Math.min(24, (a.x - before.x) * 2.2)), size = k > 0.86 ? 1 - ((k - 0.86) / 0.14) * 0.72 : 1;
    before = a;
    hero.style.transform = `translate(${a.x}px,${a.y}px) translate(-50%,-50%) rotate(${lean}deg) scale(${size})`;
    cards.forEach((c, i) => { if (k > near[i]! - 0.015) c.classList.add('did'); });
    if (t < 1) requestAnimationFrame(step); else land();
  };
  requestAnimationFrame(step);
}
