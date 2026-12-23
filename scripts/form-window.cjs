// Shows the practice form in its own window, as a browser would.
const { app, BrowserWindow } = require('electron'), { join } = require('node:path'), { tmpdir } = require('node:os'), { mkdtempSync } = require('node:fs');
app.setPath('userData', mkdtempSync(join(tmpdir(), 'asku-form-')));
app.whenReady().then(() => { const w = new BrowserWindow({ x: 200, y: 130, width: 600, height: 720 }); w.loadFile(join(__dirname, 'form.html')); w.once("ready-to-show", () => { app.focus({ steal: true }); w.focus(); }); setTimeout(() => app.quit(), 60_000); });
