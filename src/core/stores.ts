import { browsers, siteInFront } from './sites.ts';
import type { ScreenElement, Snapshot } from './types.ts';

/** A place that sells things. `find` is where its own search begins; without one, a web search for this site takes its place. */
export interface Store { name: string; host: string; find?: string; cart?: string }
const store = (name: string, host: string, find?: string, cart?: string): Store => ({ name, host, ...(find && { find: `https://www.${host}/${find}` }), ...(cart && { cart: `https://www.${host}/${cart}` }) });
/** Shops people name most often. Any other one works too, only a little slower. */
export const stores: Record<string, Store> = {
  target: store('Target', 'target.com', 's?searchTerm=', 'cart'), costco: store('Costco', 'costco.com', 's?keyword='), etsy: store('Etsy', 'etsy.com', 'search?q=', 'cart'), newegg: store('Newegg', 'newegg.com', 'p/pl?d='),
  'home depot': store('Home Depot', 'homedepot.com', 's/', 'mycart/home'), lowes: store('Lowe’s', 'lowes.com', 'search?searchTerm=', 'cart'), nike: store('Nike', 'nike.com', 'w?q=', 'cart'), adidas: store('Adidas', 'adidas.com', 'us/search?q='), apple: store('Apple', 'apple.com', 'us/search/', 'shop/bag'),
  ikea: store('IKEA', 'ikea.com', 'us/en/search/?q=', 'us/en/shoppingcart/'), wayfair: store('Wayfair', 'wayfair.com', 'keyword.php?keyword='), macys: store('Macy’s', 'macys.com', 'shop/search?keyword='), sephora: store('Sephora', 'sephora.com', 'search?keyword=', 'basket'), samsung: store('Samsung', 'samsung.com', 'us/search/searchMain/?searchTerm='),
  myntra: store('Myntra', 'myntra.com', undefined, 'checkout/cart'), ajio: store('AJIO', 'ajio.com', 'search/?text=', 'cart'), croma: store('Croma', 'croma.com', 'searchB?q=', 'cart'), meesho: store('Meesho', 'meesho.com', 'search?q=', 'cart'), nykaa: store('Nykaa', 'nykaa.com', 'search/result/?q='), 'reliance digital': store('Reliance Digital', 'reliancedigital.in', 'products?q='),
};
const spoken: Record<string, string> = { "lowe's": 'lowes', 'lowe’s': 'lowes', "macy's": 'macys', 'macy’s': 'macys', 'the home depot': 'home depot', homedepot: 'home depot', reliancedigital: 'reliance digital' };
const domain = /^(?:https?:\/\/)?(?:www\.)?([a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.[a-z]{2,})$/;
/** Names that follow "on" or "from" and are no shop. */
const nowhere = /^(?:.* to .*|(?:the|a|an|my|your|our|this|that|it|me|here|there|google|the web|online|internet|sale|time|credit|cash|emi|monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tomorrow|youtube|gmail|whatsapp|facebook|instagram|twitter|x|excel|word|notes|calendar|reddit|wikipedia|netflix|spotify|linkedin|maps?|chrome|safari|brave|firefox|edge)\b.*|\d.*|.*\b(?:phone|laptop|computer|screen|desktop|weekend|week|month|store|stores|shop|shops|side|top|page|menu|list|way|friend|mom|dad|brother|sister))$/;
/** The shop somebody names: one Asku knows, an address, or any other name when `any` is on. */
export function storeNamed(said: string, any = false): { id: string; store: Store } | null {
  const s = said.trim().toLowerCase().replace(/ (?:website|web ?site|site|online store|online|app)$/, '').replace(/^the (?=home depot)/, ''), id = spoken[s] ?? s.replace(/\.com$|\.in$/, '');
  if (Object.hasOwn(stores, id)) return { id, store: stores[id]! };
  const host = domain.exec(s)?.[1]; if (host) return { id: host, store: { name: host, host } };
  if (!any || nowhere.test(s) || !/^[\p{L}\p{N}&'’. -]{2,30}$/u.test(s) || s.split(' ').length > 3) return null;
  return { id: s, store: { name: said.trim().replace(/(^| )\p{Ll}/gu, (c) => c.toUpperCase()), host: '' } };
}
/** The address in the bar of the browser in front, when it shows one. */
export function addressOf(elements: Pick<ScreenElement, 'role' | 'name' | 'value' | 'rect'>[]): string {
  // The browser's own field stands above everything in the page, and a page can have a field of that name too.
  return elements.filter((e) => e.role === 'textfield' && /address|search bar|smart search|location|url/i.test(e.name) && /^(?:https?:\/\/)?[\w.-]+\.[a-z]{2,}(?:[/:?#]|$)/i.test(e.value.trim())).sort((a, b) => a.rect[1] - b.rect[1])[0]?.value.trim() ?? '';
}
export const hostIn = (address: string): string => /^(?:https?:\/\/)?(?:www\.)?([^/:?#]+)/i.exec(address)?.[1]?.toLowerCase() ?? '';
const letters = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/** "contoso.com" and "shopcontoso.co.uk" are Contoso, "contoso-deals.example" is somebody else. */
export const isHost = (host: string, own: string): boolean => { const l = host.split('.').slice(0, -1).filter((p, i, all) => i < all.length - 1 || i === 0 || !/^(?:co|com|net|org)$/.test(p)).at(-1) ?? ''; return own.length > 1 && new RegExp(`^(?:the|shop|buy|get|my)?${own}(?:s|shop|stores?|online|official|usa?|india|in|uk)?$`, 'u').test(l.replace(/[^\p{L}\p{N}]/gu, '')) && (!l.includes('-') || l.replace(/-/g, '') === own); };
/** Whether the page in front belongs to this shop, by its address, or by its title where a browser hides the address. */
export function atStore(id: string, s: Store, shot: Pick<Snapshot, 'app' | 'window' | 'elements'>): boolean {
  if (!browsers.test(shot.app.trim())) return false;
  const host = hostIn(addressOf(shot.elements)), own = letters(s.name.replace(/\.[a-z.]+$/, '')); if (host) return s.host ? host === s.host || host.endsWith(`.${s.host}`) : isHost(host, own);
  if (siteInFront(shot) === id) return true;
  return own.length > 2 && letters(shot.window).includes(own) && !/(?:google|bing|brave) search/i.test(shot.window);
}
/** A page that only wants to know whether a person is there. That part is theirs. */
export const checksHuman = /\b(?:are you a (?:robot|human)|robot or human|verify (?:that )?you(?:['’]re| are)? (?:a )?human|not a robot|press (?:and|&) hold|unusual traffic|checking your browser|just a moment\.\.\.)/i;
