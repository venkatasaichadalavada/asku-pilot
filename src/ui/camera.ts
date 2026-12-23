import { FaceDetector, HandLandmarker } from '@mediapipe/tasks-vision';
import { People, mostSeen, once, shapeOf, winner, type CameraDo, type Shape, type Someone, type Spot } from '../core/camera.ts';
import { $, applyLook, asku, esc, pilot, type Look } from './shared.ts';

/**
 * Lies over the camera app's window and keeps names and scores above people's heads. It looks at what that window shows,
 * so Asku never uses the camera himself. The pictures are used here and nowhere else: never saved, never sent.
 */
const v = $<HTMLVideoElement>('#v'), people = new People(), hands: Record<Shape, string> = { rock: '✊', paper: '✋', scissors: '✌️' };
let faces: FaceDetector | null = null, palms: HandLandmarker | null = null, still = 0;
const later = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const say = (t: string) => { $('#call').innerHTML = t ? `<span>${esc(t)}</span>` : ''; };

interface Game { goal: number; players: number[]; rival: number | null; watching: boolean; seen: Map<number, Shape[]>; shown: Map<number, Shape>; rivalShows: Shape | null; won: number | null; over: boolean }
let game: Game | null = null, match = 0;

async function begin(source: string): Promise<void> {
  const look0 = { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: source, maxWidth: 1600, maxHeight: 1200, maxFrameRate: 30 } };
  try { v.srcObject = await navigator.mediaDevices.getUserMedia({ video: look0 as unknown as MediaTrackConstraints, audio: false }); await v.play(); }
  catch (e) { console.warn(e); pilot.send('camera:blind'); return; }
  const files = { wasmLoaderPath: new URL('vision/vision_wasm_internal.js', location.href).href, wasmBinaryPath: new URL('vision/vision_wasm_internal.wasm', location.href).href };
  const read = async (n: string) => new Uint8Array(await (await fetch(`vision/${n}`)).arrayBuffer());
  const make = async (delegate: 'GPU' | 'CPU') => {
    faces ??= await FaceDetector.createFromOptions(files, { baseOptions: { modelAssetBuffer: await read('face.tflite'), delegate }, runningMode: 'IMAGE', minDetectionConfidence: 0.5 });
    palms ??= await HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetBuffer: await read('hand.task'), delegate }, runningMode: 'IMAGE', numHands: 3 });
  };
  try { await make('GPU'); } catch { try { await make('CPU'); } catch (e) { console.error(e); return note('The camera works, but finding faces does not work on this computer.'); } }
  document.body.dataset.ready = '1';
  requestAnimationFrame(look);
}
function note(t: string, ms = 0): void { $('#hint').textContent = t; clearTimeout(still); if (ms) still = window.setTimeout(() => note(''), ms); }

/** The model sees a small square, so people further back are lost in a wide picture. The left and right parts are searched up close too. */
const close = new OffscreenCanvas(384, 384), near = close.getContext('2d', { willReadFrequently: true })!;
const cut = new OffscreenCanvas(256, 256), pen = cut.getContext('2d', { willReadFrequently: true })!;
function find(w: number, h: number) {
  const s = Math.min(w, h), found = [];
  for (const [x, y, side] of [[(w - Math.max(w, h)) / 2, (h - Math.max(w, h)) / 2, Math.max(w, h)], [0, 0, s], [w - s, h - s, s]] as const) {
    pen.fillRect(0, 0, 256, 256); pen.drawImage(v, x, y, side, side, 0, 0, 256, 256);
    for (const d of faces!.detect(cut as unknown as HTMLCanvasElement).detections) {
      const b = d.boundingBox, k = side / 256; if (!b) continue;
      const bw = b.width * k, bh = b.height * k; found.push({ x: (x + b.originX * k) / w, y: (y + b.originY * k) / h, w: bw / w, h: bh / h, ...(d.keypoints[2] ? { nose: { x: (x + d.keypoints[2].x * side) / w, y: (y + d.keypoints[2].y * side) / h } } : {}), sure: d.categories[0]?.score ?? 0 });
    }
  }
  return once(found);
}
let last = -1;
function look(now: number): void {
  requestAnimationFrame(look);
  if (v.readyState < 2 || v.currentTime === last || !faces) return;
  last = v.currentTime;
  const w = v.videoWidth, h = v.videoHeight;
  if (!w || !h) return;
  people.update(find(w, h), now);
  const here = people.here(now);
  if (game?.watching && palms) {
    const g = game, players = here.filter((p) => g.players.includes(p.id));
    // Each player is looked at up close, from above the head to well below it.
    for (const p of players) {
      const side = Math.min(h, Math.max(h * 0.55, p.box.w * w * 5.5)), cx = (p.box.x + p.box.w / 2) * w, left = Math.min(w - side, Math.max(0, cx - side / 2)), top = Math.min(h - side, Math.max(0, p.box.y * h - side * 0.12));
      near.fillRect(0, 0, 384, 384); near.drawImage(v, left, top, side, side, 0, 0, 384, 384);
      let best: { shape: Shape; d: number } | null = null;
      for (const hand of palms.detect(close as unknown as HTMLCanvasElement).landmarks) {
        const shape = shapeOf(hand), x = (left + hand[9]!.x * side) / w, d = Math.abs(p.box.x + p.box.w / 2 - x);
        // A hand that is closer to the other player is theirs.
        if (shape && !players.some((o) => o !== p && Math.abs(o.box.x + o.box.w / 2 - x) < d) && (!best || d < best.d)) best = { shape, d };
      }
      if (best) g.seen.set(p.id, [...(g.seen.get(p.id) ?? []), best.shape]);
    }
  }
  tags(here);
}

