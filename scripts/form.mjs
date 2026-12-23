// A real web form, filled in by the app through the screen like a person would. Uses the mouse and keyboard for about 20 seconds.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { join } from 'node:path';
import electron from 'electron';
import { check, sleep, startApp, until } from './drive.mjs';

const port = 9950 + Math.floor(Math.random() * 40);
const page = spawn(electron, [join('scripts', 'form-window.cjs'), `--remote-debugging-port=${port}`], { stdio: ['ignore', 'inherit', 'inherit'] });
const target = await until(() => fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((x) => x.url.includes('form.html')), () => null), 15000);
await sleep(600);
// Windows keeps a program started from a script behind the others, so the helper brings the form forward.
if (process.platform === 'win32') {
  const h = spawn('native\\win\\bin\\asku-helper.exe', { stdio: ['pipe', 'pipe', 'inherit'] });
  h.stdin.write(`${JSON.stringify({ id: 1, method: 'focus', params: { pid: page.pid } })}\n`);
  await Promise.race([new Promise((r) => h.stdout.on('data', (d) => { if (String(d).includes('"id":1')) r(); })), sleep(6000)]); h.stdin.end(); await sleep(200);
}
const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
let n = 0; const waiting = new Map(); ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d.result?.result?.value); };
const read = (e) => new Promise((r) => { waiting.set(++n, r); ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression: e, returnByValue: true } })); });

let screenText = '', turn = 0;
const id = (role, name) => Number(new RegExp(`^(\\d+) ${role} "${name}`, 'm').exec(screenText)?.[1]);
const plan = [
  // The first look wakes the page's list of controls, so give it a moment as a model would after an empty screen.
  () => ({ name: 'act', args: { say: 'Looking', steps: [{ do: 'wait', seconds: 1 }] } }),
  () => ({ name: 'act', args: { say: 'Filling the form', steps: [
    { do: 'fill', id: id('textfield', 'Full name'), text: 'Maya Chen' }, { do: 'fill', id: id('textfield', 'Email'), text: 'maya@example.com' }, { do: 'fill', id: id('popup', 'Country'), text: 'India' },
    ...(/ slider "Month/i.test(screenText) ? [{ do: 'fill', id: id('slider', '[Mm]onth'), text: '04' }, { do: 'fill', id: id('slider', '[Dd]ay'), text: '09' }, { do: 'fill', id: id('slider', '[Yy]ear'), text: '1998' }] : []),
    { do: 'fill', id: id('radio', 'Student'), text: 'on' }, { do: 'fill', id: id('checkbox', 'Send me news'), text: 'off' }, { do: 'fill', id: id('checkbox', 'Vegetarian'), text: 'on' }, { do: 'fill', id: id('textarea', 'Notes') || id('textfield', 'Notes'), text: 'Arriving late' } ] } }),
  () => ({ name: 'act', args: { say: 'Submitting', steps: [{ do: 'click', id: id('button', 'Submit') }] } }),
  () => 'Left it for you to submit.',
];
const server = createServer((req, res) => { let body = ''; req.on('data', (d) => { body += d; }); req.on('end', () => {
  if (req.url.endsWith('/models')) return res.end(JSON.stringify({ data: [{ id: 'scripted' }] }));
  const m = JSON.parse(body).messages, last = m.slice(m.findLastIndex((x) => x.role === 'assistant') + 1);
  screenText = last.map((x) => (typeof x.content === 'string' ? x.content : x.content.filter((p) => p.type === 'text').map((p) => p.text).join('\n'))).join('\n');
  if (turn === 1 || turn === 2) console.log(`note  screen for answer ${turn + 1}: ${screenText.replace(/\n/g, ' | ').slice(0, 2600)}`);
  const a = plan[turn++]?.() ?? 'Done.'; res.writeHead(200, { 'content-type': 'text/event-stream' });
  const delta = typeof a === 'string' ? { content: a } : { tool_calls: [{ index: 0, id: `c${turn}`, function: { name: a.name, arguments: JSON.stringify(a.args) } }] };
  res.end(`data: ${JSON.stringify({ choices: [{ delta }] })}\n\ndata: [DONE]\n\n`);
}); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const app = startApp({ ready: true, provider: 'custom', model: 'scripted', customBase: `http://127.0.0.1:${server.address().port}/v1`, speed: 'fast' });
try {
  const bar = await app.open('bar'); await sleep(900);
  await bar.run('window.pilot.send("bar:open")'); await until(() => bar.run('!!document.querySelector("#ask")')); await read('window.focus()'); const t = performance.now();
  await bar.run('window.pilot.send("bar:submit","fill in the form")');
  const said = () => bar.run('document.querySelector(".say")?.innerText ?? ""');
  check('stops before Submit', await until(async () => /Don’t/.test(await said()), 25000), `${Math.round(performance.now() - t)} ms, ${await said()}`);
  const v = JSON.parse(await read('JSON.stringify({n:n.value,e:e.value,c:c.value,b:b.value,s:t2.checked,w:w.checked,v:v.checked,m:m.value})'));
  for (const [name, ok] of [['replaces old text', v.n === 'Maya Chen'], ['types an email', v.e === 'maya@example.com'], ['chooses from a menu', v.c === 'India'], ['sets a date', v.b === '1998-04-09'], ['picks a radio button', v.s], ['clears a checkbox', v.w === false], ['ticks a checkbox', v.v], ['writes notes', v.m === 'Arriving late']]) check(name, ok, JSON.stringify(v));
  await bar.run('document.querySelector("[data-act=no]")?.click()'); await sleep(600);
  check('a no leaves the form unsent', !/submitted/.test(await read('document.title')));
} catch (e) { check('ran to the end', false, e.stack); }
page.kill(); server.close(); server.closeAllConnections();
await app.end();
