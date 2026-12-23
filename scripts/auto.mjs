// Automations in the real app with a throwaway profile: reminders and tasks that start by themselves, the ones that must not,
// and the person's own instructions. No mouse or keyboard is used. Takes about 80 seconds.
import { createServer } from 'node:http';
import { check, sleep, startApp, until } from './drive.mjs';

let read = '';
const server = createServer((req, res) => { let body = ''; req.on('data', (d) => { body += d; }); req.on('end', () => {
  if (req.url.endsWith('/models')) return res.end(JSON.stringify({ data: [{ id: 'scripted' }] }));
  read = body; res.writeHead(200, { 'content-type': 'text/event-stream' });
  res.end(`data: ${JSON.stringify({ choices: [{ delta: { content: 'The scripted model did it.' } }] })}\n\ndata: ${JSON.stringify({ choices: [], usage: { prompt_tokens: 10, completion_tokens: 5 } })}\n\ndata: [DONE]\n\n`);
}); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const two = (n) => String(n).padStart(2, '0'), clock = (ms) => { const d = new Date(Date.now() + ms); return `${two(d.getHours())}:${two(d.getMinutes())}`; }, day = 86_400_000, all = [0, 1, 2, 3, 4, 5, 6], ago = Date.now() - 2 * day, today = new Date().getDay();
const auto = (id, task, more) => ({ id, task, time: '00:00', days: all, on: true, last: ago, ...more });
const app = startApp({ ready: true, provider: 'custom', model: 'scripted', customBase: `http://127.0.0.1:${server.address().port}/v1`, instructions: 'Never open Facebook. Sign every email with Sam.', automations: [
  auto('now', 'Remind me to stretch', { time: clock(-60_000) }), auto('often', 'Remind me to drink water', { every: 60, last: Date.now() - 61 * 60_000 }), auto('task', 'Tell me a fun fact about the sea', { time: clock(-60_000) }),
  auto('off', 'Remind me of the wrong one', { time: clock(-60_000), on: false }), auto('soon', 'Remind me of a later one', { every: 60, last: Date.now() }), auto('otherday', 'Remind me of another day', { time: clock(-60_000), days: all.filter((d) => d !== today && d !== (today + 6) % 7) }),
] });
try {
  const bar = await app.open('bar'), heard = []; let last = '';
  const say = () => bar.run('document.body.innerText'), watch = setInterval(async () => { const t = await say().catch(() => ''); if (t && t !== last) { heard.push(t); last = t; } }, 150);
  const info = async () => JSON.parse(await bar.run('window.pilot.call("home:info").then((r) => JSON.stringify(r.ok))')), seen = (r) => heard.some((t) => r.test(t));
  check('a reminder comes at its time', await until(async () => seen(/Stretch/), 9000)); check('one that comes every hour', await until(async () => seen(/Drink water/), 6000));
  check('a task says it is about to start', await until(async () => seen(/fun fact about the sea/i), 16_000), heard.at(-1)?.replace(/\n/g, ' ').slice(0, 120)); await bar.picture('50-automation');
  // A build server's Mac has not allowed anyone to look at its screen, so there the task ends with that explanation.
  const blind = process.env.CI && process.platform === 'darwin';
  if (blind) check('and then starts it by itself', await until(async () => (await info()).log.some((x) => /fun fact/.test(x.task)), 25_000)); else check('and then does it by itself', await until(async () => (await info()).log.some((x) => /fun fact/.test(x.task) && x.outcome === 'done'), 25_000));
  if (!blind) check('the instructions go along', /Sign every email with Sam/.test(read));
  check('switched off, not yet and another day stay quiet', !seen(/wrong one|later one|another day/));
  check('nothing runs twice', (await info()).settings.automations.every((a) => a.id === 'off' || a.id === 'otherday' || a.last > Date.now() - 120_000));
  await bar.run('window.pilot.send("bar:submit","every weekday at 9 open my email")'); await sleep(500);
  let list = (await info()).settings.automations; check('made by saying it', list.some((a) => a.time === '09:00' && a.days.join() === '1,2,3,4,5' && a.task === 'Open my email'), JSON.stringify(list.at(-1)));
  await bar.run('window.pilot.send("bar:submit","remind me to call Maya in 1 minute")'); await sleep(500);
  list = (await info()).settings.automations; check('a reminder for one minute from now is kept', list.at(-1)?.once && /call Maya/.test(list.at(-1).task), JSON.stringify(list.at(-1)));
  await bar.run('window.pilot.send("bar:submit","open facebook")'); check('“never open” in the instructions is followed', await until(async () => /I left that alone[\s\S]*Never open Facebook/.test(await say()), 5000), (await say()).replace(/\n/g, ' ').slice(0, 160)); await bar.picture('51-own-rule');
  heard.length = 0; check('and comes when the minute is over', await until(async () => seen(/Call Maya/), 85_000)); await sleep(300);
  check('once is once', (await info()).settings.automations.find((a) => /call Maya/.test(a.task))?.on === false);
  clearInterval(watch);
} catch (e) { check('ran to the end', false, e.stack); }
server.close(); await app.end();
