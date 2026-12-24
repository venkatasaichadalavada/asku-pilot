import { test } from 'node:test';
import assert from 'node:assert/strict';
import { algorithm } from '../../src/core/algorithm.ts';

const at = (h: number) => new Date(2026, 11, 24, h, 0).getTime(), e = (task: string, h = 10, outcome = 'done') => ({ task, outcome, at: at(h) }) as any;
test('what comes up twice is counted, most first', () => {
  const a = algorithm([e('open youtube'), e('play a song on YouTube'), e('search you tube for a trailer'), e('message Maya on WhatsApp'), e('text Ravi on whatsapp'), e('open notion')]);
  assert.deepEqual(a.uses, [['YouTube', 3], ['WhatsApp', 2]]); assert.ok(a.does.some(([n]) => n === 'Videos and music')); assert.ok(a.does.some(([n]) => n === 'Sending messages')); assert.equal(a.tasks, 6); assert.equal(a.when, 'Mostly in the morning');
});
test('nothing from tasks that failed, and nothing from an empty logbook', () => {
  assert.deepEqual(algorithm([e('open youtube', 10, 'failed'), e('open youtube', 10, 'stopped')]), { tasks: 0, uses: [], does: [], when: '' });
  assert.deepEqual(algorithm([]), { tasks: 0, uses: [], does: [], when: '' });
});
test('no time of day until there is enough to say', () => { assert.equal(algorithm([e('open notes', 9), e('open notes', 21)]).when, ''); });
