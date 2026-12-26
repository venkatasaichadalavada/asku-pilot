import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { cleanDetails, detailsWith, noDetails, readAddress, readDate, readDetail, type Details } from '../../src/core/personal.ts';
import { fieldAnswer, fieldQuestion, goesOnSigning, hide, kindOf, readAnswer, readPage, signup, took, valueFor } from '../../src/core/signup.ts';
import { readSettings } from '../../src/core/state.ts';
import type { ScreenElement } from '../../src/core/types.ts';

const maya: Details = { first: 'Maya', last: 'Rivera', email: 'maya@example.com', phone: '+1 555 010 0199', street: '12 Oak Street', apt: 'Apt 4', city: 'Hartford', state: 'CT', zip: '06103', country: 'United States', birth: '1998-04-09' };

test('requests that are about signing up or filling in', () => {
  const g = (t: string) => { const w = signup(t); return w && [w.goal, w.url ?? w.site ?? '', w.email ?? '', w.send ? 'send' : ''].filter(Boolean).join(' '); };
  for (const [said, is] of [
    ['sign me up here', 'account'], ['Sign up', 'account'], ['register me', 'account'], ['Can you sign me up on this site please?', 'account'], ['create an account on this site', 'account'], ['Hey Asku, create an account here with my details', 'account'],
    ['sign up on example.com with my details', 'account https://example.com'], ['create an account on shop.example.com.', 'account https://shop.example.com'], ['open example.com and sign me up', 'account https://example.com'], ['register on https://example.com/join', 'account https://example.com/join'], ['make me an account on Netflix', 'account Netflix'], ['sign me up at Example Store', 'account Example Store'],
    ['sign me up here with maya@example.com', 'account maya@example.com'], ['sign me up here using my email maya@example.com', 'account maya@example.com'], ['sign up for this website', 'account'],
    ['fill in this form with my details', 'form'], ['Please fill out the form with my info', 'form'], ['fill this in with my details', 'form'], ['fill in my details', 'form'], ['put my details in this form', 'form'], ['use my details here', 'form'], ['fill in this form with my details and submit it', 'form send'],
    ['fill my address', 'address'], ['fill in my shipping address', 'address'], ['enter my address here please', 'address'],
  ]) assert.equal(g(said!), is, said);
});
test('and those that are not', () => {
  for (const t of ['sign up Maya for the class list in Excel', 'what is a sign up bonus', 'how do I sign up here', 'how do I create an account on Netflix?', 'sign me up for the newsletter', 'sign up with Google', 'sign me up tomorrow', 'sign me up for the gym on Monday', "don't sign me up", 'register my car', 'open the sign up sheet', 'write a sign up form for my club', 'create an account of what happened', 'sign in', 'log me in here', 'sign out', 'fill in the form', 'fill the cells with my sales data', 'fill my cart', 'what is my address', 'send my address to Leo', 'write my address in the letter', 'join the meeting', 'create a new folder', 'delete my account here', 'sign the document', 'is there a sign up fee?', 'search for sign up pages', 'type sign me up here in the note', 'sign me up here and buy the mouse'])
    assert.equal(signup(t), null, t);
});
test('going on after the password', () => {
  for (const t of ['go on', 'Done.', 'ok go on', 'I typed it', "I've entered my password", 'done, I ticked the box', 'continue', 'finish signing me up', 'create the account']) assert.ok(goesOnSigning(t), t);
  for (const t of ['go on YouTube', 'continue the video', 'done with work today', 'next song', 'I did my homework', 'finish the report']) assert.ok(!goesOnSigning(t), t);
});

