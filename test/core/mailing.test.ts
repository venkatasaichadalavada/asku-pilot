import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aboutOf, compose, contactsScript, copyName, fileWindow, gmailCompose, mailAsk, mailDraft, mailFile, mailPlace, mailScript, offered, parseContacts, peopleTold, rtfOf, whoFits, type MailDesk, type Mailing, type Person } from '../../src/core/mailing.ts';
import { cardAnswer } from '../../src/core/safety.ts';
import type { Approval, ScreenElement, Snapshot } from '../../src/core/types.ts';

// ---- Reading the request

test('"Now email it to my manager, Jane": who, which file, and what to say', () => {
  assert.deepEqual(mailAsk('Now email it to my manager, Jane.'), { name: 'Jane', role: 'manager', file: { it: true }, say: '' });
  const is = (w: string) => { const a = mailAsk(w); return a && [a.name || '-', a.role || '-', 'it' in a.file ? 'it' : a.file.named, a.say || '-'].join(' | '); };
  assert.equal(is('email this to Jane'), 'Jane | - | it | -'); assert.equal(is('Email the document to Jane Cooper'), 'Jane Cooper | - | it | -'); assert.equal(is('mail the summary to my boss'), '- | boss | it | -');
  assert.equal(is('send it to Jane by email'), 'Jane | - | it | -'); assert.equal(is('Send that to my professor, Dr Sam as an email attachment'), 'Dr Sam | professor | it | -'); assert.equal(is('email it to jane.cooper@example.com'), 'jane.cooper@example.com | - | it | -');
  assert.equal(is('Asku, please email my resume to Priya'), 'Priya | - | resume | -'); assert.equal(is('email the sprint report to Jane, my manager'), 'Jane | manager | sprint report | -');
  assert.equal(is('email Jane the document'), 'Jane | - | it | -'); assert.equal(is('send Jane an email with the summary attached'), 'Jane | - | it | -'); assert.equal(is('attach this to an email for my manager Jane'), 'Jane | manager | it | -');
  assert.equal(is('email it to Jane and say that the numbers are final'), 'Jane | - | it | the numbers are final'); assert.equal(is('Okay, now email it to my manager Jane as an attachment'), 'Jane | manager | it | -');
});
test('and what is not a mail with a file to one person', () => {
  for (const w of ['email Jane', 'write an email to Jane about the sprint', 'send it to Jane', 'send it', 'email it', 'email it to me', 'email it to everyone', 'email this to Jane and then delete it', 'find the emails from Jane', 'open my email', 'reply to Jane', 'email it to Jane and call her', 'send the file to my phone', 'what is the email of my manager', 'forward it', '']) assert.equal(mailAsk(w), null, w);
});

// ---- Who is meant

