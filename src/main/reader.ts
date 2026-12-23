import { BrowserWindow, session } from 'electron';
import { randomUUID } from 'node:crypto';
import { factsEnd, publicAddress, publicNumber, turnedAway, wantsSignIn } from '../core/watch.ts';

export interface Page { title: string; text: string; /** Why there is nothing to read: the site is not reachable or refused, or the page is only there after signing in. */ problem?: 'offline' | 'refused' | 'signin' }

/** Kept out: sound and film, so nothing plays and no view is counted, and pictures, which nobody looks at. */
const heavy = new Set(['media', 'image', 'font', 'object', 'ping', 'cspReport']);
const counters = /(?:^|\.)googlevideo\.com$|\/api\/stats\/|\/ptracking|\/youtubei\/v1\/(?:player|log_event)/;

// Runs in the page, apart from the page's own scripts, and only reads it.
const look = `(() => {
  const facts = [], say = (n) => Number(n).toLocaleString('en-US'), of = (o, k) => (Array.isArray(o) ? o : [o]).flatMap((x) => (x && typeof x === 'object' ? [x, ...of(x[k] || [], k)] : []));
  const youtube = /(^|\\.)youtube\\.com$/.test(location.hostname);
  if (youtube) {
    const id = new URLSearchParams(location.search).get('v') || location.pathname.split('/')[2] || '?';
    for (const s of document.scripts) { const t = s.textContent, at = t.indexOf('"videoDetails":{"videoId":"' + id + '"'); if (at < 0) continue; const n = /"viewCount":"(\\d+)"/.exec(t.slice(at, at + 20000)); if (n) { facts.push(say(n[1]) + ' views'); break; } }
  } else {
    const symbol = { USD: '$', INR: '₹', GBP: '£', EUR: '€' }, stock = (a) => { const m = /(InStock|OutOfStock|SoldOut)$/.exec(String(a)); if (m) facts.push({ InStock: 'In stock', OutOfStock: 'Out of stock', SoldOut: 'Sold out' }[m[1]]); };
    const products = [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((s) => { try { return of(JSON.parse(s.textContent), '@graph'); } catch { return []; } }).filter((x) => [].concat(x['@type']).includes('Product'));
    // Several products are a list. Then none of them is what the page is about.
    if (products.length === 1) for (const o of of(products[0].offers || [], 'offers').slice(0, 1)) { const p = o.price ?? o.lowPrice; if (p !== undefined && Number.isFinite(Number(p))) facts.push((symbol[o.priceCurrency] || (o.priceCurrency || '') + ' ') + Number(p).toLocaleString('en-US', { maximumFractionDigits: 2 })); stock(o.availability); }
  }
  const main = (youtube && document.querySelector('ytd-watch-metadata')) || document.querySelector('main, [role="main"], article'), all = (document.body && document.body.innerText) || '', own = (main && main.innerText) || '';
  const title = (youtube && document.querySelector('ytd-watch-metadata h1')?.innerText) || document.querySelector('h1')?.innerText || document.title;
  return { title: document.title, heading: title.trim().slice(0, 200), text: facts.join('\\n') + ${JSON.stringify(factsEnd)} + (own.length > 200 || (youtube && own) ? own : all).slice(0, 60000), all: all.slice(0, 3000), url: location.href };
})()`;

/**
 * Reads one public page in the background, in a window nobody sees, and closes it. It has no sign-ins and no memory, may
 * not reach anything inside the home or office network, and plays and clicks nothing. `enough` says when the value is there.
 */
