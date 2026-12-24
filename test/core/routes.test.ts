import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hearRoute, listedNames, routeSaid, runsRoute } from '../../src/core/routes.ts';
import { adapt, taughtAsk, teachAsk, teachDrop, teachEnd } from '../../src/core/teach.ts';
import type { Route, ShownStep } from '../../src/core/types.ts';

const contact: ShownStep[] = [
  { do: 'app', app: 'Contacts' }, { do: 'click', app: 'Contacts', role: 'button', name: 'Add' },
  { do: 'type', app: 'Contacts', role: 'textfield', name: 'Name', text: 'Maya' }, { do: 'type', app: 'Contacts', role: 'textfield', name: 'Phone', text: '0400 123 456' },
  { do: 'type', app: 'Contacts', role: 'textfield', name: 'Email', text: 'maya@example.com' }, { do: 'type', app: 'Contacts', role: 'textarea', name: 'Note', text: 'Met Maya on 3 March' },
  { do: 'click', app: 'Contacts', role: 'button', name: 'Done' },
];
const shown: Route = { id: 'a', name: 'New contact', task: 'New contact.', hints: [], shown: contact }, plain: Route = { id: 'b', name: 'Morning tabs', task: 'Open my morning tabs', hints: [] };
const typed = (a: ReturnType<typeof adapt>) => a?.steps.filter((s) => s.do === 'type').map((s) => s.text);

test('“root” is heard as “route” only where a route is meant', () => {
  for (const [said, meant] of [['Okay do the roots', 'Okay do the routes'], ['save this as a root okay', 'save this as a route okay'], ['Record a root', 'Record a route'], ['do the same root for Ravi', 'do the same route for Ravi'],
    ['run my root now', 'run my route now'], ['same root but change Maya to Ravi', 'same route but change Maya to Ravi'], ['what roots do I have', 'what routes do I have'], ['Start a new root.', 'Start a new route.'], ['end the root', 'end the route'], ['SAVE THE ROOT', 'SAVE THE ROUTE']] as const) assert.equal(hearRoute(said), meant, said);
  // Everything else keeps its roots.
  for (const said of ['square root of 16', 'what is the square root of 144', 'open the root folder', 'delete the root directory', 'save the root file to the desktop', 'the root cause of the problem', 'what is the root of the problem', 'show me the root canal video', 'grow the roots', 'make a root beer float', 'search for root vegetables', 'do the root word exercise', 'log in as the root user', 'that root is deep']) assert.equal(hearRoute(said), said, said);
  // With the name of a route in front it is the route too.
  assert.equal(hearRoute('new contact root for Ravi', ['New contact']), 'new contact route for Ravi'); assert.equal(hearRoute('new contact root folder', ['New contact']), 'new contact root folder');
  // What was heard right stays as it is.
  assert.equal(hearRoute('do the route for Ravi'), 'do the route for Ravi');
});

test('recording a route is asked for the way people say it', () => {
  for (const said of ['record a route', 'Record a route.', 'start a route', 'Start a new route', 'make a route', 'make a root', 'create a route please', 'new route', 'start recording', 'record this', 'record what I do', 'Hey Asku, can you record a route', 'record a root okay'])
    assert.deepEqual(routeSaid([shown, plain], said), { do: 'record', name: '', kept: false }, said);
  assert.deepEqual(routeSaid([], 'record a route called weekly numbers'), { do: 'record', name: 'Weekly numbers', kept: false });
  // "This" may be the task that was just done, which the app knows and these words do not.
  for (const said of ['save this as a route', 'Save this as a root okay', 'keep that as a route', 'make this a route']) assert.deepEqual(routeSaid([], said), { do: 'record', name: '', kept: true }, said);
  // "Start the route" and "start my route" run one. They record nothing.
  assert.equal(routeSaid([shown], 'start the route')?.do, 'run'); assert.equal(routeSaid([shown], 'start my route')?.do, 'run');
  // The sentence from the logbook starts a lesson without a name, with the mishearing and without.
  for (const said of ['Can you watch me Save this as a route okay', 'Can you watch me Save this as a root okay', 'watch me and save it as a route', 'watch me']) assert.deepEqual(teachAsk(hearRoute(said)), { name: '' }, said);
  assert.deepEqual(teachAsk('watch me post the weekly report'), { name: 'Post the weekly report' });
});

test('ending a recording: done, stop recording, save the route', () => {
  for (const said of ['done', 'Done.', 'Yeah done', 'Yeah, done.', 'Okay save this', 'okay, save this', 'stop recording', 'Stop recording now', 'end the route', 'end the root', 'save the route', 'save the root', 'finish the recording', "I'm done recording", 'that’s it', 'save this as a route', 'yes done thanks', 'stop', 'ok done okay'])
    assert.equal(teachEnd(hearRoute(said)), true, said);
  for (const said of ['do the route', 'open mail', 'done with the first page, now the second', 'save the file', 'stop the music', 'end the call', 'route', 'record a route']) assert.equal(teachEnd(hearRoute(said)), false, said);
  assert.equal(teachDrop('never mind'), true); assert.equal(teachEnd('never mind'), false);
});