test('details said out loud are kept, and only those', () => {
  const s = (t: string) => readDetail(t)?.set ?? null;
  assert.deepEqual(s('My phone number is +1 555 010 0199.'), { phone: '+1 555 010 0199' }); assert.deepEqual(s('my email is maya@example.com'), { email: 'maya@example.com' }); assert.deepEqual(s('remember that my phone number is 555 010 0199'), { phone: '555 010 0199' });
  assert.deepEqual(s('my address is 12 Oak Street, Apt 4, Hartford, CT 06103'), { street: '12 Oak Street', apt: 'Apt 4', city: 'Hartford', state: 'CT', zip: '06103' }); assert.deepEqual(s('my name is Maya Rivera'), { first: 'Maya', last: 'Rivera' }); assert.deepEqual(s('my date of birth is April 9, 1998'), { birth: '1998-04-09' }); assert.deepEqual(s('change my city to Austin'), { city: 'Austin' });
  for (const t of ['my pin is 1234', 'my password is hunter2', 'my card number is 4111 1111 1111 1111', 'my phone number is 4111 1111 1111 1111', 'my phone number is not working', 'my email is broken', 'what is my address?', 'my address is wrong', 'my name is on the list, find it', 'my birthday is May 4', 'my city is beautiful']) assert.equal(s(t), null, t);
  assert.deepEqual(readAddress('12 Oak Street Hartford CT 06103'), { street: '12 Oak Street', city: 'Hartford', state: 'CT', zip: '06103' }); assert.deepEqual(readAddress('Flat 4, 12 MG Road, Indiranagar, Bengaluru, Karnataka 560038'), { apt: 'Flat 4', street: '12 MG Road, Indiranagar', city: 'Bengaluru', state: 'Karnataka', zip: '560038' }); assert.equal(readAddress('10 Example Road, London, SW1A 1AA')!.zip, 'SW1A 1AA');
  assert.equal(readDate('4/9/1998'), null); assert.equal(readDate('25/12/1998'), '1998-12-25'); assert.equal(readDate('February 30, 1998'), null);
});
test('an edited file never brings in what is not a detail', () => {
  assert.deepEqual(readSettings({}).details, noDetails); assert.deepEqual(cleanDetails({ email: 'nope', phone: '4111 1111 1111 1111', birth: '1998-13-40', first: ' Maya ', extra: 1, street: { a: 1 } }), { ...noDetails, first: 'Maya' });
  assert.equal(detailsWith(noDetails, ['They like tea', 'Their name is Maya Rivera']).last, 'Rivera'); assert.equal(detailsWith(maya, ['Their name is Leo']).first, 'Maya');
});

test('labels', () => {
  for (const [l, k] of Object.entries({ 'First name': 'first', 'Given name *': 'first', Surname: 'last', 'Full name': 'full', Name: 'full', 'First and last name': 'full', 'Email address': 'email', 'Confirm email': 'email', 'Enter your email': 'email', 'Mobile number': 'phone', 'Phone (required)': 'phone', 'ZIP': 'zip', Postcode: 'zip', 'PIN code': 'zip', 'State': 'state', 'State/Province/Region': 'state', 'Country/Region': 'country', 'Address line 1': 'street', 'Street address': 'street', Address: 'street', 'Address line 2 (optional)': 'apt', 'Apt, suite, unit': 'apt', 'Flat, House no., Building, Company, Apartment': 'apt', 'Area, Street, Sector, Village': 'street', 'Town/City': 'city', 'Date of birth': 'birth', 'Birth month': 'month', 'Work email': 'email' })) assert.equal(kindOf(l), k, l);
  for (const l of ['Password', 'PIN', 'Card number', 'Name on card', 'CVV', 'SSN', 'Social Security number', 'Aadhaar number', 'PAN', 'PAN number', "Driver's license number", 'Bank account number', 'One-time code', 'Verification code', 'Search', 'Address and search bar', 'Search with Google or enter address', 'Subscribe to our newsletter', 'Username', 'Company name', 'Emergency contact name', "Mother's maiden name", "Friend's email", 'Country code', 'Promo code', 'Middle name', 'Message', 'Passport number', 'Website', 'IP address']) assert.equal(kindOf(l), null, l);
});

