/**
 * "Sign me up here" and "fill in this form with my details", done without a model: which field wants which detail, what
 * stays the person's, and which button goes on. Passwords, card and ID numbers, codes, search boxes and newsletters are never
 * matched to anything, whatever a page calls them.
 */
import { cleanDetail, countryNames, detailNames, stateNames, type Detail, type Details } from './personal.ts';
import type { ScreenElement } from './types.ts';

// The request

export interface SignUp { goal: 'account' | 'form' | 'address'; /** The page to open first: an address, or a name to look up. */ url?: string; site?: string; /** An email they said for this one. */ email?: string; /** They asked for the form to be sent, which still takes a yes. */ send?: true }

const lead = /^(?:(?:hey|hi|ok|okay|alright|asku|now|please|pls|kindly|just|quickly|so|and|then|can you|could you|will you|would you|i want you to|i want to|i need to|i need you to|i'd like to|i would like to|let's|help me(?: to)?|go ahead and)[, ]+)+/i;
const trail = /(?:,? (?:please|pls|for me|now|right now|quickly|thanks|thank you|asku))+$/i;
const host = '(?:https?:\\/\\/)?((?:[a-z0-9-]+\\.)+[a-z]{2,}(?:\\/\\S*)?)', here = '(?:here|(?:on|at|to|for|with|in) (?:this|the|that)(?: (?:site|website|web ?site|page|web ?page|shop|store|app))?)';
const own = "(?:(?:all )?my (?:own |saved |usual |personal )?(?:details|info|information|data)(?: (?:from|you know|you have).*)?|my (?:name|e-?mail(?: address)?|name and e-?mail)|my (?:personal )?e-?mail (\\S+@\\S+)|(\\S+@\\S+))";
const account = '(?:sign me up|sign up|register|register me|(?:create|make|set up|open)(?: me)? (?:an?|my|a new|a free|my own|my new)(?: new| free| user| customer)? account|(?:create|make)(?: me)? (?:an? )?(?:login|profile))';
/** After "on" comes a site. These are lists, courses and papers, or a way in that belongs to someone else's sign-in. */
const noSite = /\b(?:excel|sheet|spreadsheet|list|newsletter|class|course|event|webinar|gym|trial|bonus|sheets|paper|word|table|form|phone|tomorrow|today|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|behalf|time|every|bank|my|the|a|an|this|that|and|or|but|if|when|with|using|for)\b/i;

