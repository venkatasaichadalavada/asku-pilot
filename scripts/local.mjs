// Downloads the model Settings suggests for this computer, as a person would, and does one real task with it in the test window. About 3 GB.
import { execFileSync, spawn } from 'node:child_process';
import { check, sleep, startApp, until } from './drive.mjs';

const mac = process.platform === 'darwin', bench = spawn(mac ? 'native/mac/bin/test-bench' : 'native\\win\\bin\\test-bench.exe', [], { env: { ...process.env, BENCH_SECONDS: '900' }, stdio: 'ignore' });
const app = startApp({ ready: true }), bar = await app.open('bar'); await sleep(800);
try {
  await bar.run('window.pilot.send("bar:settings","Model")'); const home = await app.open('home'); await sleep(1500);
  // The list changes as models are tested, so no name is written here: the one offered first is taken.
  const id = await home.run('(document.querySelector("[data-get].p") ?? document.querySelector("[data-get]"))?.dataset.get ?? ""');
  if (!/^[\w.-]+$/.test(id)) throw new Error('Settings offers no model to download on this computer');
  const row = () => home.run(`document.querySelector("[data-get='${id}'],[data-drop='${id}'],[data-act=nopull]")?.closest(".lm")?.innerText ?? ""`);
  await home.run(`document.querySelector("[data-get='${id}']").click()`);
  let t = Date.now(); check('downloads and checks a model', await until(async () => /In use/.test(await row()), 1_800_000), `${Math.round((Date.now() - t) / 1000)} s, ${(await row()).replace(/\n/g, ' ')}`); await home.picture('40-model');
  await home.run('window.pilot.send("home:close")');
  if (!mac) { const h = spawn('native\\win\\bin\\asku-helper.exe', { stdio: ['pipe', 'pipe', 'inherit'] }); h.stdin.write(`${JSON.stringify({ id: 1, method: 'focus', params: { pid: bench.pid } })}\n`); await sleep(1500); h.stdin.end(); }
  await sleep(500); t = Date.now(); await bar.run('window.pilot.send("bar:submit","type Maya Chen into the name field and save it")');
  const said = () => bar.run('document.querySelector(".say")?.innerText ?? ""');
  const over = await until(() => bar.run('!!document.querySelector(".answer,[data-act=again]")'), 480_000);
  const steps = await bar.run('window.pilot.call("home:info").then((r) => JSON.stringify(r.ok.log[0]))');
  // Without this a run that hangs says nothing about where it hangs.
  if (!over || !steps) { await bar.picture('41-no-answer'); throw new Error(`no answer after ${Math.round((Date.now() - t) / 1000)} s. The bar shows: ${String(await bar.run('document.body.className + " | " + document.body.innerText')).replace(/\s+/g, ' ').slice(0, 400)}`); }
  check('does a task with it', JSON.parse(steps).outcome === 'done' && JSON.parse(steps).steps.length > 0, `${Math.round((Date.now() - t) / 1000)} s, ${(await said()).replace(/\n/g, ' ')}`); await bar.picture('41-local-reply');
  if (JSON.parse(steps).outcome !== 'done') console.log(steps);
} catch (e) { check('ran to the end', false, e.stack); }
bench.kill();
await app.end();
