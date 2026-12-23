// Whole tasks on a real desktop: a scripted model answers over HTTP, and the app works in the test bench window.
// On a Mac the program that runs it needs Screen Recording and Accessibility. Takes about 30 seconds and uses the mouse and keyboard.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { check, sleep, startApp, until } from './drive.mjs';

const act = (say, ...steps) => ({ name: 'act', args: { say, steps } });
let screenText = '', asked = 0, turn = 0, plan = [], took = [];
const id = (role, name = '') => Number(new RegExp(`^(\\d+) ${role}${name ? ` "${name}` : ''}`, 'm').exec(screenText)?.[1]);
/** Each plan is a list of answers. An answer is a tool call, or words that end the task. */
const plans = {
  'save my name': [() => act('Filling the form', { do: 'type', id: id('textfield'), text: 'Maya Chen' }, { do: 'click', id: id('button', 'Save') }), () => (/Saved Maya Chen/.test(screenText) ? 'Saved as Maya Chen.' : 'It did not save.')],
  'send it': [() => act('Sending', { do: 'click', id: id('button', 'Send') }), () => (/Sent Maya Chen/.test(screenText) ? 'Sent.' : 'Left unsent.')],
  'which one': [() => ({ name: 'ask_user', args: { question: 'Which list?', choices: ['Work', 'Home'] } }), () => `You picked ${/Home/.test(screenText) ? 'Home' : 'something else'}.`],
  'show me how to save': [() => ({ name: 'draw', args: { marks: [{ kind: 'circle', id: id('button', 'Save') }, { kind: 'note', id: id('button', 'Save'), text: 'Press Save when your name is in.' }] } }), () => 'It is the first button.'],
  'take your time': [() => act('Waiting', { do: 'key', keys: 'right' }, { do: 'wait', seconds: 6 }), () => 'Finished waiting.'],
};
const server = createServer((req, res) => {
  let body = ''; req.on('data', (d) => { body += d; }); req.on('end', () => {
    if (req.url.endsWith('/models')) return res.end(JSON.stringify({ data: [{ id: 'scripted' }] }));
    const m = JSON.parse(body).messages, last = m.slice(m.findLastIndex((x) => x.role === 'assistant') + 1);
    screenText = last.map((x) => (typeof x.content === 'string' ? x.content : x.content.filter((p) => p.type === 'text').map((p) => p.text).join('\n'))).join('\n');
    asked++; const a = plan[turn++]?.() ?? 'Done.';
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const delta = typeof a === 'string' ? { content: a } : { tool_calls: [{ index: 0, id: `c${asked}`, function: { name: a.name, arguments: JSON.stringify(a.args) } }] };
    res.end(`data: ${JSON.stringify({ choices: [{ delta }] })}\n\ndata: ${JSON.stringify({ choices: [], usage: { prompt_tokens: 100, completion_tokens: 20 } })}\n\ndata: [DONE]\n\n`);
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));

const mac = process.platform === 'darwin', bin = mac ? 'native/mac/bin/test-bench' : 'native\\win\\bin\\test-bench.exe';
if (mac) execFileSync('swiftc', ['-swift-version', '5', 'native/mac/TestBench.swift', '-o', bin], { stdio: 'inherit' });
else execFileSync(`${process.env.WINDIR}\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe`, ['/nologo', '/target:winexe', `/out:${bin}`, '/reference:System.Windows.Forms.dll', '/reference:System.Drawing.dll', 'native\\win\\TestBench.cs'], { stdio: 'inherit' });
const bench = spawn(bin, [], { env: { ...process.env, BENCH_SECONDS: '55' }, stdio: 'ignore' });
await sleep(900);
// Windows keeps a program started from a script behind the others, so the helper brings the test window forward.
if (!mac) {
  const h = spawn('native\\win\\bin\\asku-helper.exe', { stdio: ['pipe', 'pipe', 'inherit'] });
  h.stdin.write(`${JSON.stringify({ id: 1, method: 'focus', params: { pid: bench.pid } })}\n`);
  await Promise.race([new Promise((r) => h.stdout.on('data', (d) => { if (String(d).includes('"id":1')) { console.log(`note  ${String(d).trim()}`); r(); } })), sleep(6000)]);
  h.stdin.end(); await sleep(200);
}
const app = startApp({ ready: true, provider: 'custom', model: 'scripted', customBase: `http://127.0.0.1:${server.address().port}/v1`, speed: process.argv[2] ?? 'balanced' });
try {
  const bar = await app.open('bar'), overlay = await app.open('overlay'); await sleep(900);
  const said = () => bar.run('document.querySelector(".say")?.innerText ?? ""'), sees = (r, ms) => until(async () => r.test(await said()), ms);
  await bar.picture('30-head');
  const say = async (words) => {
    plan = plans[words]; turn = 0;
    await bar.run('window.pilot.send("bar:close"); window.pilot.send("bar:open")'); await until(() => bar.run('!!document.querySelector("#ask")')); await sleep(150);
    await bar.run(`(()=>{const i=document.querySelector('#ask');i.focus();i.value=${JSON.stringify(words)};i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))})()`);
    took.push(performance.now());
  };
  await say('save my name'); await sleep(350); await bar.picture('31-working'); await overlay.picture('32-pointer');
  check('fills a form and presses Save', await sees(/Saved as Maya Chen/, 9000), `${Math.round(performance.now() - took.at(-1))} ms, ${await said()}`); await sleep(400); await bar.picture('33-reply');
  const seen = () => { if (/did not|unsent/.test(plan.at(-1)())) console.log(`note  what the model was told: ${screenText.slice(0, 900)}`); };
  seen();

  await say('send it'); check('stops before sending', await sees(/\bSend\b[\s\S]*Don’t/, 6000), await said()); await sleep(400); await bar.picture('34-approve');
  await bar.run('document.querySelector("[data-act=no]").click()'); check('a no leaves it unsent', await sees(/Left unsent/, 6000), await said());
  await say('send it'); await sees(/\bSend\b[\s\S]*Don’t/, 6000); await bar.run('document.querySelector("[data-act=yes]").click()'); check('a yes sends it', await sees(/^Sent\./, 6000), await said()); seen();

  await say('which one'); check('asks a question', await sees(/Which list/, 6000)); await sleep(400); await bar.picture('35-ask');
  await bar.run('document.querySelector("[data-answer=Home]").click()'); check('uses the answer', await sees(/picked Home/, 6000), await said());

  await say('show me how to save'); check('draws on the screen', await until(() => overlay.run('document.querySelectorAll(".note,.ring").length === 2'), 6000)); await sleep(1300); await overlay.picture('36-drawing');

  await say('take your time'); await sees(/Waiting/, 5000); await sleep(900); spawnSync(bin, ['--nudge']);
  check('lets go when the person moves the mouse', await sees(/You have control/, 2500), await said()); await sleep(400); await bar.picture('37-paused');
  await bar.run('document.querySelector("[data-act=resume]")?.click()'); check('carries on after Continue', await sees(/Finished waiting/, 9000), await said());

  await say('take your time'); await sees(/Waiting/, 5000); await sleep(900); const t = performance.now(); spawnSync(bin, ['--escape']);
  check('stops on Escape twice', await sees(/Stopped/, 2500), `${Math.round(performance.now() - t)} ms, ${await said()}`);
} catch (e) { check('ran to the end', false, e.stack); }
bench.kill(); server.close(); server.closeAllConnections();
await app.end();