/** What they want signed up or filled in. Null for everything that is about signing up without being that. */
export function signup(words: string): SignUp | null {
  let t = words.trim().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').replace(/[.!\s]+$/, ''); if (!t || t.length > 200 || /\?$/.test(t) && !/^(?:can|could|will|would) you\b/i.test(t)) return null;
  t = t.replace(/\?$/, '').replace(lead, '').replace(trail, ''); let m: RegExpExecArray | null;
  const re = (p: string) => new RegExp(`^${p}$`, 'i').exec(t), mail = (...a: (string | undefined)[]) => { const e = a.find((x) => x?.includes('@')); return e && cleanDetail('email', e) ? { email: e } : {}; }, web = (u: string) => ({ url: `https://${u.replace(/[.,]+$/, '')}` });
  const w = `(?:,? (?:with|using|by using) ${own})?`;
  if ((m = re(`${account}(?: ${here})?${w}`))) return { goal: 'account', ...mail(m[1], m[2]) };
  if ((m = re(`${account} (?:on|at|for|with|to|in) ${host}${w}`))) return { goal: 'account', ...web(m[1]!), ...mail(m[2], m[3]) };
  if ((m = re(`(?:open|go to|visit) ${host},?(?: and| then| and then)? ${account}(?: there| ${here})?${w}`))) return { goal: 'account', ...web(m[1]!), ...mail(m[2], m[3]) };
  if ((m = re(`${account} (?:on|at) ([\\p{L}\\d][\\p{L}\\d&'-]*(?: [\\p{L}\\d][\\p{L}\\d&'-]*){0,2}?)(?: website| site)?${w}`.replace(/\\p\{L\}/g, 'a-zÀ-ž'))) && !noSite.test(m[1]!)) return { goal: 'account', site: m[1]!, ...mail(m[2], m[3]) };
  if ((m = re(`(?:fill(?: in| out| up)?|complete|do) (?:(?:this|the|that) )?(?:whole |entire |sign-?up |signup |registration |contact |application |order |checkout )?(?:form|page|fields|everything|this|it|these)(?: in| out| up)?(?: here| on this page)?,? (?:with|using) ${own}( and (?:then )?(?:submit|send)(?: it)?)?`))) return { goal: 'form', ...mail(m[1], m[2]), ...(m[3] ? { send: true as const } : {}) };
  if (re(`(?:fill(?: in| out| up)?|put(?: in)?|enter|type(?: in)?|add) (?:all )?my (?:own |saved |personal |contact )?(?:details|info|information)(?: in| ${here}|(?: in| into| on)(?: to)? (?:this|the|that) (?:form|page|fields))?`) || re('use my (?:saved |own )?(?:details|info|information) (?:here|(?:for|in|on) (?:this|the) (?:form|page))')) return { goal: 'form' };
  if (re(`(?:fill(?: in| out| up)?|put(?: in)?|enter|type(?: in)?|add|use) (?:in )?my (?:(?:own|saved|full|home|shipping|delivery|billing|postal|mailing) )*address(?: in| ${here}|(?: in| into| on)(?: to)? (?:this|the|that) (?:form|page|fields|checkout))?`)) return { goal: 'address' };
  return null;
}
/** "Go on" and "I've typed it", a moment after Asku left the password or a box to them. */
export const goesOnSigning = (words: string) => { const t = words.trim().replace(/[\u2018\u2019]/g, "'").replace(/[.!]+$/, '').replace(lead, '').replace(trail, ''); return /^(?:done|ready|all set|(?:(?:done|ready|all set|ok|okay),? )?(?:i(?:'ve| have)? (?:typed|entered|set|filled|ticked|checked|put|chose|chosen|solved|did|done)(?: (?:it|that|in|my|the|a|them|both|password|boxes|box|terms|captcha|code)){0,5}|go on|go ahead|carry on|continue|keep going|next|finish(?: it| up)?|(?:finish|continue|go on with|carry on with) (?:the |my )?(?:signing (?:me )?up|sign-?up|registration|form)|sign me up|create (?:it|the account|my account)))$/i.test(t); };

// The page

export type Kind = Detail | 'full' | 'whole' | 'day' | 'month' | 'year';
export interface Field { e: ScreenElement; key: string; label: string; kind: Kind | null; empty: boolean; /** The page wants it, as far as it says so. */ needed: boolean }
export interface Go { e: ScreenElement; what: 'next' | 'final' | 'pay' }
export interface Page {
  fields: Field[]; passwords: ScreenElement[]; /** Fields that are only ever theirs, by name. */ theirs: string[]; code: ScreenElement | null; /** The code went to their inbox, not their phone. */ mailed: boolean;
  /** Boxes to agree to that are not ticked. */ consents: string[]; /** The button's press agrees to something by itself. */ agrees: boolean; human: boolean; go: Go | null;
  opener: ScreenElement | null; byMail: ScreenElement | null; open: boolean; problem: string;
}

const secret = /\b(?:pass ?(?:word|code|phrase|key)|pwd|pin(?! ?codes?\b)|cvv2?|cvc2?|csc|cards?|credit|debit|expir\w*|security (?:code|question|answer|number)|secret|ssn|social (?:security|insurance)|sin|aadh?aa?r|pan(?= *(?:$|card|number|no\b|\*))|passport|licen[cs]e|national id\w*|identity (?:number|card)|voter|tax(?:payer)?|itin|ein|gst(?:in)?|vat|iban|ifsc|swift|bic|sort code|routing|account (?:number|no)|bank|upi|vpa|otp|one[- ]?time|verification|captcha|maiden|salary|income)\b/i;
const seeks = /\b(?:search|find|filter|url|web ?site|web address|ip address|mac address|wallet|coupon|promo(?:tion)?(?:al)?|discount|voucher|gift|referr\w*|invite|news ?letters?|subscribe|comments?|messages?|notes?|subject|quantity|qty)\b/i;
/** Someone or something else's name, number or address. */
const others = /\b(?:friend|recipient|receiver|emergency|spouse|partner|parent|guardian|father|mother|husband|wife|nominee|child|student|company|business|organi[sz]ation|employer|school|college|university|team|project|domain|pet|product|file|item|event|bank|user ?name|user id|login|log ?in|nick ?name|display name|screen name|handle|middle|maiden|manager|reference|supervisor|landlord)(?:['’]?s)?\b/i;
const newsy = /\b(?:news ?letters?|subscribe|stay (?:in the loop|updated|in touch|connected)|get (?:\d+ ?%|updates|offers|deals|the latest)|mailing list|exclusive (?:offers|deals)|latest (?:news|offers|deals))\b/i;
const tidy = (s: string) => s.replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, '').replace(/\u2019/g, "'").replace(/_/g, ' ').replace(/\s+/g, ' ').trim();

/** The detail a label asks for. */
export function kindOf(label: string): Kind | null {
  const s = tidy(label).toLowerCase().replace(/[*:]+/g, ' ').replace(/\((?:required|optional)\)|\b(?:required|optional)\b/g, ' ').replace(/^(?:please )?(?:enter|type|add|select|choose|pick|what(?:'s| is)|confirm|re-?enter|repeat|verify)(?: (?:your|an?|the))? /, '').replace(/[?.…]+$/, '').replace(/\s+/g, ' ').trim();
  if (!s || s.length > 90 || secret.test(s) || seeks.test(s)) return null;
  if (/\be-?mails?\b/.test(s)) return others.test(s.replace(/\b(?:business|company|school|user ?name|user id|login|log ?in|student|college|university)\b/g, '')) || /\bpreferences?\b/.test(s) ? null : 'email';
  // Amazon in India: "Flat, House no., Building, Company, Apartment", and under it "Area, Street, Sector, Village".
  if (/^(?:flat|house (?:no|number)|apartment|apt|unit|suite|door|floor|building)\b/.test(s) || /\b(?:apt|suite|unit)\b.*(?:#|\bno\b|number|floor|building|optional|etc)?/.test(s) && !/street/.test(s) || /\baddress (?:line )?(?:2|two)\b|\b(?:line|street) (?:2|two)\b|^landmark/.test(s)) return /^landmark/.test(s) ? null : 'apt';
  if (others.test(s)) return null;
  if (/\b(?:birth ?date|date of birth|d\.?o\.?b|birth ?day|born)\b/.test(s) || /\bbirth\b/.test(s)) return /\bday\b(?!.*\bdate\b)/.test(s.replace(/birth ?day/, '')) ? 'day' : /\bmonth\b/.test(s) && !/\bday\b/.test(s) ? 'month' : /\byear\b/.test(s) && !/\bday\b/.test(s) ? 'year' : 'birth';
  if (/^(?:day|dd)$/.test(s)) return 'day'; if (/^(?:month|mm)$/.test(s)) return 'month'; if (/^(?:year|yyyy)$/.test(s)) return 'year';
  if (/\b(?:country|dial(?:ing)?|calling|area|phone|mobile) code\b|\bext(?:ension)?\b|\b(?:phone|address) type\b/.test(s)) return null;
  if (/\b(?:phone|mobile|cell(?:phone)?|telephone|tel|contact (?:number|no)|whatsapp number)\b/.test(s)) return 'phone';
  if (/\bzip\b|\bpost ?codes?\b|\bpostal codes?\b|\bpin ?codes?\b|^postal$/.test(s)) return 'zip';
  if (/\bcountry\b/.test(s)) return 'country';
  if (/\bstreet\b|\baddress(?: line)? ?(?:1|one)\b|^(?:(?:your|home|house|mailing|postal|shipping|delivery|billing|residential|permanent|current) )*address$|^address line$/.test(s)) return 'street';
  if (/\b(?:full|complete|entire) (?:\w+ )?address\b/.test(s)) return 'whole';
  const city = /\b(?:city|town|suburb|locality)\b/.test(s), state = /\b(?:state|province|region)\b/.test(s); if (city && state) return null; if (city) return 'city'; if (state) return 'state';
  if (/\b(?:first|given|fore) ?names?\b/.test(s)) return /\b(?:last|sur|family) ?name\b/.test(s) || /\bfirst (?:and|&) last\b/.test(s) ? 'full' : 'first';
  if (/\bfirst (?:and|&) last names?\b/.test(s)) return 'full';
  if (/\b(?:last|family|sur) ?names?\b/.test(s)) return 'last';
  return /^(?:(?:your|full|complete|legal|customer|contact|my) )*names?$/.test(s) ? 'full' : null;
}

const letters = (s: string) => /\p{L}/u.test(s), mid = (e: ScreenElement) => e.rect[1] + e.rect[3] / 2, right = (e: ScreenElement) => e.rect[0] + e.rect[2], base = (e: ScreenElement) => e.rect[1] + e.rect[3];
/** The words that stand over a field, or left of it, when the field has no name that helps. */
export function labelNear(e: ScreenElement, all: ScreenElement[]): string {
  const u = Math.max(24, Math.min(60, e.rect[3])), texts = all.filter((t) => t.role === 'text' && t.id !== e.id && letters(t.name) && t.name.length <= 90 && t.rect[3] < u * 1.6);
  const above = texts.filter((t) => { const gap = e.rect[1] - base(t); return gap > -5 && gap <= u * 0.95 && t.rect[0] >= e.rect[0] - 14 && t.rect[0] < right(e) - 4; }).sort((a, b) => base(b) - base(a) || a.rect[0] - b.rect[0]);
  if (above.length) { const line = base(above[0]!); return above.filter((t) => line - base(t) < 6).map((t) => t.name).join(' '); }
  const side = texts.filter((t) => { const gap = e.rect[0] - right(t); return gap > -4 && gap <= u * 8 && Math.abs(mid(t) - mid(e)) <= u * 0.45 && !all.some((o) => o.id !== e.id && isField(o) && !(o.role === 'popup' && o.rect[2] < 130) && Math.abs(mid(o) - mid(e)) <= u * 0.45 && o.rect[0] >= right(t) - 4 && right(o) <= e.rect[0] + 4); }).sort((a, b) => right(b) - right(a));
  return side[0]?.name ?? '';
}
/** What a box to tick says: its name, or the words beside it. */
function boxLabel(e: ScreenElement, all: ScreenElement[]): string {
  if (letters(e.name)) return tidy(e.name);
  return tidy(all.filter((t) => /^(?:text|link)$/.test(t.role) && t.rect[0] >= right(e) - 4 && t.rect[0] - right(e) < 500 && mid(e) >= t.rect[1] - 8 && mid(e) <= base(t) + 8).sort((a, b) => a.rect[0] - b.rect[0]).map((t) => t.name).join(' '));
}
const isField = (e: ScreenElement) => /^(?:textfield|textarea|popup|password)$/.test(e.role) || e.role === 'slider';
const blankDate = /^(?:mm?|dd?|y{2,4}|[-_\s/.:])+$/i;
/** Nothing in it yet, or only a hint such as "Select a state", "mm/dd/yyyy" or the dial code. */
function isEmpty(e: ScreenElement, label: string): boolean {
  const v = tidy(e.value ?? ''); if (!v || v === tidy(e.name) && e.role !== 'popup' || blankDate.test(v)) return true;
  if (e.role === 'slider') return v === '0'; if (e.role !== 'popup') return /^\+\d{0,3}$/.test(v);
  return /^[-–—. ]*$/.test(v) || /^(?:-+ ?)?(?:please )?(?:select|choose|pick)\b/i.test(v) || tidy(label).toLowerCase().startsWith(v.replace(/\*$/, '').toLowerCase()) || /^(?:day|month|year|state|country|province|region)$/i.test(v);
}

const oauth = /\b(?:with|via|using) (?:google|apple|facebook|microsoft|github|x|twitter|linkedin|amazon|sso|a passkey|passkey|phone)\b/i;
const signUpButton = /^(?:sign ?-?up|sign me up|sign ?up (?:now|free|for free|here|today|with (?:an? |your )?e-?mail(?: address)?)|(?:create|open|make|set up) (?:an? |my |your |a new |a free |new |free )*account(?: now| for free)?|create (?:an? |my |your )?profile|register(?: now| here| for free| free)?|new user|new customer|join(?: now| free| for free| us| today)?|get started(?: for free| free)?)[\s>→»]*$/i;
const eitherButton = /^(?:(?:log|sign) ?-?in|account)(?: ?\/ ?| or | & | and )(?:sign ?-?up|register|join|create (?:an? )?account)$|^(?:sign ?-?up|register|join|create (?:an? )?account)(?: ?\/ ?| or | & | and )(?:log|sign) ?-?in$/i;
const mailButton = /^(?:(?:sign ?up|continue|register|join) (?:with|using) (?:your |an? )?e-?mail(?: address)?|use (?:your |my )?e-?mail(?: instead| address)?)$/i;
const finalButton = /^(?:submit(?: (?:form|application|registration))?|complete (?:sign ?-?up|registration|my registration)|finish(?: sign(?:ing)? ?up)?|(?:agree|accept)(?: (?:and|&) (?:continue|join|register|sign ?up|create (?:an? |my )?account))|done)[\s>→»]*$/i, sendButton = /^(?:submit|send|apply|save)\b.{0,24}$/i;
const nextButton = /^(?:next|next step|continue|go on|proceed|save (?:and|&) continue|continue to .{3,30})[\s>→»]*$/i, codeButton = /^(?:verify|confirm)(?: code| e-?mail| phone| number)?$/i;
const payButton = /^(?:start (?:my |your )?(?:free |\d+[- ]day )?(?:free )?trial|subscribe(?: now)?|(?:pay|buy|purchase|order|donate)\b.*|place (?:your |my )?order.*|(?:continue|proceed) to (?:payment|pay|checkout).*)$/i;
const consent = /\b(?:terms|agree|accept|consent|privacy|polic(?:y|ies)|conditions|certify|i confirm|authori[sz]e|at least \d+|over \d+|\d+ (?:years?|or older|\+)|older)\b/i, market = /\b(?:news|offers?|promotion\w*|marketing|updates|deals|tips|e-?mails? (?:me|about|with)|text me|sms|partners|recommendations)\b/i;
const codeField = /\b(?:otp|one[- ]?time|(?:verification|confirmation|security|sms|login|access|\d[- ]?digit) (?:code|password|pin)|(?:enter|type) (?:the |your |a )?code|passcode)\b/i, cardish = /\b(?:cvv|cvc|card|expir\w*)\b/i;
const pressable = (e: ScreenElement) => /^(?:button|link)$/.test(e.role) && e.rect[3] > 8, said = (e: ScreenElement) => tidy(e.name);

/** One look at a page as a form. `pressed` is true after Asku opened the sign-up himself, so what he sees is most likely it. */
export function readPage(elements: ScreenElement[], window: string, w: Pick<SignUp, 'goal' | 'send'>, pressed = false): Page {
  const all = elements, texts = all.filter((e) => e.role === 'text'), seen = new Map<string, number>(), fields: Field[] = [], theirs: string[] = [], passwords = all.filter((e) => e.role === 'password' && !codeField.test(e.name) && !cardish.test(e.name) && e.enabled !== false);
  let code: ScreenElement | null = null; const birthish = all.some((e) => /\b(?:birth ?day|birth|dob)\b/i.test(e.name)) && !all.some((e) => /\bexpir/i.test(e.name));
  const paid = all.some((e) => /\bcard number\b|\bexpir\w*|\bcv[vc]2?\b/i.test(e.name));
  for (const e of all) {
    if (!isField(e) || e.role === 'password' && !codeField.test(e.name) && !cardish.test(e.name) || e.enabled === false || e.rect[2] < 14) continue;
    const name = tidy(e.name), near = tidy(labelNear(e, all)), both = `${name} | ${near}`;
    if (!code && codeField.test(both) && !cardish.test(both) && !paid && e.role !== 'popup' && e.role !== 'slider') { code = e; continue; }
    if (code && Math.abs(mid(e) - mid(code)) < 6 && e.rect[2] < 90) continue;   // one box for each digit
    if (secret.test(name) || secret.test(near) && !kindOf(name)) { const label = letters(name) ? name : near; if (!/\bcaptcha\b/i.test(label) && !/\boptional\b/i.test(both) && isEmpty(e, label)) theirs.push(label.replace(/[*:]+$/, '').trim()); continue; }
    if (seeks.test(name) || !name && seeks.test(near)) continue;
    let kind = kindOf(name) ?? kindOf(near); const label = (kindOf(name) || !near ? name || near : near).replace(/\s*[*:]+\s*$/, '');
    if ((kind === 'day' || kind === 'month' || kind === 'year') && !birthish) kind = null;
    // A slider is a slider, unless it is a part of a date. A menu holds a place or a part of a date, and nothing that is typed.
    if (e.role === 'slider' && !/^(?:day|month|year)$/.test(kind ?? '') || e.role === 'popup' && !/^(?:state|country|day|month|year|city)$/.test(kind ?? '')) { if (e.role === 'slider' || !/\*|\brequired\b/i.test(both) || !isEmpty(e, label)) continue; kind = null; }
    if (e.role === 'textarea' && kind === 'street') kind = 'whole'; if (e.role === 'textarea' && kind !== 'whole') continue;
    // A box under "Get our newsletter", or beside a button that subscribes, is not a part of the form.
    if (kind === 'email' && (texts.some((t) => newsy.test(t.name) && base(t) <= e.rect[1] + 6 && e.rect[1] - base(t) < 150 && t.rect[0] < right(e) && right(t) > e.rect[0] - 40 && !all.some((c) => c.role === 'checkbox' && Math.abs(mid(c) - mid(t)) < 16)) || all.some((b) => pressable(b) && /^(?:subscribe|notify me|get updates|join (?:the |our )?(?:list|newsletter))/i.test(said(b)) && Math.abs(mid(b) - mid(e)) < Math.max(70, e.rect[3] * 2)))) continue;
    if (w.goal === 'address' && /^(?:email|birth|day|month|year)$/.test(kind ?? '')) continue;
    const id = `${e.role}|${label.toLowerCase()}`, n = seen.get(id) ?? 0; seen.set(id, n + 1);
    const starred = /\*|\brequired\b/i.test(both) && !/\bnot required\b/i.test(both), optional = /\boptional\b|\bif (?:any|applicable)\b/i.test(both);
    fields.push({ e, key: `${id}|${n}`, label: label || 'a field without a name', kind, empty: isEmpty(e, label), needed: !optional && (starred || !!kind && kind !== 'apt' || /^user ?name$|\bchoose a user ?name\b/i.test(label)) });
  }
  const marks = [...fields.map((f) => f.e), ...passwords, ...(code ? [code] : [])], lowest = marks.length ? Math.max(...marks.map((e) => e.rect[1])) : -1;
  const buttons = all.filter((e) => pressable(e) && !oauth.test(said(e))), top = Math.min(...all.map((e) => e.rect[1])), under = (e: ScreenElement) => (marks.length ? mid(e) >= lowest - 4 : e.rect[1] - top > 140);
  const what = (e: ScreenElement): Go['what'] | null => { const n = said(e); return payButton.test(n) ? 'pay' : w.goal === 'account' && (signUpButton.test(n) && e.role === 'button' || finalButton.test(n)) || (w.send || w.goal !== 'account') && (sendButton.test(n) || finalButton.test(n)) ? 'final' : nextButton.test(n) || code && codeButton.test(n) ? 'next' : null; };
  const down = marks.length ? buttons.filter((e) => under(e) && what(e)).sort((a, b) => a.rect[1] - b.rect[1] || Number(b.role === 'button') - Number(a.role === 'button'))[0] : undefined, go = down ? { e: down, what: what(down)! } : null;
  const has = (r: RegExp) => texts.some((t) => r.test(tidy(t.name))), title = /\b(?:sign ?-?up|registration|register|create (?:an? |your |my )?(?:\w+ )?account|join(?: us| now)?|get started)\b/i, member = /\balready (?:have an account|a member|registered|a customer|signed up)|^have an account\?/i, stranger = /\b(?:don't|do not) have an? (?:\w+ )?account|\bnew (?:to|here|customer|user)\b|\bnot a member\b|\bno account\b|\bneed an account\b/i, enter = /^(?:log|sign) ?-?in$/i;
  const known = new Set(fields.map((f) => f.kind).filter(Boolean)), few = [...known].every((k) => k === 'email' || k === 'phone');
  const login = few && marks.length > 0 && !title.test(window) && !has(member) && !(go?.what === 'final') && (has(stranger) || /\b(?:log|sign) ?-?in\b/i.test(window) || has(/^(?:log|sign) ?-?in\b/i) || buttons.some((e) => enter.test(said(e)) && under(e)));
  const opener = buttons.filter((e) => e !== go?.e && signUpButton.test(said(e))).sort((a, b) => Number(/^(?:join|get started)/i.test(said(a))) - Number(/^(?:join|get started)/i.test(said(b))))[0] ?? buttons.find((e) => eitherButton.test(said(e))) ?? null, cue = title.test(window) || has(title) || has(member) || go?.what === 'final';
  const open = w.goal !== 'account' ? known.size > 0 : !login && (known.size > 0 && (cue || pressed) && !(all.some((e) => e.role === 'textarea') && !passwords.length) || known.size > 1 && (passwords.length > 0 || !opener) || passwords.length > 0 && (cue || pressed) || !!code && pressed);
  const boxes = all.filter((e) => e.role === 'checkbox' && e.value !== 'on').map((e) => boxLabel(e, all));
  const human = boxes.some((b) => /\bnot a robot\b|\bhuman\b/i.test(b)) || all.some((e) => e.role !== 'checkbox' && /\b(?:verify (?:that )?(?:you are|you're) (?:a )?human|are you (?:a )?(?:human|robot)|press (?:and|&) hold|select all (?:images|squares)|solve (?:the|this) (?:puzzle|captcha)|(?:enter|type) the (?:characters|letters|text) (?:you see|shown|in the)|captcha (?:code|challenge|image)|drag the (?:slider|puzzle))\b/i.test(e.name) && !/\bprotected by\b/i.test(e.name));
  const wrong = texts.find((t) => t.name.length < 160 && /\b(?:is required|required field|is invalid|not valid|isn't valid|invalid|already (?:exists|in use|taken|been taken|registered)|must (?:be|contain|have)|please (?:enter|fill|select|provide|choose|correct)|too (?:short|weak|common)|do(?:es)? ?n[o']t match|something went wrong|try again)\b/i.test(tidy(t.name)));
  return {
    fields, passwords, theirs, code, mailed: has(/\be-?mail|inbox/i) && !has(/\b(?:text(?:ed| message)|sms|phone|mobile)\b/i),
    consents: boxes.filter((b) => consent.test(b) && !market.test(b) && !/\brobot|human\b/i.test(b)).map((b) => b.slice(0, 80)), agrees: all.some((e) => /\bby (?:clicking|tapping|pressing|selecting|signing|creating|continuing|registering|joining|submitting|proceeding)\b.*\b(?:agree|accept|consent|acknowledge)/i.test(e.name)) || /^(?:agree|accept)\b/i.test(go ? said(go.e) : ''),
    human, go, opener: open ? null : opener, byMail: buttons.find((e) => mailButton.test(said(e))) ?? null, open, problem: wrong ? tidy(wrong.name) : '',
  };
}
/** Two looks at the same step of a form are the same, whatever has been typed. */
export const stepOf = (p: Page, window: string) => [window.replace(/^\(\d+\) /, ''), ...p.fields.map((f) => f.key), `${p.passwords.length}`, p.code ? 'code' : '', p.go && !p.fields.length && !p.passwords.length ? said(p.go.e) : ''].join('\n');

// The values

const codes = /^\+(1|7|2[07]|3[0-469]|4[013-9]|5[1-8]|6[0-6]|8[1246]|9[0-58]|\d{3})/;
/** What goes into a field, and for a menu everything it may be called there. Null when it isn't known. */
export function valueFor(f: Field, d: Details, all: ScreenElement[] = []): string[] | null {
  const one = (v: string) => (v ? [v] : null), [y, m, day] = d.birth.split('-') as [string, string, string];
  switch (f.kind) {
    case null: return null;
    case 'full': return d.first && d.last ? [`${d.first} ${d.last}`] : null;
    case 'whole': return d.street && d.city ? [[d.street, d.apt, d.city, [d.state, d.zip].filter(Boolean).join(' '), d.country].filter(Boolean).join(', ')] : null;
    case 'phone': {
      // A menu or a label with the dial code stands beside it: then the rest of the number is enough.
      const dial = codes.exec(d.phone.replace(/[^\d+]/g, '')), beside = !/^\+/.test(f.e.value ?? '') && all.some((e) => e.id !== f.e.id && Math.abs(mid(e) - mid(f.e)) < 16 && right(e) <= f.e.rect[0] + 60 && /^(?:popup|text|button)$/.test(e.role) && /(?:^|[\s(])\+\d{1,3}\b/.test(`${e.name} ${e.value ?? ''}`));
      return one(dial && beside ? d.phone.replace(/[^\d+]/g, '').slice(dial[0].length) : d.phone);
    }
    case 'state': { const s = d.state.replace(/\./g, ''), it = Object.entries(stateNames).find(([a, n]) => a.toLowerCase() === s.toLowerCase() || n.toLowerCase() === s.toLowerCase()); return !s ? null : it ? (f.e.role === 'popup' ? [it[1], it[0], `${it[0]} - ${it[1]}`, `${it[1]} (${it[0]})`] : [s, ...it]) : [d.state]; }
    case 'country': { const it = countryNames.find((c) => c.some((n) => n.toLowerCase() === d.country.replace(/\./g, '').toLowerCase())); return !d.country ? null : it ? [...it] : [d.country]; }
    case 'day': return d.birth ? [String(Number(day)), day] : null;
    case 'year': return one(y ?? '');
    case 'month': { const n = Number(m), name = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][n - 1]; return !d.birth || !name ? null : f.e.role === 'popup' ? [name, name.slice(0, 3), m, String(n)] : [m]; }
    case 'birth': {
      if (!d.birth) return null; const hint = `${f.label} ${f.e.name} ${f.e.value} ${all.filter((t) => t.role === 'text' && Math.abs(mid(t) - mid(f.e)) < 60).map((t) => t.name).join(' ')}`.toLowerCase();
      return [/yyyy[-/.]mm/.test(hint) ? d.birth : /dd ?[-/.] ?mm/.test(hint) ? `${day}/${m}/${y}` : /mm ?[-/.] ?dd/.test(hint) || /^(?:us|usa|united states.*)$/i.test(d.country) ? `${m}/${day}/${y}` : `${day}/${m}/${y}`];
    }
    default: return one(d[f.kind]);
  }
}
/** The details a field is short of. */
export function lacks(f: Field, d: Details): Detail[] {
  const need: Detail[] = f.kind === null ? [] : f.kind === 'full' ? ['first', 'last'] : f.kind === 'whole' ? ['street', 'city'] : /^(?:day|month|year)$/.test(f.kind) ? ['birth'] : [f.kind as Detail];
  return need.filter((k) => !d[k]);
}
const bare = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');
/** What the field shows after typing is what was meant, however the page writes it. */
export function took(f: Field, shows: string, values: string[]): boolean {
  if (f.kind === 'phone') { const a = shows.replace(/\D/g, ''), b = values[0]!.replace(/\D/g, ''); return a.length >= 6 && (a.endsWith(b) || b.endsWith(a)); }
  if (/^(?:day|month)$/.test(f.kind ?? '') && values.some((v) => /^\d+$/.test(v) && Number(v) === Number(shows))) return true;
  const s = bare(shows); return !!s && values.some((v) => { const b = bare(v); return s === b || f.e.role === 'popup' && b.length > 3 && s.includes(b) || b.length > 190 && b.startsWith(s); });
}
/** The entry of an open menu that means the same. */
export const choiceFor = (values: string[], options: ScreenElement[]): ScreenElement | undefined => { for (const v of values) { const it = options.find((o) => bare(o.name) === bare(v)); if (it) return it; } return options.find((o) => bare(values[0]!).length > 3 && bare(o.name).startsWith(bare(values[0]!))); };

// Words to the person and to the model

export const askFor = (k: Detail) => (k === 'birth' ? 'What is your date of birth? Say it like April 9, 1998, or “skip”.' : k === 'apt' ? 'What is your apartment or unit? Say “skip” if there is none.' : `What is your ${detailNames[k]}? Say “skip” to leave it empty.`);
/** Their answer as the detail that was asked for. 'skip' leaves it, null was no answer to it. */
export function readAnswer(k: Detail, text: string): string | 'skip' | null {
  const t = text.trim().replace(/[.!]+$/, ''); if (!t || /^(?:skip(?: it| that)?|none|no|nothing|leave (?:it|that)(?: empty)?|i don'?t (?:have|want).*|no thanks|not now)$/i.test(t.replace(/\u2019/g, "'"))) return 'skip';
  const v = t.replace(/\u2019/g, "'").replace(/^(?:(?:it's|it is|that's|my [a-z -]{2,24}(?:is|:)|use|put)\s+)+/i, '').replace(/^(?:the )(?=united|uk|us)/i, ''); return cleanDetail(k, v) || null;
}
const asks: Detail[] = ['first', 'last', 'email', 'phone', 'street', 'apt', 'city', 'state', 'zip', 'country', 'birth'];
/** Only labels go to the model, never what goes into them. */
export const fieldQuestion = (labels: string[]) => `A form has fields with these labels:\n${labels.map((l, i) => `${i + 1}. ${l.slice(0, 60)}`).join('\n')}\n\nFor each, which of these does it ask for: ${asks.map((k) => detailNames[k]).join(', ')}, or none? Say none when you are not sure. Answer in one line like: 1 = city, 2 = none`;
export function fieldAnswer(text: string, labels: string[]): Map<string, Detail> {
  const out = new Map<string, Detail>();
  for (const m of text.matchAll(/(\d+)\s*[=:.)-]+\s*([a-z ]+)/gi)) { const l = labels[Number(m[1]) - 1], k = asks.find((x) => m[2]!.trim().toLowerCase() === detailNames[x]); if (l && k && !secret.test(l) && !seeks.test(l) && !others.test(l)) out.set(l, k); }
  return out;
}
/** Fields a model may be asked about: with a label, and not one that is known to be something else. */
export const puzzling = (f: Field) => f.kind === null && f.empty && f.e.role === 'textfield' && letters(f.label) && f.label !== 'a field without a name' && !others.test(f.label) && !secret.test(f.label) && !/\bcode\b|\boptional\b/i.test(f.label);
/** Their details never reach the logbook or the conversation, also when the page repeats them. */
export function hide(text: string, d: Details): string {
  let t = text.replace(/[^\s“”"<>(),;]+@[\w-]+(?:\.[\w-]+)+/g, 'their email').replace(/\+?\d(?:[ ().-]{0,2}\d){6,}/g, 'their number');
  for (const v of [d.street, d.phone, d.birth].filter((x) => x.length > 5)) t = t.split(v).join('…'); return t;
}
export const listed = (l: string[]) => { const u = [...new Set(l)]; return u.length < 2 ? u[0] ?? '' : `${u.slice(0, -1).join(', ')} and ${u.at(-1)}`; };
export const kindName = (f: Field) => (f.kind === null ? `“${f.label}”` : f.kind === 'full' ? 'name' : f.kind === 'whole' ? 'address' : /^(?:day|month|year)$/.test(f.kind) ? 'date of birth' : detailNames[f.kind as Detail]);