// Forms, the way the helper lists them. A text has no field, a field may have no name.
let n = 0; const el = (role: string, name: string, x: number, y: number, w = 300, h = 36, more: Partial<ScreenElement> = {}): ScreenElement => ({ id: ++n, role, name, value: '', rect: [x, y, w, h], focused: false, enabled: true, ...more });
const chrome = () => [el('textfield', 'Address and search bar', 200, 50, 600, 28, { value: 'example.com/join' }), el('button', 'Reload', 60, 50, 28, 28), el('tab', 'Example', 80, 20, 180, 24)];
const kinds = (p: ReturnType<typeof readPage>) => p.fields.map((f) => f.kind);
test('a plain sign-up, with the terms and the password left alone', () => {
  const p = readPage([...chrome(), el('text', 'Create your account', 400, 120), el('textfield', 'First name', 400, 180, 145), el('textfield', 'Last name', 555, 180, 145), el('textfield', 'Email address', 400, 240), el('password', 'Password', 400, 300), el('checkbox', 'I agree to the Terms of Service and Privacy Policy', 400, 350, 18, 18, { value: 'off' }), el('checkbox', 'Send me news and offers', 400, 375, 18, 18, { value: 'off' }), el('button', 'Continue with Google', 400, 460), el('button', 'Create account', 400, 410), el('text', 'Already have an account?', 400, 510, 180, 16), el('link', 'Sign in', 590, 510, 50, 16)], 'Join Example', { goal: 'account' });
  assert.ok(p.open); assert.deepEqual(kinds(p), ['first', 'last', 'email']); assert.equal(p.passwords.length, 1); assert.deepEqual(p.consents, ['I agree to the Terms of Service and Privacy Policy']); assert.deepEqual([p.go?.e.name, p.go?.what], ['Create account', 'final']); assert.ok(!p.human);
});
test('labels as texts above and to the left, and hints that are no answers', () => {
  const p = readPage([...chrome(), el('text', 'Register', 100, 100, 100, 24), el('text', 'Full name *', 100, 150, 90, 16), el('textfield', '', 100, 170), el('text', 'Email *', 100, 220, 60, 16), el('textfield', 'you@example.com', 100, 240), el('text', 'Mobile number', 100, 300, 110, 18), el('popup', 'Dial code', 230, 292, 80, 36, { value: '+1' }), el('textfield', '', 320, 292, 200), el('text', 'State', 100, 350, 40, 18), el('popup', '', 230, 342, 200, 36, { value: 'Select a state' }), el('text', 'Country', 100, 400, 60, 18), el('popup', '', 230, 392, 200, 36, { value: 'United States' }), el('button', 'Register', 100, 460, 120)], 'Example', { goal: 'account' });
  assert.deepEqual(kinds(p), ['full', 'email', 'phone', 'state', 'country']); assert.deepEqual(p.fields.map((f) => f.empty), [true, true, true, true, false]); assert.equal(p.go?.what, 'final');
  assert.deepEqual(valueFor(p.fields[2]!, maya, [el('popup', 'Dial code', 230, 292, 80, 36, { value: '+1' })]), ['5550100199']); assert.equal(valueFor(p.fields[3]!, maya)![0], 'Connecticut'); assert.deepEqual(valueFor(p.fields[0]!, { ...maya, last: '' }), null);
});
test('a delivery address in India', () => {
  const p = readPage([...chrome(), el('text', 'Add a new address', 100, 100), el('popup', 'Country/Region', 100, 140, 300, 36, { value: 'India' }), el('textfield', 'Full name (First and Last name)', 100, 200), el('textfield', 'Mobile number', 100, 260), el('textfield', 'Pincode', 100, 320), el('textfield', 'Flat, House no., Building, Company, Apartment', 100, 380), el('textfield', 'Area, Street, Sector, Village', 100, 440), el('textfield', 'Landmark', 100, 500), el('textfield', 'Town/City', 100, 560, 140), el('popup', 'State', 260, 560, 140, 36, { value: 'Choose a state' }), el('checkbox', 'Make this my default address', 100, 610, 18, 18, { value: 'off' }), el('button', 'Use this address', 100, 650)], 'Checkout', { goal: 'address' });
  assert.deepEqual(kinds(p), ['country', 'full', 'phone', 'zip', 'apt', 'street', null, 'city', 'state']); assert.ok(p.open); assert.deepEqual(p.consents, []);
});
test('a checkout: the card is theirs, and paying is no button of his', () => {
  const p = readPage([...chrome(), el('textfield', 'Email', 100, 120), el('textfield', 'Address', 100, 180), el('textfield', 'City', 100, 240, 140), el('textfield', 'ZIP code', 260, 240, 140), el('textfield', 'Name on card', 100, 300), el('textfield', 'Card number', 100, 360), el('textfield', 'Expiration date (MM/YY)', 100, 420, 140), el('password', 'Security code', 260, 420, 140), el('textfield', 'Discount code', 100, 480), el('button', 'Pay now', 100, 540)], 'Checkout', { goal: 'form' });
  assert.deepEqual(kinds(p), ['email', 'street', 'city', 'zip']); assert.deepEqual(p.theirs, ['Name on card', 'Card number', 'Expiration date (MM/YY)', 'Security code']); assert.equal(p.go?.what, 'pay'); assert.equal(p.code, null);
});
test('a log-in is no sign-up: the way there is its link', () => {
  const p = readPage([...chrome(), el('text', 'Sign in', 400, 120, 80, 24), el('textfield', 'Email', 400, 180), el('password', 'Password', 400, 240), el('button', 'Sign in', 400, 300), el('text', "Don't have an account?", 400, 350, 160, 16), el('link', 'Sign up', 565, 350, 50, 16)], 'Example', { goal: 'account' }); assert.ok(!p.open); assert.equal(p.opener?.name, 'Sign up');
  const home = readPage([...chrome(), el('link', 'Log in', 800, 90, 50, 20), el('link', 'Create an account', 860, 90, 120, 20), el('textfield', 'Search products', 300, 90), el('text', 'Get our newsletter', 100, 600, 200, 20), el('textfield', 'Your email', 100, 630), el('button', 'Subscribe', 410, 630, 90)], 'Example Store', { goal: 'account' }); assert.ok(!home.open); assert.equal(home.opener?.name, 'Create an account'); assert.deepEqual(home.fields, []);
  const google = readPage([...chrome(), el('button', 'Sign up with Google', 400, 200), el('button', 'Sign up with email', 400, 250)], 'Join', { goal: 'account' }); assert.equal(google.byMail?.name, 'Sign up with email');
});
test('a code, a captcha, a birthday in three menus and what the page complains about', () => {
  const code = readPage([...chrome(), el('text', 'We texted a code to •• 99', 100, 150), el('textfield', 'Enter the 6-digit code', 100, 200), el('button', 'Verify', 100, 260)], 'Verify', { goal: 'account' }, true); assert.ok(code.code); assert.ok(!code.mailed); assert.deepEqual(code.fields, []); assert.equal(code.go?.what, 'next');
  const mail = readPage([...chrome(), el('text', 'We sent a code to your email', 100, 150), el('textfield', 'Verification code', 100, 200)], 'Verify', { goal: 'account' }, true); assert.ok(mail.mailed);
  const robot = readPage([...chrome(), el('textfield', 'Email', 100, 150), el('checkbox', "I'm not a robot", 100, 200, 24, 24, { value: 'off' }), el('button', 'Sign up', 100, 260)], 'Sign up', { goal: 'account' }); assert.ok(robot.human); assert.deepEqual(robot.consents, []); assert.ok(!readPage([el('text', 'This site is protected by reCAPTCHA', 1, 1)], '', { goal: 'account' }).human);
  const born = readPage([...chrome(), el('text', 'Birthday', 100, 150, 60, 16), el('popup', 'Month', 100, 170, 90, 36, { value: 'Month' }), el('popup', 'Day', 200, 170, 90, 36, { value: 'Day' }), el('popup', 'Year', 300, 170, 90, 36, { value: 'Year' }), el('text', 'Please enter your first name', 100, 260), el('text', 'By clicking Next, you agree to the terms', 100, 290), el('button', 'Next', 100, 320)], 'Sign up', { goal: 'account' });
  assert.deepEqual(kinds(born), ['month', 'day', 'year']); assert.deepEqual(born.fields.map((f) => valueFor(f, maya)![0]), ['April', '9', '1998']); assert.equal(born.problem, 'Please enter your first name'); assert.ok(born.agrees);
});
test('answers, reading back, and what goes to a model or into the logbook', () => {
  assert.equal(readAnswer('phone', "it's 555 010 0199"), '555 010 0199'); assert.equal(readAnswer('email', 'my email is maya@example.com.'), 'maya@example.com'); assert.equal(readAnswer('phone', 'skip'), 'skip'); assert.equal(readAnswer('email', 'maya'), null); assert.equal(readAnswer('birth', 'April 9, 1998'), '1998-04-09');
  const f = (kind: any, role = 'textfield') => ({ e: el(role, 'x', 0, 0), key: '', label: 'x', kind, empty: true, needed: true }); assert.ok(took(f('phone'), '(555) 010-0199', ['+1 555 010 0199'])); assert.ok(!took(f('email'), 'maya@exam', ['maya@example.com'])); assert.ok(took(f('state', 'popup'), 'Connecticut (CT)', ['Connecticut', 'CT'])); assert.ok(!took(f('city'), '', ['Hartford']));
  const q = fieldQuestion(['Where do you live?', 'Handle']); assert.ok(!/Maya|example\.com|Oak/.test(q)); assert.deepEqual([...fieldAnswer('1 = city, 2 = none', ['Where do you live?', 'Handle'])], [['Where do you live?', 'city']]); assert.equal(fieldAnswer('1 = phone number', ['Card number']).size, 0);
  assert.equal(hide('maya@example.com already exists, call +1 555 010 0199', maya), 'their email already exists, call their number');
});

