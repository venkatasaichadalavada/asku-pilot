import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asOnScreen, namesOn } from '../../src/core/nearby.ts';

const t = ['(1) YouTube', 'Avengers: Doomsday | Final Trailer | In Theaters December 18 - YouTube', 'Foldable Phones Should Have Failed. Why Didn’t They?', 'Ramayana Part 1 Official Teaser'];
test('a name on the screen puts right what was heard wrong', () => {
  assert.equal(asOnScreen('Open YouTube and search for Avengers Stone stay and keep', t), 'Open YouTube and search for Avengers Doomsday and keep');
  assert.equal(asOnScreen('play avengers dooms day', t), 'play avengers Doomsday'); assert.equal(asOnScreen('avengers dooms they trailer', t), 'avengers Doomsday trailer');
  for (const same of ['open Avengers', 'play Avengers Endgame trailer', 'Avengers and the rest', 'search for foldable phones review', 'avengers doomsday trailer', 'write a letter to my teacher', 'avengers infinity war']) assert.equal(asOnScreen(same, t), same);
});
test('names to listen for come from titles', () => { const n = namesOn(t); assert.ok(n.includes('Avengers') && n.includes('Doomsday') && n.some((x) => /^Foldable Phones/.test(x))); assert.ok(!n.includes('Final Trailer')); });
