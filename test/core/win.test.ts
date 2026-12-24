// Everyday requests the way a Windows PC has to take them: its keys, its apps, its settings pages and the titles its browsers show.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseFile } from '../../src/core/files.ts';
import { instant, sameApp, settingsPage, type Known } from '../../src/core/instant.ts';
import { winKeys } from '../../src/core/keys.ts';
import { productIn, sellerIn } from '../../src/core/seen.ts';
import { browsers, oneTab, siteInFront } from '../../src/core/sites.ts';
import { startApps, unlisted } from '../../src/main/apps.ts';

// The Start menu of an ordinary PC: Office is listed without "Microsoft", and Calculator and Photos come from the Store.
const apps = ['Google Chrome', 'Microsoft Edge', 'Firefox', 'Brave', 'File Explorer', 'Word', 'Excel', 'PowerPoint', 'Outlook (classic)', 'Visual Studio Code', 'Command Prompt', 'Windows PowerShell', 'Control Panel', 'Task Manager', 'Notepad', 'Paint', 'Snipping Tool', 'Zoom Workplace', 'Microsoft Teams', 'VLC media player', 'Adobe Photoshop 2026', 'Remote Desktop Connection', 'Calculator', 'Photos', 'WhatsApp', 'Spotify'];
const pc: Known = { mac: false, apps }, chrome: Known = { ...pc, app: 'Google Chrome', site: null }, edge: Known = { ...pc, app: 'Microsoft Edge', site: null }, tube: Known = { ...chrome, site: 'youtube' };
/** Keys in order, a row of the same key as "key x3", an app by its name, a page by its address. */
const does = (t: string, k: Known) => { const out: string[] = []; for (const q of instant(t, k) ?? []) { const s = q.do === 'keys' ? q.keys : q.do === 'app' ? q.name : q.do === 'type' ? `"${q.text}"` : q.do === 'scroll' ? `scroll ${q.dy}` : q.do === 'url' ? q.url : q.do === 'folder' ? `folder ${q.name}` : q.do === 'quit' ? `quit ${q.name}` : q.do === 'window' ? `window ${q.how}${q.app ? ` ${q.app}` : ''}` : q.do, last = out.at(-1), n = last?.split(' x'); if (n && n[0] === s) out[out.length - 1] = `${s} x${Number(n[1] ?? 1) + 1}`; else out.push(s); } return out.join(' > ') || null; };
const all = (k: Known, rows: [string, string | null][]) => { for (const [t, want] of rows) assert.equal(does(t, k), want, t); };
/** No step may carry a key that only a Mac has. The helper reads "cmd" as Ctrl, which is wrong for every key that differs. */
const noMacKeys = (k: Known, list: string[]) => { for (const t of list) for (const q of instant(t, k) ?? []) if (q.do === 'keys') assert.doesNotMatch(q.keys, /cmd|brightness/, t); };

