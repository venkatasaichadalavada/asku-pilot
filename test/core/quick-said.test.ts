import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deviceAsk, noticesAsk } from '../../src/core/devices.ts';
import { bare, core, unhedged } from '../../src/core/everyday.ts';
import { asked, facts, numerals } from '../../src/core/facts.ts';
import { instant, type Known } from '../../src/core/instant.ts';
import { at } from '../../src/core/moments.ts';
import { promptAsk } from '../../src/core/prompts.ts';

// Everyday requests the way they are really said: with "can you", "do one thing", "a little bit, like", numbers as words and
// what a recognizer makes of names. Each one is done at once, without a model. The second half is what must never be.
const apps = ['Brave Browser', 'Safari', 'Google Chrome', 'Notes', 'System Settings', 'Finder', 'Calculator', 'WhatsApp', 'Spotify', 'Maps', 'Calendar', 'Photoshop', 'Visual Studio Code', 'Mail', 'Music', 'Claude', 'ChatGPT'];
const now = new Date(2026, 11, 24, 10, 30);
const mac: Known = { mac: true, apps, now }, brave: Known = { ...mac, app: 'Brave Browser', site: null }, tube: Known = { ...brave, site: 'youtube' }, amazon: Known = { ...brave, site: 'amazon' }, win: Known = { mac: false, apps, app: 'Google Chrome', site: null, now };
/** What is done, shortly: keys, apps by name, addresses without their front, a row of the same key as "key x3". Clock times are "T" and the day in another city "D", so the test is the same everywhere. */
const short = (t: string, k: Known): string | null => {
  const out: string[] = [];
  for (const q of instant(t, k) ?? []) {
    const s = q.do === 'keys' ? q.keys : q.do === 'app' ? q.name : q.do === 'type' ? `"${q.text}"` : q.do === 'scroll' ? `scroll ${q.dy}` : q.do === 'url' ? q.url.replace('https://www.google.com/maps/', 'maps:').replace('https://www.google.com/search?q=', 'web:').replace('https://www.youtube.com/results?search_query=', 'tube:').replace(/^https:\/\/(www\.)?/, '')
      : q.do === 'say' ? `say ${q.text.replace(/\*\*/g, '').replace(/\d{1,2}:\d\d [AP]M/g, 'T').replace(/, \w+day\.$/, ', D.').replace(/^It’s \w+day, \w+ \d{1,2} in /, 'It’s DATE in ')}` : q.do === 'folder' ? `folder ${q.name}` : q.do === 'quit' ? `quit ${q.name}` : q.do === 'window' ? `window ${q.how}${q.app ? ` ${q.app}` : ''}` : q.do;
    const last = out.at(-1), n = last?.split(' x'); if (n && n[0] === s) out[out.length - 1] = `${s} x${Number(n[1] ?? 1) + 1}`; else out.push(s);
  }
  return out.length ? out.join(' > ') : null;
};
const all = (k: Known, rows: [string, string][]) => { for (const [t, want] of rows) assert.equal(short(t, k), want, t); };