let spot: Spot = 'head', told = '';
/** Where on the face a label sits: above the head, or right over the nose, mouth or chin. */
const part: Record<Spot, number> = { head: -0.42, nose: 0.5, mouth: 0.74, chin: 1.04 };
const nodes = new Map<number, { el: HTMLElement; x: number; y: number; html: string }>();
function tags(here: Someone[]): void {
  const f = { w: innerWidth, h: innerHeight, dx: 0, dy: 0 };
  for (const [id, n] of nodes) if (!here.some((p) => p.id === id)) { n.el.remove(); nodes.delete(id); }
  for (const p of here) {
    const on = spot === 'head' ? null : p.box.nose, x = f.dx + (on?.x ?? p.box.x + p.box.w / 2) * f.w, above = f.dy + (spot === 'nose' && on ? on.y - p.box.h * 0.05 : p.box.y + p.box.h * part[spot]) * f.h, tall = nodes.get(p.id)?.el.firstElementChild?.getBoundingClientRect().height ?? 34, y = Math.max(above, tall + 40), playing = game?.players.includes(p.id), shape = game?.shown.get(p.id);
    const html = `<div>${p.caption ? `<small>${esc(p.caption)}</small>` : ''}<span class="row">${p.name || playing ? `<b>${esc(p.name || `Player ${game!.players.indexOf(p.id) + 1}`)}</b>` : ''}${playing || p.points ? `<span class="pts ${game?.won === p.id ? 'up' : ''}">${p.points}</span>` : ''}${shape ? `<span class="hand">${hands[shape]}</span>` : ''}</span></div>`;
    let n = nodes.get(p.id);
    if (!n) { const el = document.createElement('div'); $('#heads').append(el); nodes.set(p.id, n = { el, x, y, html: '' }); }
    // Eased a little, so a label rides with the head instead of shaking with every measurement.
    const k = Math.hypot(x - n.x, y - n.y) > 160 ? 1 : 0.35; n.x += (x - n.x) * k; n.y += (y - n.y) * k;
    n.el.style.transform = `translate(${n.x}px,${n.y}px)`; n.el.className = `tag ${game?.over && game.won === p.id ? 'won' : ''}`;
    if (n.html !== html) { n.html = html; n.el.innerHTML = html; }
  }
  const now = `${here.length},${here.filter((p) => p.name || p.caption).length}`;
  if (now !== told) { told = now; pilot.send('camera:seen', here.length, here.filter((p) => p.name || p.caption).length); }
}
function rival(): void {
  const r = $('#rival'), g = game; r.hidden = !g || g.rival === null; if (r.hidden || !g) return;
  r.innerHTML = `${g.rivalShows ? `<span class="hand">${hands[g.rivalShows]}</span>` : ''}<span class="face">${asku(g.won === -1 ? 'yay' : g.over ? 'sad' : g.watching ? 'hear' : 'idle')}</span><span class="pts ${g.won === -1 ? 'up' : ''}">${g.rival}</span><b>Asku</b>`;
}