// The real Pilot with a pretend page that takes what is typed. No window, no mouse, no model.
const dir = mkdtempSync(join(tmpdir(), 'pilot-signup-')); (globalThis as any).pilotTest = { dir }; after(() => rmSync(dir, { recursive: true, force: true }));
const electron = `const t = globalThis.pilotTest; export const app = { getPath: () => t.dir, getAppPath: () => t.dir, isPackaged: false, getVersion: () => '1.0.0' }, shell = { openPath: async () => '', openExternal: async () => '' }, screen = { getCursorScreenPoint: () => ({ x: 0, y: 0 }), dipToScreenPoint: (p) => p, screenToDipPoint: (p) => p, getDisplayNearestPoint: () => ({ bounds: { x: 0, y: 0, width: 1, height: 1 } }), on() {} }, safeStorage = { isEncryptionAvailable: () => false };
export class BrowserWindow {}; export class Notification { static isSupported() { return false; } } export const session = {}, net = {}, powerMonitor = { on() {} }; export default {};`;
registerHooks({ resolve: (s, c, next) => (s === 'electron' ? { url: `data:text/javascript,${encodeURIComponent(electron)}`, shortCircuit: true } : next(s, c)) });
const { Pilot } = await import('../../src/main/pilot.ts'), { Store } = await import('../../src/main/store.ts'), { HelperProblem } = await import('../../src/main/helper.ts');