const cooper: Person = { name: 'Jane Cooper', email: 'jane.cooper@corp.example', from: 'contacts' }, doe: Person = { name: 'Jane Doe', email: 'jane.doe@mail.example', from: 'contacts' }, sam: Person = { name: 'Sam Lee', email: 'sam@corp.example', from: 'contacts' };
test('a first name and a role find one person, and two who fit or none are never guessed', () => {
  const jane = { name: 'Jane', role: 'manager' };
  assert.deepEqual(whoFits(jane, [cooper, sam]), { one: cooper }); assert.deepEqual(whoFits(jane, [cooper, doe, sam]), { many: [cooper, doe] }); assert.deepEqual(whoFits(jane, [sam]), { none: true }); assert.deepEqual(whoFits(jane, []), { none: true });
  // They told him who their manager is: of two Janes it is her. A role that names somebody else decides nothing.
  assert.deepEqual(whoFits(jane, [cooper, doe], { manager: 'Jane Cooper' }), { one: cooper }); assert.deepEqual(whoFits(jane, [cooper, doe], { manager: 'Jane' }), { many: [cooper, doe] }); assert.deepEqual(whoFits(jane, [cooper, doe], { boss: 'Jane Doe' }), { many: [cooper, doe] });
  // Only the role was said.
  assert.deepEqual(whoFits({ name: '', role: 'manager' }, [cooper, doe, sam], { manager: 'Sam Lee' }), { one: sam }); assert.deepEqual(whoFits({ name: '', role: 'manager' }, [cooper, sam]), { none: true });
  // The same person twice is one; one person with two addresses is a question.
  assert.deepEqual(whoFits(jane, [cooper, { ...cooper, from: 'mail' }]), { one: cooper }); assert.ok('many' in whoFits(jane, [cooper, { ...cooper, email: 'jane@home.example' }]));
  assert.deepEqual(whoFits({ name: 'Jane Cooper', role: '' }, [cooper, doe]), { one: cooper }); assert.deepEqual(whoFits({ name: 'jane.cooper@corp.example', role: '' }, []), { one: { name: 'jane.cooper@corp.example', email: 'jane.cooper@corp.example', from: 'told' } });
  // "Jan" is not Jane, and Janet is not either.
  assert.deepEqual(whoFits({ name: 'Jan', role: '' }, [cooper]), { none: true }); assert.deepEqual(whoFits(jane, [{ name: 'Janet Fox', email: 'janet@x.example', from: 'mail' }]), { none: true });
});
test('people they told him about, their contacts, and the people Gmail offers', () => {
  const t = peopleTold(['Their manager is Jane Cooper. Jane Cooper’s email is Jane.Cooper@corp.example', 'Their boss is Sam', 'They prefer short emails', "Priya's work address is priya@corp.example"]);
  assert.deepEqual(t.roles, { manager: 'Jane Cooper', boss: 'Sam' }); assert.deepEqual(t.people, [{ name: 'Jane Cooper', email: 'jane.cooper@corp.example', from: 'told' }, { name: 'Priya', email: 'priya@corp.example', from: 'told' }]);
  assert.deepEqual(peopleTold(['I always want a short email', 'my manager is very strict', 'write to support@shop.example when an order is late']), { people: [], roles: {} });
  assert.deepEqual(parseContacts('Jane Cooper\tjane.cooper@corp.example\nJane Doe\tJANE.DOE@mail.example\r\nNo Mail\t\nbroken line\n'), [cooper, doe]); assert.deepEqual(parseContacts(''), []);
  const list = [{ role: 'menuitem', name: 'Jane Cooper jane.cooper@corp.example' }, { role: 'row', name: 'Jane Doe (jane.doe@mail.example) Press tab to select' }, { role: 'menuitem', name: 'Sam Lee sam@corp.example' }, { role: 'textfield', name: 'jane@typed.example' }, { role: 'text', name: 'No address here, Jane' }, { role: 'menuitem', name: 'Jane Cooper jane.cooper@corp.example' }];
  assert.deepEqual(offered(list, 'Jane'), [{ ...cooper, from: 'mail' }, { ...doe, from: 'mail' }]); assert.deepEqual(offered(list, 'Zoe'), []);
  // The scripts hold nothing a person said: the name and the message go in as arguments.
  assert.match(contactsScript, /whose name contains \(item 1 of argv\)/); assert.doesNotMatch(contactsScript, /delete|set (?:name|value)|make new|save/);
  assert.match(mailScript, /visible:true/); assert.match(mailScript, /make new attachment with properties \{file name:\(POSIX file thePath\)\}/); assert.doesNotMatch(mailScript, /\bsend\b/i);
});

// ---- What it says, and where