test('“do the route” runs the only one, or the one just saved, and otherwise asks which', () => {
  const run = (r: Route, change = '') => ({ do: 'run', route: r, change });
  for (const said of ['do the route', 'Okay do the roots', 'run my route', 'do the routes', 'Do the root.', 'start the route', 'play the route please', 'run the route now']) {
    assert.deepEqual(routeSaid([shown], said), run(shown), said);
    assert.deepEqual(routeSaid([shown, plain], said), { do: 'which', names: ['New contact', 'Morning tabs'], change: '' }, said);
    assert.deepEqual(routeSaid([shown, plain], said, { id: 'b', loose: true }), run(plain), said);   // just saved or just run
    assert.deepEqual(routeSaid([shown, plain], said, { id: 'b', loose: false })?.do, 'which', said);   // something else was done since
    assert.deepEqual(routeSaid([], said), { do: 'none' }, said);
  }
  assert.deepEqual(routeSaid([shown, plain], 'what routes do I have'), { do: 'list', names: ['New contact', 'Morning tabs'] });
  assert.deepEqual(routeSaid([shown, plain], 'show me my roots'), { do: 'list', names: ['New contact', 'Morning tabs'] }); assert.deepEqual(routeSaid([], 'list my routes'), { do: 'none' });
  // In answer to "save it?" these mean: yes, and do it.
  assert.equal(runsRoute('Okay do the roots'), true); assert.equal(runsRoute('do the route'), true); assert.equal(runsRoute('Weekly numbers'), false); assert.equal(runsRoute('do the dishes'), false);
  assert.equal(listedNames(['A']), '“A”'); assert.equal(listedNames(['A', 'B', 'C']), '“A”, “B” and “C”'); assert.equal(listedNames(['A', 'B', 'C'], 2), '“A”, “B” and 1 more');
});

test('“the same route for …” is the route most recently saved or run', () => {
  const last = { id: 'a', loose: false }, run = (change: string) => ({ do: 'run', route: shown, change });
  assert.deepEqual(routeSaid([shown, plain], 'do the same route for Ravi', last), run('for Ravi'));
  assert.deepEqual(routeSaid([shown, plain], 'Do the same root for Ravi.', last), run('for Ravi'));
  assert.deepEqual(routeSaid([shown, plain], 'same again but change the phone number to 0400111222', last), run('but change the phone number to 0400111222'));
  assert.deepEqual(routeSaid([shown, plain], 'that route but change the names, Maya to Ravi', last), run('but change the names, Maya to Ravi'));
  assert.deepEqual(routeSaid([shown, plain], 'same route', last), run('')); assert.deepEqual(routeSaid([shown, plain], 'do that route again with 0400999888', last), run('with 0400999888'));
  // Without one to go by: the only route there is, or a question.
  assert.deepEqual(routeSaid([shown], 'do the same route for Ravi'), run('for Ravi'));
  assert.deepEqual(routeSaid([shown, plain], 'do the same route for Ravi'), { do: 'which', names: ['New contact', 'Morning tabs'], change: 'for Ravi' });
  // "Do it again" is about the last thing done, so it is a route only while nothing else was done since.
  assert.deepEqual(routeSaid([shown, plain], 'do it again for Maya with 0400999888', { id: 'a', loose: true }), run('for Maya with 0400999888'));
  assert.deepEqual(routeSaid([shown, plain], 'again for Ravi', { id: 'a', loose: true }), run('for Ravi'));
  assert.equal(routeSaid([shown, plain], 'do it again for Maya with 0400999888', last), null); assert.equal(routeSaid([shown, plain], 'do it again'), null);
  // A route called by its name is found the usual way, and other requests are nobody's route.
  for (const said of ['new contact', 'new contact for Ravi', 'open mail', 'do the dishes', 'same as yesterday', 'do the route planning for my trip', 'what is the route to the airport', 'do the same thing in the other window', 'square root of 16', 'run']) assert.equal(routeSaid([shown, plain], said, { id: 'a', loose: true }), null, said);
  assert.equal(taughtAsk([shown, plain], 'run new contact but change Maya to Ravi')?.change, 'but change Maya to Ravi');
  assert.equal(taughtAsk([shown, plain], hearRoute('new contact root for Ravi', ['New contact']))?.change, 'for Ravi');
});

