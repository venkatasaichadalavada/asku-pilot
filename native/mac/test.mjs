// Drives the Mac helper against the test bench. Needs Screen Recording and Accessibility for the program that runs it.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const bin = (n) => fileURLToPath(new URL(`./bin/${n}`, import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (name, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${more ? `  (${more})` : ''}`); };

const helper = spawn(bin('asku-helper'), [], { stdio: ['pipe', 'pipe', 'inherit'] });
const waiting = new Map(), events = []; let next = 1;
createInterface({ input: helper.stdout }).on('line', (l) => { const m = JSON.parse(l); if (m.event) events.push(m); else { waiting.get(m.id)?.(m); waiting.delete(m.id); } });
const call = (method, params = {}) => new Promise((done) => { const id = next++; waiting.set(id, done); helper.stdin.write(`${JSON.stringify({ id, method, params })}\n`); });
const look = async (o = {}) => (await call('snapshot', { maxEdge: 1280, quality: 0.7, image: false, elements: true, limit: 180, excludePids: [], ...o })).result;
const find = (s, role, name) => s.elements.find((e) => e.role === role && e.name.includes(name));

const allowed = (await call('permissions')).result;
if (allowed.screen !== 'granted' || allowed.control !== 'granted') { console.log('Skipped: allow Screen Recording and Accessibility first.', allowed); helper.kill(); process.exit(2); }

const bench = spawn(bin('test-bench'), [], { env: { ...process.env, BENCH_SECONDS: '40' }, stdio: 'ignore' });
let s; for (let i = 0; i < 40; i++) { await sleep(100); s = await look(); if (s.window === 'Asku Test Bench') break; }
check('sees the front window', s.window === 'Asku Test Bench', s.window);

const t = []; for (let i = 0; i < 5; i++) { const a = performance.now(); const r = await look({ image: true }); t.push(Math.round(performance.now() - a)); s = r; }
check('takes a picture', s.image?.w === 1280 && s.image.jpeg.length > 20000, `${s.image?.w}x${s.image?.h}, ${t.join(' ')} ms`);
check('finds the controls', find(s, 'button', 'Save') && find(s, 'checkbox', 'Remind') && s.elements.some((e) => e.role === 'textfield'), `${s.elements.length} elements`);

const field = s.elements.find((e) => e.role === 'textfield');
await call('type', { element: field.id, text: 'Maya Chén 👋' });
await call('click', { element: find(s, 'button', 'Save').id, button: 'left', count: 1, restorePointer: true }).then((r) => check('presses without moving the pointer', r.result?.method === 'action', JSON.stringify(r)));
s = await look(); check('types into a field', !!find(s, 'text', 'Saved Maya Chén 👋'), s.elements.filter((e) => e.role === 'text').map((e) => e.name).join(' | '));

await call('click', { element: find(s, 'checkbox', 'Remind').id, button: 'left', count: 1, restorePointer: true });
s = await look(); check('ticks a check box', find(s, 'checkbox', 'Remind')?.value === 'on');

const area = s.elements.find((e) => e.role === 'textarea');
await call('type', { element: area.id, text: 'first line\nsecond line' });
s = await look(); check('types two lines', s.elements.find((e) => e.role === 'textarea')?.value === 'first line\nsecond line', JSON.stringify(s.elements.find((e) => e.role === 'textarea')?.value));
await call('key', { keys: 'cmd+a' }); await call('type', { text: 'replaced' });
s = await look(); check('uses a shortcut', s.elements.find((e) => e.role === 'textarea')?.value === 'replaced', s.elements.find((e) => e.role === 'textarea')?.value);

const send = find(s, 'button', 'Send'), box = send.rect;
const under = (await call('element_at', { x: box[0] + box[2] / 2, y: box[1] + box[3] / 2 })).result;
check('names what is under a point', under.name === 'Send', JSON.stringify(under));
const top = s.elements.find((e) => e.role === 'textarea').rect;
await call('click', { x: top[0] + 60, y: top[1] - 32, button: 'left', count: 1, restorePointer: true });
s = await look(); check('clicks with the pointer', !!find(s, 'text', 'Tapped 1'), s.elements.filter((e) => e.role === 'text').map((e) => e.name).join(' | '));

const secret = s.elements.find((e) => e.role === 'password');
check('hides password fields', secret && secret.value === '');
check('refuses to type a password', (await call('type', { element: secret.id, text: 'x' })).error?.code === 'blocked');
check('refuses an unknown element', (await call('click', { element: 999999, button: 'left', count: 1 })).error?.code === 'stale');
check('refuses an unknown key', (await call('key', { keys: 'cmd+banana' })).error?.code === 'bad_request');
check('refuses other links', (await call('open_url', { url: 'file:///etc/passwd' })).error?.code === 'bad_request');
check('never reports its own input', !events.some((e) => e.event === 'user_input'), JSON.stringify(events.filter((e) => e.event === 'user_input')));

bench.kill(); const gone = new Promise((r) => helper.on('exit', () => r(true))); helper.stdin.end();
check('ends with the app', await Promise.race([gone, sleep(2000).then(() => false)]));
console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
