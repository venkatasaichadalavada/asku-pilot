// Opens the built app, walks through its pages and saves a picture of each one in smoke/.
import { check, sleep, startApp } from './drive.mjs';

const app = startApp();
try {
  const home = await app.open('home'); await sleep(2900); await home.picture('01-opening');
  await sleep(3600); await home.picture('02-intro');
  for (const [i, p] of ['welcome', 'access', 'model', 'General', 'Look', 'Model', 'Voice', 'Safety', 'Instructions', 'Routes', 'Automations', 'Logbook', 'About'].entries()) {
    await home.run(`(()=>{const b=document.createElement('button');b.dataset.to='${p}';document.body.append(b);b.click();b.remove()})()`); await sleep(700);
    await home.picture(`${String(i + 3).padStart(2, '0')}-${p.toLowerCase()}${i > 2 ? '-settings' : ''}`);
    check(`${p} has content`, (await home.run('document.querySelector("#root").innerText.length')) > 20);
  }
  const allowed = await home.run('window.pilot.call("permissions")'); check('the native helper answers', !!allowed?.ok, JSON.stringify(allowed));
  const bar = await app.open('bar'), overlay = await app.open('overlay');
  await home.run('window.pilot.send("home:done")'); await sleep(900); await bar.picture('20-bar');
  check('the bar opens ready to type', (await bar.run('document.activeElement?.id')) === 'ask', await bar.run('document.activeElement?.id || document.activeElement?.tagName'));
  // With no key, a task must end in a plain explanation, never in silence.
  await bar.run('window.pilot.send("bar:submit","summarize this page in three points")'); await sleep(1200); await bar.picture('21-no-key');
  const said = await bar.run('document.querySelector(".say")?.innerText ?? ""'); check('a missing key is explained', /API key/.test(said), said);
} catch (e) { check('ran to the end', false, e.message); }
await app.end();