export async function readPage(url: string, enough: (p: Page) => boolean = () => true, test: { local?: boolean } = {}): Promise<Page> {
  const none = (problem: Page['problem']): Page => ({ title: '', text: '', problem }); if (!test.local && !publicAddress(url)) return none('refused');
  const own = session.fromPartition(`reading-${randomUUID()}`), known = new Map<string, Promise<boolean>>();
  own.setPermissionRequestHandler((_w, _p, answer) => answer(false)); own.setPermissionCheckHandler(() => false); own.setDevicePermissionHandler(() => false);
  own.on('will-download', (e) => e.preventDefault()); own.setUserAgent(own.getUserAgent(), 'en-US,en');
  /** A name on the internet can lead into the network at home, so where it leads counts too. */
  const outside = (u: URL): Promise<boolean> => {
    const h = u.hostname, had = known.get(h); if (had) return had;
    const at = !publicAddress(`https://${h}/`) ? Promise.resolve(false) : /^[\d.]+$|^\[/.test(h) ? Promise.resolve(true) : own.resolveHost(h).then((r) => r.endpoints.length > 0 && r.endpoints.every((e) => publicNumber(e.address)), () => true);   // a name that leads nowhere fails by itself
    known.set(h, at); return at;
  };
  own.webRequest.onBeforeRequest((d, answer) => {
    let u: URL; try { u = new URL(d.url); } catch { return answer({ cancel: true }); }
    if (/^(?:data|blob|about):$/.test(u.protocol)) return answer({});
    if (!/^(?:https?|wss?):$/.test(u.protocol) || heavy.has(d.resourceType) || counters.test(u.hostname) || counters.test(u.pathname)) return answer({ cancel: true });
    if (test.local && u.hostname === '127.0.0.1') return answer({});
    void outside(u).then((ok) => answer({ cancel: !ok }));
  });
  const w = new BrowserWindow({ show: false, width: 1280, height: 1600, focusable: false, skipTaskbar: true, webPreferences: { session: own, sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true, images: false, webgl: false, plugins: false, spellcheck: false, disableDialogs: true, backgroundThrottling: false, autoplayPolicy: 'document-user-activation-required' } }), c = w.webContents;
  c.setAudioMuted(true); c.setWindowOpenHandler(() => ({ action: 'deny' })); c.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
  c.on('will-prevent-unload', (e) => e.preventDefault());
  let status = 0, failed = '', gone = false; c.on('did-navigate', (_e, _u, code) => { status = code; }); c.on('did-fail-load', (_e, _n, why, _u, main) => { if (main && why !== 'ERR_ABORTED') failed = why || 'failed'; }); c.on('render-process-gone', () => { gone = true; });
  let last: Page = none('offline');
  try {
    void c.loadURL(url).catch(() => {});
    let had = '', still = 0, seen = 0;
    for (const until = Date.now() + 20_000; Date.now() < until && !gone && !failed;) {
      await new Promise((r) => setTimeout(r, 400));
      if (status >= 400) return none('refused'); if (!status) continue;
      const p = await Promise.race([c.executeJavaScriptInIsolatedWorld(7, [{ code: look }]).catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 3000))]) as { title: string; heading: string; text: string; all: string; url: string } | null; if (!p) continue;
      last = { title: p.heading || p.title, text: p.text };
      // Large sites fill in their numbers late. Without the page's own facts, what is there has to stay the same for a moment.
      const same = p.text === had; seen ||= Date.now(); if (enough(last) && (!p.text.startsWith(factsEnd) || (same && !c.isLoadingMainFrame() && Date.now() - seen > 1800))) return last;
      // The page has come to rest without it: it was asked for a person or a sign-in, or it is not there.
      still = same && !c.isLoadingMainFrame() ? still + 1 : 0; had = p.text;
      if (still >= 8) return turnedAway(p.title, p.all) ? { ...last, problem: 'refused' } : wantsSignIn(p.url, p.all) ? { ...last, problem: 'signin' } : last;
    }
    return failed || gone ? none(/INTERNET_DISCONNECTED|NETWORK_CHANGED|NAME_NOT_RESOLVED|TIMED_OUT|CONNECTION/.test(failed) ? 'offline' : 'refused') : last;
  } finally { if (!w.isDestroyed()) w.destroy(); void own.clearStorageData().catch(() => {}); }
}