test('forward and back in a video, by seconds and minutes', () => {
  all(tube, [
    ["Can you forward a little bit like 10 seconds", "l"], ["forward 10 seconds", "l"], ["forward ten seconds", "l"], ["can you forward it by ten seconds", "l"], ["please forward the video by 10 seconds", "l"],
    ["just forward a bit", "l"], ["forward a little", "l"], ["skip ahead a little bit", "l"], ["go forward like 20 seconds", "l x2"], ["move forward 30 seconds please", "l x3"], ["could you please skip forward 10 seconds", "l"],
    ["I want you to rewind 10 seconds", "j"], ["rewind a little bit", "j"], ["go back a little", "j"], ["go back like ten seconds", "j"], ["back 10 seconds", "j"], ["10 seconds forward", "l"], ["ten seconds back", "j"],
    ["forward by 10 secs", "l"], ["skip 10 seconds ahead", "l"], ["jump ahead 20 seconds", "l x2"], ["do one thing, forward 10 seconds", "l"], ["kindly forward the video 10 seconds", "l"], ["forward it 10 seconds only", "l"],
    ["fast forward 30 seconds", "l x3"], ["fast forward a little bit", "l"], ["rewind the video a bit", "j"], ["can you go back 10 seconds for me", "j"], ["skip forward a minute", "l x6"], ["forward one minute", "l x6"],
    ["go forward 1 minute", "l x6"], ["rewind 5 seconds", "left"], ["forward 5 seconds", "right"], ["forward 15 seconds", "l > right"], ["skip a few seconds", "l"], ["go a bit forward", "l"], ["go a little bit back", "j"],
    ["move it forward a bit", "l"], ["forward a minute and a half", "l x9"], ["go back half a minute", "j x3"], ["take it back 10 seconds", "j"], ["can you skip like 10 seconds", "l"], ["forward for 10 seconds", "l"],
    ["just skip ten seconds now", "l"], ["forward 10 sec", "l"], ["forward 10s", "l"], ["go ahead 10 seconds", "l"], ["push it forward 10 seconds", "l"], ["seek forward 10 seconds", "l"], ["forward the video a little bit", "l"],
    ["go back a minute", "j x6"], ["go back 5 seconds", "left"], ["go 2 minutes ahead", "l x12"], ["rewind twenty seconds", "j x2"], ["skip ahead thirty seconds", "l x3"], ["go forward by half a minute", "l x3"],
    ["jump back 15 seconds", "j > left"],
  ]);
});
test('play and pause', () => {
  all(tube, [
    ["pause", "playpause"], ["pause the video", "playpause"], ["can you pause it", "playpause"], ["could you please pause the video", "playpause"], ["stop the video", "playpause"], ["just pause it for me", "playpause"],
    ["pause it now", "playpause"], ["play", "playpause"], ["play the video", "playpause"], ["resume", "k"], ["resume the video", "k"], ["continue playing", "k"], ["can you play it", "playpause"], ["please continue the video", "k"],
    ["hold the video", "playpause"], ["pause this", "playpause"], ["pause please", "playpause"], ["kindly pause the video", "playpause"], ["do one thing, pause the video", "playpause"], ["pause the video itself", "playpause"],
    ["play it now", "playpause"], ["start the video", "playpause"], ["unpause", "playpause"], ["unpause the video", "playpause"], ["can you stop the video for a second", "playpause"], ["pause for a second", "playpause"],
  ]);
});
test('sound, full screen, speed and captions of a video', () => {
  all(tube, [
    ["mute the video", "m"], ["mute", "mute"], ["unmute the video", "m"], ["unmute", "volumeup"], ["mute it", "mute"], ["can you mute this video", "m"], ["make it full screen", "window full"], ["full screen", "window full"],
    ["fullscreen", "window full"], ["full-screen", "window full"], ["go full screen", "window full"], ["make the video full screen", "window full"], ["can you make it fullscreen", "window full"],
    ["put it in full screen", "window full"], ["make it full-screen please", "window full"], ["exit full screen", "window leave"], ["exit fullscreen", "window leave"], ["leave full screen", "window leave"],
    ["get out of full screen", "window leave"], ["make this video full screen", "window full"], ["play in full screen", "window full"], ["full screen mode", "window full"], ["open in full screen", "window full"],
    ["make it bigger", "window maximize"], ["theater mode", "t"], ["theatre mode", "t"], ["speed up the video", "shift+."], ["play it faster", "shift+."], ["make it faster", "shift+."], ["slow it down", "shift+,"],
    ["slow down", "shift+,"], ["make it a little faster", "shift+."], ["increase the speed", "shift+."], ["reduce the speed", "shift+,"], ["speed it up a bit", "shift+."], ["play it a bit slower", "shift+,"],
    ["turn on subtitles", "c"], ["turn off captions", "c"], ["show subtitles", "c"], ["captions on", "c"], ["enable captions", "c"], ["can you turn on the subtitles please", "c"], ["next video", "shift+n"],
    ["play the next video", "shift+n"], ["previous video", "shift+p"], ["go to the next video", "shift+n"], ["skip this video", "shift+n"],
  ]);
});
test('the start and the middle of a video', () => {
  all(tube, [
    ["go to the middle", "5"], ["go to the beginning", "0"], ["start from the beginning", "0"], ["start over", "0"], ["play from the start", "0"], ["restart", "0"], ["go to the end", "cmd+down"], ["go to 50 percent", "5"],
    ["go to 50%", "5"], ["go to halfway", "5"], ["jump to the middle of the video", "5"], ["take me to the start", "0"], ["go to start", "0"], ["replay", "0"], ["replay the video", "0"], ["play it from the beginning please", "0"],
    ["can you start it again", "0"], ["go to the middle of the video please", "5"],
  ]);
});
test('opening apps, sites and folders', () => {
  all(mac, [
    ["open youtube", "youtube.com"], ["can you open youtube", "youtube.com"], ["could you please open YouTube for me", "youtube.com"], ["I want you to open youtube", "youtube.com"], ["just open youtube", "youtube.com"],
    ["open you tube", "youtube.com"], ["open up youtube", "youtube.com"], ["do one thing, open youtube", "youtube.com"], ["kindly open youtube", "youtube.com"], ["open youtube only", "youtube.com"],
    ["open youtube itself", "youtube.com"], ["hey Asku open youtube", "youtube.com"], ["Asku, open youtube", "youtube.com"], ["Asku can you open youtube please", "youtube.com"], ["ok open youtube now", "youtube.com"],
    ["open youtube right now", "youtube.com"], ["please open the youtube website", "youtube.com"], ["open youtube dot com", "youtube.com"], ["go to youtube", "youtube.com"], ["take me to youtube", "youtube.com"],
    ["pull up youtube", "youtube.com"], ["launch spotify", "Spotify"], ["start spotify", "Spotify"], ["open the spotify app", "Spotify"], ["can you open whats app", "WhatsApp"], ["open whatsapp for me please", "WhatsApp"],
    ["i need you to open notes", "Notes"], ["would you open notes", "Notes"], ["open notes app", "Notes"], ["open my notes", "Notes"], ["open chat gpt", "ChatGPT"], ["open gmail", "mail.google.com"],
    ["open my gmail", "mail.google.com"], ["open g mail", "mail.google.com"], ["open google maps", "maps.google.com"], ["open the calculator", "Calculator"], ["open calculator please", "Calculator"],
    ["open vs code", "Visual Studio Code"], ["open visual studio code", "Visual Studio Code"], ["can you just open safari real quick", "Safari"], ["open brave", "Brave Browser"], ["open the brave browser", "Brave Browser"],
    ["open chrome browser", "Google Chrome"], ["um open safari", "Safari"], ["so open safari", "Safari"], ["alright open safari", "Safari"], ["open safari yaar", "Safari"], ["open safari bro", "Safari"],
    ["please can you open safari", "Safari"], ["could you kindly open safari", "Safari"], ["i would like you to open safari", "Safari"], ["bring up youtube", "youtube.com"], ["show me youtube", "youtube.com"],
    ["open amazon", "amazon.com"], ["open netflix", "netflix.com"], ["open linked in", "linkedin.com"], ["open instagram", "instagram.com"], ["open facebook", "facebook.com"], ["open the downloads folder", "folder downloads"],
    ["open downloads", "folder downloads"], ["show my downloads", "folder downloads"], ["open documents folder", "folder documents"], ["go to my desktop folder", "folder desktop"], ["open a new google doc", "docs.new"],
    ["create a new google sheet", "sheets.new"], ["open youtube and search for lofi music", "tube:lofi%20music"], ["search youtube for lofi music", "tube:lofi%20music"], ["open youtube for me now", "youtube.com"],
    ["i want to open youtube", "youtube.com"], ["open youtube in brave", "youtube.com"], ["youtube on chrome", "youtube.com"], ["open youtube in a new tab", "youtube.com"],
  ]);
});
test('closing apps', () => {
  all(mac, [
    ["close safari", "quit Safari"], ["quit safari", "quit Safari"], ["can you close safari", "quit Safari"], ["please quit spotify for me", "quit Spotify"], ["close the spotify app", "quit Spotify"], ["exit notes", "quit Notes"],
    ["kill spotify", "quit Spotify"], ["just close whatsapp", "quit WhatsApp"], ["could you close notes please", "quit Notes"], ["close whatsapp now", "quit WhatsApp"], ["quit the calculator", "quit Calculator"],
    ["do one thing, close safari", "quit Safari"], ["kindly close spotify", "quit Spotify"], ["close safari and spotify", "quit Safari > quit Spotify"],
  ]);
});
test('windows', () => {
  all(brave, [
    ["minimize", "window minimize"], ["minimize this", "window minimize"], ["minimize the window", "window minimize"], ["can you minimize this window", "window minimize"], ["minimise it please", "window minimize"],
    ["maximize the window", "window maximize"], ["maximise this", "window maximize"], ["make the window bigger", "window maximize"], ["make this window full screen", "window full"], ["move the window to the left", "window left"],
    ["snap this to the right", "window right"], ["put this window on the left half", "window left"], ["move it to the left side", "window left"], ["move this to the right half of the screen", "window right"],
    ["close this window", "cmd+shift+w"], ["close the window", "cmd+shift+w"], ["hide this window", "window minimize"], ["minimize brave", "window minimize Brave Browser"], ["minimize safari", "window minimize Safari"],
    ["center the window", "window center"], ["just minimize it", "window minimize"], ["do one thing, minimize this window", "window minimize"], ["kindly maximize the window", "window maximize"],
    ["could you make it full screen please", "window full"], ["bring safari to the front", "Safari"], ["switch to safari", "Safari"], ["go to safari", "Safari"],
  ]);
});
test('tabs', () => {
  all(brave, [
    ["new tab", "cmd+t"], ["open a new tab", "cmd+t"], ["can you open a new tab for me", "cmd+t"], ["please open new tab", "cmd+t"], ["just open a tab", "cmd+t"], ["close tab", "cmd+w"], ["close this tab", "cmd+w"],
    ["close the current tab", "cmd+w"], ["could you close this tab please", "cmd+w"], ["next tab", "ctrl+tab"], ["go to next tab", "ctrl+tab"], ["previous tab", "ctrl+shift+tab"], ["go to the previous tab", "ctrl+shift+tab"],
    ["switch to the next tab please", "ctrl+tab"], ["reopen closed tab", "cmd+shift+t"], ["reopen the tab i closed", "cmd+shift+t"], ["go to the first tab", "cmd+1"], ["open tab 2", "cmd+2"], ["go to tab two", "cmd+2"],
    ["new window", "cmd+n"], ["open a new window please", "cmd+n"], ["new private window", "cmd+shift+n"], ["open incognito", "cmd+shift+n"], ["open an incognito window", "cmd+shift+n"], ["go incognito", "cmd+shift+n"],
    ["close the tab only", "cmd+w"], ["kindly close this tab", "cmd+w"], ["do one thing, close this tab", "cmd+w"], ["move to the next tab", "ctrl+tab"], ["open one more tab", "cmd+t"], ["open a blank tab", "cmd+t"],
    ["open an empty tab", "cmd+t"], ["new tab please", "cmd+t"],
  ]);
});
test('scrolling and the page', () => {
  all(brave, [
    ["scroll down", "scroll 12"], ["scroll up", "scroll -12"], ["scroll down a bit", "scroll 5"], ["scroll down a little bit", "scroll 5"], ["can you scroll down", "scroll 12"], ["please scroll down a little", "scroll 5"],
    ["scroll down more", "scroll 12"], ["scroll down a lot", "scroll 30"], ["scroll a little", "scroll 5"], ["scroll", "scroll 12"], ["scroll down please", "scroll 12"], ["just scroll down", "scroll 12"],
    ["keep scrolling", "scroll 12"], ["scroll further down", "scroll 12"], ["go down", "scroll 12"], ["go up", "scroll -12"], ["go down a little", "scroll 5"], ["move down", "scroll 12"], ["page down", "scroll 12"],
    ["page up", "scroll -12"], ["scroll to the top", "cmd+up"], ["scroll to the bottom", "cmd+down"], ["go to the top", "cmd+up"], ["go to the bottom of the page", "cmd+down"], ["scroll all the way up", "cmd+up"],
    ["scroll all the way to the bottom", "cmd+down"], ["scroll down slowly", "scroll 5"], ["scroll down like a little bit", "scroll 5"], ["scroll down kind of a lot", "scroll 30"], ["scroll up a little bit please", "scroll -5"],
    ["can you scroll up for me", "scroll -12"], ["do one thing, scroll down", "scroll 12"], ["kindly scroll down", "scroll 12"], ["scroll down only", "scroll 12"], ["scroll back up", "scroll -12"], ["go back up", "scroll -12"],
    ["scroll back to the top", "cmd+up"], ["scroll down the page", "scroll 12"], ["scroll the page down", "scroll 12"], ["scroll the page up a bit", "scroll -5"], ["scroll down two times", "scroll 24"],
    ["scroll down twice", "scroll 24"], ["go back", "cmd+["], ["go back please", "cmd+["], ["can you go back a page", "cmd+["], ["go forward", "cmd+]"], ["refresh", "cmd+r"], ["refresh the page", "cmd+r"],
    ["reload this page", "cmd+r"], ["can you refresh", "cmd+r"], ["hard refresh", "cmd+shift+r"], ["zoom in", "cmd+="], ["zoom in a bit", "cmd+="], ["zoom out", "cmd+-"], ["make the text bigger", "cmd+="],
    ["zoom in more", "cmd+="], ["reset zoom", "cmd+0"], ["zoom in please", "cmd+="], ["could you zoom out a little bit", "cmd+-"],
  ]);
});
test('volume and brightness', () => {
  all(mac, [
    ["volume up", "volumeup x2"], ["volume down", "volumedown x2"], ["turn up the volume", "volumeup x2"], ["turn the volume up", "volumeup x2"], ["turn the volume down a bit", "volumedown x2"],
    ["increase the volume", "volumeup x2"], ["decrease the volume", "volumedown x2"], ["raise the volume a little", "volumeup x2"], ["lower the volume", "volumedown x2"], ["can you turn up the volume", "volumeup x2"],
    ["could you please turn down the volume", "volumedown x2"], ["make it louder", "volumeup x2"], ["make it quieter", "volumedown x2"], ["louder", "volumeup x2"], ["quieter", "volumedown x2"], ["a bit louder", "volumeup x2"],
    ["a little louder please", "volumeup x2"], ["turn it up", "volumeup x2"], ["turn it down", "volumedown x2"], ["turn it up a little bit", "volumeup x2"], ["turn it down a lot", "volumedown x6"],
    ["volume up a lot", "volumeup x6"], ["increase volume", "volumeup x2"], ["reduce volume", "volumedown x2"], ["increase the sound", "volumeup x2"], ["reduce the sound a little", "volumedown x2"],
    ["set volume to 50 percent", "volumedown x16 > volumeup x8"], ["set the volume to 50", "volumedown x16 > volumeup x8"], ["volume 50", "volumedown x16 > volumeup x8"],
    ["set volume to fifty percent", "volumedown x16 > volumeup x8"], ["volume to 30%", "volumedown x16 > volumeup x5"], ["make the volume 70 percent", "volumedown x16 > volumeup x11"], ["max volume", "volumeup x16"],
    ["full volume", "volumeup x16"], ["volume to max", "volumeup x16"], ["mute", "mute"], ["mute the sound", "mute"], ["unmute", "volumeup"], ["unmute the sound", "volumeup"], ["mute my mac", "mute"], ["mute the laptop", "mute"],
    ["turn off the sound", "mute"], ["turn the sound off", "mute"], ["turn the sound back on", "volumeup"], ["kindly increase the volume", "volumeup x2"], ["do one thing, reduce the volume", "volumedown x2"],
    ["increase the volume a little bit", "volumeup x2"], ["increase the volume like a little bit", "volumeup x2"], ["turn the volume up just a bit", "volumeup x2"], ["volume up please", "volumeup x2"],
    ["bump up the volume", "volumeup x2"], ["can you make it a bit louder for me", "volumeup x2"], ["its too loud", "volumedown x2"], ["it is too quiet", "volumeup x2"], ["lower the volume a lot", "volumedown x6"],
    ["put the volume up", "volumeup x2"], ["volume high", "volumeup x2"], ["volume low", "volumedown x2"], ["silence", "mute"], ["brightness up", "brightnessup x3"], ["brightness down", "brightnessdown x3"],
    ["increase the brightness", "brightnessup x3"], ["decrease brightness", "brightnessdown x3"], ["turn up the brightness", "brightnessup x3"], ["turn the brightness down", "brightnessdown x3"],
    ["make the screen brighter", "brightnessup x3"], ["make it brighter", "brightnessup x3"], ["dim the screen", "brightnessdown x3"], ["make the screen dimmer", "brightnessdown x3"], ["brighter", "brightnessup x3"],
    ["dimmer", "brightnessdown x3"], ["increase brightness a little bit", "brightnessup x3"], ["reduce the brightness a lot", "brightnessdown x6"], ["can you increase the brightness please", "brightnessup x3"],
    ["lower the screen brightness", "brightnessdown x3"], ["screen is too bright", "brightnessdown x3"], ["kindly reduce the brightness", "brightnessdown x3"],
    ["set brightness to 50 percent", "brightnessdown x16 > brightnessup x8"], ["full brightness", "brightnessup x16"], ["max brightness", "brightnessup x16"], ["a little brighter", "brightnessup x3"],
    ["a bit dimmer please", "brightnessdown x3"], ["turn brightness up a bit", "brightnessup x3"], ["make the display brighter", "brightnessup x3"], ["decrease the brightness like a little", "brightnessdown x3"],
    ["brightness to full", "brightnessup x16"], ["set the brightness to half", "brightnessdown x16 > brightnessup x8"], ["brightness at 80 percent", "brightnessdown x16 > brightnessup x13"],
  ]);
});
test('songs', () => {
  all(mac, [
    ["next song", "nexttrack"], ["play the next song", "nexttrack"], ["skip this song", "nexttrack"], ["next track", "nexttrack"], ["previous song", "prevtrack"], ["go back to the previous song", "prevtrack"],
    ["play the previous track", "prevtrack"], ["pause the music", "playpause"], ["stop the music", "playpause"], ["play music", "playpause"], ["play some music", "playpause"], ["resume the music", "playpause"],
    ["pause the song", "playpause"], ["can you skip this song", "nexttrack"], ["next song please", "nexttrack"], ["could you play the next song", "nexttrack"], ["change the song", "nexttrack"], ["skip this track", "nexttrack"],
    ["kindly pause the music", "playpause"], ["do one thing, play the next song", "nexttrack"], ["just pause the music for me", "playpause"], ["stop the song", "playpause"], ["pause music", "playpause"],
    ["play the music", "playpause"], ["continue the music", "playpause"], ["skip to the next song", "nexttrack"], ["go to next song", "nexttrack"],
  ]);
});
test('screenshots, the lock and the keys for copying', () => {
  all(mac, [
    ["take a screenshot", "cmd+shift+3"], ["screenshot", "cmd+shift+3"], ["can you take a screenshot", "cmd+shift+3"], ["take a screen shot", "cmd+shift+3"], ["take a screenshot please", "cmd+shift+3"],
    ["capture the screen", "cmd+shift+3"], ["grab a screenshot for me", "cmd+shift+3"], ["take a screenshot of the screen", "cmd+shift+3"], ["take a screenshot of this", "cmd+shift+3"], ["lock the screen", "ctrl+cmd+q"],
    ["lock my mac", "ctrl+cmd+q"], ["lock my computer please", "ctrl+cmd+q"], ["can you lock the screen", "ctrl+cmd+q"], ["undo", "cmd+z"], ["undo that", "cmd+z"], ["redo", "cmd+shift+z"], ["copy", "cmd+c"], ["copy this", "cmd+c"],
    ["copy that", "cmd+c"], ["paste", "cmd+v"], ["paste it here", "cmd+v"], ["select all", "cmd+a"], ["select everything", "cmd+a"], ["save", "cmd+s"], ["save this", "cmd+s"], ["save the file", "cmd+s"], ["print this", "cmd+p"],
    ["print this page", "cmd+p"], ["print the page please", "cmd+p"], ["just undo that", "cmd+z"], ["kindly take a screenshot", "cmd+shift+3"], ["do one thing, lock the screen", "ctrl+cmd+q"],
    ["could you undo that for me", "cmd+z"], ["take screenshot", "cmd+shift+3"], ["record the screen", "cmd+shift+5"], ["start screen recording", "cmd+shift+5"], ["open emoji", "ctrl+cmd+space"], ["show emojis", "ctrl+cmd+space"],
  ]);
});
test('the time and the date, here and in other cities', () => {
  all(mac, [
    ["what's the time in Hyderabad right now?", "say It’s T in Hyderabad, D."], ["Ask you what's the time in Hyderabad right now?", "say It’s T in Hyderabad, D."],
    ["Asku, what's the time in Hyderabad", "say It’s T in Hyderabad, D."], ["hey Asku what time is it in London", "say It’s T in London, D."], ["what time is it in Tokyo", "say It’s T in Tokyo, D."],
    ["what is the time in New York", "say It’s T in New York, D."], ["tell me the time in Dubai", "say It’s T in Dubai, D."], ["do you know the time in Sydney", "say It’s T in Sydney, D."],
    ["do you know what time it is in London", "say It’s T in London, D."], ["can you tell me the time in Hyderabad", "say It’s T in Hyderabad, D."],
    ["could you tell me what time it is in Mumbai please", "say It’s T in Mumbai, D."], ["time in Hyderabad", "say It’s T in Hyderabad, D."], ["Hyderabad time", "say It’s T in Hyderabad, D."],
    ["what's the time in Hyderabad please", "say It’s T in Hyderabad, D."], ["what's the current time in Hyderabad", "say It’s T in Hyderabad, D."], ["what time is it right now in Hyderabad", "say It’s T in Hyderabad, D."],
    ["what's the time now in India", "say It’s T in India, D."], ["what is the time in India right now", "say It’s T in India, D."], ["whats the time in hyderabad now", "say It’s T in Hyderabad, D."],
    ["tell me what's the time in Chicago", "say It’s T in Chicago, D."], ["I want to know the time in Paris", "say It’s T in Paris, D."], ["what time is it in LA", "say It’s T in LA, D."],
    ["current time in Singapore", "say It’s T in Singapore, D."], ["time in new york now", "say It’s T in New York, D."], ["what's the time there in London", "say It’s T in London, D."],
    ["what time is it over in London", "say It’s T in London, D."], ["what would be the time in Hyderabad now", "say It’s T in Hyderabad, D."], ["what time it is in Hyderabad", "say It’s T in Hyderabad, D."],
    ["what is the time now in Hyderabad", "say It’s T in Hyderabad, D."], ["time right now in Hyderabad", "say It’s T in Hyderabad, D."], ["what's the time", "say It’s T."], ["what time is it", "say It’s T."],
    ["what is the time now", "say It’s T."], ["tell me the time", "say It’s T."], ["do you know what time it is", "say It’s T."], ["can you tell me the time", "say It’s T."], ["Asku what's the time", "say It’s T."],
    ["what's the time right now please", "say It’s T."], ["what time is it now", "say It’s T."], ["time please", "say It’s T."], ["what's the date", "say It’s Thursday, December 24, 2026."],
    ["what's the date today", "say It’s Thursday, December 24, 2026."], ["what is today's date", "say It’s Thursday, December 24, 2026."], ["what day is it", "say It’s Thursday, December 24, 2026."],
    ["what day is it today", "say It’s Thursday, December 24, 2026."], ["what's today", "say It’s Thursday, December 24, 2026."], ["tell me the date", "say It’s Thursday, December 24, 2026."],
    ["tell me today's date", "say It’s Thursday, December 24, 2026."], ["do you know what day it is", "say It’s Thursday, December 24, 2026."], ["can you tell me today's date please", "say It’s Thursday, December 24, 2026."],
    ["Asku, what's the date today", "say It’s Thursday, December 24, 2026."], ["hey Asku what day is it", "say It’s Thursday, December 24, 2026."], ["what date is it today", "say It’s Thursday, December 24, 2026."],
    ["which day is today", "say It’s Thursday, December 24, 2026."], ["today's date please", "say It’s Thursday, December 24, 2026."], ["what's the day today", "say It’s Thursday, December 24, 2026."],
    ["what is the date tomorrow", "say That is Friday, December 25, 2026."], ["what day is tomorrow", "say That is Friday, December 25, 2026."], ["what's the date tomorrow", "say That is Friday, December 25, 2026."],
    ["what day is it tomorrow", "say That is Friday, December 25, 2026."], ["how many days until christmas", "say 1 day until Friday, December 25, 2026."],
    ["how many days till new year", "say 8 days until Friday, January 1, 2027."], ["how many days are left until christmas", "say 1 day until Friday, December 25, 2026."],
    ["how many days to march 5", "say 71 days until Friday, March 5, 2027."], ["tell me how many days until christmas", "say 1 day until Friday, December 25, 2026."],
    ["do you know how many days until christmas", "say 1 day until Friday, December 25, 2026."], ["what day is christmas", "say December 25, 2026 is a Friday."], ["which day is march 5", "say March 5, 2027 is a Friday."],
    ["what day of the week is january 1", "say January 1, 2027 is a Friday."], ["is 2028 a leap year", "say Yes, 2028 is a leap year."], ["how many days in february", "say 28 days, and 29 in a leap year."],
    ["how many days are there in march", "say 31 days."],
  ]);
});
test('sums, percentages and splitting', () => {
  all(mac, [
    ["48 times 17", "say 48 times 17 = 816"], ["what is 48 times 17", "say 48 times 17 = 816"], ["whats 12 plus 30", "say 12 plus 30 = 42"], ["what's 15% of 200", "say 15% of 200 = 30"],
    ["calculate 15 percent of 200", "say 15 percent of 200 = 30"], ["what is 15 percent of 200", "say 15 percent of 200 = 30"], ["how much is 20 percent of 450", "say 20 percent of 450 = 90"],
    ["can you calculate 48 times 17", "say 48 times 17 = 816"], ["please tell me what is 48 times 17", "say 48 times 17 = 816"], ["tell me 48 times 17", "say 48 times 17 = 816"],
    ["do you know what 48 times 17 is", "say 48 times 17 = 816"], ["what is 100 divided by 4", "say 100 divided by 4 = 25"], ["100 divided by 4 please", "say 100 divided by 4 = 25"],
    ["Asku, what is 9 times 9", "say 9 times 9 = 81"], ["hey Asku what's 12 times 12", "say 12 times 12 = 144"], ["what is twelve times twelve", "say twelve times twelve = 144"],
    ["twenty five plus thirty", "say twenty five plus thirty = 55"], ["what is the square root of 144", "say 12"], ["square root of 144", "say 12"], ["what is 5 squared", "say 25"], ["half of 250", "say 125"],
    ["what is half of 250", "say 125"], ["split 1200 between 4 people", "say 300 each, for 4 people."], ["split the bill of 1200 among 4", "say 300 each, for 4 people."],
    ["can you split 85 dollars between 3 people", "say 28.33 each, for 3 people."], ["split 1200 by 4 friends", "say 300 each, for 4 people."], ["divide 1200 among 5 people", "say 240 each, for 5 people."],
    ["18% gst on 4500", "say 18% of 4,500 is 810. Together that is 5,310."], ["15 percent tip on 64", "say 15% of 64 is 9.60. Together that is 73.60."], ["20% off 80", "say 20% of 80 is 16. You pay 64."],
    ["what is 20% off 80", "say 20% of 80 is 16. You pay 64."], ["how much should I tip on 64", "say On 64: 15% is 9.60, 18% is 11.52 and 20% is 12.80."], ["what percent is 30 of 120", "say 25%"],
    ["what percentage of 200 is 50", "say 25%"], ["45 out of 60 in percentage", "say 75%"], ["open calculator and work out 48 times 17", "Calculator > esc > \"48*17\" > say 48 times 17 = 816"],
    ["use the calculator to work out 12 times 9", "Calculator > esc > \"12*9\" > say 12 times 9 = 108"], ["what is 48 into 17", "say 48 into 17 = 816"], ["48 x 17", "say 48 x 17 = 816"],
    ["48 multiplied by 17", "say 48 multiplied by 17 = 816"], ["add 45 and 55", "say 100"], ["subtract 20 from 100", "say 80"], ["multiply 12 by 12", "say 144"], ["divide 144 by 12", "say 12"],
    ["what is 2 plus 2", "say 2 plus 2 = 4"], ["2+2", "say 2+2 = 4"], ["what's 1000 minus 250", "say 1000 minus 250 = 750"], ["could you work out 48 times 17 for me", "say 48 times 17 = 816"],
    ["what do you get if you multiply 12 by 12", "say 144"], ["how much is 48 times 17", "say 48 times 17 = 816"], ["1200 divided by 4", "say 1200 divided by 4 = 300"], ["what is 3.5 times 4", "say 3.5 times 4 = 14"],
    ["15% of 200", "say 15% of 200 = 30"], ["what is ten percent of 500", "say 50"], ["ten percent of five hundred", "say ten percent of five hundred = 50"], ["50 plus 50 equals", "say 50 plus 50 = 100"],
    ["what is 50 plus 50 equal to", "say 50 plus 50 = 100"],
  ]);
});
test('units, money and spelling', () => {
  all(mac, [
    ["100 dollars in rupees", "web:100%20dollars%20to%20rupees > say Exchange rates change all day, so I looked it up on the web. Today’s amount for 100 dollars in rupees is on the page."],
    ["convert 100 dollars to rupees", "web:100%20dollars%20to%20rupees > say Exchange rates change all day, so I looked it up on the web. Today’s amount for 100 dollars in rupees is on the page."],
    ["how much is 100 dollars in rupees", "web:100%20dollars%20to%20rupees > say Exchange rates change all day, so I looked it up on the web. Today’s amount for 100 dollars in rupees is on the page."],
    ["what is 5 miles in km", "say 5 miles is 8.05 kilometers."], ["convert 5 miles to kilometers", "say 5 miles is 8.05 kilometers."], ["how many km is 5 miles", "say 5 miles is 8.05 kilometers."],
    ["10 kg in pounds", "say 10 kilograms is 22.05 pounds."], ["what is 100 fahrenheit in celsius", "say 100 °F is 37.8 °C."], ["convert 72 f to c", "say 72 °F is 22.2 °C."],
    ["how many ounces in a pound", "say 1 pound is 16 ounces."], ["how many feet in a mile", "say 1 mile is 5,280 feet."], ["5 feet 10 in cm", "say 5 feet 10 inches is 177.8 centimeters."],
    ["how many cups in a liter", "say 1 liter is 4.23 US cups."], ["can you convert 5 miles to km", "say 5 miles is 8.05 kilometers."], ["please convert 10 kg to pounds", "say 10 kilograms is 22.05 pounds."],
    ["tell me 5 miles in km", "say 5 miles is 8.05 kilometers."], ["dollar rate today", "web:dollar%20rate%20today > say This rate changes all day, so I looked it up on the web. Today’s is on the page."],
    ["what is the dollar rate", "web:dollar%20rate > say This rate changes all day, so I looked it up on the web. Today’s is on the page."], ["how do you spell necessary", "say necessary: N E C E S S A R Y"],
    ["spell restaurant", "say restaurant: R E S T A U R A N T"],
  ]);
});
test('searching, the news and the weather', () => {
  all(brave, [
    ["search for lofi music", "web:lofi%20music"], ["google best laptops 2026", "web:best%20laptops%202026"], ["search google for best laptops", "web:best%20laptops"], ["search for shoes on amazon", "amazon.com/s?k=shoes"],
    ["search amazon for running shoes", "amazon.com/s?k=running%20shoes"], ["look up the weather", "web:the%20weather"], ["search youtube for cooking videos", "tube:cooking%20videos"],
    ["search for cooking videos on youtube", "tube:cooking%20videos"], ["find me pictures of cats", "google.com/search?tbm=isch&q=cats"], ["show me pictures of the taj mahal", "google.com/search?tbm=isch&q=the%20taj%20mahal"],
    ["can you search for running shoes on amazon", "amazon.com/s?k=running%20shoes"], ["could you please google the capital of france", "web:the%20capital%20of%20france"], ["just google ravi shastri", "web:ravi%20shastri"],
    ["search the web for best pizza recipe", "web:best%20pizza%20recipe"], ["look up maya angelou", "web:maya%20angelou"], ["do one thing, search for shoes on flipkart", "flipkart.com/search?q=shoes"],
    ["kindly search for lofi music on youtube", "tube:lofi%20music"], ["i want you to search for iphone 17 on amazon", "amazon.com/s?k=iphone%2017"], ["search up best laptops", "web:best%20laptops"],
    ["can you look up best laptops for me", "web:best%20laptops"], ["search for iphone on flip kart", "flipkart.com/search?q=iphone"], ["search for songs on you tube", "tube:songs"],
    ["open youtube and search lofi music", "tube:lofi%20music"], ["go to amazon and search for shoes", "amazon.com/s?k=shoes"], ["search wikipedia for india", "en.wikipedia.org/w/index.php?search=india"],
    ["look for headphones on best buy", "bestbuy.com/site/searchpage.jsp?st=headphones"], ["news", "news.google.com"], ["show me the news", "news.google.com"], ["latest news about cricket", "news.google.com/search?q=cricket"],
    ["whats the weather", "web:weather"], ["weather in hartford", "web:weather%20in%20hartford"], ["what is the weather today", "web:weather%20today"], ["how is the weather in hyderabad", "web:weather%20in%20hyderabad"],
    ["will it rain today", "web:weather%20today"], ["is it going to rain tomorrow", "web:weather%20tomorrow"], ["what's the weather like in boston", "web:weather%20in%20boston"], ["tell me the weather", "web:weather"],
    ["can you check the weather for me", "web:weather"], ["weather please", "web:weather"], ["what's the temperature outside", "web:temperature%20outside"], ["ipl score", "web:ipl%20score"],
    ["what's the bitcoin price", "web:bitcoin%20price"],
  ]);
});
test('directions and places nearby', () => {
  all(mac, [
    ["directions to the airport", "maps:dir/?api=1&destination=the%20airport"], ["get directions to boston", "maps:dir/?api=1&destination=boston"],
    ["directions from hartford to boston", "maps:dir/?api=1&origin=hartford&destination=boston"], ["navigate to walmart", "maps:dir/?api=1&destination=walmart"],
    ["take me to the nearest hospital", "maps:dir/?api=1&destination=nearest%20hospital"], ["nearest gas station", "maps:search/gas%20station"], ["coffee near me", "maps:search/coffee"],
    ["find coffee shops near me", "maps:search/coffee%20shops"], ["restaurants near me", "maps:search/restaurants"], ["best pizza near me", "maps:search/pizza"], ["where is the nearest atm", "maps:search/atm"],
    ["how far is boston from hartford", "maps:dir/?api=1&origin=hartford&destination=boston"], ["how long does it take to drive to boston", "maps:dir/?api=1&destination=boston&travelmode=driving"],
    ["show me the way to the airport", "maps:dir/?api=1&destination=the%20airport"], ["can you get me directions to boston", "maps:dir/?api=1&destination=boston"],
    ["please show directions to the airport", "maps:dir/?api=1&destination=the%20airport"], ["find a pharmacy near me", "maps:search/pharmacy"], ["any good restaurants near me", "maps:search/restaurants"],
    ["petrol pump near me", "maps:search/petrol%20pump"], ["indian restaurants near me open now", "maps:search/indian%20restaurants%20open%20now"], ["could you find me a pharmacy near me", "maps:search/pharmacy"],
    ["route to new york", "maps:dir/?api=1&destination=new%20york"], ["give me directions from hartford to new york", "maps:dir/?api=1&origin=hartford&destination=new%20york"],
    ["directions to boston please", "maps:dir/?api=1&destination=boston"], ["find the nearest atm", "maps:search/atm"], ["show me the nearest petrol station", "maps:search/petrol%20station"],
    ["what is the nearest hospital", "maps:search/hospital"], ["gas stations around here", "maps:search/gas%20stations"],
  ]);
});
test('pages of the settings', () => {
  all(mac, [
    ["open bluetooth settings", "settings:bluetooth"], ["open wifi settings", "settings:wifi"], ["open wi-fi settings", "settings:wifi"], ["open wi fi settings", "settings:wifi"],
    ["open the bluetooth settings", "settings:bluetooth"], ["go to display settings", "settings:display"], ["open sound settings", "settings:sound"], ["open settings", "System Settings"],
    ["open system settings", "System Settings"], ["show me the battery settings", "settings:battery"], ["can you open bluetooth settings", "settings:bluetooth"], ["please open the wifi settings for me", "settings:wifi"],
    ["open keyboard settings", "settings:keyboard"], ["open notification settings", "settings:notifications"], ["open notifications settings", "settings:notifications"], ["open the settings for bluetooth", "settings:bluetooth"],
    ["open blue tooth settings", "settings:bluetooth"], ["take me to wallpaper settings", "settings:wallpaper"], ["change the wallpaper", "settings:wallpaper"], ["change my wallpaper", "settings:wallpaper"],
    ["check for updates", "settings:updates"], ["check for software updates", "settings:updates"], ["open privacy settings", "settings:privacy"], ["open mouse settings", "settings:mouse"],
    ["open trackpad settings", "settings:trackpad"], ["could you open the display settings please", "settings:display"], ["kindly open bluetooth settings", "settings:bluetooth"],
    ["do one thing, open wifi settings", "settings:wifi"], ["open network settings", "settings:network"], ["open the sound settings page", "settings:sound"], ["open bluetooth", "settings:bluetooth"], ["open wifi", "settings:wifi"],
    ["open the bluetooth page", "settings:bluetooth"], ["go to bluetooth", "settings:bluetooth"], ["open bluetooth setting", "settings:bluetooth"], ["open settings and go to bluetooth", "settings:bluetooth"],
    ["open bluetooth in settings", "settings:bluetooth"], ["open the settings of display", "settings:display"], ["open dark mode settings", "settings:appearance"], ["open storage settings", "settings:storage"],
    ["open accessibility settings", "settings:accessibility"], ["open settings for wifi", "settings:wifi"], ["open asku settings", "settings"], ["show settings", "System Settings"],
  ]);
});
test('the words around a request', () => {
  all(mac, [
    ["do one thing, open whatsapp", "WhatsApp"], ["please do one thing, open gmail", "mail.google.com"], ["do one thing open youtube and search for lofi music", "tube:lofi%20music"], ["kindly open the calculator", "Calculator"],
    ["kindly close safari only", "quit Safari"], ["open notes itself", "Notes"], ["open safari na", "Safari"], ["arre open youtube yaar", "youtube.com"], ["just open spotify only", "Spotify"],
    ["can you please open gmail once", "mail.google.com"], ["open youtube right now itself", "youtube.com"], ["do me a favour and open notes", "Notes"], ["do me a favor and close spotify", "quit Spotify"],
    ["one thing, mute the sound", "mute"], ["listen, open safari", "Safari"], ["ok so open youtube", "youtube.com"], ["um can you like open youtube", "youtube.com"], ["hmm open gmail please", "mail.google.com"],
    ["actually open notes", "Notes"], ["basically open safari", "Safari"], ["so can you open the calculator for me now", "Calculator"], ["would you kindly open whatsapp", "WhatsApp"],
    ["could you just quickly open spotify for me please", "Spotify"], ["i am asking you to open safari", "Safari"], ["i told you to open youtube", "youtube.com"], ["i said open youtube", "youtube.com"],
    ["please open youtube please", "youtube.com"], ["open youtube please asku", "youtube.com"], ["hey asku can you open youtube for me", "youtube.com"], ["asku please open gmail", "mail.google.com"],
    ["what is 48 times 17 only", "say 48 times 17 = 816"], ["tell me the time once", "say It’s T."], ["kindly tell me the time in Hyderabad", "say It’s T in Hyderabad, D."],
    ["do one thing, tell me the time in London", "say It’s T in London, D."], ["just tell me the date", "say It’s Thursday, December 24, 2026."], ["please tell me what time it is", "say It’s T."],
    ["do one thing, take a screenshot", "cmd+shift+3"], ["kindly lock the screen", "ctrl+cmd+q"], ["do one thing, increase the volume a little bit", "volumeup x2"], ["kindly reduce the brightness a little", "brightnessdown x3"],
    ["do one thing, scroll down a little", "scroll 5"], ["kindly go back", "cmd+["], ["do one thing, refresh the page", "cmd+r"], ["kindly search for running shoes on amazon", "amazon.com/s?k=running%20shoes"],
    ["do one thing, google the weather in hyderabad", "web:the%20weather%20in%20hyderabad"],
  ]);
});
test('names as a recognizer writes them', () => {
  all(mac, [
    ["open you tube", "youtube.com"], ["open whats app", "WhatsApp"], ["open chat gpt", "ChatGPT"], ["open g mail", "mail.google.com"], ["open face book", "facebook.com"], ["open insta gram", "instagram.com"],
    ["open linked in", "linkedin.com"], ["open net flix", "netflix.com"], ["open flip kart", "flipkart.com"], ["search you tube for lofi music", "tube:lofi%20music"],
    ["search for shoes on flip kart", "flipkart.com/search?q=shoes"], ["open blue tooth settings", "settings:bluetooth"], ["open wi fi settings", "settings:wifi"], ["open wi-fi settings", "settings:wifi"],
    ["take a screen shot", "cmd+shift+3"], ["make it full-screen", "window full"], ["go full-screen", "window full"], ["open vs coat", "Visual Studio Code"], ["open photo shop", "Photoshop"], ["open spotifi", "Spotify"],
    ["open crome", "Google Chrome"], ["open brav", "Brave Browser"], ["opan safari", "Safari"], ["scrol down", "scroll 12"], ["open the calender", "Calendar"], ["open calculater", "Calculator"],
  ]);
});
test('the calculator', () => {
  all(mac, [
    ["open calculator and work out 48 times 17", "Calculator > esc > \"48*17\" > say 48 times 17 = 816"], ["use the calculator to work out 12 times 9", "Calculator > esc > \"12*9\" > say 12 times 9 = 108"],
    ["open the calculator and calculate 100 divided by 4", "Calculator > esc > \"100/4\" > say 100 divided by 4 = 25"], ["open calculator and do 15 percent of 200", "Calculator > esc > \"15/100*200\" > say 15 percent of 200 = 30"],
    ["can you open the calculator and work out 48 times 17", "Calculator > esc > \"48*17\" > say 48 times 17 = 816"], ["open calculator and type 12 plus 30", "Calculator > esc > \"12+30\" > say 12 plus 30 = 42"],
    ["with the calculator find 9 times 9", "Calculator > esc > \"9*9\" > say 9 times 9 = 81"], ["open calculator and tell me what is 5 plus 5", "Calculator > esc > \"5+5\" > say 5 plus 5 = 10"],
    ["kindly open calculator and calculate 25 times 4", "Calculator > esc > \"25*4\" > say 25 times 4 = 100"], ["do one thing, open calculator and work out 48 times 17", "Calculator > esc > \"48*17\" > say 48 times 17 = 816"],
    ["open calculator, 48 times 17", "Calculator > esc > \"48*17\" > say 48 times 17 = 816"], ["open the calculator app and compute 81 divided by 9", "Calculator > esc > \"81/9\" > say 81 divided by 9 = 9"],
    ["open calculator and solve 12 minus 7", "Calculator > esc > \"12-7\" > say 12 minus 7 = 5"], ["use calculator for 3 times 3", "Calculator > esc > \"3*3\" > say 3 times 3 = 9"],
  ]);
});
test('windows and apps by name', () => {
  all(mac, [
    ["minimize the window", "window minimize"], ["can you minimize this", "window minimize"], ["please minimise this window", "window minimize"], ["hide this window", "window minimize"], ["maximize the window", "window maximize"],
    ["make this window bigger", "window maximize"], ["make it full screen", "window full"], ["full screen please", "window full"], ["exit full screen", "window leave"], ["move this window to the left", "window left"],
    ["move the window to the right half", "window right"], ["snap it to the left", "window left"], ["put chrome on the left and safari on the right", "window left Google Chrome > window right Safari"],
    ["put safari on the left", "window left Safari"], ["move safari to the right side", "window right Safari"], ["minimize safari", "window minimize Safari"], ["maximize chrome", "window maximize Google Chrome"],
    ["make chrome full screen", "window full Google Chrome"], ["center this window", "window center"], ["kindly minimize this window", "window minimize"], ["do one thing, maximize the window", "window maximize"],
    ["just minimize it", "window minimize"], ["minimize it only", "window minimize"], ["could you put this window on the right half for me", "window right"], ["bring safari to the front", "Safari"],
    ["bring notes forward", "Notes"], ["switch to notes", "Notes"], ["go to chrome", "Google Chrome"], ["show me notes", "Notes"], ["take me to safari", "Safari"], ["get safari in front", "Safari"],
  ]);
});
test('the same on Windows', () => {
  all(win, [
    ["open youtube", "youtube.com"], ["open settings", "System Settings"], ["open bluetooth settings", "settings:bluetooth"], ["open wifi settings", "settings:wifi"], ["open bluetooth", "settings:bluetooth"],
    ["take a screenshot", "win+printscreen"], ["lock my pc", "lock"], ["show desktop", "win+d"], ["minimize everything", "win+d"], ["switch windows", "alt+tab"], ["new tab", "ctrl+t"], ["close tab", "ctrl+w"],
    ["volume up", "volumeup x2"], ["mute", "mute"], ["open file explorer", "folder documents"], ["open my documents", "folder documents"], ["refresh the page", "ctrl+r"], ["go back", "alt+left"], ["zoom in", "ctrl+="],
    ["select all", "ctrl+a"], ["copy that", "ctrl+c"], ["paste it", "ctrl+v"], ["undo", "ctrl+z"],
  ]);
});
test('forward and back, said in more ways', () => {
  all(tube, [
    ["Can you forward a little bit", "l"], ["can you forward it a bit more", "l"], ["forward some more", "l"], ["forward more", "l"], ["a little forward", "l"], ["a bit back", "j"], ["little bit back", "j"],
    ["go back a few seconds", "j"], ["rewind a few seconds", "j"], ["can you rewind it a little", "j"], ["take it back a little bit", "j"], ["take it back a few seconds", "j"], ["move ahead a little", "l"],
    ["skip a little bit", "l"], ["skip forward a little", "l"], ["skip back 10 seconds", "j"], ["skip back a bit", "j"], ["jump back ten seconds", "j"], ["go forward ten seconds please", "l"],
    ["forward the video by like 30 seconds", "l x3"], ["forward by about 20 seconds", "l x2"], ["rewind by around 30 seconds", "j x3"], ["forward it by 1 minute", "l x6"], ["go ahead by 30 seconds", "l x3"],
    ["go 10 seconds back", "j"], ["go 30 seconds forward", "l x3"], ["go 10 seconds ahead", "l"], ["can you go 10 seconds back please", "j"], ["move 20 seconds back", "j x2"], ["wind it back 10 seconds", "j"],
    ["rewind like 10 seconds or so", "j"], ["forward 10 seconds or so", "l"], ["forward ten more seconds", "l"], ["go back ten more seconds", "j"], ["forward another 10 seconds", "l"], ["again forward 10 seconds", "l"],
    ["forward 10 seconds again", "l"], ["rewind again", "j"], ["once more forward 10 seconds", "l"], ["10 seconds ahead", "l"], ["ten seconds forward please", "l"], ["thirty seconds back", "j x3"], ["forward 20", "l x2"],
    ["forward the song 10 seconds", "l"], ["rewind the song a bit", "j"], ["forward this by 10 seconds", "l"], ["just go back a little bit in the video", "j"], ["go back a little in the video", "j"],
    ["move the video forward by 10 seconds", "l"], ["move the video back 10 seconds", "j"], ["can you move the video a little forward", "l"], ["could you take the video back by 10 seconds", "j"],
  ]);
});
test('more questions with one answer', () => {
  all(mac, [
    ["what's the time in hyderabad india", "say It’s T in Hyderabad, D."], ["what's the time in India", "say It’s T in India, D."], ["time in the UK", "say It’s T in the UK, D."],
    ["what time is it in the UK right now", "say It’s T in the UK, D."], ["what's the time in california", "say It’s T in California, D."], ["time in new york city", "say It’s T in New York City, D."],
    ["what's the time in bangalore now", "say It’s T in Bangalore, D."], ["time at london", "say It’s T in London, D."], ["london time now", "say It’s T in London, D."], ["what is the india time now", "say It’s T in India, D."],
    ["what's the time in IST", "say It’s T in IST, D."], ["what time is it in eastern time", "say It’s T in Eastern time, D."], ["what time in london", "say It’s T in London, D."],
    ["whats time in london", "say It’s T in London, D."], ["time in london?", "say It’s T in London, D."], ["current time in hyderabad please", "say It’s T in Hyderabad, D."],
    ["right now what is the time in hyderabad", "say It’s T in Hyderabad, D."], ["what's the time right now in hyderabad asku", "say It’s T in Hyderabad, D."], ["so what's the time in hyderabad", "say It’s T in Hyderabad, D."],
    ["and what's the time in london", "say It’s T in London, D."], ["ok what time is it in tokyo", "say It’s T in Tokyo, D."], ["what's the date in india", "say It’s DATE in India."],
    ["what day is it in india", "say It’s DATE in India."], ["what is today", "say It’s Thursday, December 24, 2026."], ["today is what day", "say It’s Thursday, December 24, 2026."],
    ["which date is today", "say It’s Thursday, December 24, 2026."], ["what's today's day", "say It’s Thursday, December 24, 2026."], ["day today", "say It’s Thursday, December 24, 2026."],
    ["date today", "say It’s Thursday, December 24, 2026."], ["today's date", "say It’s Thursday, December 24, 2026."], ["what is the date and time", "say It’s T on Thursday, December 24, 2026."],
    ["what is the time and date", "say It’s T on Thursday, December 24, 2026."], ["what's the day and date today", "say It’s Thursday, December 24, 2026."], ["what month is it", "say It’s December 2026."],
    ["what year is it", "say It’s 2026."], ["which month is this", "say It’s December 2026."], ["what is 15 percent of 200 please", "say 15 percent of 200 = 30"], ["what's 20 percent of 80", "say 20 percent of 80 = 16"],
    ["how much is 15% of 200", "say 15% of 200 = 30"], ["15 percent of 200 is how much", "say 15 percent of 200 = 30"], ["what will be 18 percent of 4500", "say 18 percent of 4500 = 810"],
    ["how much is 18% gst on 4500", "say 18% of 4,500 is 810. Together that is 5,310."], ["what is 4500 plus 18 percent", "say 5,310"], ["4500 plus 18% gst", "say 5,310"], ["48 times 17 is", "say 48 times 17 = 816"],
    ["48 times 17 equals what", "say 48 times 17 = 816"], ["what is 48 multiplied by 17", "say 48 multiplied by 17 = 816"], ["multiply 48 and 17", "say 816"], ["48 into 17 please", "say 48 into 17 = 816"],
    ["how much is 100 minus 37", "say 100 minus 37 = 63"], ["what's 9 squared", "say 81"], ["what is the cube root of 27", "say 3"], ["5 plus 5 plus 5", "say 5 plus 5 plus 5 = 15"],
    ["what's 1000 divided by 8", "say 1000 divided by 8 = 125"], ["divide 1000 by 8", "say 125"], ["can you add 45 and 55", "say 100"], ["sum of 45 and 55", "say 100"], ["what is the sum of 45 and 55", "say 100"],
    ["difference between 100 and 37", "say 63"], ["product of 12 and 12", "say 144"], ["average of 10 and 20", "say 15"], ["split 3000 between 3 people", "say 1,000 each, for 3 people."],
    ["split 3000 rupees among 3 friends equally", "say 1,000 each, for 3 people."], ["divide 3000 equally among 3 people", "say 1,000 each, for 3 people."], ["split the bill of 3000 three ways", "say 1,000 each, for 3 people."],
    ["split 2400 by four people", "say 600 each, for 4 people."], ["how many days until new year's eve", "say 7 days until Thursday, December 31, 2026."], ["days until christmas", "say 1 day until Friday, December 25, 2026."],
    ["how long until christmas", "say 1 day until Friday, December 25, 2026."], ["how many weeks until march 5", "say 10 weeks and 1 day until Friday, March 5, 2027."],
    ["when is christmas", "say Friday, December 25, 2026, in 1 day."], ["what day is new year", "say January 1, 2027 is a Friday."], ["what day was january 1", "say January 1, 2027 is a Friday."],
    ["is this year a leap year", "say No, 2026 is not a leap year."], ["is 2026 a leap year", "say No, 2026 is not a leap year."],
  ]);
});
test('home, and scrolling on from there', () => {
  all(tube, [
    ["go to home", "youtube.com"], ["go home", "youtube.com"], ["go to the home page", "youtube.com"], ["go to youtube home", "youtube.com"], ["Can you go to home", "youtube.com"], ["go back to home", "youtube.com"],
    ["go back home", "youtube.com"], ["take me home", "youtube.com"], ["take me to the home page", "youtube.com"], ["go to the homepage", "youtube.com"], ["go to youtube home page", "youtube.com"],
    ["go to the home screen", "youtube.com"], ["open the home page", "youtube.com"], ["go to the main page", "youtube.com"], ["kindly go to home", "youtube.com"], ["do one thing, go to home", "youtube.com"],
    ["go to home please", "youtube.com"], ["just go home", "youtube.com"], ["go to home and scroll", "youtube.com > scroll 12"], ["go home and scroll, I'll select the video", "youtube.com > scroll 12"],
    ["go to home and scroll, I will select the video", "youtube.com > scroll 12"], ["go to home and scroll down a bit", "youtube.com > scroll 5"], ["go home then scroll", "youtube.com > scroll 12"],
    ["go to home and keep scrolling", "youtube.com > scroll 12"], ["scroll a bit more", "scroll 5"], ["keep scrolling", "scroll 12"], ["scroll a little", "scroll 5"], ["scroll some more", "scroll 12"], ["scroll more", "scroll 12"],
    ["scroll a little more", "scroll 5"], ["keep scrolling down", "scroll 12"], ["continue scrolling", "scroll 12"], ["scroll down a bit more", "scroll 5"], ["scroll further", "scroll 12"],
    ["scroll down, I'll pick one", "scroll 12"],
  ]);
});
test('home on another site', () => {
  all(amazon, [
    ["go to home", "amazon.com"], ["go home", "amazon.com"], ["go to the home page", "amazon.com"], ["go to amazon home", "amazon.com"], ["go home and scroll", "amazon.com > scroll 12"],
  ]);
});
test('home with no site known is only done when the site is named', () => {
  all(brave, [
    ["go to youtube home", "youtube.com"],
  ]);
});
test('home outside a browser', () => {
  all(mac, [
    ["go to youtube home page", "youtube.com"], ["open the home page of youtube", "youtube.com"],
  ]);
});
test('an exact time in a video', () => {
  const rows: [string, number][] = [
    ["go to 1:20", 80], ["skip to 90 seconds", 90], ["go to one minute twenty", 80], ["go to 2 minutes", 120], ["jump to the 2 minute mark", 120], ["can you go to 1:30", 90], ["please skip to 3 minutes", 180],
    ["go to minute 5", 300], ["take me to 1 minute 30 seconds", 90], ["go to a minute and a half", 90], ["go to 45 seconds", 45], ["move to 2:15", 135], ["play from 1:00", 60], ["start at 30 seconds", 30],
    ["go to two and a half minutes", 150], ["jump to 10 minutes in", 600], ["go to the 5 minute mark", 300], ["go to 1 min 20 sec", 80], ["go to 0:45", 45], ["skip to 1 hour 5 minutes", 3900], ["go to 90 secs", 90],
    ["could you jump to 4:05 please", 245], ["go to five minutes", 300], ["go to 30 seconds of the video", 30], ["kindly go to 2 minutes", 120], ["go to exactly 1:05", 65], ["go to half an hour", 1800], ["go to half a minute", 30],
    ["skip to one and a half minutes", 90],
  ];
  for (const [t, want] of rows) assert.equal(at(t), want, t);
});
const device = (t: string) => { const r = deviceAsk(t); return r === null ? null : r.do === 'switch' ? `${r.what} ${r.on ? 'on' : 'off'}` : `${r.do} ${r.name}`.trim(); };
test('earphones, Wi-Fi and Bluetooth', () => {
  const rows: [string, string][] = [
    ["Can you connect my earphones let the audio from my earphones", "connect earphones"], ["Can you open Bluetooth and connect", "connect"],
    ["Can you open Bluetooth settings and connect to Venkat size magic mouse", "connect venkat size magic mouse"], ["connect my earphones", "connect earphones"], ["connect my airpods", "connect airpods"],
    ["connect to my airpods", "connect airpods"], ["connect my headphones please", "connect headphones"], ["can you connect my air pods", "connect airpods"], ["could you please connect my earbuds", "connect earbuds"],
    ["connect the airpods", "connect airpods"], ["pair my headphones", "connect headphones"], ["connect to my bluetooth speaker", "connect speaker"], ["connect my magic mouse", "connect magic mouse"],
    ["connect to the magic keyboard", "connect magic keyboard"], ["disconnect my airpods", "disconnect airpods"], ["disconnect the earphones", "disconnect earphones"], ["disconnect my headphones please", "disconnect headphones"],
    ["turn on bluetooth", "bluetooth on"], ["turn off bluetooth", "bluetooth off"], ["turn bluetooth on", "bluetooth on"], ["switch off the wifi", "wifi off"], ["turn off wi-fi", "wifi off"], ["turn on wi fi", "wifi on"],
    ["turn the wifi off", "wifi off"], ["enable bluetooth", "bluetooth on"], ["disable wifi", "wifi off"], ["turn on blue tooth", "bluetooth on"], ["can you turn on bluetooth", "bluetooth on"],
    ["please turn off the wifi", "wifi off"], ["turn on the bluetooth please", "bluetooth on"], ["switch on bluetooth", "bluetooth on"], ["switch bluetooth off", "bluetooth off"], ["turn wifi on now", "wifi on"],
    ["just turn on bluetooth", "bluetooth on"], ["kindly turn off the wifi", "wifi off"], ["do one thing, turn on bluetooth", "bluetooth on"], ["i want you to turn on wifi", "wifi on"],
    ["hey asku turn off bluetooth", "bluetooth off"], ["asku, connect my airpods", "connect airpods"], ["turn bluetooth off for me", "bluetooth off"], ["turn off my bluetooth", "bluetooth off"],
    ["put on bluetooth", "bluetooth on"], ["bluetooth on", "bluetooth on"], ["bluetooth off", "bluetooth off"], ["wifi off", "wifi off"], ["wifi on", "wifi on"], ["turn on the wi-fi for me please", "wifi on"],
    ["connect to the home wifi", "network home"], ["connect to wifi called Maya Home", "network maya home"], ["join the Cafe network", "network cafe"], ["switch wifi to Office", "network office"],
    ["connect to Office wifi", "network office"], ["play the sound through the speakers", "output speakers"], ["play sound through my airpods", "output airpods"], ["switch the audio to my headphones", "output headphones"],
    ["send the audio to the speakers", "output speakers"], ["change the sound output to my airpods", "output airpods"], ["use my airpods", "connect airpods"], ["switch to my airpods", "output airpods"],
    ["play audio from my earphones", "output earphones"], ["let the audio come from my earphones", "output earphones"], ["connect my earphones and play the audio through them", "connect earphones"],
    ["open bluetooth and connect my airpods", "connect airpods"], ["open bluetooth settings and connect my headphones", "connect headphones"], ["open bluetooth and connect to my mouse", "connect mouse"],
    ["go to bluetooth and connect my airpods", "connect airpods"], ["open the bluetooth settings and pair my keyboard", "connect keyboard"], ["open bluetooth settings, connect to the speaker", "connect speaker"],
    ["connect my airpods via bluetooth", "connect airpods"], ["connect airpods", "connect airpods"], ["connect earphones", "connect earphones"], ["connect headphones", "connect headphones"],
    ["connect the speaker", "connect speaker"], ["reconnect my airpods", "connect airpods"], ["connect my buds", "connect buds"], ["connect my ear buds", "connect earbuds"], ["connect my head phones", "connect headphones"],
    ["connect my earphones to the mac", "connect earphones"], ["connect my airpods to this laptop", "connect airpods"], ["connect bluetooth earphones", "connect earphones"],
    ["connect my bluetooth headphones", "connect headphones"], ["connect to bluetooth", "connect"], ["connect the bluetooth", "connect"], ["connect bluetooth", "connect"], ["turn off the internet", "wifi off"],
    ["disconnect from wifi", "wifi off"], ["disconnect wifi", "wifi off"], ["disconnect the wifi", "wifi off"], ["disconnect from the wifi", "wifi off"], ["can you disconnect my earphones", "disconnect earphones"],
    ["turn off my airpods", "disconnect airpods"], ["output to speakers", "output speakers"], ["switch audio output to mac speakers", "output mac speakers"], ["use the laptop speakers", "output laptop speakers"],
    ["play through laptop speakers", "output laptop speakers"], ["change audio to speakers", "output speakers"], ["set the output to my airpods", "output airpods"], ["I want the sound from my earphones", "output earphones"],
    ["audio from earphones", "output earphones"], ["switch to speakers", "output speakers"], ["switch to the speakers", "output speakers"], ["can you switch to my headphones", "output headphones"],
    ["connect my earphones please", "connect earphones"], ["can you connect to my earphones", "connect earphones"], ["connect earphones to laptop", "connect earphones"], ["connect the earphones to my mac", "connect earphones"],
    ["connect my bluetooth earphones", "connect earphones"], ["connect to my bluetooth headphones", "connect headphones"], ["hook up my airpods", "connect airpods"], ["pair with my airpods", "connect airpods"],
    ["pair my airpods with this mac", "connect airpods"], ["link my airpods", "connect airpods"], ["connect airpods pro", "connect airpods pro"], ["connect my airpods pro", "connect airpods pro"],
    ["connect my sony headphones", "connect sony headphones"], ["connect the jbl speaker", "connect jbl speaker"], ["connect to jbl", "connect jbl"], ["connect my beats", "connect beats"],
    ["connect to the speaker", "connect speaker"], ["connect my mouse", "connect mouse"], ["connect my keyboard", "connect keyboard"], ["connect my magic trackpad", "connect magic trackpad"], ["connect the mouse", "connect mouse"],
    ["connect bluetooth mouse", "connect mouse"], ["connect the bluetooth keyboard", "connect keyboard"], ["connect my controller", "connect controller"], ["connect my ps5 controller", "connect ps5 controller"],
    ["disconnect the mouse", "disconnect mouse"], ["disconnect my keyboard", "disconnect keyboard"], ["disconnect bluetooth", "bluetooth off"], ["disconnect all bluetooth devices", "bluetooth off"],
    ["turn the bluetooth off", "bluetooth off"], ["turn off the bluetooth", "bluetooth off"], ["bluetooth off please", "bluetooth off"], ["switch off bluetooth now", "bluetooth off"],
    ["open bluetooth settings and connect", "connect"], ["open bluetooth and connect to the first device", "connect first"], ["open bluetooth and connect my earphones please", "connect earphones"],
    ["open the bluetooth and connect earphones", "connect earphones"], ["go to bluetooth settings and connect my airpods", "connect airpods"], ["open bluetooth and pair my headphones", "connect headphones"],
    ["let the audio come through my earphones", "output earphones"], ["make the sound come from the speakers", "output speakers"], ["get the sound on my earphones", "output earphones"], ["audio to earphones", "output earphones"],
    ["move the audio to my airpods", "output airpods"], ["route audio to airpods", "output airpods"], ["change output to speakers", "output speakers"], ["change the audio output to speakers", "output speakers"],
    ["set speakers as output", "output speakers"], ["set my airpods as the output", "output airpods"], ["make my airpods the output", "output airpods"], ["use speakers", "output speakers"], ["use the speakers", "output speakers"],
    ["use my earphones for audio", "connect earphones"], ["use airpods for sound", "connect airpods"], ["play it on the speakers", "output speakers"], ["play this on my airpods", "output airpods"],
    ["switch sound to laptop speakers", "output laptop speakers"], ["switch to laptop speakers", "output laptop speakers"], ["switch to mac speakers", "output mac speakers"], ["switch back to the speakers", "output speakers"],
    ["turn on wifi please", "wifi on"], ["turn the wi-fi on", "wifi on"], ["switch on the wifi", "wifi on"], ["wifi on please", "wifi on"], ["turn on my wifi", "wifi on"], ["can you switch on wi fi", "wifi on"],
    ["enable wi-fi", "wifi on"], ["enable the wifi", "wifi on"], ["turn off wifi for me", "wifi off"], ["stop wifi", "wifi off"], ["start bluetooth", "bluetooth on"],
  ];
  for (const [t, want] of rows) assert.equal(device(t), want, t);
});
test('clearing notifications', () => {
  for (const t of [
    "clear all my notifications", "dismiss the notifications", "clear notifications", "can you clear my notifications", "please clear all notifications", "clear the notifications for me", "remove all notifications",
    "get rid of all the notifications", "clear all notifications please", "just clear my notifications", "kindly clear all the notifications", "do one thing, clear my notifications", "close all notifications",
    "delete my notifications", "clear all of my notifications", "asku clear my notifications", "hey asku, clear notifications", "could you dismiss all my notifications", "clear out my notifications",
    "i want you to clear the notifications", "clear notification", "wipe my notifications", "clear all the notifications now", "clear all notification", "clear my notification center", "clear the notification center",
    "remove the notifications from the screen",
  ]) assert.ok(noticesAsk(t), t);
});
test('words for another assistant', () => {
  const rows: [string, string][] = [
    ["write this prompt in Claude: build me a landing page", "Claude|build me a landing page"], ["open ChatGPT and type write a poem about rain", "ChatGPT|write a poem about rain"],
    ["ask chatgpt for dinner ideas", "ChatGPT|for dinner ideas"], ["ask claude to write a cover letter", "Claude|write a cover letter"], ["open claude and ask how to learn python", "Claude|how to learn python"],
    ["type in chatgpt write a poem", "ChatGPT|write a poem"], ["tell chatgpt make me a workout plan", "ChatGPT|make me a workout plan"], ["ask gemini what is the capital of france", "Gemini|what is the capital of france"],
    ["can you ask chatgpt to write a poem about rain", "ChatGPT|write a poem about rain"], ["please open chat gpt and type make a logo", "ChatGPT|make a logo"],
    ["could you write this prompt in claude: explain recursion", "Claude|explain recursion"], ["i want you to ask claude to summarize this article", "Claude|summarize this article"],
    ["open claude and write a prompt to build a todo app", "Claude|build a todo app"], ["go to gemini and ask for dinner ideas", "Gemini|for dinner ideas"],
    ["write a prompt in chatgpt to plan a trip to goa", "ChatGPT|plan a trip to goa"], ["put this prompt into codex: add dark mode", "Codex|add dark mode"], ["ask chat gpt to plan my week", "ChatGPT|plan my week"],
    ["ask chatgpt, what should I cook tonight", "ChatGPT|what should I cook tonight"], ["hey asku ask claude to write a poem", "Claude|write a poem"],
    ["asku, open chatgpt and type hello there friend", "ChatGPT|hello there friend"], ["open chatgpt and ask it to write a poem", "ChatGPT|write a poem"], ["open chatgpt and search for best laptops", "ChatGPT|best laptops"],
    ["ask perplexity what is the news today", "Perplexity|what is the news today"], ["ask copilot to write an excel formula", "Copilot|write an excel formula"],
    ["ask co-pilot to write an excel formula", "Copilot|write an excel formula"], ["open claude and type this: write a story about a dog", "Claude|write a story about a dog"],
    ["write in claude build a website for my shop", "Claude|build a website for my shop"], ["type this in claude: build a website", "Claude|build a website"], ["type build a website in claude", "Claude|build a website"],
    ["send this to chatgpt: write a poem", "ChatGPT|write a poem"], ["ask ChatGPT about the weather in boston", "ChatGPT|about the weather in boston"], ["prompt claude to write a haiku", "Claude|write a haiku"],
    ["do one thing, open chatgpt and type write a poem", "ChatGPT|write a poem"], ["kindly ask chatgpt to write a leave letter", "ChatGPT|write a leave letter"],
    ["open the chatgpt app and type write a poem", "ChatGPT|write a poem"], ["in chatgpt, type write a poem", "ChatGPT|write a poem"], ["in claude write build me a page", "Claude|build me a page"],
    ["go to chatgpt and write make me a logo", "ChatGPT|make me a logo"], ["open chatgpt, type write a poem", "ChatGPT|write a poem"], ["open chat gpt and write a poem about rain", "ChatGPT|write a poem about rain"],
    ["use chatgpt to write a poem", "ChatGPT|write a poem"], ["use claude to build a todo app", "Claude|build a todo app"], ["ask grok who won the match", "Grok|who won the match"],
    ["open gemini and ask what is 2 plus 2", "Gemini|what is 2 plus 2"], ["open claude and say hello how are you", "Claude|hello how are you"], ["ask clod to write a poem", "Claude|write a poem"],
    ["tell claude to write an email to Maya", "Claude|write an email to Maya"], ["give this prompt to claude: write an essay", "Claude|write an essay"], ["give claude this prompt: write an essay", "Claude|write an essay"],
    ["enter this in chatgpt: best places to visit", "ChatGPT|best places to visit"], ["open chatgpt and paste write a poem", "ChatGPT|write a poem"], ["write this in chat gpt write me a poem", "ChatGPT|write me a poem"],
    ["can you type this prompt in claude write a function to sort a list", "Claude|write a function to sort a list"], ["ask claude code to fix the bug", "Claude|fix the bug"],
  ];
  for (const [t, want] of rows) { const r = promptAsk(t); assert.equal(r && `${r.name}|${r.text}`, want, t); }
});