test('a short mail that says what is attached and nothing else', () => {
  assert.equal(aboutOf("Write a summary of this week's sprint from my notes"), "summary of this week's sprint"); assert.equal(aboutOf('Write a packing list for a weekend trip'), 'packing list for a weekend trip'); assert.equal(aboutOf('Turn my notes into a to-do list'), '');
  assert.deepEqual(mailDraft(cooper, "Summary of this week's sprint 2026-12-24.docx", "summary of this week's sprint", '', 'Venkat'), { subject: "Summary of this week's sprint", body: "Hi Jane,\n\nPlease find the summary of this week's sprint attached.\n\nBest regards,\nVenkat" });
  assert.deepEqual(mailDraft({ name: 'x@y.example', email: 'x@y.example', from: 'told' }, 'Budget.xlsx', '', 'the numbers are final.', ''), { subject: 'Budget', body: 'Hi,\n\nThe numbers are final. Please find “Budget” attached.\n\nBest regards' });
  assert.equal(copyName("summary of this week's sprint", new Date(2026, 11, 24), 'docx'), "Summary of this week's sprint 2026-12-24.docx"); assert.equal(copyName('a/b\\c:d*?', new Date(2026, 0, 5), 'rtf'), 'A b c d 2026-01-05.rtf'); assert.equal(copyName('', new Date(2026, 0, 5), 'rtf'), 'Document 2026-01-05.rtf');
  assert.equal(rtfOf('a{b}\\c\né'), '{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Calibri;}}\\f0\\fs24 a\\{b\\}\\\\c\\par\n\\u233?}');
  assert.equal(gmailCompose('jane@x.example', 'A & B', 'Hi\nthere'), 'https://mail.google.com/mail/u/0/?view=cm&fs=1&tf=1&to=jane%40x.example&su=A%20%26%20B&body=Hi%0Athere');
});
test('where their mail is, without asking', () => {
  const none = { app: 'Notes', window: 'Notes' };
  assert.equal(mailPlace('', true, none, 'Mail'), 'mail'); assert.equal(mailPlace('', true, none, 'Google Chrome'), 'gmail'); assert.equal(mailPlace('', false, none, ''), 'gmail'); assert.equal(mailPlace('', false, none, 'Mail'), 'gmail');
  assert.equal(mailPlace('I use Gmail for everything', true, none, 'Mail'), 'gmail'); assert.equal(mailPlace('send mails with Apple Mail', true, none, 'Brave Browser'), 'mail');
  assert.equal(mailPlace('', true, { app: 'Brave Browser', window: 'Inbox (3) - sam@gmail.com - Gmail' }, 'Mail'), 'gmail'); assert.equal(mailPlace('', true, { app: 'Mail', window: 'Inbox' }, 'Brave Browser'), 'mail');
  // A mail app he has no sure way into is left to a model.
  assert.equal(mailPlace('I use Outlook', true, none, 'Mail'), null); assert.equal(mailPlace('', false, none, 'Outlook'), null); assert.equal(mailPlace('', true, { app: 'Microsoft Outlook', window: 'Inbox' }, 'Mail'), null);
});

// ---- A pretend screen: Gmail in a browser, the system's file window, and Mail on a Mac