test('one changed value goes where the old one was typed', () => {
  assert.deepEqual(typed(adapt(contact, 'for Ravi')), ['Ravi', '0400 123 456', 'maya@example.com', 'Met Maya on 3 March']);
  assert.deepEqual(typed(adapt(contact, 'but change Maya to Ravi')), ['Ravi', '0400 123 456', 'maya@example.com', 'Met Ravi on 3 March']);   // the name, never the address
  assert.deepEqual(typed(adapt(contact, 'but change the phone number to 0400111222')), ['Maya', '0400111222', 'maya@example.com', 'Met Maya on 3 March']);
  assert.deepEqual(adapt(contact, 'but change the phone number to 0400111222')?.swaps, [['0400 123 456', '0400111222']]);
  assert.deepEqual(typed(adapt(contact, 'with 0400 111 222')), ['Maya', '0400 111 222', 'maya@example.com', 'Met Maya on 3 March']);
  assert.deepEqual(typed(adapt(contact, 'with the phone number +61 400 111 222')), ['Maya', '+61 400 111 222', 'maya@example.com', 'Met Maya on 3 March']);
  assert.deepEqual(typed(adapt(contact, 'but change the email to ravi@example.com')), ['Maya', '0400 123 456', 'ravi@example.com', 'Met Maya on 3 March']);
  assert.deepEqual(typed(adapt(contact, 'for ravi@example.com')), ['Maya', '0400 123 456', 'ravi@example.com', 'Met Maya on 3 March']);
  assert.deepEqual(typed(adapt(contact, 'but change the date to 5 April')), ['Maya', '0400 123 456', 'maya@example.com', 'Met Maya on 5 April']);
  assert.deepEqual(typed(adapt(contact, 'but change the name to Ravi')), ['Ravi', '0400 123 456', 'maya@example.com', 'Met Ravi on 3 March']);
});

test('several changes in one request, each matched by what it is', () => {
  const both = ['Ravi', '0400999888', 'maya@example.com', 'Met Ravi on 3 March'];
  assert.deepEqual(typed(adapt(contact, 'for Ravi with 0400999888')), both);
  assert.deepEqual(adapt(contact, 'for Ravi with 0400999888')?.swaps, [['Maya', 'Ravi'], ['0400 123 456', '0400999888']]);
  assert.deepEqual(typed(adapt(contact, 'for Ravi and change the phone number to 0400999888')), both);
  assert.deepEqual(typed(adapt(contact, 'but change the name to Ravi and the phone number to 0400999888')), both);
  assert.deepEqual(typed(adapt(contact, 'but change Maya to Ravi and the phone number to 0400999888.')), both);
  assert.deepEqual(typed(adapt(contact, 'for Ravi, 0400999888 and ravi@example.com')), ['Ravi', '0400999888', 'ravi@example.com', 'Met Ravi on 3 March']);
  assert.deepEqual(typed(adapt(contact, 'change the name to Ravi and the email to ravi@example.com and the date to 5 April')), ['Ravi', '0400 123 456', 'ravi@example.com', 'Met Ravi on 5 April']);
  // Nothing but what was typed is ever changed.
  const a = adapt(contact, 'for Ravi with 0400999888')!; assert.deepEqual(a.steps.filter((s) => s.do !== 'type'), contact.filter((s) => s.do !== 'type')); assert.equal(contact[2]!.text, 'Maya');
});

test('when it cannot tell what to change it says nothing rather than guess', () => {
  for (const change of ['but change the names', 'but change the phone number', 'with a nicer tone', 'but change the address to 5 High Street', 'but change Priya to Ravi', 'for Ravi with 0400999888 and 0400111222', 'but change the date to 5 April and the date to 6 April', 'shorter']) assert.equal(adapt(contact, change), null, change);
  // Two phone numbers were typed, so "the phone number" could be either.
  const two: ShownStep[] = [...contact.slice(0, 4), { do: 'type', app: 'Contacts', role: 'textfield', name: 'Work phone', text: '0400 555 666' }];
  assert.equal(adapt(two, 'but change the phone number to 0400111222'), null); assert.equal(adapt(two, 'for Ravi with 0400999888'), null);
  assert.deepEqual(typed(adapt(two, 'but change 0400 555 666 to 0400111222')), ['Maya', '0400 123 456', '0400111222']);
  // Two people were typed and no box says who it is for.
  const pair: ShownStep[] = [{ do: 'type', app: 'Notes', role: 'textfield', name: 'First', text: 'Maya' }, { do: 'type', app: 'Notes', role: 'textfield', name: 'Second', text: 'Priya' }, { do: 'type', app: 'Notes', role: 'textfield', name: 'Phone', text: '0400123456' }];
  assert.equal(adapt(pair, 'for Ravi with 0400999888'), null);
});
