import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readRequest } from '../../src/core/automation.ts';
import { chooseFile, fileWish } from '../../src/core/files.ts';
import { instant, maybeApp, type Known, type Quick } from '../../src/core/instant.ts';
import { message } from '../../src/core/message.ts';
import { readFact } from '../../src/core/personal.ts';
import { wanted } from '../../src/core/shops.ts';
import { lead, mostViewed, pick } from '../../src/core/sites.ts';
import { watchRequest } from '../../src/core/watch.ts';
import { piece } from '../../src/core/write.ts';

/**
 * What people really say to a computer, as dictation writes it, and what comes of it in the order the app asks its
 * readers. "null" belongs to the model: there it needs thought, eyes on the screen, or a switch this app can't press surely.
 * "maybe" looks for an app of that name first, "writes" has the model write only the text. After "~" stands a pattern.
 */
process.env.TZ = 'America/New_York';
const now = new Date(2026, 11, 23, 10, 0, 0);
const mac = 'Finder,Google Chrome,Brave Browser,Safari,WhatsApp,Microsoft Excel,Microsoft Word,Microsoft PowerPoint,zoom.us,Calculator,FaceTime,App Store,System Settings,Spotify,Notes,Photos,Photo Booth,Calendar,Music,Mail,Maps,Clock,Reminders,Messages,Preview,TextEdit'.split(','), win = 'Google Chrome,Microsoft Edge,Word,Excel,Spotify,WhatsApp,Task Manager,Calculator,Notepad'.split(',');
const places: Record<string, Known> = { mac: { apps: mac, mac: true, app: 'Finder', site: null }, page: { apps: mac, mac: true, app: 'Google Chrome', site: null }, youtube: { apps: mac, mac: true, app: 'Google Chrome', site: 'youtube' }, win: { apps: win, mac: false, app: 'Google Chrome', site: null } };

const step = (x: Quick) => (x.do === 'url' ? decodeURIComponent(x.url) : x.do === 'keys' ? x.keys : x.do === 'say' ? `"${x.text}"` : x.do === 'window' ? `window ${x.how}${x.app ? ` ${x.app}` : ''}` : x.do === 'scroll' ? `scroll ${x.dy}` : x.do === 'type' ? `type ${x.text}` : x.do === 'file' ? `file ${x.kind}${x.named ? ` ${x.named}` : ''}` : 'name' in x ? `${x.do} ${x.name}` : x.do);
function show(q: Quick[]): string {
  const all: [string, number][] = []; for (const x of q) { const t = step(x), last = all.at(-1); if (last?.[0] === t) last[1]++; else all.push([t, 1]); }
  return all.map(([t, n]) => t + (n > 1 ? ` x${n}` : '')).join(' + ');
}
function does(w: string, k: Known): string {
  if (watchRequest(w, now)) return 'watch';
  const later = readRequest(w, now); if (later) return later === 'time?' ? later : `later ${later.once ?? later.days.join('')} ${later.time}: ${later.task}`;
  if (readFact(w)) return 'fact';
  const m = message(w, k.apps); if (m) return `message ${m.app} ${m.to}: ${m.text}`;
  const shop = wanted(w); if (shop) return `shop ${shop.shop} ${shop.by}: ${shop.what}`;
  const q = instant(w, { apps: k.apps, mac: k.mac, now }) ?? instant(w, { ...k, now }); if (q) return show(q);
  const site = k.site ?? null, nth = pick(w, site); if (nth !== null) return `result ${nth + 1}`;
  const top = mostViewed(w, site); if (top !== null) return `most viewed: ${top}`;
  const kind = piece(w); if (kind) return `writes ${kind}`;
  const first = lead(w, site); if (first) return `finds on YouTube: ${first.what}`;
  const app = maybeApp(w); return app ? `maybe ${app.name}` : 'null';
}