/** Two people play each other. One person alone plays Asku. */
async function play(goal: number): Promise<void> {
  const mine = ++match, on = () => mine === match && game !== null; game = null; rival(); say('');
  pilot.send('camera:playing', true);
  for (let i = 0; i < 100 && !people.here(performance.now()).length; i++) { if (i === 5) note('Come into the picture to play.'); await later(100); if (mine !== match) return; }
  const here = people.here(performance.now()).sort((a, b) => b.box.w - a.box.w).slice(0, 2).sort((a, b) => a.box.x - b.box.x);
  if (!here.length) { pilot.send('camera:playing', false); return note('I can’t see anyone to play with.', 4000); }
  for (const p of people.list) p.points = 0;
  const g: Game = game = { goal, players: here.map((p) => p.id), rival: here.length === 1 ? 0 : null, watching: false, seen: new Map(), shown: new Map(), rivalShows: null, won: null, over: false };
  note(`First to ${goal}. Show your hand on “Shoot”.`); rival(); await later(1300);
  const name = (id: number) => (id === -1 ? 'Asku' : people.list.find((p) => p.id === id)?.name || `Player ${g.players.indexOf(id) + 1}`);
  while (on()) {
    g.seen.clear(); g.shown.clear(); g.rivalShows = null; g.won = null; rival();
    for (const w of ['Rock', 'Paper', 'Scissors']) { say(w); await later(620); if (!on()) return; }
    say('Shoot!'); await later(180); g.watching = true; rival(); await later(1000); g.watching = false; if (!on()) return;
    const shapes = g.players.map((id) => mostSeen(g.seen.get(id) ?? []));
    const lost = shapes.findIndex((s) => !s);
    if (lost >= 0) { say(`I didn’t see ${g.players.length === 1 ? 'your' : `${name(g.players[lost]!)}’s`} hand`); await later(1900); continue; }
    g.players.forEach((id, i) => g.shown.set(id, shapes[i]!));
    if (g.rival !== null) g.rivalShows = (['rock', 'paper', 'scissors'] as const)[crypto.getRandomValues(new Uint32Array(1))[0]! % 3]!;
    const r = winner(shapes[0]!, g.rivalShows ?? shapes[1]!), id = r === 0 ? null : r === 1 ? g.players[0]! : g.rival !== null ? -1 : g.players[1]!;
    g.won = id; let points = 0;
    if (id === -1) points = ++g.rival!; else if (id !== null) { const p = people.list.find((x) => x.id === id); if (p) points = ++p.points; }
    g.over = points >= g.goal; rival();
    say(id === null ? 'Tie!' : g.over ? `${name(id)} wins the game!` : `${name(id)} scores`);
    if (g.over) { pilot.send('camera:playing', false); note('Say “play again” for a rematch.'); return; }
    await later(2300);
  }
}
function stop(): void { match++; game = null; rival(); say(''); note(''); pilot.send('camera:playing', false); }

function act(c: CameraDo): void {
  const now = performance.now();
  switch (c.do) {
    case 'names': people.call(c.names, now); if (c.names.length > 1) note('Wrong way round? Say “swap names”.', 5000); return;
    case 'place': spot = c.at; return;
    case 'swap': return people.swap(now);
    case 'caption': { const p = people.find(c.name) ?? people.here(now)[0]; if (p) p.caption = c.text.slice(0, 60); return; }
    case 'point': { const p = people.find(c.name); if (p) p.points = Math.max(0, p.points + c.by); else note(`I don’t know who ${c.name} is.`, 4000); return; }
    case 'reset': stop(); for (const p of people.list) p.points = 0; return;
    case 'play': void play(c.goal); return;
    case 'stop': return stop();
  }
}
// Names said while the camera was still starting wait for the first faces.
const early: CameraDo[] = [];
const drain = async () => { while (!document.body.dataset.ready || !people.here(performance.now()).length) { await later(120); if (!early.length) return; if (early.some((c) => c.do === 'play') && document.body.dataset.ready) break; } await later(500); for (const c of early.splice(0)) act(c); };
pilot.on('camera:do', (list: CameraDo[]) => { if (document.body.dataset.ready && people.here(performance.now()).length) return list.forEach(act); early.push(...list); if (early.length === list.length) void drain(); });
pilot.on('look', (l: Look) => applyLook(l));
addEventListener('pagehide', () => (v.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop()));
pilot.on('camera:look', (source: string) => void begin(source));
pilot.send('camera:ready');
