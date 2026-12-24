// Draws the pictures in docs/images from the real pages, in hidden windows. Run it after the look of the app changes:
// npm run pictures
const { app, BrowserWindow, nativeTheme } = require('electron');
const { mkdtempSync, writeFileSync } = require('node:fs'); const { tmpdir } = require('node:os'); const { join } = require('node:path');
const root = join(__dirname, '..'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
app.setPath('userData', mkdtempSync(join(tmpdir(), 'asku-pictures-'))); app.dock?.hide();

app.whenReady().then(async () => {
  const look = (dark, more) => ({ color: '#fb9d4a', surface: 'glass', dark, position: 'center', platform: 'mac', shortcut: 'Control+Space', ...more });
  const open = async (page, width, height, css) => {
    const w = new BrowserWindow({ show: false, width, height, useContentSize: true, webPreferences: { offscreen: { deviceScaleFactor: 2 }, preload: join(__dirname, 'pictures-preload.cjs'), sandbox: false } });
    await w.loadFile(join(root, 'dist', `${page}.html`)); if (css) await w.webContents.insertCSS(css); return w;
  };
  const shot = async (w, ms = 700) => { await wait(ms); return (await w.webContents.capturePage()).toDataURL(); };
  const paper = await open('home', 10, 10);
  /** Puts pictures side by side on a clear background, each with round corners, and saves them as one WebP. */
  const save = async (name, list, across, width, frame) => {
    const u = await paper.webContents.executeJavaScript(`(async()=>{const l=await Promise.all(${JSON.stringify(list)}.map((s)=>new Promise((d)=>{const i=new Image();i.onload=()=>d(i);i.src=s})));
      const n=${across},gap=28,cw=(${width}-gap*(n-1))/n,ch=cw*l[0].height/l[0].width,rows=Math.ceil(l.length/n),c=document.createElement('canvas');c.width=${width};c.height=Math.round(rows*ch+(rows-1)*gap);const x=c.getContext('2d');
      l.forEach((im,k)=>{const X=(k%n)*(cw+gap),Y=Math.floor(k/n)*(ch+gap);x.save();x.beginPath();x.roundRect(X+1,Y+1,cw-2,ch-2,22);x.clip();x.drawImage(im,X,Y,cw,ch);
        if(${frame}){const u=cw/940;['#ff5f57','#febc2e','#28c840'].forEach((f,j)=>{x.fillStyle=f;x.beginPath();x.arc(X+(23+j*20)*u,Y+24*u,6*u,0,7);x.fill()})}
        x.restore();x.strokeStyle='#8884';x.lineWidth=2;x.beginPath();x.roundRect(X+1,Y+1,cw-2,ch-2,22);x.stroke()});return c.toDataURL('image/webp',.9)})()`);
    writeFileSync(join(root, 'docs/images', `${name}.webp`), Buffer.from(u.split(',')[1], 'base64'));
  };

  nativeTheme.themeSource = 'light';
  const sky = 'html{background:linear-gradient(120deg,#dbe7f1,#9db8cc 60%,#5d7f6c)!important}', rest = { mode: 'rest', listening: false, recording: false, heard: '', status: '', approval: null, question: '', choices: [], soon: '', reply: '', steps: [], ms: 0, cost: null, canSave: false, problem: null };
  const bar = await open('bar', 480, 270, sky), at = (x, y) => bar.webContents.sendInputEvent({ type: 'mouseMove', x, y });
  const state = async (s) => { bar.webContents.send('bar:state', { ...rest, ...s }); return shot(bar, 1900); };
  bar.webContents.send('look', look(false));
  const seen = [await state({ listening: true, heard: 'Open Brave and search for jazz concerts' }), await state({ mode: 'work', status: 'Searching the web' }),
    await state({ mode: 'approve', approval: { guard: 'send', title: 'Send this to Maya?', detail: 'Messages', preview: 'I’ll be ten minutes late. Please start without me.' } }),
    await state({ mode: 'reply', reply: 'I found three jazz concerts this weekend. The closest one is on Saturday at 8 PM.', steps: [{ text: 'Searching', ms: 900 }, { text: 'Reading', ms: 900 }], ms: 4100, cost: 0.004, canSave: true })];
  await save('on-screen', seen, 2, 1600, false);
  const calm = await open('bar', 480, 100, sky); calm.webContents.send('look', look(false)); calm.webContents.send('bar:state', { ...rest, listening: true });
  const away = await shot(calm, 1900); calm.webContents.sendInputEvent({ type: 'mouseMove', x: 240, y: 46 }); await save('buttons', [away, await shot(calm)], 2, 1600, false);

  const home = await open('home', 940, 660), page = async (p) => { home.webContents.send('home:page', p); return shot(home, 900); };
  home.webContents.send('look', look(false));
  const model = await page('Model'), autos = await page('Automations');
  nativeTheme.themeSource = 'dark'; home.webContents.send('look', look(true));
  await save('settings', [model, autos, await page('Instructions'), await page('Look')], 2, 1800, true);
  app.exit();
}).catch((e) => { console.error(e); app.exit(1); });
