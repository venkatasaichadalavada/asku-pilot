import assert from 'node:assert/strict';
import { test } from 'node:test';
import { instant } from '../../src/core/instant.ts';
import { ownPlayer, playlistPlays, playlistScript, tuneAsk, tuneNote, tunePlaces } from '../../src/core/tunes.ts';

const what = (w: string) => tuneAsk(w)?.what ?? null;
test('"play some relaxing music" is a kind of music and no certain song', () => {
  for (const [w, q] of [['Play some relaxing music.', 'relaxing music'], ['put on some jazz', 'jazz music'], ['play something calm', 'calm music'], ['play music for studying', 'music for studying'], ['play some soothing music for sleep', 'soothing music for sleep'], ['play workout music', 'workout music'], ['play some lofi beats', 'lofi beats'], ['give me some chill tunes', 'chill tunes'], ['Asku, play some calming sounds', 'calming sounds'], ['turn on some soft piano music', 'soft piano music'], ['I want to listen to some classical music', 'classical music'], ['can you play a bit of peaceful music please', 'peaceful music']] as const) assert.equal(what(w), q, w);
  assert.deepEqual(tuneAsk('play some relaxing music')!.lists.slice(0, 3), ['relax', 'calm', 'chill']); assert.ok(tuneAsk('play some soothing music for sleep')!.lists.includes('sleep'));
});
test('a certain song, a place they named, or more than music is something else', () => {
  for (const w of ['play some music', 'play my music', 'play the next song', 'play some Taylor Swift songs', 'play relaxing music on spotify', 'play relaxing music on youtube', 'play some relaxing music and dim the screen', 'play a relaxing video', 'play something', 'play that relaxing music again', 'play relaxing music louder', 'play it', 'play the relaxing playlist', 'play chess', 'play relaxing music in the Music app', 'write some relaxing music', 'play', '']) assert.equal(tuneAsk(w), null, w);
  // "Play some music" alone stays the key of the player that is already there.
  assert.deepEqual(instant('play some music', { apps: [], mac: true }), [{ do: 'keys', keys: 'playpause', say: 'Playing' }]);
});
test('where it plays, without asking: what they told him, their playlists, an installed player, YouTube', () => {
  const t = tuneAsk('play some relaxing music')!, mac = ['Music', 'Safari', 'Notes'];
  assert.deepEqual(tunePlaces(t, '', mac, true), [{ at: 'music' }, { at: 'youtube' }]);
  assert.deepEqual(tunePlaces(t, '', [...mac, 'Spotify'], true), [{ at: 'music' }, { at: 'theirs', name: 'Spotify' }]);
  assert.deepEqual(tunePlaces(t, 'I listen to music on spotify. my name is Sam', mac, true), [{ at: 'theirs', name: 'Spotify' }]);
  assert.deepEqual(tunePlaces(t, 'Always use Apple Music for songs', mac, true), [{ at: 'theirs', name: 'Apple Music' }]);
  assert.deepEqual(tunePlaces(t, '', ['Edge', 'Notepad'], false), [{ at: 'youtube' }]); assert.deepEqual(tunePlaces(t, '', ['Spotify'], false), [{ at: 'theirs', name: 'Spotify' }]);
  // The Music app of a Windows computer is not Apple's, and a kind with no playlist words has nothing to look for there.
  assert.deepEqual(tunePlaces(t, '', ['Music'], false), [{ at: 'youtube' }]); assert.deepEqual(tunePlaces({ what: 'x music', lists: [] }, '', mac, true), [{ at: 'youtube' }]);
  assert.equal(ownPlayer('use Tidal'), true); assert.equal(ownPlayer('I like quiet mornings'), false);
  assert.match(tuneNote(t, 'Spotify'), /Their music is in Spotify: open it, search there for “relaxing music”.*Don’t ask which one/);
});
test('the playlist script holds only words from the list here, never what was said', () => {
  const s = playlistScript(['relax', 'calm', 'feel good', 'x" or true or "', 'lo-fi']);
  assert.match(s, /^with timeout of 10 seconds\ntell application "Music"\n/); assert.match(s, /n contains "relax" or n contains "calm" or n contains "feel good" or n contains "lo-fi"\)/); assert.doesNotMatch(s, /or true/);
  assert.match(playlistScript([]), /if \(false\)/); assert.doesNotMatch(s, /delete|remove|set name|make new/);
  assert.deepEqual(playlistPlays('PLAYING\nWeightless\nChill evening\n'), { song: 'Weightless', list: 'Chill evening' }); assert.equal(playlistPlays('NOTHING'), null); assert.equal(playlistPlays(''), null); assert.equal(playlistPlays('PLAYING\n'), null);
});