const said = `
@mac
open chrome => app Google Chrome
can I open safari => app Safari
hey can you open up whatsapp for me => app WhatsApp
um open the open chrome => app Google Chrome
open open youtube => https://www.youtube.com
open youtube and keep => https://www.youtube.com
open brave and => app Brave Browser
launch powerpoint please => app Microsoft PowerPoint
open excel => app Microsoft Excel
open word => app Microsoft Word
start zoom => maybe zoom
open the calculator => app Calculator
open facetime => app FaceTime
open my downloads => folder downloads
show me my documents folder => folder documents
go to my desktop folder => folder desktop
open pictures folder => folder pictures
open finder => app Finder
open system settings => app System Settings
open app store => app App Store
open netflix => https://www.netflix.com
open hotstar => https://www.hotstar.com
open prime video => https://www.primevideo.com
open flipkart => https://www.flipkart.com
open amazon website => https://www.amazon.com
open my gmail => https://mail.google.com
open google classroom => https://classroom.google.com
open chat gpt => https://chatgpt.com
open chat gbt => https://chatgpt.com
open git hub => https://github.com
open linked in => https://www.linkedin.com
open insta gram => https://www.instagram.com
open google docs => https://docs.google.com
open a new google doc => https://docs.new
create a new google sheet => https://sheets.new
make a new google slides presentation => https://slides.new
open wikipedia => https://www.wikipedia.org
open stack overflow => https://stackoverflow.com
open cricbuzz => https://www.cricbuzz.com
open khan academy => https://www.khanacademy.org
open zomato => https://www.zomato.com
open the irctc website => https://www.irctc.co.in
open outlook => maybe outlook
open yahoo mail => https://mail.yahoo.com
open pinterest => https://www.pinterest.com
open google drive => https://drive.google.com
open perplexity => https://www.perplexity.ai
go to bbc dot com => https://bbc.com
open nytimes.com => https://nytimes.com
i want to open whatsapp => app WhatsApp
could you please open spotify real quick => app Spotify
so basically open notes => app Notes
open the notes app => app Notes
open that thing from yesterday => null
open the website my teacher sent => null
close safari => quit Safari
quit spotify => quit Spotify
close everything => null
switch to chrome => app Google Chrome
open photos => app Photos
open photo booth => app Photo Booth
@mac
search for running shoes on amazon => https://www.amazon.com/s?k=running shoes
search running shoes in amazon => https://www.amazon.com/s?k=running shoes
can I search for red sarees on flipkart => https://www.flipkart.com/search?q=red sarees
look up black holes on wikipedia => https://en.wikipedia.org/w/index.php?search=black holes
search youtube for how to tie a tie => https://www.youtube.com/results?search_query=how to tie a tie
youtube how to tie a tie => https://www.youtube.com/results?search_query=how to tie a tie
search for biryani recipe in youtube => https://www.youtube.com/results?search_query=biryani recipe
google best laptops for students under 50000 => https://www.google.com/search?q=best laptops for students under 50000
search google for python tutorial => https://www.google.com/search?q=python tutorial
search on google for cheap flights to denver => https://www.google.com/search?q=cheap flights to denver
search for software engineer jobs on linkedin => https://www.linkedin.com/search/results/all/?keywords=software engineer jobs
find stranger things on netflix => https://www.netflix.com/search?q=stranger things
search old hindi songs on spotify => https://open.spotify.com/search/old hindi songs
search on spotify for lofi beats => https://open.spotify.com/search/lofi beats
search for travel photos on instagram => https://www.instagram.com/explore/search/keyword/?q=travel photos
search react router on github => https://github.com/search?q=react router
look for coffee shops on google maps => https://www.google.com/maps/search/coffee shops
search for noise cancelling headphones => null
show me pictures of golden retrievers => https://www.google.com/search?tbm=isch&q=golden retrievers
show me images of the taj mahal => https://www.google.com/search?tbm=isch&q=the taj mahal
find me a good biryani place near me => https://www.google.com/maps/search/biryani place
nearest petrol pump => https://www.google.com/maps/search/petrol pump
where is the nearest gas station => https://www.google.com/maps/search/gas station
atm near me => https://www.google.com/maps/search/atm
pharmacies near me open now => https://www.google.com/maps/search/pharmacies open now
directions to the airport => https://www.google.com/maps/dir/?api=1&destination=the airport
how do i get to central park => null
how far is hyderabad from bangalore => https://www.google.com/maps/dir/?api=1&origin=bangalore&destination=hyderabad
how long does it take to drive to boston => https://www.google.com/maps/dir/?api=1&destination=boston&travelmode=driving
show me the latest news => https://news.google.com
whats in the news today => https://news.google.com
latest news about electric cars => https://news.google.com/search?q=electric cars
cricket score => https://www.google.com/search?q=cricket score
whats the score of the india match => https://www.google.com/search?q=score of the india match
gold price today => https://www.google.com/search?q=gold price today
tesla stock price => https://www.google.com/search?q=tesla stock price
what is the cheapest iphone on amazon => shop amazon price: iphone
find the best rated air fryer on amazon => shop amazon rating: air fryer
ask chat gpt to explain gravity => null
translate good morning to spanish => null
how do you say thank you in japanese => null
@mac
play some music => playpause
play music => playpause
pause => playpause
pause the song => playpause
stop the music => playpause
next song please => nexttrack
play the next one => null
play the previous song again => prevtrack
play despacito on youtube => finds on YouTube: despacito
play lofi beats => null
play the latest hindi song on spotify => null
play the most viewed telugu song => most viewed: telugu song
play a movie on netflix => null
skip this song => nexttrack
who sings this song => null
repeat this song => null
shuffle my playlist => null
like this song => null
@youtube
pause it => playpause
pause the video => playpause
play => playpause
go to the middle => 5
skip ahead 10 seconds => l
go back 30 seconds => j x3
play it from the beginning => 0
make it faster => shift+.
turn on subtitles => c
make it full screen => window full
exit full screen => window leave
mute the video => m
play the second one => result 2
open the first video => result 1
search for minecraft builds => https://www.youtube.com/results?search_query=minecraft builds
play cocomelon wheels on the bus => finds on YouTube: cocomelon wheels on the bus
go to my subscriptions => https://www.youtube.com/feed/subscriptions
like the video => null
subscribe to this channel => null
skip the ad => null
next video => nexttrack
turn off autoplay => null
@mac
take a note buy milk and eggs => null
make a note that rent is due friday => null
open notes and start a new note => null
remind me to call mom at 5 pm => later 2026-12-23 17:00: Remind me to call mom
remind me to submit my assignment tomorrow at 9 am => later 2026-12-24 09:00: Remind me to submit my assignment
can you remind me in 20 minutes to check the oven => later 2026-12-23 10:20: Remind me to check the oven
remind me in an hour to stretch => later 2026-12-23 11:00: Remind me to stretch
remind me to take my medicine every day at 8 pm => later 0123456 20:00: Remind me to take my medicine
remind me about the meeting at 3 => later 2026-12-23 15:00: Remind me about the meeting
remind me to pay the electricity bill tomorrow => null
set a timer for 10 minutes => later 2026-12-23 10:10: Remind me that the timer is done: 10 minutes
set a timer for 1 hour => later 2026-12-23 11:00: Remind me that the timer is done: 1 hour
timer for 25 minutes => later 2026-12-23 10:25: Remind me that the timer is done: 25 minutes
start a 5 minute timer => later 2026-12-23 10:05: Remind me that the timer is done: 5 minutes
set a timer for 30 seconds => null
set timer for pasta 12 minutes => later 2026-12-23 10:12: Remind me that the timer for pasta is done: 12 minutes
set an alarm for 7 am => later 2026-12-24 07:00: Wake me up
set an alarm for 6 30 in the morning => later 2026-12-24 06:30: Wake me up
wake me up at 6 => later 2026-12-24 06:00: Wake me up
wake me up at 7 am tomorrow => later 2026-12-24 07:00: Wake me up
set alarm for 7 => null
start a stopwatch => null
cancel the timer => null
whats on my calendar today => null
open my calendar => app Calendar
add a meeting with the design team tomorrow at 2 => null
do i have anything tomorrow => null
add dentist appointment on friday at 4 pm to my calendar => null
@mac
whats the weather => https://www.google.com/search?q=weather
whats the weather like tomorrow => https://www.google.com/search?q=weather tomorrow
will it rain today => https://www.google.com/search?q=weather today
is it going to rain tomorrow in chicago => https://www.google.com/search?q=weather in chicago tomorrow
do i need an umbrella today => https://www.google.com/search?q=weather today
how hot is it outside => https://www.google.com/search?q=weather
temperature in hyderabad => https://www.google.com/search?q=temperature in hyderabad
what time is it => "It’s 10:00 AM."
what is the time now => "It’s 10:00 AM."
what time is it in london => "It’s **3:00 PM** in London, Wednesday."
whats the time in india right now => "It’s **8:30 PM** in India, Wednesday."
time in new york => "It’s **10:00 AM** in New York, Wednesday."
what is the time in tokyo => "It’s **12:00 AM** in Tokyo, Thursday."
what time is it in the us => null
what time is it in springfield => null
whats todays date => "It’s Wednesday, December 23, 2026."
what day is it today => "It’s Wednesday, December 23, 2026."
whats the date tomorrow => "That is **Thursday, December 24, 2026**."
what day was yesterday => "That was **Tuesday, December 22, 2026**."
how many days until march 5 => "**72 days** until Friday, March 5, 2027."
how many days until christmas => "**2 days** until Friday, December 25, 2026."
how many days are left in this year => "**8 days** after today."
how many weeks until june 1 => "**22 weeks and 6 days** until Tuesday, June 1, 2027."
how many days until diwali => null
what day is march 5 => "March 5, 2027 is a **Friday**."
what day of the week is july 4 => "July 4, 2027 is a **Sunday**."
what date is it in 30 days => "That is **Friday, January 22, 2027**."
what was the date 2 weeks ago => "That was **Wednesday, December 9, 2026**."
how many days between march 1 and april 15 => "**45 days** from March 1, 2026 to April 15, 2026."
is 2028 a leap year => "**Yes**, 2028 is a leap year."
how many days in february => "**28 days**, and 29 in a leap year."
how old am i if i was born in 2001 => "**25** after the birthday in 2026, and 24 before it."
what week is it => null
@mac
convert 10 miles to kilometers => "10 miles is **16.09 kilometers**."
how many kilometers is 5 miles => "5 miles is **8.05 kilometers**."
how many ounces in a pound => "1 pound is **16 ounces**."
how many grams are in 2 pounds => "2 pounds is **907.18 grams**."
5 feet 8 inches in cm => "5 feet 8 inches is **172.72 centimeters**."
what is 5 foot 11 in centimeters => "5 feet 11 inches is **180.34 centimeters**."
convert 72 fahrenheit to celsius => "72 °F is **22.2 °C**."
what is 98.6 f in c => "98.6 °F is **37 °C**."
whats 30 degrees celsius in fahrenheit => "30 °C is **86 °F**."
180 cm in feet => "180 centimeters is **5.91 feet**, about 5 feet 11 inches."
how many teaspoons in a tablespoon => "1 US tablespoon is **3 US teaspoons**."
how many cups in a liter => "1 liter is **4.23 US cups**."
70 kg in pounds => "70 kilograms is **154.32 pounds**."
how many inches in a foot => "1 foot is **12 inches**."
how many mb in a gb => null
5 lakhs in million => "5 lakh is **0.5 million**."
how much is 2 crore in millions => "2 crore is **20 million**."
how many minutes in a day => "1 day is **1,440 minutes**."
convert 100 dollars to rupees => https://www.google.com/search?q=100 dollars to rupees + "**Exchange rates change all day, so I looked it up on the web.** Today’s amount for 100 dollars in rupees is on the page."
how much is 50 euros in dollars => https://www.google.com/search?q=50 euros to dollars + "**Exchange rates change all day, so I looked it up on the web.** Today’s amount for 50 euros in dollars is on the page."
what is the dollar rate today => https://www.google.com/search?q=dollar rate today + "**This rate changes all day, so I looked it up on the web.** Today’s is on the page."
200 pounds in dollars => https://www.google.com/search?q=200 pounds to dollars + "**Exchange rates change all day, so I looked it up on the web.** Today’s amount for 200 pounds in dollars is on the page."
200 pounds in kilos => "200 pounds is **90.72 kilograms**."
how many rupees is 1 us dollar => https://www.google.com/search?q=1 US dollars to rupees + "**Exchange rates change all day, so I looked it up on the web.** Today’s amount for 1 US dollar in rupees is on the page."
1 bitcoin in dollars => https://www.google.com/search?q=1 bitcoin to dollars + "**Exchange rates change all day, so I looked it up on the web.** Today’s amount for 1 bitcoin in dollars is on the page."
what is 15 percent of 240 => "15 percent of 240 = 36"
whats 25 times 18 => "25 times 18 = 450"
20 percent off 85 dollars => "20% of 85 is 17. You pay **68**."
45 out of 60 in percentage => "**75%**"
what percent of 80 is 20 => "**25%**"
i got 38 out of 50 what percentage is that => "**76%**"
18 percent tip on 64 dollars => "18% of 64 is 11.52. Together that is **75.52**."
what is a 20 percent tip on 45.50 => "20% of 45.5 is 9.10. Together that is **54.60**."
how much should i tip on 60 dollars => "On 60: 15% is 9, 18% is 10.80 and **20% is 12**."
split 240 between 4 people => "**60 each**, for 4 people."
split a bill of 128 dollars 3 ways with 20 percent tip => "**51.20 each**, for 3 people. With the 20% tip the total is 153.60."
divide 1500 among 6 friends => "**250 each**, for 6 people."
split the bill => null
increase 200 by 15 percent => "**230**"
square root of 144 => "**12**"
5 squared => "**25**"
half of 390 => "**195**"
add 45 and 67 => "**112**"
what is 12 plus 30 minus 5 => "12 plus 30 minus 5 = 37"
how do you spell necessary => "**necessary**: N E C E S S A R Y"
spell accommodation => "**accommodation**: A C C O M M O D A T I O N"
spell definately => "**definitely**: D E F I N I T E L Y"
how do you spell my name => null
what does ubiquitous mean => null
whats the meaning of procrastinate => null
whats the synonym of happy => null
define osmosis => null
who is the president of france => null
tell me a joke => null
flip a coin => ~Heads|Tails
roll a dice => ~[1-6]
pick a number between 1 and 10 => ~(?:[1-9]|10)
@mac
turn up the volume => volumeup x2
volume to 50 percent => volumedown x16 + volumeup x8
make it louder => volumeup x2
volume full => volumeup x16
mute my mac => mute
increase the brightness => brightnessup x3
my screen is too dark => brightnessup x3
turn on dark mode => null
turn off the wifi => null
turn on bluetooth => null
connect my airpods => null
turn on do not disturb => null
open wifi settings => settings:wifi
open bluetooth settings => settings:bluetooth
open display settings => settings:display
open printer settings => settings:printers
open mouse settings => settings:mouse
open trackpad settings => settings:trackpad
open focus settings => settings:focus
open the date and time settings => settings:date
change my wallpaper => settings:wallpaper
check for updates => settings:updates
how much battery do i have => null
take a screenshot => cmd+shift+3
take a screenshot of just this part => cmd+shift+4
take a partial screenshot => cmd+shift+4
record my screen => cmd+shift+5
lock my computer => ctrl+cmd+q
put my computer to sleep => null
restart my computer => null
shut down my mac => null
empty the trash => null
force quit an app => null
open emoji => ctrl+cmd+space
undo that => cmd+z
copy this => cmd+c
select all => cmd+a
minimize this => window minimize
put this on the left side => window left
put safari on the left and notes on the right => window left Safari + window right Notes
make this window bigger => window maximize
close this window => cmd+w
show my desktop => folder desktop
show all my windows => null
@page
open a new tab => cmd+t
close this tab => cmd+w
reopen the tab i just closed => cmd+shift+t
go to the next tab => ctrl+tab
close all the other tabs => null
go back => cmd+[
refresh the page => cmd+r
scroll down => scroll 12
scroll to the bottom => cmd+down
zoom in a little => cmd+=
find pricing on this page => cmd+f + type pricing
bookmark this page => cmd+d
open my browsing history => cmd+y
show my downloads in the browser => cmd+shift+j
open incognito => cmd+shift+n
print this page => cmd+p
close this window => cmd+shift+w
search for easy pasta recipes => https://www.google.com/search?q=easy pasta recipes
read this page to me => null
summarize this => null
whats on my screen => null
click on sign in => null
what does this error mean => null
translate this page => null
@mac
write an email to my manager saying i am sick today => writes email
compose a new email => https://mail.google.com/mail/?view=cm&fs=1
check my email => null
show my unread emails => https://mail.google.com/mail/u/0/#search/is:unread
find emails from the bank => https://mail.google.com/mail/u/0/#search/from:bank
search my gmail for flight tickets => https://mail.google.com/mail/u/0/#search/flight+tickets
send a whatsapp to my wife saying im on my way => message WhatsApp wife: im on my way
write a birthday message for my sister => writes message
write a leave application => null
reply to the last email => null
open my latest download => file download
open the last thing i downloaded => file download
open my last downloaded pdf => file download
find my resume => file named resume
open my resume => file named resume
where is my cv => file named cv
find the file called budget => file named budget
open the budget spreadsheet => file named budget
open the file => null
delete my downloads => null
find my passport => null
move my screenshots to a folder => null
open the pdf from the bank => null
@win
open chrome => app Google Chrome
open file explorer => folder documents
open task manager => app Task Manager
open settings => settings:home
open bluetooth settings => settings:bluetooth
open word => app Word
take a screenshot => win+printscreen
screenshot part of the screen => win+shift+s
lock my pc => lock
show me the desktop => win+d
switch to the last app => alt+tab
turn up the volume => volumeup x2
set the volume to 30 => null
make the screen brighter => null
close this window => ctrl+shift+w
new tab => ctrl+t
open emoji panel => win+.
record the screen => null
turn on night light => null
check for windows updates => settings:updates
split 90 between 3 people => "**30 each**, for 3 people."
open my latest download => file download
minimize all windows => win+d
close chrome => quit Google Chrome
`;
let k = places.mac!, where = 'mac';
for (const line of said.trim().split('\n')) {
  if (line[0] === '@') { where = line.slice(1); k = places[where]!; continue; }
  const [words, want] = line.split(' => ') as [string, string], here = k;
  test(`${where}: ${words}`, () => { const got = does(words, here); if (want[0] === '~') assert.match(got, new RegExp(`^"\\*\\*(?:${want.slice(1)})\\*\\*"$`)); else assert.equal(got, want); });
}