// What goes to a model on purpose: a speed that is a number, an advertisement, a key no browser shares, and words with two meanings.
test('left to the model, because one quick guess could be wrong', () => {
  const rows: [Known, string][] = [
    [tube, "stop it"], [tube, "stop playing"], [tube, "start playing"], [tube, "stop"], [tube, "play at 2x"], [tube, "play at 2x speed"], [tube, "set speed to 1.5"], [tube, "play at double speed"], [tube, "normal speed"],
    [tube, "skip the ad"], [tube, "skip ad"], [tube, "skip to the end"], [mac, "open insta"], [brave, "minimize all windows"], [brave, "close it"], [brave, "close this"], [brave, "go to the last tab"], [brave, "close all tabs"],
    [brave, "duplicate this tab"], [brave, "duplicate tab"], [brave, "pin this tab"], [brave, "tab next"], [brave, "scroll halfway down"], [mac, "skip"], [mac, "play next"], [mac, "next"], [mac, "previous"],
    [brave, "search for it"], [brave, "search"], [brave, "google it"], [brave, "youtube lofi music"], [tube, "forward again"], [brave, "go to home"], [brave, "go home"], [brave, "go to the home page"], [brave, "open home"],
    [brave, "show me home"], [brave, "go home and scroll"], [mac, "go to home"], [mac, "go home"], [mac, "open home"], [mac, "go to the home folder"], [mac, "take me home"],
  ];
  for (const [k, t] of rows) assert.equal(short(t, k), null, t);
});
test('the words around a request come off, and nothing else', () => {
  for (const [t, want] of [['Do one thing, open YouTube right now only', 'open YouTube'], ['Kindly open the Notes app for me please', 'open the Notes app'], ['can you just quickly search for Maya Angelou poems, please?', 'search for Maya Angelou poems'], ['Ask you what is the time in Hyderabad', 'what is the time in Hyderabad'],
    ['scroll down like a little bit', 'scroll down a little bit'], ['Can I open an account without a card', 'Can I open an account without a card'], ['search for videos about 10 minutes long', 'search for videos about 10 minutes long']] as const) assert.equal(bare(t), want, t);
  for (const [t, want] of [['Can you forward a little bit like 10 seconds', 'forward 10 seconds'], ['go back, like, ten seconds please', 'go back ten seconds'], ['turn the volume up just a bit', 'turn the volume up a bit'], ['scroll down kind of a lot', 'scroll down a lot'], ['forward about 30 seconds itself', 'forward 30 seconds'],
    ['close this tab only', 'close this tab'], ['i like this video', 'i like this video'], ['play something like a lullaby', 'play something like a lullaby']] as const) assert.equal(core(t), want, t);
  assert.equal(unhedged('skip maybe 20 seconds'), 'skip 20 seconds'); assert.equal(unhedged('a video about 10 minutes long', false), 'a video about 10 minutes long');
  for (const [t, want] of [['Asku, can you tell me what’s the time in Hyderabad right now please?', 'whats the time in Hyderabad right now'], ['do you know what 48 times 17 is', 'what is 48 times 17'], ['I want to know the time in Paris', 'the time in Paris'], ['tell me the date 3 days from now', 'the date 3 days from now'],
    ['what do you get if you multiply 12 by 12', 'multiply 12 by 12'], ['tell me a joke', 'a joke']] as const) assert.equal(asked(t), want, t);
  for (const [t, want] of [['twelve times twelve', '12 times 12'], ['twenty five plus thirty', '25 plus 30'], ['ten percent of five hundred', '10 percent of 500'], ['one thousand two hundred and fifty divided by five', '1250 divided by 5'], ['two lakh plus fifty thousand', '200000 plus 50000'], ['a hundred days', 'a 100 days']] as const) assert.equal(numerals(t), want, t);
  assert.equal(facts('Asku, do you know what is half of two hundred?', now), '**100**'); assert.match(facts('hey Asku can you tell me the time in Hyderabad right now please', now)!, /^It’s \*\*\d{1,2}:\d\d [AP]M\*\* in Hyderabad, \w+day\.$/);
});
test('talk about these things, questions and longer work are never a quick command', () => {
  for (const t of [
    "what is bluetooth", "why is my wifi slow", "write an email about the forward plan", "how do I connect my airpods", "why won't my airpods connect", "my airpods are not connecting",
    "what are the best bluetooth headphones under 100 dollars", "how does wifi work", "is bluetooth safe", "explain how bluetooth pairing works", "write a blog post about turning off wifi at night", "connect my laptop to the tv",
    "connect my calendar to notion", "connect my bank account", "connect me with a recruiter", "connect the dots puzzle", "pair programming tips", "pair my socks joke", "use the speaker icon to mute the tab",
    "use my headphones as a microphone", "turn off speaker notes in powerpoint", "turn on the tv", "turn on dark mode", "turn off notifications for slack", "turn off the lights", "join the social network for artists",
    "join the zoom meeting", "join the meeting network call at 5", "change the wifi password", "change my wifi name", "switch to a different network", "switch to dark mode", "switch the audio language to hindi",
    "play the sound of rain", "play music on spotify", "play the song speakers by sam", "set the volume of this video in the editor timeline to 50", "what is the volume of a sphere", "how loud is 80 decibels",
    "write a note saying volume up", "remind me to turn down the volume at 10", "forward this email to Maya", "forward the email", "forward the message to Ravi", "fast forward to the future essay", "rewind my life poem",
    "go back to the email and fix the typo", "skip the intro and summarize the video", "forward 10 seconds of the clip to Sam", "what happens if i forward 10 seconds", "why does the video skip 10 seconds", "skip 10 pages",
    "go back 10 years in history", "scroll through my emails and find the invoice", "scroll down until you see pricing", "scroll down and click the first link", "scroll to the comments section",
    "keep scrolling until you find the refund policy", "pause my subscription", "pause the download", "stop the timer", "stop sharing my screen", "play chess with me", "play a song by ravi shankar", "resume builder websites",
    "write my resume", "continue writing the essay", "continue where we left off", "mute Sam in the group chat", "mute notifications for an hour", "unmute my mic in zoom", "full screen mode keeps crashing why",
    "how do I exit full screen", "what is theater mode", "speed up my computer", "slow down this animation in keynote", "why is my mac slow", "what time does the store close", "what time is the match",
    "what time should I leave for the airport", "time management tips", "time in a bottle lyrics", "what's the time complexity of quicksort", "what time is it in springfield", "when is the best time to visit hyderabad",
    "tell me about the history of time zones", "do you know how to cook biryani", "do you know what a leap year is", "tell me a joke", "tell me the story of ravi", "can you tell me how to reset my password",
    "what day works for a meeting", "what's the date of the next olympics", "what date did india win the world cup", "what is the meaning of life", "what is 5 star rating", "what is 2 factor authentication",
    "what do you get if you mix red and blue", "how many days should I spend in goa", "split the screen between chrome and notes", "split this pdf", "split the team into 4 groups", "what percent of people own a dog",
    "calculate my bmi", "calculate the tax for my salary slab", "add 45 to my cart", "subtract the header from the page", "convert this file to pdf", "convert the video to mp4", "open the email from Maya", "open the first result",
    "open the link in the description", "open a bank account", "open my resume and fix the formatting", "open settings and turn on dark mode", "open settings and change my wallpaper to the beach photo",
    "open bluetooth and remove the old mouse", "close the deal email draft", "close all the popups on this page", "search for flights and book the cheapest one", "google sheets formula for sum", "find the bug in this code",
    "find me a job", "show me how to tie a tie", "show me the way to san jose song", "show me my calendar for tomorrow and move the 3 pm", "directions for assembling the desk", "route 66 history", "navigate the interview process",
    "nearest neighbor algorithm", "how far is the moon from earth", "order of operations in math", "order the list alphabetically", "order my thoughts for the meeting", "get me a job", "get me the report by friday",
    "i want a refund", "i want a new job", "i need coffee table ideas", "i feel like quitting", "i am hungry for success quote", "buy me some time", "clear my schedule for tomorrow", "clear the cache",
    "clear notifications settings for slack", "dismiss the meeting", "remove the background from this photo", "delete my notifications preferences file", "ask Maya to send the file", "ask the teacher about homework",
    "ask me anything", "tell Ravi I will be late", "write a poem about claude monet", "write about gemini the zodiac sign", "what is chatgpt", "is claude better than chatgpt", "tell me about copilot pricing",
    "use gemini crystals for decoration ideas", "prompt engineering guide", "type hello in the search box", "send this to Sam", "give me a prompt for midjourney", "in gemini season what should I wear",
    "take a screenshot and send it to Maya", "take a screenshot of the error and email it to support", "lock in the price email", "print my boarding pass from gmail", "save this as a pdf in documents",
    "copy the first paragraph into notes", "select the cheapest option", "undo my last commit", "zoom call with Maya at 5", "brightness of a star formula", "make the logo brighter",
    "make the image a little bit bigger in photoshop", "volume 1 of the book summary", "next steps for the project", "previous year question papers", "what is a tab in excel", "new tab page customization ideas",
    "close friends list on instagram", "refresh my memory about the plan", "go back to school essay", "go to the gym plan", "go to sleep", "like 10 seconds", "a little bit", "maybe later", "just a minute", "only you",
    "do one thing", "kindly", "do me a favour", "i want to know your name", "do you know Maya", "can you tell me a story", "tell me more", "what's up with the weather forecast accuracy", "is it a good time to buy gold",
    "twenty questions", "one plus one is not always two discuss", "five hundred days of summer review", "hundred years of solitude summary", "what is love", "equals sign shortcut",
    "do one thing, write an email to Maya about the delay", "kindly explain what is recursion", "do me a favour and book a table for two", "can you tell me how to make biryani", "could you tell me why my wifi is slow",
    "tell me what you think about this design", "do you know where my keys are", "do you know the way to san jose lyrics", "i want to know how bluetooth works", "i want to know what happened in 1947",
    "let me know when the download finishes", "tell me when it is 5 pm", "tell me the difference between wifi and bluetooth", "tell me the time complexity of merge sort", "tell me the date of the next eclipse",
    "tell me the day she was born", "any idea why the screen is dim", "show me how to connect airpods", "show me the bluetooth devices list and remove the mouse", "show me the best way to learn guitar",
    "show me the way to make dosa", "show me the weather radar animation for the hurricane path and explain it", "show the code for a for loop", "show me the money meme", "show me directions for the recipe",
    "bring up the topic of salary in my email", "pull up the sales numbers for q3", "what is the nearest prime number to 100", "what is the closest planet to earth", "open youtube in a new tab and play the first video",
    "open youtube only if the wifi is working", "open the chrome browser settings and clear cache", "open chrome browser history and delete yesterday", "like a boss meaning", "like 10 seconds of silence audio file",
    "forward like a pro in soccer tips", "go a bit easy on the tone in this email", "go back a bit in the document and fix the heading", "move a little to the left the image in the slide", "a minute and a half is how many seconds",
    "half a minute timer", "start over the essay from the second paragraph", "start again with a new draft", "play again sam quote", "once more with feeling album", "from the beginning explain the plot",
    "theater mode shortcut in vlc", "what is theatre mode", "skip video ads extension recommendation", "skip the song and tell me its name", "scroll twice and take a screenshot", "scroll a little and read the heading aloud",
    "hard reset my iphone", "hard refresh shortcut on windows", "force reload the app config", "blank tab in my excel sheet delete it", "empty tab character in the code", "go incognito mode benefits", "volume 2 of the series",
    "sound 100 percent sure in my email", "make the sound of a cat", "bump up the priority of this ticket", "tone down the email", "bring down the cost estimate", "take down the website",
    "set brightness of the photo to 50 percent in lightroom", "full brightness or half which saves battery", "max brightness nits of this monitor", "brightness 50 percent opacity css", "open bluetooth speaker deals on amazon",
    "open wifi analyzer", "go to bluetooth sig website", "open keyboard in settings and add telugu", "open settings and go to the gym", "bring safari to the front page of the newspaper", "get the mouse to the front desk",
    "what is twelve times a day in medical terms", "twenty one pilots songs", "one by one explain the steps", "what is fifty shades about", "ten percent rule in running", "what is half of my salary after tax",
    "what 5 is to 10 analogy", "how much sugar is too much", "find x plus 5 equals 10", "what equals 10 when doubled", "is equal to sign in excel", "what is 5 plus 5 and why", "what time is it in springfield right now",
    "hyderabad time zone name", "india time difference with us", "what's the london time table for the tube", "paris time travel movie", "local time format settings", "the time machine summary", "the date palm tree care",
    "today's date night ideas", "what day is it going to rain", "which day is best for the party", "what date works for you", "have the time of your life lyrics", "do you have the time to listen to me whine lyrics",
    "connect bluetooth speaker to tv guide", "connect to bluetooth car stereo instructions", "disconnect from work tips", "get on the internet safely guide", "turn off the internet router remotely",
    "wifi on a plane how does it work", "bluetooth on windows 11 not working", "wifi off grid cabin rentals", "keep bluetooth on or off at night", "activate windows", "start the internet speed test", "stop the wifi from dropping",
    "reconnect with old friends message", "use the speakers at the conference as examples", "play through the pain quote", "hear from the team by friday email", "audio from the meeting transcribe it",
    "sound on or off for the reel", "output to a csv file", "i want the sound of rain to sleep", "give me the audio from this video", "the output through the pipe is wrong", "clear my notification center preferences and reset",
    "empty the trash", "clear all my notifications and then email Maya", "in claude code fix the failing test", "in chatgpt what model is used", "on gemini app where are my chats", "use claude to my advantage tips",
    "get chatgpt to stop hallucinating how", "have gemini and claude merged", "make claude the default", "give chatgpt a prompt", "give claude a break joke", "send claude the message", "write a poem in english",
    "write a message in whatsapp to Maya saying hi", "type this in notes: buy milk", "write with claude or chatgpt which is better", "write a review on claude", "put this on chatgpt", "ask chatgpt", "i want pizza recipes",
    "i want to eat healthy", "i want to have a meeting tomorrow", "i need food stamps information", "i feel like a burger commercial jingle", "let's get coffee sometime message to Sam",
    "can we get pizza delivered to the office on friday for 20 people", "order something from amazon", "order something nice for my mom", "i am hungry what should I cook", "i'm hungry for knowledge", "order status of my pizza",
    "eat pizza", "get directions for use of this medicine", "get me directions on how to apply", "find me the way to solve this", "tell me the way to fix this error", "i want the route planner app name",
    "what is the route to success quote", "do you know youtube shorts", "do you know google translate", "tell me about amazon orders", "do you know how to open youtube", "can you tell me how to take a screenshot",
    "tell me how to turn on bluetooth", "do you know how to connect airpods to a mac", "tell me why the volume is low", "can you tell me what full screen mode does", "do you know what the mute button does",
    "tell me which tab is playing music", "i want to know how to scroll faster", "let me know if you can open safari", "tell me if the wifi is on", "do you know if bluetooth is on",
    "can you tell me whether my airpods are connected", "tell me what you can see on my screen", "tell me the news about my company in a summary email", "tell me the weather report for my presentation slide",
    "do you know the weather forecast accuracy for last year", "tell me the directions for use on this bottle", "tell me the nearest thing to a miracle", "do you know the nearest star to the sun",
    "i want to know the route cause analysis format", "tell me the square root of my problems joke", "do you know what 5 stars means on this site", "tell me what time works for you", "do you know what time the meeting is",
    "can you tell me what day the package arrives", "tell me how many days i have worked this month", "tell me how many days until my birthday", "do you know how many days are left on my trial",
    "tell me what percent of my battery is left", "tell me what is 20 percent of my salary", "do you know half of the people here", "tell me the time I should wake up", "tell me the date of my last backup",
    "what would be the time taken to drive there", "what's the time limit in the exam in london colleges", "ask you something", "ask you a question about bluetooth", "ask you to write an email", "ask you what to do next",
    "do one thing at a time advice", "one thing I want to ask is how to pause a download", "listen to this song and tell me its name", "kindly note that the meeting moved", "please note the time in the calendar",
    "just in time compilation explained", "only time will tell meaning", "itself is a reflexive pronoun explain", "now you see me cast", "right now what should i focus on", "for me the best option is which",
    "open youtube only when i say so", "forward 10 seconds worth of logs to Sam", "rewind 10 seconds of audio in audacity and cut it", "skip 10 seconds in the podcast app", "back 10 rows in the sheet", "forward 2 slides",
    "go back 2 pages in the pdf", "go forward 3 tabs", "skip 5 songs", "move forward with plan b", "move back the meeting by 30 minutes", "push forward the deadline by a minute", "bring forward the meeting 30 minutes",
    "take back what i said in the email", "put back the paragraph i deleted", "wind back the clock essay", "seek forward feedback from my manager", "a bit forward thinking ideas", "few seconds of fame joke",
    "half a minute of silence for the speech", "a minute and a half long video ideas", "set brightness in the css to 50 percent", "max brightness phones list", "volume 80 liters to gallons", "sound 50 hz tone generator",
  ]) {
    for (const [name, k] of [['mac', mac], ['brave', brave], ['tube', tube], ['amazon', amazon], ['win', win]] as const) assert.equal(short(t, k), null, `${name}: ${t}`);
    assert.equal(deviceAsk(t), null, t); assert.equal(promptAsk(t), null, t); assert.equal(noticesAsk(t), false, t); assert.equal(at(t), null, t);
  }
});