test('win: apps open by the names Windows lists them under', () => {
  all(pc, [
    ['open chrome', 'Google Chrome'], ['open edge', 'Microsoft Edge'], ['open microsoft edge', 'Microsoft Edge'], ['open firefox', 'Firefox'], ['open brave', 'Brave'], ['open word', 'Word'], ['open microsoft word', 'Word'], ['open excel', 'Excel'], ['open powerpoint', 'PowerPoint'], ['open microsoft excel', 'Excel'], ['close microsoft word', 'quit Word'],
    ['open outlook', 'Outlook (classic)'], ['open teams', 'Microsoft Teams'], ['open vs code', 'Visual Studio Code'], ['open notepad', 'Notepad'], ['open paint', 'Paint'], ['open control panel', 'Control Panel'], ['open task manager', 'Task Manager'], ['open file explorer', 'File Explorer'],
    ['open explorer', 'File Explorer'], ['open command prompt', 'Command Prompt'], ['open powershell', 'Windows PowerShell'], ['open the snipping tool', 'Snipping Tool'], ['open zoom', 'Zoom Workplace'], ['open vlc', 'VLC media player'], ['switch to excel', 'Excel'], ['open word and excel', 'Word > Excel'],
    ['close chrome', 'quit Google Chrome'], ['quit edge', 'quit Microsoft Edge'], ['close notepad', 'quit Notepad'], ['close word', 'quit Word'],
  ]);
});
test('win: an app from the Store is an app, not the website of the same name and not the nearest other app', () => {
  all(pc, [['open calculator', 'Calculator'], ['open photos', 'Photos'], ['open whatsapp', 'WhatsApp'], ['open spotify', 'Spotify'], ['close calculator', 'quit Calculator'], ['open calculator and work out 48 times 17', 'Calculator > esc > "48*17" > say']]);
  // Without the Store's list "photos" was the start of Photoshop, and WhatsApp a web page.
  const bare: Known = { mac: false, apps: apps.filter((a) => !/^(?:Calculator|Photos|WhatsApp|Spotify)$/.test(a)) };
  assert.equal(does('open photos', bare), 'Adobe Photoshop 2026'); assert.equal(does('open whatsapp', bare), 'https://web.whatsapp.com');
});
test('win: the Start menu as PowerShell prints it', () => {
  const printed = JSON.stringify([{ Name: 'Calculator', AppID: 'Microsoft.WindowsCalculator_8wekyb3d8bbwe!App' }, { Name: 'Photos', AppID: 'Microsoft.Windows.Photos_8wekyb3d8bbwe!App' }, { Name: 'Word', AppID: 'Microsoft.Office.WINWORD.EXE.15' }, { Name: 'Git Release Notes', AppID: '{6D809377-6AF0-444B-8957-A3773F02200E}\\Git\\ReleaseNotes.html' },
    { Name: 'Node.js website', AppID: 'https://nodejs.org/' }, { Name: 'Uninstall Zoom', AppID: 'zoom.uninstall' }, { Name: '  ', AppID: 'x' }, { Name: 'No id' }, { Name: 'WhatsApp', AppID: '5319275A.WhatsAppDesktop_cv1g1gvanyjgm!App' }]);
  assert.deepEqual(startApps(printed), ['Calculator', 'Photos', 'Word', 'WhatsApp']);
  // One app comes back as an object, not a list, and a byte order mark may stand first.
  assert.deepEqual(startApps('\uFEFF{"Name":"Clock","AppID":"Microsoft.WindowsAlarms_8wekyb3d8bbwe!App"}'), ['Clock']);
  for (const bad of ['', 'Get-StartApps : The term is not recognized', '[1,null,"x"]', 'null']) assert.deepEqual(startApps(bad), [], bad);
  assert.deepEqual(unlisted(['Word', 'Google Chrome'], ['word', 'Calculator', 'calculator', 'Photos']), ['Calculator', 'Photos']);
});
test('win: settings open as pages of Windows Settings', () => {
  all(pc, [
    ['open settings', 'settings:home'], ['open the settings', 'settings:home'], ['open windows settings', 'settings:home'], ['open pc settings', 'settings:home'], ['open system settings', 'settings:home'], ['open system preferences', 'settings:home'],
    ['open bluetooth settings', 'settings:bluetooth'], ['open bluetooth', 'settings:bluetooth'], ['open wifi settings', 'settings:wifi'], ['open wi-fi', 'settings:wifi'], ['open display settings', 'settings:display'], ['open sound settings', 'settings:sound'], ['open network settings', 'settings:network'],
    ['open power settings', 'settings:battery'], ['open notifications settings', 'settings:notifications'], ['open keyboard settings', 'settings:keyboard'], ['open mouse settings', 'settings:mouse'], ['open touchpad settings', 'settings:trackpad'], ['open printer settings', 'settings:printers'],
    ['open storage settings', 'settings:storage'], ['check for windows updates', 'settings:updates'], ['check for updates', 'settings:updates'], ['open privacy settings', 'settings:privacy'], ['open accessibility settings', 'settings:accessibility'], ['open date and time settings', 'settings:date'],
    ['open language settings', 'settings:language'], ['open do not disturb settings', 'settings:focus'], ['change wallpaper', 'settings:wallpaper'], ['open settings and go to bluetooth', 'settings:bluetooth'], ['go to display in settings', 'settings:display'],
  ]);
  assert.equal(settingsPage('home', false), 'ms-settings:'); assert.equal(settingsPage('bluetooth', false), 'ms-settings:bluetooth'); assert.equal(settingsPage('wifi', false), 'ms-settings:network-wifi'); assert.equal(settingsPage('updates', false), 'ms-settings:windowsupdate');
  for (const page of ['bluetooth', 'wifi', 'network', 'sound', 'display', 'battery', 'notifications', 'keyboard', 'wallpaper', 'appearance', 'storage', 'updates', 'mouse', 'trackpad', 'printers', 'focus', 'date', 'language', 'accessibility', 'privacy']) assert.match(settingsPage(page, false), /^ms-settings:[a-z-]+$/, page);
});
test('win: tabs, pages and editing use Ctrl and the keys Windows browsers have', () => {
  all(chrome, [
    ['new tab', 'ctrl+t'], ['open a new tab', 'ctrl+t'], ['close tab', 'ctrl+w'], ['close this tab', 'ctrl+w'], ['close the window', 'ctrl+shift+w'], ['new window', 'ctrl+n'], ['open a private window', 'ctrl+shift+n'], ['reopen closed tab', 'ctrl+shift+t'], ['next tab', 'ctrl+tab'], ['previous tab', 'ctrl+shift+tab'],
    ['go to tab 3', 'ctrl+3'], ['go back', 'alt+left'], ['go forward', 'alt+right'], ['take me back', 'alt+left'], ['refresh', 'ctrl+r'], ['hard refresh', 'ctrl+shift+r'], ['go to the top', 'ctrl+home'], ['scroll to the bottom', 'ctrl+end'], ['scroll all the way down', 'ctrl+end'], ['zoom in', 'ctrl+='], ['zoom out', 'ctrl+-'],
    ['reset zoom', 'ctrl+0'], ['find pricing on this page', 'ctrl+f > "pricing"'], ['bookmark this page', 'ctrl+d'], ['show history', 'ctrl+h'], ['open downloads in chrome', 'ctrl+j'], ['print this page', 'ctrl+p'], ['scroll down', 'scroll 12'],
  ]);
  all(edge, [['open an inprivate window', 'ctrl+shift+n'], ['open history', 'ctrl+h'], ['open the downloads in edge', 'ctrl+j'], ['close the window', 'ctrl+shift+w']]);
  all({ ...pc, app: 'Firefox', site: null }, [['open a private window', 'ctrl+shift+p']]);
  all(pc, [['copy', 'ctrl+c'], ['copy that', 'ctrl+c'], ['paste', 'ctrl+v'], ['cut it', 'ctrl+x'], ['select all', 'ctrl+a'], ['undo', 'ctrl+z'], ['redo', 'ctrl+y'], ['save', 'ctrl+s'], ['print', 'ctrl+p'], ['press enter', 'enter'], ['press escape', 'esc']]);
  // Only a browser is sure to close its window with a key that asks nothing else of the computer.
  all({ ...pc, app: 'Word' }, [['close the window', null]]);
  assert.equal((instant('press enter', pc)![0] as { say: string }).say, 'Pressed Enter');
});
test('win: sound, music, pictures of the screen and the lock', () => {
  all(pc, [
    ['mute', 'mute'], ['unmute', 'volumeup'], ['volume up', 'volumeup x2'], ['volume down', 'volumedown x2'], ['turn up the volume', 'volumeup x2'], ['turn the volume down a lot', 'volumedown x6'], ['louder', 'volumeup x2'], ['quieter', 'volumedown x2'],
    ['play', 'playpause'], ['pause', 'playpause'], ['pause the music', 'playpause'], ['next song', 'nexttrack'], ['previous song', 'prevtrack'], ['skip this song', 'nexttrack'],
    ['take a screenshot', 'win+printscreen'], ['screenshot', 'win+printscreen'], ['take a partial screenshot', 'win+shift+s'], ['lock the screen', 'lock'], ['lock my pc', 'lock'], ['lock my computer', 'lock'],
    ['show desktop', 'win+d'], ['minimize all windows', 'win+d'], ['switch apps', 'alt+tab'], ['go back to the previous window', 'alt+tab'], ['open emoji picker', 'win+.'],
  ]);
  assert.equal((instant('take a screenshot', pc)![0] as { say: string }).say, 'The screenshot is in Pictures, Screenshots');
  // The helper on Windows has no brightness keys, and its volume has no fixed number of steps: these are for the model.
  all(pc, [['brightness up', null], ['make the screen brighter', null], ['set brightness to 50 percent', null], ['set the volume to 50 percent', null], ['record the screen', null]]);
});
test('win: windows, folders and files', () => {
  all(chrome, [['minimize this window', 'window minimize'], ['maximize the window', 'window maximize'], ['move this window to the left', 'window left'], ['snap the window to the right', 'window right'], ['full screen', 'window full'], ['exit full screen', 'window leave'], ['put chrome on the left and word on the right', 'window left Google Chrome > window right Word']]);
  all(pc, [['open downloads', 'folder downloads'], ['open my downloads folder', 'folder downloads'], ['open documents', 'folder documents'], ['open the desktop folder', 'folder desktop'], ['open pictures', 'folder pictures'], ['open videos', 'folder videos'], ['open downloads in file explorer', 'folder downloads'], ['open my files', 'folder documents'], ['open my latest download', 'file'], ['find my resume', 'file']]);
  // What Windows keeps in every folder is not a file somebody downloaded.
  const at = (name: string, n: number) => ({ name, path: `C:\\Users\\Maya Chen\\Downloads\\${name}`, at: n });
  assert.deepEqual(chooseFile({ kind: 'download', named: '', ends: [] }, [at('desktop.ini', 9), at('Thumbs.db', 8), at('~$report.docx', 7), at('film.mp4.crdownload', 6), at('report.docx', 5)]), { open: at('report.docx', 5) });
  assert.deepEqual(chooseFile({ kind: 'download', named: '', ends: [] }, [at('desktop.ini', 9)]), { say: 'Your Downloads folder has no files in it.' });
});
test('win: YouTube and searches', () => {
  all(tube, [['mute the video', 'm'], ['skip 10 seconds', 'l'], ['go back 30 seconds', 'j x3'], ['turn on captions', 'c'], ['speed up', 'shift+.'], ['next video', 'shift+n'], ['theater mode', 't'], ['go to the middle', '5'], ['pause', 'playpause'], ['search for lofi beats', 'https://www.youtube.com/results?search_query=lofi%20beats']]);
  all(edge, [['search for standing desks', 'https://www.google.com/search?q=standing%20desks']]);
  all(pc, [['open youtube', 'https://www.youtube.com'], ['open youtube in edge', 'https://www.youtube.com'], ['open edge and search for shoes', 'Microsoft Edge > https://www.google.com/search?q=shoes'], ['open a new tab and search for shoes', 'ctrl+t > https://www.google.com/search?q=shoes'], ['google standing desks', 'https://www.google.com/search?q=standing%20desks']]);
});
test('win: nothing quick carries a key that only a Mac has', () => {
  const said = ['new tab', 'close tab', 'close the window', 'new window', 'open a private window', 'reopen closed tab', 'go back', 'go forward', 'refresh', 'hard refresh', 'go to the top', 'go to the bottom', 'scroll all the way up', 'zoom in', 'zoom out', 'reset zoom', 'find tea on this page', 'bookmark this page', 'show history', 'open downloads in chrome',
    'copy', 'paste', 'cut it', 'select all', 'undo', 'redo', 'save', 'print', 'take a screenshot', 'take a partial screenshot', 'lock the screen', 'lock my mac', 'open emoji picker', 'mute', 'unmute', 'louder', 'quieter', 'brightness up', 'dim the screen', 'record the screen', 'close all other tabs', 'go to tab 2', 'next tab', 'open history'];
  for (const k of [pc, chrome, edge, tube, { ...pc, app: 'Firefox', site: null }, { ...pc, app: 'Safari', site: 'youtube' as const }]) noMacKeys(k, said);
});
test('win: the site in front, from the titles Windows browsers give their windows', () => {
  const at = (window: string, app = 'Microsoft Edge') => siteInFront({ app, window });
  // Edge counts the other tabs, names the profile, and writes its own name with a space nobody sees.
  for (const t of ['YouTube - Personal - Microsoft\u200b Edge', 'YouTube and 3 more pages - Personal - Microsoft\u200b Edge', '(2) lofi - YouTube and 1 more page - Work - Microsoft\u200b Edge', 'lofi - YouTube and 12 more pages - [InPrivate] - Microsoft\u200b Edge', 'YouTube and 3 more pages - Microsoft Edge']) assert.equal(at(t), 'youtube', t);
  assert.equal(at('shoes - Google Search and 2 more pages - Personal - Microsoft\u200b Edge'), 'web'); assert.equal(at('New tab - Personal - Microsoft\u200b Edge'), 'new tab'); assert.equal(at('New tab and 4 more pages - Personal - Microsoft\u200b Edge'), 'new tab'); assert.equal(at('Hyderabad - Wikipedia and 1 more page - Personal - Microsoft\u200b Edge'), 'wikipedia');
  assert.equal(at('YouTube - Google Chrome', 'Google Chrome'), 'youtube'); assert.equal(at('New Tab - Google Chrome', 'Google Chrome'), 'new tab'); assert.equal(at('lofi - YouTube — Mozilla Firefox', 'Firefox'), 'youtube'); assert.equal(at('YouTube - Brave', 'Brave Browser'), 'youtube');
  assert.equal(at('YouTube - Opera', 'Opera Internet Browser'), 'youtube'); assert.match('Opera GX Internet Browser', browsers);
  // A page may really be called that. Only Edge's own ending is taken off.
  assert.equal(oneTab('Cats and 3 more pages - A blog'), 'Cats and 3 more pages - A blog'); assert.equal(oneTab('Inbox and 3 more pages - Personal - Microsoft\u200b Edge'), 'Inbox - Personal - Microsoft\u200b Edge');
  for (const t of ['How YouTube works and 3 more pages - Personal - Microsoft\u200b Edge', 'Inbox (3) - Gmail and 2 more pages - Personal - Microsoft\u200b Edge']) assert.equal(at(t), null, t);
});
test('win: a product and its shop are read from the title without Edge’s count of tabs', () => {
  const address = 'https://www.bestbuy.com/site/nova-headphones/6501234.p?skuId=6501234';
  assert.equal(productIn('Nova Wireless Headphones Black - Best Buy and 3 more pages - Personal - Microsoft\u200b Edge', address), productIn('Nova Wireless Headphones Black - Best Buy - Google Chrome', address));
  assert.doesNotMatch(productIn('Nova Wireless Headphones Black - Best Buy and 3 more pages - Personal - Microsoft\u200b Edge', address) ?? '', /more pages/);
  assert.equal(sellerIn('Nova Wireless Headphones Black - Best Buy and 3 more pages - Personal - Microsoft\u200b Edge', address), sellerIn('Nova Wireless Headphones Black - Best Buy - Google Chrome', address));
});
test('win: the app in front is the one that was opened, under either of its two names', () => {
  for (const [shown, asked] of [['Microsoft Word', 'Word'], ['Microsoft Excel', 'Excel'], ['Brave Browser', 'Brave'], ['Google Chrome', 'Google Chrome'], ['Windows Wordpad Application', 'WordPad'], ['Notepad', 'notepad'], ['Adobe Photoshop 2026', 'Adobe Photoshop 2026'], ['Zoom Workplace', 'Zoom']] as const) assert.ok(sameApp(shown, asked), `${shown} / ${asked}`);
  for (const [shown, asked] of [['Microsoft Word', 'Excel'], ['Notepad', 'Notepad++'], ['File Explorer', 'Internet Explorer'], ['', 'Word'], ['Microsoft Edge', 'Microsoft Word'], ['WordPad', 'Word']] as const) assert.ok(!sameApp(shown, asked), `${shown} / ${asked}`);
});
test('win: a shortcut written for a Mac is pressed the way Windows has it', () => {
  for (const [mac, win] of [['cmd+tab', 'alt+tab'], ['cmd+q', 'alt+f4'], ['cmd+[', 'alt+left'], ['cmd+]', 'alt+right'], ['cmd+up', 'ctrl+home'], ['cmd+down', 'ctrl+end'], ['cmd+left', 'home'], ['cmd+shift+right', 'shift+end'], ['shift+cmd+z', 'ctrl+y'], ['Cmd+Shift+3', 'win+printscreen'],
    ['cmd+shift+4', 'win+shift+s'], ['ctrl+cmd+q', 'lock'], ['ctrl+cmd+f', 'f11'], ['ctrl+cmd+space', 'win+.'], ['command+space', 'win+s'], ['Command+Tab', 'alt+tab']] as const) assert.equal(winKeys(mac), win, mac);
  // The same key on both, where the helper's Ctrl for cmd is right, and everything that was written for Windows already.
  for (const same of ['cmd+c', 'cmd+v', 'cmd+a', 'cmd+s', 'cmd+t', 'cmd+w', 'cmd+l', 'cmd+f', 'cmd+n', 'cmd+shift+t', 'cmd+enter', 'ctrl+tab', 'alt+tab', 'ctrl+c', 'enter', 'esc', 'f11', 'win+d', 'lock', 'volumeup', 'ctrl++', 'cmd++', '+', 'S', 'shift+.']) assert.equal(winKeys(same), same, same);
});