interface Step { window: string; elements: ScreenElement[] }
function site(steps: Step[], o: { details?: Partial<Details>; yes?: boolean; answers?: string[]; url?: boolean; deaf?: number; model?: string; onType?: (w: any) => void; high?: number; rows?: string[] } = {}) {
  let at = o.url ? -1 : 0, scroll = 0, focus = 0, open: ScreenElement[] = [], deaf = o.deaf ?? 0; const did: string[] = [], asked: string[] = [], cards: any[] = [], questions: string[] = [], high = o.high ?? 900, statuses: string[] = [];
  const now = (): Step => steps[at] ?? { window: 'News', elements: [] }, shown = () => [...now().elements.map((e) => ({ ...e, rect: [e.rect[0], e.rect[1] - scroll, e.rect[2], e.rect[3]] as any, focused: e.id === focus })).filter((e) => e.rect[1] >= 0 && e.rect[1] < high), ...open], w: any = {};
  const helper = Object.assign(new EventEmitter(), { call: async (m: string, p: any = {}) => {
    if (m === 'snapshot') return { app: w.app ?? 'Safari', pid: w.pid ?? 7, window: now().window, display: [0, 0, 1000, high], elements: p.elements === false ? [] : shown() };
    if (m === 'open_url') { did.push(`url ${p.url}`); at = 0; return {}; } if (m === 'apps') return { apps: [{ name: 'Safari', pid: 7, front: true }] }; if (m === 'messages') return { rows: o.rows ?? [] };
    if (m === 'scroll') { const end = Math.max(0, ...now().elements.map((e) => e.rect[1] + e.rect[3])) - high + 40; scroll = Math.max(0, Math.min(Math.max(0, end), scroll + p.dy * 16)); return {}; }
    if (m === 'type') { if (p.pid !== undefined && p.pid !== (w.pid ?? 7)) throw new HelperProblem('moved', 'moved'); if (p.element) focus = p.element; const e = now().elements.find((x) => x.id === focus); if (e?.role === 'password') throw new HelperProblem('blocked', 'no'); did.push(`type ${e?.name || '?'}=${p.text}`); if (deaf-- > 0) return {}; if (e) e.value = `${w.all ? '' : e.value}${p.text}`; w.all = false; o.onType?.(w); return {}; }
    if (m === 'key') { did.push(`key ${p.keys}`); if (p.keys === 'cmd+a') w.all = true; return {}; }
    if (m === 'click') {
      const e = shown().find((x) => x.id === p.element); if (!e) throw new HelperProblem('stale', 'gone'); did.push(`click ${e.name}`); focus = e.id; w.all = false;
      if (e.role === 'menuitem') { now().elements.find((x) => x.id === w.menu)!.value = e.name; open = []; } else if (e.role === 'popup') { w.menu = e.id; open = ['Alaska', 'Connecticut', 'India', 'United States'].map((c, i) => el('menuitem', c, 300, 100 + i * 20)); }
      else if (/^(?:button|link)$/.test(e.role)) { at++; scroll = 0; focus = 0; } return {};
    }
    return {};
  } });
  const wc = { send() {} }, win = { isDestroyed: () => false, isFocused: () => false, isVisible: () => true, setBounds() {}, showInactive() {}, webContents: wc, getBounds: () => ({ x: 0, y: 0, width: 1, height: 1 }) }, store = new Store(); store.log = []; store.settings = { ...store.settings, provider: 'local', model: 'tiny', memory: [], words: [], details: { ...maya, ...o.details } };
  const pilot = new Pilot(helper as any, store, { awake: () => true, installed: () => ['tiny'], has: () => true, use: async () => ({ key: '', base: '' }) } as any, win as any, win as any), inner = pilot as any; Object.defineProperty(inner.installed, 'names', { value: ['Safari'] });
  inner.connect = async () => ({ complete: async (r: any) => { asked.push(JSON.stringify(r)); return { text: o.model ?? 'Done.', calls: [], usage: { input: 1, output: 1, cached: 0 } }; } });
  pilot.onState = (s: any) => { statuses.push(s.status); if (s.mode === 'approve' && s.approval && cards.at(-1) !== s.approval) { cards.push(s.approval); setTimeout(() => pilot.answerApproval(o.yes ?? true), 5); } if (s.mode === 'ask' && s.question && questions.at(-1) !== s.question) { questions.push(s.question); setTimeout(() => pilot.answerQuestion(o.answers?.shift() ?? 'skip'), 5); } };
  return Object.assign(w, { pilot, store, did, asked, cards, questions, helper, statuses, steps, focused: () => focus, run: async (t: string) => { await inner.run(t); return pilot.state.reply as string; } });
}
const nav = (): Step => ({ window: 'Example Store', elements: [...chrome(), el('link', 'Log in', 800, 90, 50, 20), el('link', 'Sign up', 860, 90, 60, 20), el('text', 'Welcome', 100, 200)] });
const names = (password = true, more: ScreenElement[] = []): Step => ({ window: 'Create your account', elements: [...chrome(), el('text', 'Create your account', 100, 100), el('textfield', 'First name', 100, 160), el('textfield', 'Last name', 100, 220), el('textfield', 'Email', 100, 280), ...(password ? [el('password', 'Password', 100, 340)] : []), ...more, el('button', 'Create account', 100, 460)] });
const welcome = (): Step => ({ window: 'Welcome', elements: [...chrome(), el('text', 'Check your email to confirm', 100, 200)] });