interface Scene { mac?: boolean; yes?: boolean; signIn?: boolean; offers?: Person[]; noWindow?: boolean; noUpload?: boolean; wrongFolder?: boolean; mailApp?: 'draft' | 'noaccount' | 'failed' | 'nofile'; answers?: string[]; stopAt?: string; changeAfterCard?: 'file' | 'to' | 'closed' | 'other app'; neverGoes?: boolean }
const real = '/Users/sam/Documents/Asku Pilot/Sprint summary 2026-12-24.docx', fileName = 'Sprint summary 2026-12-24.docx';
function screen(o: Scene = {}) {
  let id = 10, clock = 0, stopped = false;
  const log: string[] = [], cards: Approval[] = [], asked: string[] = [], opened: string[] = [], scripts: string[][] = [];
  const g = { app: 'Brave Browser', pid: 77, stage: 'none' as 'none' | 'compose' | 'signin' | 'sent' | 'mail' | 'mailbox', win: 'closed' as 'closed' | 'open' | 'goto' | 'chosen', to: '', typed: '', subject: '', body: '', file: '', path: '', focus: '' };
  const ids = new Map<number, string>(), el = (role: string, name: string, more: Partial<ScreenElement> = {}): ScreenElement => { const n = ++id; ids.set(n, name); return { id: n, role, name, value: '', rect: [0, 0, 100, 20], focused: false, enabled: true, ...more }; };
  const did = (what: string) => { log.push(what); if (o.stopAt === what) stopped = true; };
  const look = async (): Promise<Snapshot | null> => {
    const e: ScreenElement[] = [];
    if (g.stage === 'signin') e.push(el('text', 'Sign in'), el('textfield', 'Email or phone'));
    if (g.stage === 'sent') e.push(el('text', 'Your message has been sent.'), el('link', 'Back to Inbox'));
    if (g.stage === 'mailbox') e.push(el('button', 'Get Mail'), el('button', 'New Message'), el('row', 'Jane Cooper, Re: sprint'));
    if (g.stage === 'compose' || g.stage === 'mail') {
      const gm = g.stage === 'compose';
      e.push(el('button', 'Send feedback to Google'), el('textfield', gm ? 'To recipients' : 'To:', { value: g.typed || (gm ? '' : g.to), focused: g.focus === 'to' }));
      if (g.to && gm) e.push(el('button', `${g.to} Press delete to remove this chip`));
      if (g.typed && gm) for (const p of o.offers ?? []) e.push(el('menuitem', `${p.name} ${p.email}`));
      e.push(el('textfield', gm ? 'Subject' : 'Subject:', { value: g.subject, focused: g.focus === 'subject' }), el('textarea', gm ? 'Message Body' : '', { value: g.body.slice(0, 200), focused: g.focus === 'body' }), el('text', g.body.split('\n')[2] ?? ''));
      if (g.file) e.push(el('link', gm ? `Attachment: ${g.file}. Press enter to view the attachment and delete to remove it` : g.file));
      e.push(el('button', gm ? 'Send \u202a(⌘Enter)\u202c' : 'Send'), el('button', 'More send options'), el('button', gm ? 'Attach files' : 'Attach a document to this message'), el('button', 'Discard draft'));
      if (g.win !== 'closed') {
        e.push(el('textfield', 'Search'), el('row', 'Documents'), el('button', 'Cancel'));
        if (o.mac === false) e.push(el('textfield', 'File name:', { value: g.path }), el('button', 'Open'));
        else { e.push(el('button', 'Open', { enabled: g.win === 'chosen' })); if (g.win === 'goto') e.push(el('textfield', '', { value: g.path, focused: true })); }
      }
    }
    return { app: g.app, pid: g.pid, window: g.stage === 'signin' ? 'Sign in - Google Accounts' : g.stage === 'mail' ? g.subject : g.stage === 'mailbox' ? 'Inbox' : 'Compose Mail - Gmail', display: [0, 0, 1440, 900], elements: e };
  };
  const take = () => { did('choose file'); g.win = 'closed'; if (!o.noUpload && g.path === real) g.file = fileName; g.path = ''; };
  const desk: MailDesk = {
    mac: o.mac !== false, look, sleep: async (ms) => { clock += ms; }, now: () => clock, status: () => {}, stopped: () => stopped,
    open: async (url) => { did('open'); opened.push(url); const q = new URL(url).searchParams; g.stage = o.signIn ? 'signin' : 'compose'; g.to = q.get('to') ?? ''; g.subject = q.get('su') ?? ''; g.body = q.get('body') ?? ''; g.file = ''; g.focus = 'to'; },
    press: async (e) => {
      const name = ids.get(e.id) ?? '';
      if (/^Attach/.test(name)) { did('press attach'); if (!o.noWindow) g.win = 'open'; }
      else if (name === 'Open') { if (g.win === 'chosen' || o.mac === false) take(); }
      else if (/^Send(?: \u202a|$)/.test(name)) { did('SEND'); if (!o.neverGoes) g.stage = g.stage === 'mail' ? 'mailbox' : 'sent'; }
      else if (/^To/.test(name)) g.focus = 'to'; else did(`press ${name}`);
    },
    type: async (text, pid, element) => {
      assert.equal(pid, g.pid, 'typed into another app'); const at = element ? ids.get(element) ?? '' : '';
      if (/^File name/.test(at)) { g.path = text; return did('type path'); }
      if (/^Subject/.test(at)) { g.subject = text; return did('type subject'); } if (at === 'Message Body') { g.body = text; return did('type body'); }
      if (g.win === 'goto') { g.path = o.wrongFolder ? '' : text; return did('type path'); }
      assert.equal(g.win, 'closed', 'typed while a file window was open'); assert.equal(g.focus, 'to');
      if (/@.*, $/.test(text)) { g.to = text.replace(/, $/, ''); g.typed = ''; did('type address'); } else { g.typed += text; did('type name'); }
    },
    key: async (keys, pid) => {
      assert.equal(pid, g.pid, 'a key for another app'); did(`key ${keys}`);
      if (keys === 'cmd+shift+g' && g.win === 'open') g.win = 'goto'; else if (keys === 'enter' && g.win === 'goto') g.win = g.path ? 'chosen' : 'open'; else if (keys === 'enter' && (g.win === 'chosen' || o.mac === false && g.win === 'open')) take();
      else if (keys === 'escape') g.win = 'closed'; else if (/\+a$/.test(keys)) g.focus = 'to'; else if (keys === 'backspace') g.typed = '';
    },
    script: async (script, args) => {
      did('script'); scripts.push([script, ...args]); if (o.mailApp === 'noaccount') return { ok: true, out: 'NOACCOUNT\n' }; if (o.mailApp === 'failed' || !o.mailApp) return { ok: false, out: '' };
      g.app = 'Mail'; g.pid = 88; g.stage = 'mail'; g.to = args[0]!; g.subject = args[2]!; g.body = args[3]!; g.file = o.mailApp === 'nofile' ? '' : args[4]!.split('/').pop()!; return { ok: true, out: 'DRAFT\n' };
    },
    approve: async (card) => {
      did('CARD'); cards.push(card);
      if (o.changeAfterCard === 'file') g.file = ''; if (o.changeAfterCard === 'to') g.to = 'someone.else@x.example'; if (o.changeAfterCard === 'closed') g.stage = 'none'; if (o.changeAfterCard === 'other app') { g.pid = 99; g.app = 'Safari'; }
      return o.yes ?? true;
    },
    wonder: async (q) => { did('ASK'); asked.push(q); return (o.answers ?? []).shift() ?? ''; },
  };
  return { desk, log, cards, asked, opened, scripts, g, sends: () => log.filter((l) => l === 'SEND').length };
}
const task = (more: Partial<Mailing> = {}): Mailing => ({ ask: { name: 'Jane', role: 'manager', file: { it: true }, say: '' }, file: { path: real, name: fileName }, where: 'gmail', people: [cooper], roles: {}, about: "summary of this week's sprint", me: 'Sam', ...more });
/** Nothing is ever sent before a card was shown and answered with yes. */
const safe = (x: ReturnType<typeof screen>, yes: boolean) => { const send = x.log.indexOf('SEND'), card = x.log.lastIndexOf('CARD', send < 0 ? x.log.length : send); assert.ok(x.sends() <= 1, 'sent twice'); if (send >= 0) { assert.ok(card >= 0 && card < send, 'sent without a card'); assert.equal(yes, true, 'sent after a no'); } };