test('close to these, but another wish', () => {
  for (const w of ['can I open a bank account without a passport', 'show me the headlines on this page', 'find the word document', 'open my resume and change the title', 'split 100 between 4 and text maya', 'split 100 dollars with 3 friends', 'how far is the moon from earth', 'what time is my meeting in london', 'how many days until my exam on march 5', 'how many days until february 30', 'close window 2', 'change my wallpaper to a beach', 'record the screen and send it', 'images of my dog', 'convert 5 kg to miles', 'open my cv in word', 'spell zxqy', 'find the report pdf and email it to sam', 'time in india and london', 'open and close safari', 'call a cab near me']) assert.equal(instant(w, { ...places.page!, now }), null, w);
  for (const w of ['set a timer for the laundry', 'timer for 90 seconds', 'set a timer for 10 minutes and play music', 'set an alarm for 7 am tomorrow and tell maya', 'cancel my 7 am alarm', 'wake me up when the download is done']) assert.equal(readRequest(w, now), null, w);
});
test('a timer is never early', () => { const r = readRequest('set a 1 minute timer', new Date(2026, 11, 23, 10, 0, 40)); assert.equal((r as { time: string }).time, '10:02'); });
test('one file is opened, several are named, and programs never open', () => {
  const f = (name: string, at: number) => ({ name, path: `/d/${name}`, at }), one = (w: string, ...files: ReturnType<typeof f>[]) => { const r = chooseFile(fileWish(w)!, files); return r && ('open' in r ? r.open.name : `say ${r.say}`); };
  assert.equal(one('open my latest download', f('a.pdf', 1), f('b.png', 3), f('c.docx', 2)), 'b.png'); assert.equal(one('open my last downloaded pdf', f('a.pdf', 1), f('b.png', 3)), 'a.pdf'); assert.equal(one('open my latest download', f('a.pdf', 1), f('film.mp4.crdownload', 9)), 'a.pdf');
  for (const bad of ['setup.dmg', 'run.command', 'x.exe', 'x.pkg', 'x.zip', 'x.html', 'x.docm', 'x.sh', 'noending', 'photo.png.app', 'x.pdf.exe', 'x.lnk', 'x.webloc']) assert.match(one('open my latest download', f('a.pdf', 1), f(bad, 2))!, /^say .*don’t open/, bad);
  assert.equal(one('find my resume', f('Resume 2026.pdf', 1), f('presume.pdf', 2), f('resume.app', 3)), 'Resume 2026.pdf'); assert.match(one('find my resume', f('resume.pdf', 1), f('My_CV.docx', 2))!, /2.*“My_CV\.docx”, “resume\.pdf”/); assert.equal(one('find my resume', f('notes.txt', 1)), null);
  assert.equal(one('open the budget spreadsheet', f('Budget 2027.xlsx', 1), f('budget.pdf', 2)), 'Budget 2027.xlsx');
});