test('from the home page to the password, and after it to the yes', async () => {
  const w = site([nav(), names(), welcome()]), r = await w.run('sign me up here');
  assert.match(r, /first name, last name and email are filled in\. The password is yours\.\*\* The cursor is in its field/); assert.equal(w.asked.length, 0); assert.equal(w.cards.length, 0); assert.ok(!w.did.includes('click Create account')); assert.equal(w.steps[1]!.elements.find((e: any) => e.role === 'password').id, w.focused());
  const again = await w.run('go on'); assert.equal(w.cards.length, 1); assert.equal(w.cards[0].title, 'Create this account?'); assert.ok(w.did.includes('click Create account')); assert.match(again, /^\*\*I pressed “Create account”, and the page went on\.\*\* It sent you an email/);
  const log = JSON.stringify(w.store.log); assert.ok(!/maya@example|Rivera|555.?01/.test(log), log); assert.equal(w.store.log.length, 2);
});
test('the site is opened first, and a no leaves the button alone', async () => {
  const w = site([names(false), welcome()], { url: true, yes: false }), r = await w.run('sign up on example.com with my details'); assert.equal(w.did[0], 'url https://example.com'); assert.match(r, /haven’t pressed “Create account”/); assert.ok(!w.did.includes('click Create account')); assert.match(w.cards[0].preview, /email: maya@example\.com/);
});
test('asks for exactly what is missing, and keeps it', async () => {
  const w = site([names(false, [el('textfield', 'Phone number', 100, 340), el('textfield', 'Company (optional)', 100, 400)]), welcome()], { details: { phone: '', last: '' }, answers: ['Rivera', 'call me', '555 010 0199'] }), r = await w.run('sign me up here');
  assert.equal(w.questions.length, 3); assert.match(w.questions[0], /last name/); assert.match(w.questions[1], /^What is your phone number/); assert.match(w.questions[2], /^That doesn’t look like a phone number/); assert.equal(w.store.settings.details.phone, '555 010 0199'); assert.match(r, /I’ll remember your last name and phone number/); assert.ok(!/555 010|0199/.test(JSON.stringify(w.store.log)));
});
test('terms are never ticked, and a skipped field is told', async () => {
  const w = site([names(false, [el('textfield', 'Phone number', 100, 340), el('checkbox', 'I agree to the Terms', 100, 400, 18, 18, { value: 'off' })])], { details: { phone: '' } }), r = await w.run('sign me up here'); assert.match(r, /Still empty: phone number\. Tick “I agree to the Terms” yourself if you agree/); assert.ok(!w.did.some((d: string) => /Terms|Create account/.test(d))); assert.equal(w.cards.length, 0);
});
test('several steps, a menu, a long form and a field that did not listen', async () => {
  const one: Step = { window: 'Sign up', elements: [...chrome(), el('text', 'Sign up', 100, 100), el('textfield', 'Email', 100, 160), el('button', 'Next', 100, 220)] }, two: Step = { window: 'Sign up', elements: [...chrome(), el('textfield', 'Street address', 100, 160), el('textfield', 'City', 100, 500), el('popup', 'State', 100, 900, 300, 36, { value: 'Select' }), el('textfield', 'ZIP code', 100, 1250), el('button', 'Sign up', 100, 1320)] };
  const w = site([one, two, welcome()], { high: 700, deaf: 1 }), r = await w.run('sign me up here'), v = (n: string) => two.elements.find((e) => e.name === n)!.value; assert.match(r, /pressed “Sign up”/); assert.equal(one.elements.find((e) => e.name === 'Email')!.value, 'maya@example.com'); assert.deepEqual(['Street address', 'City', 'State', 'ZIP code'].map(v), ['12 Oak Street', 'Hartford', 'Connecticut', '06103']); assert.equal(w.cards.length, 1); assert.ok(w.did.includes('click Next'));
});
test('a form with their details stops before its button, and what stood there stays', async () => {
  const f: Step = { window: 'Contact', elements: [...chrome(), el('textfield', 'Your name', 100, 160, 300, 36, { value: 'M. Rivera' }), el('textfield', 'Email', 100, 220), el('textfield', 'Card number', 100, 280), el('button', 'Submit', 100, 340)] }, w = site([f]), r = await w.run('fill in this form with my details');
  assert.match(r, /^\*\*Filled in your email\.\*\* I never type “Card number”: that is yours\. I haven’t pressed “Submit”/); assert.equal(f.elements.find((e) => e.name === 'Your name')!.value, 'M. Rivera'); assert.equal(w.cards.length, 0);
});
test('one short question for a label nobody knows, with the label only', async () => {
  const w = site([names(false, [el('textfield', 'Where do you live?', 100, 340)]), welcome()], { model: '1 = city' }); await w.run('sign me up here'); assert.equal(w.asked.length, 1); assert.ok(!/maya@|Rivera|Hartford|Oak/.test(w.asked[0])); assert.ok(w.did.includes('type Where do you live?=Hartford'));
});
test('a texted code is typed after a yes and seen by nobody; a mailed one is theirs', { skip: process.platform !== 'darwin' }, async () => {
  const code = (t: string): Step => ({ window: 'Verify', elements: [...chrome(), el('text', t, 100, 120), el('textfield', 'Verification code', 100, 160), el('button', 'Verify', 100, 220)] }), start = names(false);
  const w = site([start, code('We texted you a code'), welcome()], { rows: ['Example, Your Example verification code is 482913, now'] }); await w.run('sign me up here'); assert.equal(w.cards[1]?.title, 'Type the code from your messages?', JSON.stringify(w.cards)); assert.ok(w.did.includes('type Verification code=482913')); assert.match(w.pilot.state.reply, /The sign-up went on/); assert.ok(!/482913/.test(JSON.stringify(w.store.log) + JSON.stringify(w.cards)));
  const m = site([names(false), code('We sent a code to your email')]); assert.match(await m.run('sign me up here'), /code is in your email/); assert.equal(m.cards.length, 1);
});
test('Stop, another window and their own hands end it', async () => {
  const s = site([names(false)], { onType: (w) => w.pilot.stop() }); await s.run('sign me up here'); assert.equal(s.cards.length, 0); assert.equal(s.pilot.busy, false); assert.equal(s.store.log[0]?.outcome ?? 'stopped', 'stopped');
  const m = site([names(false)], { onType: (w) => { w.pid = 9; } }); assert.match(await m.run('sign me up here'), /Another window came to the front/); assert.equal(m.did.filter((d: string) => /^type/.test(d)).length, 1);
  const h = site([names(false)], { onType: (w) => { (w.pilot as any).startedAt = 0; w.helper.emit('user_input', { kind: 'click', x: 700, y: 700 }); } }); assert.match(await h.run('sign me up here'), /You took over, so I stopped/); assert.equal(h.did.filter((d: string) => /^type/.test(d)).length, 1);
});
test('a captcha after the button is theirs, and a button that costs money is never pressed', async () => {
  const c = site([names(false), { window: 'One more step', elements: [...chrome(), el('text', 'Verify you are human', 100, 120), el('checkbox', 'I’m not a robot', 100, 160, 24, 24, { value: 'off' })] }]); assert.match(await c.run('sign me up here'), /check that you’re human.*That part is yours/); assert.ok(!c.did.some((d: string) => /robot/.test(d)));
  const p = names(false); p.elements.at(-1)!.name = 'Start free trial'; const t = site([p]); assert.match(await t.run('sign me up here'), /“Start free trial” may cost money/); assert.equal(t.cards.length, 0); assert.ok(!t.did.includes('click Start free trial'));
});
test('no form, a rule against it, and an app off limits', async () => {
  const none = site([{ window: 'News', elements: [...chrome(), el('text', 'Hello', 1, 100)] }]); await none.run('sign me up here'); assert.ok(none.asked.length > 0); assert.ok(!none.asked.join().includes('maya@example.com')); assert.deepEqual(none.did.filter((d: string) => /^(?:type|click)/.test(d)), []);
  const rule = site([names()]); rule.store.settings = { ...rule.store.settings, instructions: 'Never create accounts for me.' }; await rule.run('sign me up here'); assert.deepEqual(rule.did.filter((d: string) => /^type/.test(d)), []);
  const off = site([names()]); off.store.settings = { ...off.store.settings, blockedApps: ['Safari'] }; await off.run('sign me up here'); assert.deepEqual(off.did.filter((d: string) => /^type/.test(d)), []);
});
test('said details go to the form list, not to the notes or the names a model gets', async () => {
  const w = site([nav()], { details: noDetails }); w.pilot.typed('my email is maya@example.com'); w.pilot.typed('My phone number is 555 010 0199'); w.pilot.typed('my name is Maya Rivera'); await new Promise((r) => setTimeout(r, 40));
  assert.deepEqual([w.store.settings.details.email, w.store.settings.details.phone, w.store.settings.details.last], ['maya@example.com', '555 010 0199', 'Rivera']); assert.deepEqual(w.store.settings.memory, ['Their name is Maya Rivera']); assert.deepEqual(w.store.settings.words, []); assert.equal(w.store.log.length, 0); assert.equal(w.asked.length, 0);
  assert.ok(!/555 010/.test((w.pilot as any).brief({ provider: 'openai', model: 'x' }))); assert.match(readFileSync(join(dir, 'settings.json'), 'utf8'), /555 010 0199/);
});