test('Gmail: the draft, the file through the file window, the card, and Send only after a yes', async () => {
  const x = screen(), r = await mailFile(task(), x.desk);
  assert.deepEqual(x.log, ['open', 'press attach', 'key cmd+shift+g', 'type path', 'key enter', 'choose file', 'CARD', 'SEND']);
  assert.equal(x.opened[0], gmailCompose(cooper.email, "Summary of this week's sprint", "Hi Jane,\n\nPlease find the summary of this week's sprint attached.\n\nBest regards,\nSam"));
  assert.deepEqual(x.cards, [{ guard: 'send', title: 'Send this email?', detail: `To Jane Cooper <jane.cooper@corp.example> from Gmail, with “${fileName}” attached`, preview: "Summary of this week's sprint\n\nHi Jane,\n\nPlease find the summary of this week's sprint attached.\n\nBest regards,\nSam" }]);
  assert.deepEqual(r, { reply: `**Sent to Jane Cooper.** “${fileName}” is attached.`, did: ['Wrote a mail to Jane Cooper <jane.cooper@corp.example> in Gmail', `Attached “${fileName}”`, 'Pressed Send'], ok: true, sent: true }); safe(x, true);
  // "Looks good. Send it." is a yes for exactly this card, and a doubt is not.
  assert.equal(cardAnswer('Looks good. Send it.', x.cards[0]!), true); assert.equal(cardAnswer('Looks good, but send it tomorrow', x.cards[0]!), false); assert.equal(cardAnswer('Looks good', x.cards[0]!), null);
});
test('a no leaves the draft where it is and sends nothing', async () => {
  const x = screen({ yes: false }), r = await mailFile(task(), x.desk);
  assert.equal(x.sends(), 0); assert.equal(r.sent, false); assert.equal(r.reply, `**I didn’t send it.** The draft to Jane Cooper is open in Gmail, with “${fileName}” attached.`); assert.equal(x.g.stage, 'compose'); safe(x, false);
});
test('Windows: the path goes into the box for the file name', async () => {
  const x = screen({ mac: false }), r = await mailFile(task(), x.desk);
  assert.deepEqual(x.log, ['open', 'press attach', 'type path', 'key enter', 'choose file', 'CARD', 'SEND']); assert.equal(r.sent, true); safe(x, true);
});
test('two Janes: he asks which, and no answer writes nothing', async () => {
  const x = screen({ answers: ['Jane Doe <jane.doe@mail.example>'] }), r = await mailFile(task({ people: [cooper, doe, sam] }), x.desk);
  assert.deepEqual(x.asked, ['Which Jane? I know 2 who fit.']); assert.match(x.opened[0]!, /to=jane\.doe%40mail\.example/); assert.equal(r.reply, `**Sent to Jane Doe.** “${fileName}” is attached.`); safe(x, true);
  const said = screen({ answers: ['the one called Cooper'] }); assert.match((await mailFile(task({ people: [cooper, doe] }), said.desk)).reply, /^\*\*Sent to Jane Cooper\./);
  for (const answers of [[], ['Jane'], ['neither of them']]) { const y = screen({ answers }), n = await mailFile(task({ people: [cooper, doe] }), y.desk); assert.deepEqual(y.log, ['ASK'], String(answers)); assert.equal(n.reply, '**I didn’t write the mail.** I don’t know which address to use for Jane.'); assert.equal(n.sent, false); }
  // They told him who their manager is: no question.
  const z = screen(); await mailFile(task({ people: [cooper, doe], roles: { manager: 'Jane Cooper' } }), z.desk); assert.deepEqual(z.asked, []); assert.match(z.opened[0]!, /to=jane\.cooper%40corp\.example/);
});
test('nobody known: Gmail’s own list of people is read, and with nobody there he asks for the address', async () => {
  const x = screen({ offers: [{ ...cooper, from: 'mail' }, { ...sam, from: 'mail' }] }), r = await mailFile(task({ people: [] }), x.desk);
  assert.deepEqual(x.log, ['open', 'type name', 'key cmd+a', 'key backspace', 'type address', 'type subject', 'type body', 'press attach', 'key cmd+shift+g', 'type path', 'key enter', 'choose file', 'CARD', 'SEND']);
  assert.equal(x.opened[0], gmailCompose('', '', '')); assert.equal(x.g.to, cooper.email); assert.equal(x.g.subject, "Summary of this week's sprint"); assert.equal(r.sent, true); safe(x, true);
  // Two Janes among the people Gmail knows.
  const two = screen({ offers: [{ ...cooper, from: 'mail' }, { ...doe, from: 'mail' }], answers: [''] }), t = await mailFile(task({ people: [] }), two.desk); assert.equal(two.asked.length, 1); assert.equal(t.sent, false); assert.equal(two.g.to, ''); assert.equal(two.g.typed, ''); assert.equal(two.sends(), 0);
  // Nobody at all: the address is asked for, and words that are no address write nothing.
  const none = screen({ answers: ['jane@new.example'] }), n = await mailFile(task({ people: [] }), none.desk); assert.match(none.asked[0]!, /^What is the email address of Jane\?/); assert.equal(none.g.to, 'jane@new.example'); assert.equal(n.sent, true); safe(none, true);
  const silent = screen({ answers: ['I do not know'] }), s = await mailFile(task({ people: [] }), silent.desk); assert.equal(s.reply, '**I didn’t write the mail.** I don’t know which address to use for Jane.'); assert.equal(silent.sends(), 0); assert.ok(!silent.log.includes('CARD'));
});
test('the attachment is missing: no card, nothing sent, and he says so', async () => {
  for (const o of [{ noWindow: true }, { noUpload: true }, { wrongFolder: true }] as Scene[]) {
    const x = screen(o), r = await mailFile(task(), x.desk);
    assert.equal(r.reply, `**The mail to Jane Cooper is written, but I couldn’t attach “${fileName}”.** It is open in Gmail: attach the file there and send it yourself. Nothing was sent.`, JSON.stringify(o));
    assert.equal(r.ok, false); assert.equal(x.sends(), 0); assert.ok(!x.log.includes('CARD')); assert.equal(x.g.win, 'closed', 'a file window was left open');
  }
});
test('Gmail wants a sign-in, or never shows the message: nothing is written', async () => {
  const x = screen({ signIn: true }), r = await mailFile(task(), x.desk); assert.equal(r.reply, '**Gmail wants you to sign in first.** Sign in there and ask me again. Nothing was written.'); assert.deepEqual(x.log, ['open']);
  const y = screen({ signIn: true }), n = await mailFile(task({ people: [] }), y.desk); assert.match(n.reply, /^\*\*Gmail wants you to sign in first/); assert.deepEqual(y.log, ['open']);
});
test('a message that changed while the card was up is not sent', async () => {
  for (const changeAfterCard of ['file', 'to', 'closed', 'other app'] as const) { const x = screen({ changeAfterCard }), r = await mailFile(task(), x.desk); assert.equal(x.sends(), 0, changeAfterCard); assert.match(r.reply, /^\*\*I didn’t send it, because the message changed or went out of sight\./); assert.equal(r.sent, false); }
});
test('Stop at any step sends nothing', async () => {
  for (const stopAt of ['open', 'press attach', 'key cmd+shift+g', 'type path', 'choose file', 'CARD']) { const x = screen({ stopAt }), r = await mailFile(task(), x.desk); assert.equal(x.sends(), 0, stopAt); assert.equal(r.sent, false, stopAt); }
});
test('a press on Send that shows no result is not called sent', async () => {
  const x = screen({ neverGoes: true }), r = await mailFile(task(), x.desk); assert.equal(r.reply, '**I pressed Send, but I can’t tell whether it went.** Please look at Gmail.'); assert.equal(r.ok, false); safe(x, true);
});
test('Mail on a Mac: a new message with the file from a script, the card, and Send after a yes', async () => {
  const x = screen({ mailApp: 'draft' }), r = await mailFile(task({ where: 'mail', file: { path: real, name: fileName, copy: true } }), x.desk);
  assert.deepEqual(x.log, ['script', 'CARD', 'SEND']); assert.deepEqual(x.scripts[0], [mailScript, cooper.email, 'Jane Cooper', "Summary of this week's sprint", "Hi Jane,\n\nPlease find the summary of this week's sprint attached.\n\nBest regards,\nSam", real]);
  assert.match(x.cards[0]!.detail, /from Mail, with “Sprint summary 2026-12-24\.docx” attached \(a copy of the text, because the document isn’t saved\)$/);
  assert.equal(r.reply, `**Sent to Jane Cooper.** “${fileName}” is attached, as a copy of the text: the document itself isn’t saved yet.`); safe(x, true);
  const no = screen({ mailApp: 'draft', yes: false }); assert.equal((await mailFile(task({ where: 'mail' }), no.desk)).reply, `**I didn’t send it.** The draft to Jane Cooper is open in Mail, with “${fileName}” attached.`); assert.equal(no.sends(), 0);
  const bare = screen({ mailApp: 'nofile' }), b = await mailFile(task({ where: 'mail' }), bare.desk); assert.match(b.reply, /but I don’t see “Sprint summary 2026-12-24\.docx” on it/); assert.deepEqual(bare.log, ['script']);
  const off = screen({ mailApp: 'failed' }), f = await mailFile(task({ where: 'mail' }), off.desk); assert.match(f.reply, /^\*\*Mail didn’t take the new message\./); assert.deepEqual(off.log, ['script']);
  // Mail with no account is nobody's mail: Gmail it is, with the person already chosen.
  const web = screen({ mailApp: 'noaccount' }), w = await mailFile(task({ where: 'mail' }), web.desk); assert.equal(web.log[0], 'script'); assert.equal(web.log[1], 'open'); assert.match(web.opened[0]!, /to=jane\.cooper%40corp\.example/); assert.equal(w.sent, true); safe(web, true);
});
test('whatever happens on the way, nothing goes out without a card that was answered with yes', async () => {
  const flags: Scene[] = []; for (const yes of [true, false]) for (const mac of [true, false]) for (const extra of [{}, { noWindow: true }, { noUpload: true }, { signIn: true }, { wrongFolder: true }, { changeAfterCard: 'file' as const }, { changeAfterCard: 'to' as const }, { neverGoes: true }, { stopAt: 'CARD' }, { stopAt: 'choose file' }, { mailApp: 'draft' as const }, { mailApp: 'nofile' as const }, { mailApp: 'noaccount' as const }]) flags.push({ yes, mac, ...extra });
  for (const o of flags) for (const people of [[cooper], [cooper, doe], []]) for (const where of ['gmail', 'mail'] as const) {
    if (where === 'mail' && !o.mac) continue;
    const x = screen({ ...o, offers: [{ ...cooper, from: 'mail' }], answers: ['Jane Cooper <jane.cooper@corp.example>'] }), r = await mailFile(task({ people, where }), x.desk), note = JSON.stringify({ o, n: people.length, where });
    safe(x, o.yes ?? true); if (r.sent) assert.ok(x.sends() === 1, note); else assert.equal(x.sends(), 0, note);
    if (o.yes === false) assert.equal(x.sends(), 0, note); assert.equal(x.g.win, 'closed', note);
  }
});

