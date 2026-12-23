// Pages that Asku goes back to by himself, checked with a small server on this computer. Everything happens in hidden
// windows: no mouse, no keyboard, no model. Run it with: node scripts/watch.mjs
const { app, BrowserWindow } = require('electron');
const { createServer } = require('node:http'); const { EventEmitter } = require('node:events'); const { mkdtempSync } = require('node:fs'); const { tmpdir } = require('node:os'); const { join } = require('node:path');
app.setPath('userData', mkdtempSync(join(tmpdir(), 'asku-watch-'))); app.dock?.hide(); app.on('window-all-closed', () => {});
const { Pilot, Store, readPage } = require(process.argv.at(-1)), wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const check = (name, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${more ? `  (${more})` : ''}`); };

app.whenReady().then(async () => {
  let views = '98,543', mode = 'ok'; const hits = [], inner = createServer((q, r) => { hits.push(`INSIDE ${q.url}`); r.end('secret'); }); await new Promise((r) => inner.listen(0, '127.0.0.1', r));
  const server = createServer((q, r) => {
    hits.push(`${q.url}${q.headers.cookie ? ' COOKIE' : ''}`);
    if (mode === 'error') { r.statusCode = 503; return r.end('busy'); }
    r.setHeader('content-type', 'text/html; charset=utf-8'); r.setHeader('set-cookie', 'seen=1');
    if (mode === 'robot') return r.end('<title>Just a moment...</title><p>Verify you are human</p>');
    if (q.url === '/account') return r.end('<title>Account</title><h1>Account</h1><p>Please sign in to see this page.</p>');
    if (q.url === '/file') { r.setHeader('content-disposition', 'attachment; filename=a.bin'); return r.end('x'); }
    if (q.url === '/shop') return r.end(`<title>Lamp</title><h1>Lamp</h1><p>A green lamp for the desk, forty centimetres.</p><script type="application/ld+json">{"@type":"Product","offers":{"price":249.99,"priceCurrency":"USD","availability":"https://schema.org/OutOfStock"}}</script><p>In stock in other shops</p>`);
    // The count comes in late, the way it does on large sites, and the page tries what a reader must not let it do.
    r.end(`<title>Meera sings - Tube</title><h1>Meera sings</h1><div id="c"></div><h2>Up next</h2><p>Cats</p><p>3.2M views</p><video src="/film.mp4" autoplay></video><img src="/picture.png"><script>
      setTimeout(()=>{document.getElementById('c').textContent='${views} views'},900);window.open('/popup');fetch('http://localhost:${inner.address().port}/a').catch(()=>{});navigator.geolocation?.getCurrentPosition(()=>fetch('/located'),()=>{});alert('hello')</script>`);
  }); await new Promise((r) => server.listen(0, '127.0.0.1', r)); const site = `http://127.0.0.1:${server.address().port}`;

  let front = { app: 'Brave Browser', window: 'Meera sings - Tube', url: `${site}/song` }; const asked = [];
  const helper = new EventEmitter(); helper.call = async (m) => { asked.push(m); return m === 'snapshot' ? { app: front.app, pid: 1, window: front.window, display: [0, 0, 1512, 982], elements: [{ id: 1, role: 'textfield', name: 'Address and search bar', value: front.url, rect: [100, 40, 600, 24], focused: false, enabled: true }] } : m === 'apps' ? { apps: [] } : {}; };
  const hidden = () => new BrowserWindow({ show: false, width: 520, height: 640 }), store = new Store(); store.set({ ready: true });
  const make = (s) => { const p = new Pilot(helper, s, { installed: () => [], awake: () => false }, hidden(), hidden()); p.watcher.local = true; p.watcher.notify = (title, body) => news.push(body); return p; };
  const news = []; let pilot = make(store); const list = () => store.settings.watches, idle = async () => { for (let i = 0; i < 300 && pilot.state.mode === 'work'; i++) await wait(100); return pilot.state.reply; };
  /** As if the time between two looks had passed. */
  const later = async (more = {}) => { store.set({ watches: list().map((w) => ({ ...w, next: 0, ...more })) }); await pilot.watcher.tick(); };

  pilot.submit('look at this video until it reaches 100K views'); let said = await idle();
  check('a plain sentence starts it, with what is there now', /^\*\*I’ll keep checking until it reaches 100K views\.\*\* It has 98,543 now\. I look every 2 minutes\. I stop by myself after 24 hours\.$/.test(said), said);
  check('no film, no picture, no pop-up, no location, no cookie', !hits.some((h) => /film|picture|popup|located|COOKIE/.test(h)), hits.join(' ')); check('nothing inside the network is reached', !hits.some((h) => /INSIDE/.test(h)));
  check('the reading window is closed again', BrowserWindow.getAllWindows().length === 2, String(BrowserWindow.getAllWindows().length));
  hits.length = 0; await pilot.watcher.tick(); check('it does not look before its time', !hits.length);
  views = '99,102'; hits.length = 0; await later(); check('it looks again by itself', list()[0]?.value === '99,102' && hits.length === 1, `${list()[0]?.value}, ${hits.length} request`);
  pilot = make(new Store()); check('it is still there after a restart', pilot.watcher.list[0]?.value === '99,102'); pilot = make(store);
  views = '100,004'; await later(); check('it says when it is there', news.at(-1) === 'It reached 100K views.' && pilot.state.reply === '**It reached 100K views.**' && !list().length, news.at(-1));
  views = '99,102'; pilot.submit('tell me when this gets 1 lakh views'); await idle(); pilot.submit('stop at 6:30'); check('the time can be set afterwards', /I’ll stop at 6:30/.test(pilot.state.reply), pilot.state.reply);
  await later({ stopAt: Date.now() - 1000 }); check('it ends at its time', /^I stopped at .* It had 99,102 views\.$/.test(news.at(-1)), news.at(-1));
  pilot.submit('look at this video until it reaches 100K views'); await idle(); mode = 'error'; await later(); check('an error is not a value', list()[0]?.fails === 1 && list()[0].next > Date.now() + 3.5 * 60_000); mode = 'robot'; await later(); await later();
  check('three failures are said plainly', /^I stopped checking “Meera sings”\. The site turned me away three times\. The last I saw was 99,102 views\.$/.test(news.at(-1)) && !list().length, news.at(-1)); mode = 'ok';
  pilot.submit('look at this video until it reaches 100K views'); await idle(); pilot.stop(); check('Stop on the bar leaves it running', list().length === 1); pilot.submit('stop watching'); check('“stop watching” ends it', !list().length && /I stopped checking/.test(pilot.state.reply), pilot.state.reply);
  pilot.submit('look at this video until it reaches 100K views'); await idle(); pilot.submit('cancel that'); check('“cancel that” ends it', !list().length);
  views = '3,00,000'; pilot.submit('look at this video until it reaches 1 lakh views'); said = await idle(); check('already there', /It is there already/.test(said) && !list().length, said); views = '98,543';
  front = { app: 'Safari', window: 'Lamp', url: `${site}/shop` }; pilot.submit('keep refreshing until the price is below $200'); said = await idle(); check('a price', /until the price is \$200 or less\.\*\* It is \$249\.99 now/.test(said), said); pilot.submit('keep refreshing until it says in stock'); said = await idle(); check('out of stock, whatever other shops say', /“out of stock” now/.test(said), said); check('two at once', list().length === 2); pilot.submit('stop checking'); check('and both stop', !list().length, pilot.state.reply);

  // What can't be read quietly is done on the screen like any other task. The task itself is replaced here, so nothing is touched.
  const ran = []; let answer = 'Not yet, 4 seats.'; pilot.run = async (task) => { ran.push(task); pilot.set({ mode: 'reply', reply: answer }); };
  front = { app: 'Safari', window: 'Account', url: `${site}/account` }; pilot.submit('keep refreshing until the price is below $200'); said = await idle(); check('a page behind a sign-in is looked at on the screen', /can’t read this one in the background/.test(said) && list()[0]?.url === '' && list()[0].everyMinutes === 5, said);
  await later(); check('the first time at once', ran.length === 1 && /Find out whether this is so now: the price is \$200 or less/.test(ran[0]), ran[0]);
  answer = 'Yes, $180.'; store.set({ watches: list().map((w) => ({ ...w, checked: 0 })) }); await later(); check('and its yes counts', /It is time: the price is \$200 or less\. \$180/.test(news.at(-1)) && !list().length, news.at(-1));
  ran.length = 0; pilot.submit('keep checking my inbox until 11:59 pm'); said = await idle(); check('a task', /I’ll do that every 5 minutes until 11:59 PM/.test(said), said); await later(); check('is done as they said it', ran[0] === 'Check my inbox', ran[0]);
  pilot.state.mode = 'type'; const n = ran.length; await later({ checked: 0 }); check('but not while they type', ran.length === n); pilot.state.mode = 'rest'; pilot.submit('stop checking');
  const card = pilot.round('Check my inbox', 'Check my inbox', false); await wait(50); check('later rounds say so first', pilot.state.mode === 'ask' && pilot.state.soon === 'Check my inbox'); pilot.stop(); check('and can be skipped', await card === null && ran.length === n);

  const file = await readPage(`${site}/file`, () => true, { local: true }); check('no downloads', !file.text.replace(/[=\s]/g, ''), JSON.stringify(file)); check('without the test switch this computer is out of reach', (await readPage(`${site}/song`)).problem === 'refused');
  check('it only ever looked, never clicked or typed', asked.every((m) => ['snapshot', 'apps', 'watch', 'front', 'permissions', 'wake', 'speech_stop'].includes(m)), [...new Set(asked)].join(' '));
  console.log(failed ? `${failed} failed` : 'all passed'); app.exit(failed ? 1 : 0);
}).catch((e) => { console.error(e); app.exit(1); });
