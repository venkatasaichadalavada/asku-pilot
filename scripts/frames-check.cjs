// Cuts pretend pictures of a player and lays them on a numbered sheet, in a hidden window, to look at the result: electron scripts/frames-check.cjs <folder>
const { app, BrowserWindow } = require('electron'), { writeFileSync, mkdtempSync } = require('node:fs'), { tmpdir } = require('node:os'), { join } = require('node:path'), { buildSync } = require('esbuild');
const out = process.argv[2] ?? tmpdir(), root = join(__dirname, '..'); app.setPath('userData', mkdtempSync(join(tmpdir(), 'asku-frames-'))); app.dock?.hide();
app.whenReady().then(async () => {
  try {
    const file = join(mkdtempSync(join(tmpdir(), 'asku-frames-')), 'frames.cjs'); buildSync({ entryPoints: [join(root, 'src/main/frames.ts')], outfile: file, bundle: true, platform: 'node', format: 'cjs' }); const f = require(file);
    const w = new BrowserWindow({ show: false, width: 100, height: 100 }); await w.loadFile(join(root, 'src/ui/overlay.html')); const page = (js) => w.webContents.executeJavaScript(js);
    // A screen of 1500 by 900 with a player at 100,100 that is 900 wide. Something small moves through it, and a preview may stand above the bar.
    const screen = async (t, preview) => ({ w: 1280, h: 768, jpeg: await page(`(() => { const c = document.createElement('canvas'); c.width = 1280; c.height = 768; const g = c.getContext('2d'); g.scale(1280 / 1500, 1280 / 1500); g.fillStyle = '#eee'; g.fillRect(0, 0, 1500, 900); g.fillStyle = 'hsl(${t * 25},50%,45%)'; g.fillRect(100, 100, 900, 506); g.fillStyle = '#ffd'; g.beginPath(); g.arc(${160 + (t * 53) % 780}, 340, 60, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '60px Arial'; g.fillText('at ${t} s', 480, 200); g.fillStyle = 'red'; g.fillRect(112, 570, 876, 4); ${preview ? `g.fillStyle = 'hsl(${preview * 9},80%,50%)'; g.fillRect(${preview - 80}, 460, 160, 90); g.fillStyle = '#000'; g.fillText('P', ${preview - 20}, 525);` : ''} return c.toDataURL('image/jpeg', 0.7).split(',')[1]; })()`) });
    const display = [0, 0, 1500, 900], cells = [], shots = []; for (let i = 0; i < 12; i++) shots.push(await screen(i * 5)); let from = Date.now(); for (let i = 0; i < 12; i++) cells.push(await f.cut(page, shots[i], [100, 100, 900, 464], display, i * 5)); console.log('cut, each', (Date.now() - from) / 12, 'ms');
    from = Date.now(); for (const n of [12, 7, 5, 1]) { const s = await f.sheet(page, cells.slice(0, n)); writeFileSync(join(out, `sheet-${n}.jpg`), Buffer.from(s.jpeg, 'base64')); console.log(n, s.w, s.h, Math.round(s.jpeg.length * 0.75 / 1024), 'KB'); } console.log('sheets', Date.now() - from, 'ms');
    console.log('apart', f.apartness(cells[0].sign, cells[1].sign), 'same', f.apartness(cells[0].sign, cells[0].sign), 'empty', f.empty(cells[0]));
    console.log('preview', await f.differs(page, await screen(3), await screen(3, 550), [112, 260, 876, 300], display), 'none', await f.differs(page, await screen(3), await screen(3), [112, 260, 876, 300], display));
  } catch (e) { console.error(e); process.exitCode = 1; } app.quit();
});