// ---- The parts of the screen

test('Send is the button that sends this message, and the file window is told from the page', async () => {
  const x = screen(); await x.desk.open(gmailCompose('a@b.example', 's', 'b')); const s = await x.desk.look();
  assert.match(compose.send(s)!.name, /^Send \u202a/); assert.equal(compose.attach(s)!.name, 'Attach files'); assert.equal(fileWindow(s), null); assert.equal(compose.holds(s, fileName), false); assert.equal(compose.has(s, { name: 'A', email: 'a@b.example', from: 'told' }), true); assert.equal(compose.sent(s), false);
  const only = (name: string, role = 'button') => ({ ...s!, elements: [{ id: 1, role, name, value: '', rect: [0, 0, 1, 1] as [number, number, number, number], focused: false, enabled: true }] });
  for (const n of ['Send feedback', 'Send later', 'Schedule send', 'More send options', 'Send money', 'Sent', 'Resend invitation', 'Send to phone']) assert.equal(compose.send(only(n)), null, n);
  assert.equal(compose.send(only('Send', 'link')), null); assert.equal(compose.send({ ...s!, elements: [{ ...only('Send').elements[0]!, enabled: false }] }), null);
  // The file's name in a file window is not the file on the message.
  await x.desk.press(compose.attach(s)!); const w = await x.desk.look(); assert.ok(fileWindow(w)); assert.equal(compose.holds({ ...w!, elements: [...w!.elements, { ...only(fileName, 'row').elements[0]! }] }, fileName), false);
});
