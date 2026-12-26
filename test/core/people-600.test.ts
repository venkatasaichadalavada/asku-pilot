import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readRequest } from '../../src/core/automation.ts';
import { sceneFrom } from '../../src/core/art/scene.ts';
import { instant, maybeApp, type Known, type Quick } from '../../src/core/instant.ts';
import { message } from '../../src/core/message.ts';
import { another, at, moment } from '../../src/core/moments.ts';
import { gather, parts } from '../../src/core/parts.ts';
import { readFact } from '../../src/core/personal.ts';
import { refined, wanted, type Shop } from '../../src/core/shops.ts';
import { clipAsk, lead, mostViewed, pick, siteInFront } from '../../src/core/sites.ts';
import { videoAsk } from '../../src/core/studio.ts';
import { watchRequest } from '../../src/core/watch.ts';
import { pageIn, piece } from '../../src/core/write.ts';

/**
 * More of what people say, half-finished, changed halfway or misheard, read in the order the app asks its readers. Two
 * parts done one after the other stand with "&", and "?" is a part that is left to the model. After "say" only some of the answer stands.
 */
process.env.TZ = 'America/New_York';
const now = new Date(2026, 11, 23, 10, 0, 0);
const mac = 'Finder,Google Chrome,Brave Browser,Safari,WhatsApp,Microsoft Excel,Microsoft Word,Microsoft PowerPoint,zoom.us,Calculator,FaceTime,App Store,System Settings,Spotify,Notes,Photos,Photo Booth,Calendar,Music,Mail,Maps,Clock,Reminders,Messages,Slack,Preview,TextEdit'.split(','), win = 'Google Chrome,Microsoft Edge,Word,Excel,Spotify,WhatsApp,Task Manager,Calculator,Notepad'.split(',');
type Place = Known & { video?: true; found?: true; page?: string };
const on = (app: string, site: Known['site'] = null, more: Partial<Place> = {}): Place => ({ apps: mac, mac: true, app, site, ...more });
const places: Record<string, Place> = {
  mac: on('Finder'), page: on('Google Chrome'), youtube: on('Google Chrome', 'youtube'), video: on('Google Chrome', 'youtube', { video: true }), found: on('Google Chrome', 'youtube', { video: true, found: true }),
  shop: on('Google Chrome', 'amazon', { page: 'https://www.amazon.com/s?k=mouse' }), google: on('Google Chrome', 'web'), word: on('Microsoft Word'), excel: on('Microsoft Excel'), win: { apps: win, mac: false, app: 'Google Chrome', site: null },
};
const short = (u: string): string => {
  if (!/^https?:/.test(u)) return decodeURIComponent(u); const url = new URL(u), g = (k: string) => url.searchParams.get(k), h = url.hostname.replace(/^www\./, '');
  if (url.pathname === '/maps/dir/') return `dir ${g('origin') ? `${g('origin')} > ` : ''}${g('destination')}`; if (url.pathname.startsWith('/maps/search/')) return `near ${decodeURIComponent(url.pathname.slice(13))}`;
  if (h === 'mail.google.com' && url.hash) return `gmail ${decodeURIComponent(url.hash.slice(8).replace(/\+/g, ' '))}`; if (g('tbm')) return `pics ${g('q')}`;
  const what = g('search_query') ?? g('q') ?? g('k') ?? g('_nkw') ?? g('st') ?? g('search') ?? g('searchTerm') ?? g('keywords'); if (what) return `${h === 'google.com' ? 'web' : h} ${what}`; return decodeURIComponent(h + url.pathname).replace(/\/$/, '');
};
const step = (x: Quick) => (x.do === 'url' ? short(x.url) : x.do === 'keys' ? x.keys : x.do === 'say' ? `say ${x.text}` : x.do === 'window' ? `window ${x.how}${x.app ? ` ${x.app}` : ''}` : x.do === 'scroll' ? `scroll ${x.dy}` : x.do === 'type' ? `type ${x.text}` : x.do === 'file' ? `file ${x.kind}${x.named ? ` ${x.named}` : ''}` : 'name' in x ? `${x.do} ${x.name}` : x.do);
function show(q: Quick[]): string {
  const all: [string, number][] = []; for (const x of q) { const t = step(x), last = all.at(-1); if (last?.[0] === t) last[1]++; else all.push([t, 1]); }
  return all.map(([t, n]) => t + (n > 1 ? ` x${n}` : '')).join(' + ');
}
/** Where they are after it. */
function next(k: Place, q: Quick[] | null): Place {
  const last = q?.findLast((x) => x.do === 'app' || x.do === 'url'); if (!last) return k; if (last.do === 'app') return { ...k, app: last.name, site: null, video: undefined };
  return last.do === 'url' && /^https/.test(last.url) ? { ...k, app: 'Google Chrome', site: siteInFront({ app: 'Safari', window: `${new URL(last.url).hostname}/` }), video: undefined } : k;
}
function does(w: string, k: Place): string {
  const watch = watchRequest(w, now); if (watch) return `watch ${watch.kind}${watch.goal !== null ? ` ${watch.goal}` : ''}: ${watch.what}`;
  const later = readRequest(w, now); if (later) return later === 'time?' ? later : `${later.every ? `every ${later.every}` : `${later.once?.slice(5) ?? (later.days.length === 7 ? 'daily' : later.days.join(''))} ${later.time}`}: ${later.task}`;
  const fact = readFact(w); if (fact) return `fact ${fact.fact}`;
  return run(w, k, false)[0];
}
function run(w: string, k: Place, part: boolean): [string, Place] {
  const m = message(w, k.apps); if (m) return [`message ${m.app} ${m.to}: ${m.text}`, k];
  if (k.video) { const s = moment(w), t = s ? null : at(w); if (s) return [`scene${s.order === 'best' ? '' : ` ${s.order}`}: ${s.what}`, k]; if (t !== null) return [`at ${t}`, k]; if (k.found && another(w)) return ['another', k]; }
  const site = k.site ?? null, q = instant(w, { apps: k.apps, mac: k.mac, now }) ?? instant(w, { ...k, now });
  const shop = wanted(w); if (shop) return [`shop ${shop.shop} ${shop.by}${shop.min !== undefined ? ` >${shop.min}` : ''}${shop.max !== undefined ? ` <${shop.max}` : ''}${shop.stars ? ` ${shop.stars}*` : ''}${shop.buy ? ` ${shop.buy}` : ''}${shop.only ? ' only' : ''}: ${shop.what}`, k];
  if (k.page) { const r = refined(w, site as Shop, k.page); if (r) return [`refine ${r.said}`, k]; }
  if (q) return [show(q), next(k, q)];
  const nth = pick(w, site); if (nth !== null) return [`result ${nth + 1}`, site === 'youtube' ? { ...k, video: true } : k];
  const top = mostViewed(w, site); if (top !== null) return [`most viewed: ${top}`, { ...k, app: 'Google Chrome', site: 'youtube', video: true }];
  if (!part && !sceneFrom(w) && !(k.mac && videoAsk(w))) {
    const list = gather(parts(w), (x) => !!instant(x, { apps: k.apps, mac: k.mac, now }));
    if (list.length > 1) { const out: string[] = []; let here = k; for (const p of list) { const [t, then] = run(p, here, true); out.push(t === 'null' ? `? ${p}` : t); here = then; } return [out.every((o) => o[0] === '?') ? 'null' : out.join(' & '), here]; }
  }
  const inApp = pageIn(w), kind = piece(inApp?.text ?? w); if (kind) return [`writes ${kind}${inApp ? ` in ${inApp.app}` : ''}`, k];
  const video = lead(w, site), clip = clipAsk(w, site) ?? (video && !video.shorter ? { what: video.what } : null), tube = `tube ${clip?.what}`, there: Place = { ...k, app: 'Google Chrome', site: 'youtube', video: true };
  if (clip && !clip.loose) return [tube, there]; const app = video ? null : maybeApp(w); if (app) return [`maybe ${app.name}`, k]; if (clip) return [tube, there];
  if (video) return [`channel ${video.what}`, k];
  if (k.mac && videoAsk(w)) return ['edits video', k]; const art = sceneFrom(w) ?? sceneFrom(w, true); if (art) return ['draws', k];
  return ['null', k];
}

const say = (x: string) => { const i = x.search(/(?:^| )say /); return i < 0 ? -1 : x.indexOf('say ', i) + 4; };
const fits = (want: string, got: string) => { const i = say(want); return want === got || i >= 0 && got.slice(0, i) === want.slice(0, i) && got.slice(i).toLowerCase().includes(want.slice(i).toLowerCase()); };
function* rows(table: string): Generator<[string, string]> { let where = 'mac'; for (const line of table.trim().split('\n')) if (line[0] === '@') where = line.slice(1); else yield [where, line]; }

const said = `
@mac
can you make this full skreen => window full
put it in full scream mode please => window full
make this window fill up the screen => window maximize
minimise it no wait maximise it => window maximize
could you just shove this to the right side => window right
snap this window to the left half please => window left
put chrome on the left and excel on the right => window left Google Chrome + window right Microsoft Excel
stick word on the left hand side => window left Microsoft Word
move safari to the right side of the screen => window right Safari
get out of full screen will you => window leave
exit the full skreen => window leave
i want this window in the middle => window center
minimize whatsapp for me => window minimize WhatsApp
minimize excel and open word => window minimize Microsoft Excel + app Microsoft Word
make notes bigger => window maximize Notes
can you open up spotify real quick => app Spotify
opan whatsapp => app WhatsApp
open what's app => app WhatsApp
fire up excel => app Microsoft Excel
pull up my calendar => app Calendar
could u open the notes app for me => app Notes
open chrome no sorry open safari => app Safari
open chrome i mean safari => app Safari
open safari actually no open brave => app Brave Browser
open whatsapp and spotify and notes => app WhatsApp + app Spotify + app Notes
open facetime then open messages => app FaceTime + app Messages
close whatsapp and spotify => quit WhatsApp + quit Spotify
open instagram => instagram.com
open face book please => facebook.com
go to youtube dot com => youtube.com
take me to flipkart => flipkart.com
open the bbc website => bbc.com
open irctc => irctc.co.in
open amazon dot in => amazon.in
open google maps => maps.google.com
open my google drive => drive.google.com
open g mail => mail.google.com
open g mail and youtube => mail.google.com + youtube.com
open chat g p t => chatgpt.com
open gov dot uk => gov.uk
open hdfc bank => maybe hdfc bank
open discord => maybe discord
open vlc please => maybe vlc
open downloads and find the invoice => folder downloads & ? find the invoice
go to my pictures => folder pictures
show me my desktop => folder desktop
turn it up => volumeup x2
turn the volume way up => volumeup x6
crank up the volume => volumeup x2
volume up => volumeup x2
sound up a little => volumeup x2
its too loud => volumedown x2
its too quiet => volumeup x2
lower the music a bit => volumedown x2
set the volume to 30 percent => volumedown x16 + volumeup x5
set volume to 70 => volumedown x16 + volumeup x11
volume 20 percent => volumedown x16 + volumeup x3
half volume => volumedown x16 + volumeup x8
max volume => volumeup x16
volume to max => volumeup x16
put volume at eighty percent => volumedown x16 + volumeup x13
mute it please => mute
un mute => volumeup
unmute my laptop => volumeup
turn off the sound => mute
dim the screen => brightnessdown x3
screen is too bright => brightnessdown x3
brightness down a lot => brightnessdown x6
lock my mac book => ctrl+cmd+q
lock the screen please => ctrl+cmd+q
take a screen shot => cmd+shift+3
grab a screenshot => cmd+shift+3
go to bluetooth settings => settings:bluetooth
take me to the sound settings => settings:sound
open battery setting => settings:battery
open keyboard settings => settings:keyboard
open notification settings => settings:notifications
show me the storage settings => settings:storage
open system preferences => app System Settings
open privacy and security settings => settings:privacy
check for software updates => settings:updates
change my desktop background => settings:wallpaper
pause the music please => playpause
stop the song => playpause
resume the song => playpause
play the next track => nexttrack
play some arijit singh songs => tube arijit singh songs
resume => playpause
find my cv => file named cv
where is my cover letter => file named cover letter
open the pdf i just downloaded => file download
open the last file i downloaded => file download
show me the photo i downloaded => file download
open the file called rent agreement => file named rent agreement
find a file named tax return 2025 => file named tax return 2025
open the excel file named expenses => file named expenses
find the marketing presentation => file named marketing
open the lease agreement pdf => file named lease agreement
search for wireless earbuds on amazon => amazon.com wireless earbuds
search amazon for a phone stand => amazon.com a phone stand
look for running shoes on flip kart => flipkart.com running shoes
search best buy for monitors => bestbuy.com monitors
look up black tea on wikipedia => en.wikipedia.org black tea
youtube search how to fix a leaky tap => youtube.com how to fix a leaky tap
search youtube for guitar lessons for beginners => youtube.com guitar lessons for beginners
find yoga videos on youtube => youtube.com yoga videos
serch for pasta recipes on youtube => youtube.com pasta recipes
open youtube and search for ms dhoni best sixes => youtube.com ms dhoni best sixes
go to amazon and search for a rain jacket => amazon.com a rain jacket
go to flipkart and look for a pressure cooker => flipkart.com a pressure cooker
open safari and search for train times to leeds => app Safari + web train times to leeds
open youtube and play despacito => youtube.com & tube despacito
open youtube and play the avengers doomsday trailer in full screen => youtube.com & tube avengers doomsday trailer & window full
play the avengers trailer on youtube and make it full screen => tube avengers trailer & window full
google how to renew a uk passport => web how to renew a uk passport
google pixel 9 price => web pixel 9 price
google translate => translate.google.com
look up the capital of peru => web the capital of peru
search the web for best dentist in hartford => web best dentist in hartford
search my email for the word invoice => gmail invoice
find the cheapest usb c cable on amazon => shop amazon price: usb c cable
find me the cheapest air fryer on walmart => shop walmart price: air fryer
whats the best rated coffee maker on amazon => shop amazon rating: coffee maker
show me laptops under 50000 on flipkart => shop flipkart fit <50000 only: laptops
find phones between 10000 and 20000 on flipkart => shop flipkart fit >10000 <20000 only: phones
find headphones under $50 with 4 stars on amazon => shop amazon rating <50 4* only: headphones
order a mac book air on best buy => shop bestbuy fit order: mac book air
buy a yoga mat on target => shop target fit order: yoga mat
order the cheapest phone case on amazon => shop amazon price order: phone case
add a water bottle to my amazon cart => shop amazon fit cart: water bottle
buy nike air force 1 on nike.com => shop nike fit order: nike air force 1
order dog food from chewy => shop chewy fit order: dog food
buy me a kettle from argos => shop argos fit order: kettle
apple stock price => web apple stock price
write a review for the blender i bought on amazon => writes review
write a product description for my etsy shop => writes description
add 15 and 27 => say 42
write an email to my boss about being late => writes email
write an email to the bank asking for my statement => writes email
compose a new mail => mail.google.com/mail
show unread mails from yesterday => gmail is:unread after:2026/12/22 before:2026/12/23
find emails from amazon about my refund => gmail from:amazon refund
find the email from priya about the wedding => gmail from:priya wedding
search my inbox for boarding pass => gmail boarding pass
show me the emails i sent last week => gmail in:sent after:2026/12/14 before:2026/12/21
find emails with attachments from my accountant => gmail from:accountant has:attachment
message maya on whatsapp that im running late => message WhatsApp maya: im running late
text mom i'll be there in 10 minutes => message Messages mom: i'll be there in 10 minutes
tell ravi on slack that the build is done => message Slack ravi: the build is done
whatsapp dad happy birthday => message WhatsApp dad: happy birthday
send hi to priya on whatsapp => message WhatsApp priya: hi
send a whatsapp message to neha saying call me when free => message WhatsApp neha: call me when free
text my wife im leaving now => message Messages wife: im leaving now
call me sai => fact Their name is Sai
remind me to call the dentist at 3 => 12-23 15:00: Remind me to call the dentist
remind me tomorrow at 9 to send the invoice => 12-24 09:00: Remind me to send the invoice
remind me in half an hour to check the rice => 12-23 10:30: Remind me to check the rice
remind me in 15 mins to leave => 12-23 10:15: Remind me to leave
remind me every day at 9 pm to take my pills => daily 21:00: Remind me to take my pills
remind me to stretch every hour => every 60: Remind me to stretch
remind me to water the plants every sunday morning => 0 08:00: Remind me to water the plants
remind me about rent on friday at 10 am => 12-25 10:00: Remind me about rent
remind me on monday at 8 to pay the fees => 12-28 08:00: Remind me to pay the fees
remind me to call sam at 5 no 6 => 12-23 18:00: Remind me to call sam
set a timer for 5 mins => 12-23 10:05: Remind me that the timer is done: 5 minutes
set a ten minute timer => 12-23 10:10: Remind me that the timer is done: 10 minutes
timer for 45 minutes please => 12-23 10:45: Remind me that the timer is done: 45 minutes
put a timer on for twenty minutes => 12-23 10:20: Remind me that the timer is done: 20 minutes
timer for the eggs 7 minutes => 12-23 10:07: Remind me that the timer for eggs is done: 7 minutes
set an alarm for 6 am tomorrow => 12-24 06:00: Wake me up
alarm at 5 30 pm => 12-23 17:30: Remind me that it is 5:30 PM
wake me up at 7 => 12-24 07:00: Wake me up
alarm company near me => near alarm company
every morning at 8 tell me the weather => daily 08:00: Tell me the weather
every monday at 10 am open zoom => 1 10:00: Open zoom
every day open youtube => time?
tell me when this page changes => watch change: this page
tell me when the price drops below 100 dollars => watch number 100: the price
let me know when tickets are available on this page => watch text available: tickets
keep checking this page every 5 minutes => watch change: this page
watch repair near me => near watch repair
my name is priya => fact Their name is Priya
remember that i work from home on fridays => fact They work from home on fridays
i live in hartford => fact They live in hartford
i hate mondays => fact They hate mondays
what's 18 percent of 2450 => say 441
whats 15 percent off 80 dollars => say 68
twenty percent of 350 => say 70
7 times 8 => say 56
what is 144 divided by 12 => say 12
what's 1250 plus 18 percent => say 1,475
45 plus 55 minus 20 => say 80
what is 3.5 times 12 => say 42
12 into 15 => say 180
whats 1,200 divided by 8 => say 150
100 minus 37.50 => say 62.5
split 96 dollars between 3 of us => say 32
split 1800 rupees among 4 people => say 450
what is the square root of 81 => say 9
double 75 => say 150
half of 90 => say 45
24 7 pharmacy near me => near 24 7 pharmacy
10 miles in km => say 16.09 kilometers
how many feet in a mile => say 5,280 feet
6 feet in cm => say 182.88
5 kg in pounds => say 11.02
100 fahrenheit in celsius => say 37.8
350 f to c => say 176.7
2 cups in ml => say 473
3 lakh in million => say 0.3 million
how many days in march => say 31 days
500 rupees in dollars => web 500 rupees to dollars + say **Exchange rates
convert 20 pounds to dollars => web 20 pounds to dollars + say **Exchange rates
whats the time in london => say 3:00 PM
time in sydney => say 2:00 AM
what time is it in dubai right now => say 7:00 PM
whats the date today => say December 23
what day is it tomorrow => say Thursday
what day is christmas => say Friday
how many days till new year => say 9 days
how many days until valentines day => say 53 days
how many weeks till march 1 => say 9 weeks
whats the weather in pune => web weather in pune
hows the weather today => web weather today
weather tomorrow => web weather tomorrow
is it going to rain today => web weather today
will it snow in boston tomorrow => web weather in boston tomorrow
whats the temperature outside => web temperature outside
directions to the nearest hospital => dir the nearest hospital
directions from hartford to boston => dir hartford > boston
how far is agra from delhi => dir delhi > agra
coffee near me => near coffee
find a pharmacy near me => near pharmacy
nearest petrol station => near petrol station
restaurants near me open now => near restaurants open now
take me to the airport => dir airport
navigate to 42 main street hartford => dir 42 main street hartford
show me the way to san jose song => tube way to san jose song
show me pictures of the grand canyon => pics the grand canyon
latest news => news.google.com
news about the elections => news.google.com the elections
bitcoin price => web bitcoin price
gold rate today => web gold rate today
ipl score => web ipl score
good morning asku => say Hi!
thank you so much => say welcome
what can you do => say Of course
are you there => say Yes, I hear you
roll the dice => say 
pick a number between 1 and 100 => say 
how do you spell restaurant => say restaurant
spell accomodate => say accommodate
draw a cat on a hill => draws
write a poem about the sea => writes poem
write a short story about a lost dog => writes short story
make a packing list for goa => writes packing list
give me a recipe for banana bread => writes recipe
write a script for my youtube video => writes script
make a plan => writes plan
create a new google doc => docs.new
open calculator and do 25 times 4 => app Calculator + esc + type 25*4 + say 100
open maps and search for coffee => maps://?q=coffee
open chrome search for shoes on amazon => app Google Chrome + amazon.com shoes
open calendar and show next week => app Calendar + cmd+t + cmd+2 + cmd+right
turn the volume up and play some music => volumeup x2 + playpause
mute it and lock the screen => mute + ctrl+cmd+q
open notes and then open safari and then full screen => app Notes + app Safari + window full
close safari open chrome and go to gmail => quit Safari + app Google Chrome & mail.google.com
turn it down and pause => volumedown x2 + playpause
open spotify and make it full screen => app Spotify + window full
open youtube search for cooking videos and play the first one => youtube.com cooking videos & result 1
whats the weather and whats the time => web weather + say It’s 10:00
open gmail and find the email from sam => gmail from:sam
take a screenshot and open my downloads => cmd+shift+3 + folder downloads
my favourite colour is green => fact Their favourite colour is green
my birthday is on march 5 => fact Their birthday is on march 5
i use brave as my browser => fact They use brave as their browser
i speak telugu and hindi => fact They speak telugu and hindi
i work at a school => fact They work at a school
keep in mind that i am allergic to nuts => fact They are allergic to nuts
at 7 am tomorrow open my email => 12-24 07:00: Open my email
in 5 minutes summarise world war 2 => 12-23 10:05: Summarise world war 2
in 10 minutes play some music => 12-23 10:10: Play some music
in an hour tell me to take a break => 12-23 11:00: Tell me to take a break
today at 4 pm open zoom => 12-23 16:00: Open zoom
tonight at 9 play the news => 12-23 21:00: Play the news
every sunday at 6 pm remind me to call grandma => 0 18:00: Remind me to call grandma
every 45 minutes remind me to look away from the screen => every 45: Remind me to look away from the screen
check the price of iphone 17 every hour until it drops below 700 => watch number 700: the price of iphone 17
watch this video until it reaches 1 million views => watch number 1000000: this video
show me the money scene => tube money scene
show me my calendar => app Calendar
where is the nearest atm => near atm
parking near me => near parking
jobs near me => near jobs
play the song from titanic => tube song from titanic
play peppa pig on youtube => tube peppa pig
run chkdsk => maybe chkdsk
hide chrome => window minimize Google Chrome
bigger => window maximize
youtube how to change a tyre => youtube.com how to change a tyre
open youtube sorry i meant spotify => app Spotify
open notes wait open reminders => app Reminders
play sorry by justin bieber on youtube => tube sorry by justin bieber
search for sorry in telugu on google => web sorry in telugu
turn up the volume sorry turn it down => volumedown x2
mute no unmute => volumeup
open excel no word => app Microsoft Word
no i said open safari => app Safari
open safari, chrome and brave => app Safari + app Google Chrome + app Brave Browser
close safari and photos and mail => quit Safari + quit Photos + quit Mail
open notes and reminders and add milk => app Notes + app Reminders & ? add milk
start spotify and whatsapp please => app Spotify + app WhatsApp
open youtube play something funny => youtube.com & ? play something funny
open google search for cheap hotels in goa => web cheap hotels in goa
open whatsapp turn the volume down => app WhatsApp + volumedown x2
open brave put it on the left => app Brave Browser + window left
open safari make it full screen => app Safari + window full
go to youtube search for minecraft => youtube.com minecraft
open word full screen => window full Microsoft Word
could you maybe open spotify => app Spotify
id like you to open safari => app Safari
quickly open calculator => app Calculator
yeah so open excel yeah => app Microsoft Excel
open the excel => app Microsoft Excel
open finder and go to downloads => app Finder + folder downloads
open youtube music => maybe youtube music
open google => google.com
open my linkedin => linkedin.com
open the netflix app => netflix.com
open the amazon app => amazon.com
open the calculator and work out 15 percent of 640 => app Calculator + esc + type 15/100*640 + say 96
calculate 12 percent of 900 => say 108
how much is 17 times 23 => say 391
add 18 percent gst to 2500 => say 2,950
how long until christmas => say 2 days
weather in my hometown => web weather in my hometown
whats the weather like in london this weekend => web weather in london this weekend
take me to the nearest station => dir nearest station
take me to the train station => dir train station
directions to my house => dir my house
get directions to walmart in hartford => dir walmart in hartford
cinema near me => near cinema
anything fun near me => near anything fun
remind me at noon to eat => 12-23 12:00: Remind me to eat
remind me to feed the dog at 6 30 pm => 12-23 18:30: Remind me to feed the dog
remind me to check the oven in 10 mins please => 12-23 10:10: Remind me to check the oven
remind me in 2 hours that the meeting starts => 12-23 12:00: Remind me that the meeting starts
remind me every monday and thursday at 7 am to go to the gym => 14 07:00: Remind me to go to the gym
every night at 10 lock my screen => daily 22:00: Lock my screen
every weekday morning open my calendar => 12345 08:00: Open my calendar
at 6 pm play music => 12-23 18:00: Play music
tomorrow at 8 am read me the news => 12-24 08:00: Read me the news
let me know when the price goes under 500 => watch number 500: the price
notify me when this video hits 100k views => watch number 100000: this video
check the score every 5 minutes => every 5: Check the score
keep refreshing => watch change: this page
open up finder please mate => app Finder
i wanna open whatsapp => app WhatsApp
open messages actually no whatsapp => app WhatsApp
open facetime, no hang on, open zoom => app zoom.us
close mail please => quit Mail
put notes on the right and safari on the left => window right Notes + window left Safari
bring this window to the middle of the screen => window center
centre the window => window center
open my downloads and then my documents => folder downloads + folder documents
open reddit and linkedin => reddit.com + linkedin.com
open bbc dot co dot uk => bbc.co.uk
open disney plus => disneyplus.com
open google flights => google.com/travel/flights
open youtube shorts => youtube.com/shorts
turn the brightness right down => brightnessdown x3
knock the volume down a touch => volumedown x2
volume at 40 percent please => volumedown x16 + volumeup x6
bump the volume up => volumeup x2
sound off => mute
sound on please => volumeup
grab me a screenshot of the whole screen => cmd+shift+3
open display settings and bluetooth settings => settings:display + settings:bluetooth
search etsy for handmade candles => etsy.com handmade candles
find vintage lamps on ebay => ebay.com vintage lamps
look up the great fire of london on wikipedia => en.wikipedia.org the great fire of london
search spotify for bollywood workout => open.spotify.com/search/bollywood workout
google cheap flights from manchester to delhi => web cheap flights from manchester to delhi
show me photos of labrador puppies => pics labrador puppies
find the cheapest 32 inch monitor on best buy => shop bestbuy price: 32 inch monitor
show me sarees under 2000 on flipkart => shop flipkart fit <2000 only: sarees
buy a hoodie from adidas => shop adidas fit order: hoodie
order airpods pro on amazon => shop amazon fit order: airpods pro
tv under 30000 rupees on croma => shop croma fit <30000 only: tv
message arjun on slack that the demo is at 4 => message Slack arjun: the demo is at 4
text dad happy anniversary => message Messages dad: happy anniversary
tell anita on whatsapp to bring the charger => message WhatsApp anita: bring the charger
find the mail from airtel about my bill => gmail from:airtel bill
show me important emails from this week => gmail is:important after:2026/12/21
write an email to my professor asking for an extension => writes email
write a toast for my brothers wedding => writes toast
make a grocery list for the week => writes grocery list
remind me at 4 to pick up the kids => 12-23 16:00: Remind me to pick up the kids
remind me to take the bins out tomorrow at 7 pm => 12-24 19:00: Remind me to take the bins out
remind me in 45 minutes to move the car => 12-23 10:45: Remind me to move the car
remind me every friday at 5 pm to submit my timesheet => 5 17:00: Remind me to submit my timesheet
set a timer for an hour and a half => 12-23 11:30: Remind me that the timer is done: 1 hour 30 minutes
set a 25 minute timer for studying => 12-23 10:25: Remind me that the timer for studying is done: 25 minutes
wake me up at 5 45 am => 12-24 05:45: Wake me up
every day at 8 30 open google news => daily 08:30: Open google news
tell me when this listing goes below 300 => watch number 300: this listing
what is 23 percent of 1900 => say 437
whats 640 divided by 16 => say 40
split 2700 between 6 => say 450
30 percent off 1499 => say 1,049.30
how many grams in an ounce => say 28.35 grams
convert 6 foot 2 to cm => say 187.96
15 stone in kg => say 95.25
how many days until halloween => say days
what day was june 3 2020 => say Wednesday
time in singapore right now => say 11:00 PM
whats the weather in edinburgh tomorrow => web weather in edinburgh tomorrow
will it be cold tonight => web weather tonight
nearest atm => near atm
vegan restaurants near me => near vegan restaurants
directions from leeds to york => dir leeds > york
how long will it take to drive to chicago => dir chicago
silver price today => web silver price today
200 dirhams in rupees => web 200 dirhams to rupees + say **Exchange
my name is daniel => fact Their name is Daniel
i work in marketing => fact They work in marketing
mute and minimise chrome => mute + window minimize Google Chrome
play some music and turn it up => playpause + volumeup x2
open maps and find parking => maps://?q=parking
@page
open an other tab => cmd+t
open one more tab => cmd+t
gimme a new tab => cmd+t
new tab and go to gmail => cmd+t + mail.google.com
open a new tab and search for cheap flights to goa => cmd+t + web cheap flights to goa
shut this tab => cmd+w
reopen that tab => cmd+shift+t
bring back the last tab => cmd+shift+t
go to the third tab => cmd+3
switch to tab 2 => cmd+2
go too the next tab => ctrl+tab
previous tab => ctrl+shift+tab
open an incognito window => cmd+shift+n
open a private window and search for gifts for my wife => cmd+shift+n + web gifts for my wife
go back please => cmd+[
reload => cmd+r
refresh this for me => cmd+r
scroll down a little => scroll 5
scroll a bit down => scroll 5
scrol down => scroll 12
scroll up more => scroll -12
go all the way down => cmd+down
go to the bottom of the page => cmd+down
jump to the top => cmd+up
page down => scroll 12
zoom out a bit => cmd+-
zoom in more please => cmd+=
set zoom to 100 => cmd+0
find the word refund on this page => cmd+f + type refund
search for shipping on this page => cmd+f + type shipping
save this page to bookmarks => cmd+d
copy that => cmd+c
paste => cmd+v
select everything => cmd+a
undo => cmd+z
open downloads in chrome => cmd+shift+j
search for best biryani in hyderabad => web best biryani in hyderabad
search best biryani in hyderabad => web best biryani in hyderabad
find contact on this page => cmd+f + type contact
go to the bottom and click next => cmd+down & ? click next
scroll to the top and refresh => cmd+up + cmd+r
refresh and scroll down => cmd+r + scroll 12
close this tab and open a new one => cmd+w & ? open a new one
close this tab and go back => cmd+w + cmd+[
next tab and refresh it => ctrl+tab + cmd+r
copy this and paste it in notes => cmd+c & ? paste it in notes
make this page bigger => window maximize
make it a bit bigger => window maximize
new tab and open youtube => cmd+t + youtube.com
new window please => cmd+n
new tab and search for vegan recipes => cmd+t + web vegan recipes
open another tab for me => cmd+t
switch to the fourth tab => cmd+4
move to the previous tab => ctrl+shift+tab
scroll down a bit more => scroll 5
find opening hours on this page => cmd+f + type opening hours
go back and refresh => cmd+[ + cmd+r
reload this page please => cmd+r
@win
open notepad => app Notepad
open edge => app Microsoft Edge
open settings please => settings:home
open wi-fi settings => settings:wifi
minimise all windows => win+d
show desktop => win+d
switch to the other window => alt+tab
make this window full screen => window full
screen shot => win+printscreen
open task manger => app Task Manager
lock the pc => lock
open the downloads folder => folder downloads
volume up a bit => volumeup x2
open new tab => ctrl+t
close window => ctrl+shift+w
reopen closed tab => ctrl+shift+t
zoom out => ctrl+-
windows cleaning service near me => near windows cleaning service
@shop
sort it by price low to high => refine Lowest price first
cheapest first please => refine Lowest price first
show me the highest rated first => refine Best rated first
sort by newest => refine Newest first
only under 30 dollars => refine Only up to $30
show only the ones under $25 => refine Only up to $25
between 20 and 40 dollars => refine Only $20 to $40
under 50 => refine Only up to $50
search for a keyboard instead => amazon.com a keyboard
search for keyboards => amazon.com keyboards
sort by customer reviews => refine Best rated first
under $40 please => refine Only up to $40
@youtube
open the 3rd video => result 3
play the first one please => result 1
click on the second video => result 2
play number four => result 4
search for lofi hip hop => youtube.com lofi hip hop
search for the interstellar soundtrack and play it => youtube.com the interstellar soundtrack & result 1
play the hindi one => tube hindi
play the most viewed arijit singh song => most viewed: arijit singh song
play some old hindi songs => tube old hindi songs
play believer by imagine dragons => tube believer by imagine dragons
put on peppa pig => tube peppa pig
watch the ipl highlights => tube ipl highlights
open mr beast's channel => channel mr beast
go to my watch later => youtube.com/playlist
open the fourth one => result 4
search for piano covers => youtube.com piano covers
@video
go too ware thor is fighting => scene: thor is fighting
skip to the part where they kiss => scene: they kiss
find the scene with the dinosaur => scene: the dinosaur
go to the first time iron man shows up => scene first: iron man shows up
take me to the car chase => scene: car chase
where the hulk smashes loki => scene: the hulk smashes loki
skip to the end credits => scene: end credits
go to 2:35 => at 155
jump to 1 minute 20 => at 80
go to the 5 minute mark => at 300
skip to ten minutes => at 600
skip ahead 30 seconds => l x3
go back 10 seconds => j
go back twenty seconds => j x2
rewind a bit => j
forward 10 secs => l
start it over => 0
start from the beginning => 0
play it again from the start => 0
go to the middle of the video => 5
slow it down => shift+,
captions on please => c
turn off the subtitles => c
full skreen => window full
go full screen => window full
pause this => playpause
continue playing => k
mute this video => m
turn it up a bit => volumeup x2
next video please => nexttrack
go to the last fight and then pause => scene last: fight & playpause
go to where the hero enters and make it full screen => scene: the hero enters & window full
go to the part where the car blows up please => scene: the car blows up
take me to where they fight on the bridge => scene: they fight on the bridge
show me when hulk comes => scene: hulk comes
go to the funny part => scene: funny
go to one hour ten minutes => at 4200
play from 3:20 => at 200
jump ahead a little => l
louder please => volumeup x2
go to where he says i am iron man => scene: he says i am iron man
pause and minimise => playpause + window minimize
go to the kitchen scene and make it full screen => scene: kitchen & window full
exit full screen and pause => window leave + playpause
subtitles => c
volume 50 percent => volumedown x16 + volumeup x8
go to where the dragon appears => scene: the dragon appears
skip to 4 minutes 10 seconds => at 250
rewind 20 seconds => j x2
go back to the start => 0
where the villain dies => scene: the villain dies
speed it up => shift+.
put subtitles on => c
@found
no the other one => another
wrong scene => another
thats not it => another
not this fight => another
@word
write a leave letter for two days => writes letter
write a thank you note to my teacher => writes note
write an essay about global warming => writes essay
print this document => cmd+p
select all and make it bold => cmd+a & ? make it bold
open word and write a letter to my school => writes letter in Microsoft Word
open notes and write a shopping list => writes shopping list in Notes
go to the end of the document => cmd+down
@excel
open excel and make a list of 5 countries => app Microsoft Excel & writes list
undo => cmd+z
copy that => cmd+c
`;
/** These sound like a quick command, or need eyes and thought. Every one belongs to the model. */
const model = `
@mac
make the font bigger / make my logo bigger / maximize my chances of getting a visa / minimize the risk section in my report / expand the abbreviation nasa / full screen recording of my game
half of my screen is black / put the milk on the left in the fridge note / move the meeting to the left column / why is my window so small / get me the calculator / i need the calculator app / quit zoom
close word without saving / quit complaining and write my essay / close the deal email template / open minded people list in excel / open source alternatives to photoshop
open ended questions for my interview / open house checklist for sunday / open mic night near dallas / open up about your feelings / open my heart by yolanda adams / open the door for my package
open and shut case meaning / opening line for my cover letter / start a business plan for my bakery / run a background check on my tenant / run me through the steps to apply for a passport
launch party ideas for our app / switch to a vegetarian diet plan / go to bed reminder ideas / go to market strategy for my startup / close friends birthday party ideas / close reading of hamlet act 3
start with the first question and answer it / bring up the budget in my email to sam / open steam and update my games / open recent files / open the file i was working on yesterday
i cant hear anything / i can't hear it make it louder / silence my phone / turn off sound notifications for slack / sound of music cast / volume of a sphere with radius 3
volume 2 of the harry potter series / increase the volume of sales in the report / turn up at 6 for the party message to sam / lower my electricity bill / raise the budget by 10 percent
mute the group chat with my cousins / brighter colours for my poster / make the photo brighter / darker shades of blue / lock my door / lock cell a1 / lock this note
take a screenshot and send it to ravi / take a screenshot of the second monitor / where do screenshots go / take a picture of me / open camera settings on my canon / change the bluetooth name of my mac
turn wifi off and on again / is my wifi working / connect to the wifi called home 5g / turn on night shift / set display to never sleep / restart / shut down the project / log me out
check for updates on my visa application / update my mac / set my wallpaper to this picture / how much storage do i have left / empty the bin / stop it / skip this one / play that song again
put on some lo fi beats / play taylor swift / play the news / play a game with me / play devils advocate on my plan / play dates for my toddler / play it cool text to my ex / pause my subscription
stop the music at 11 / next week plan / next steps for my visa / previous employment section of my resume / resume template for a nurse / make my resume shorter / update my resume with the new job
find the pdf from my landlord / rename my latest download / delete the last file i downloaded / make a new folder called taxes / move all pdfs to a folder / find duplicates in my photos
download the pdf / zip these files / send my resume to hr / file my taxes / file a complaint with the bank / photos of my trip to goa / word document about climate change / find a standing desk on ikea
open spotify and play some jazz / google it / search for flights from delhi to london / gaming laptops under 1000 dollars on best buy / order 2 lamps on amazon
order my usual from dominos / order the names alphabetically / order these numbers from smallest to largest / in order to pass i need 60 on the final / my order is late write them an email
where is my order / track my amazon order / cancel my flipkart order / return the shoes i bought on amazon / buy or rent a house in austin / buy low sell high meaning
buy more time with my landlord email / should i buy the iphone on amazon or best buy / compare iphone prices on amazon and flipkart / is it cheaper on amazon / cheapest way to get to london
cheapest day to fly to india / best buy or walmart for tvs / best rated movies of 2025 / target audience for my app / amazon rainforest facts / amazon interview questions / apple pie recipe
etsy shop name ideas / sell my old phone on ebay / get a refund from amazon / add a chart to the report from the sales tab / add my brother to the family group
write a mail to my landlord about the broken heater / new email / check mail / did ravi reply to my email / reply to the last mail saying ok / forward the invoice email to accounts
delete all promotional emails / unsubscribe me from these emails / email maya that the meeting moved to 4 / email marketing tips / how many emails did i get today
find the email address of the support team / message sam / message sam about the thing / send this to sam / tell sam a joke / tell me a story / text the plumber to see if he can come tomorrow
text from my bank says my card is blocked / whatsapp web not working / whatsapp my location to dad / call mom / call the restaurant and book a table for 4 / message in a bottle lyrics
text size on my phone / slack off all day today / remind me to buy milk / remind me what we talked about / remind me who won the world cup in 2011 / wake me up when september ends lyrics
every time i open my laptop it freezes / every student in the list needs a certificate / each row should have a total / daily routine for a night shift worker / on tuesday i have an exam help me study
at 5 feet 10 what should i weigh / tomorrow is my interview give me tips / tonight ill cook pasta what wine goes with it / in 20 minutes i have a call summarise this / today was a rough day
keep an eye on the baby / keep it short / keep the change meaning / watch the kids schedule for saturday / check this essay for mistakes / check my grammar / check if ravi replied
check the oven temperature for cookies / wait for me text to sam / follow up with the recruiter / track changes in word / track my spending this month / if it rains tomorrow what should i do
when is diwali this year / i am vegetarian remember that / i like how this looks / i love you too reply to her / i want to cancel my gym membership / i need to lose 5 kilos by march
my dog is sick what should i do / my boss is asking for the report write something / i use excel a lot teach me pivot tables / i work with this file every day how do i lock it
i study better at night make me a timetable / split 150 by 3 with 20 percent tip / tip on 48 dollars / what's half past 3 plus 40 minutes / divide the class into 4 groups
divide 12 cookies between 5 kids fairly essay / times square hotels / plus size dresses / 2 in 1 laptops / 9 11 anniversary / 50 50 chance meaning / 911 / convert this pdf to word
convert my file to mp3 / what time does the store close / what time is my flight / time flies like an arrow meaning / time management tips / time zone difference between india and texas
how many days till my birthday / date ideas for this weekend / day trip from london / weather the storm meaning / under the weather text to my boss / temperature to bake a potato
how do i get from kings cross to heathrow / indian restaurants near times square / take me through the steps / take me to church lyrics / navigate the job market as a fresher / route 66 trip plan
how far along is my application / map out my week / show me pictures of my last trip / good news email to the team / break the news to my parents / india vs australia score / credit score meaning
thank you email to my interviewer / hello world in python / good night / help me with my homework / nevermind / pick a name for my dog / spell check this / draw up a contract for my tenant
draw a conclusion from this data / draw the curtains on this chapter / picture this scene and describe it / image of success essay / make a poster for our diwali party / design a logo for my cafe
write down my wifi password / write back to him / write off the loan / make a list of all files in my downloads / make a reservation for two / make up a password / make sense of this error
create an account on canva / create a meeting for tomorrow at 3 with sam / create a new folder / open whatsapp and tell maya im late / edit my essay / edit the video to make it shorter
summarise the page and email it to me / can i open a savings account online / can i close my account without a fee / should i open with a joke / how do i make a window full screen
how do i mute someone on zoom / why does chrome keep closing / my computer is really slow today / my printer is not working / my wife is flying in tomorrow book a cab / my job is killing me
my son is learning fractions make him a worksheet / i don't like this one show me another / i don't use facebook anymore how do i delete it / i live near a train line and cant sleep
i am a student can i get a discount on spotify / i eat too much sugar help / i like the second one better / i love this song / i hate this font / i prefer the blue one / remember the milk app
don't forget to lock the door / at 3 people joined the call / at 50 percent off is it worth it / tomorrow at 10 i have a dentist appointment / today at 4 we lost the game
every day this week i felt tired / every other friday payroll schedule / daily standup notes template / each friday we have lunch together write an invite / on friday at 5 i leave for goa
on my way text to dad / watch the match with me / watch out for typos in my essay / look at this page and tell me what it says / look after my dog instructions
wait until the download finishes and then open it / keep track of what i spend / keep the window open / keep this between us / keep calm and carry on poster / stop at 6 / follow these steps
monitor stand under 40 dollars on amazon / monitor size for a small desk / refresh the kitchen on a budget / track pants for men on myntra / order cake for my moms birthday / order of operations
order a cab to the airport / order the report by date / order the books on my list by author / order history on amazon / buy tickets for the 8 pm show / buy the one with more reviews
buy her something nice from tiffany / get milk on the way home / get out of my contract on good terms / get rid of the red eye in this photo / purchase order template in word
add sugar to the recipe on page 2 / add subtitles to my video / text her that im on the way / text alignment in css / message from the principal to parents / tell my team on slack that standup is at 10
tell me about the avengers / tell everyone the party is off / ask ravi how he is / ask me five questions about history / send flowers to mom / send the last screenshot to priya on whatsapp
send a message to the family group on whatsapp saying dinner at 8 / say hi to everyone for me / call off the wedding speech / call me when it is done / call me crazy but i like it / take me home
take me through this contract / take me out of this mailing list / take a note / take a break reminder / take this window and put it left / show me how to tie a tie / show me what you can do
show me the cheapest / show me the wifi password / show me nearby parks / show the desktop icons bigger / where can i eat near me / where is my phone / where is france / who is near me
is there a gym near me / nothing near me works / way to go / way to a mans heart meaning / route planner app / directions for making rice / directions on the medicine bottle
navigate back to the last page / go home / go again / go live on instagram / go away / go to 5 / go for the cheaper one / go to where i was / new york / new year resolution ideas
new tab extension for chrome / next to normal tickets / next door is loud what can i do / play the guitar in a week plan / play with the colours a bit / play the part of an interviewer
play my workout playlist / play something / play music from the 90s / play cricket near me / stop playing / start again / start my computer faster / start the car / run a marathon plan
run for office speech / launch the rocket scene / launch date for the iphone / open the window its hot / open the box / open bracket close bracket / open the first link / open the mail from hr
open the settings of whatsapp / open the gate email to residents / open position at google / open air cinema london / open relationship advice / open the pod bay doors / open new account at chase
open that pdf / open last tab / open my last email / open a jar tips / close call story / close to home / close the sale tips / close the lid / close captioning / exit interview questions
exit strategy / quit my job letter / quit smoking plan / hide my ip / hide the second column / maximum loan i can get / minimum wage in texas / full name of gandhi / full moon tonight
full body workout / half marathon training / left handed scissors / right to work letter / split the screen between chrome and word / split pdf into pages / split 3 ways / share my screen
share price of infosys / time to go / time table for my exams / date format in excel / date of the battle of hastings / 100 days of code / 20 questions game / 5 star hotels in goa / 3 idiots
2012 movie / 10 to the power 3 / 90 day fiance / 1984 summary / print money joke / paste special in excel / copy my boss on the email / copy cat recipes / undo my mistake email to client
cut my video in half / select a winner / save the whales essay / save money tips / find my friends / find x if 2x plus 3 is 9 / find me a flat in london / find my iphone / find nemo / find the pdf
find out who won / search party meaning / search my documents for the lease / search my name / look up from your phone / look up my flight / google sheets formula for average / google my symptoms
youtube is not loading / search for cats no wait search for dogs / close spotify actually leave it open / open the door no wait / turn it up no down / i mean what is the point / no open notes
open whatsapp slack and spotify / open mail and calendar side by side / close chrome turn off the lights / open calendar go to next month / would you mind opening whatsapp
right open chrome then / open my excel sheet from yesterday / open excel sheet / open photos from last summer
open music festival tickets page / open calendar invite from sam / open messages from my wife / open notes about the project / open maps to my moms house / open mail merge in word / open chrome settings
open safari extensions / open a restaurant business plan / open an umbrella company / open the last document / open the third email / open up / 2500 plus gst
a hundred and fifty plus seventy / minus 5 degrees outside / divide and conquer algorithm / add salt to taste meaning / half a dozen eggs / double check my essay / double 40 percent
3 of us are going to goa / 1 on 1 with my manager notes / 7 wonders of the world / what is 5 star safety rating / how many calories in 2 eggs / how many cups of coffee is too much
how many people live in india / how many rupees do i need for a week in goa / whats the time difference between london and delhi / time in delhi and london / what time does arsenal play
what day should we meet / what day does thanksgiving fall on / how long until my package arrives / should i carry an umbrella tomorrow / is it hot in dubai in july / climate of kerala
take me to the last page / take me to my inbox / take me to the moon song / how do i get to the red fort / cheap hotels near charminar / near miss report template / who lives near me
is the bank near me open today / trains from manchester to london / cancel all my reminders / remind me / remind me to not forget / remind ravi to send the file / remind me when i get home to call mom
remind me to pay rent on the 1st / every day at 1 pm / every day i forget my keys / at 9 the shop opens / tomorrow i need to be early / in 1 hour i have an interview / in 30 days i turn 40
in 2 minutes explain gravity / timer 10 minutes / stop the timer / alarm for 7 / set an alarm for 7 am and 8 am / let me know if you need anything / tell me when to stop / tell me when the movie starts
tell me when the war ended / keep reading / keep playing / hiya can you get spotify open for me / pop open the calculator would you / let me see my photos / get safari out of the way
chuck chrome over to the left half / make spotify take up the whole screen / go on netflix / where are my bluetooth settings / pictures of autumn in vermont / get me the highest rated toaster on walmart
put a phone charger in my amazon cart / my order never arrived ask for a refund / close enough is good enough poster / open plan office pros and cons / open letter to my mp about buses
open the oven at 200 degrees and bake / start menu ideas for my cafe / start over from the second paragraph / run out of milk note for my flatmate / quit india movement summary
play it safe or take the job / play school near me fees / pause for thought blog titles / mute colours for a living room / volume discount letter to our supplier / full time jobs in leicester
half term activities for kids / left over rice recipes / right angle triangle formula / minimise the damage in this apology / search engine optimisation basics / find a rhyme for orange
find time for lunch with nina / show of hands question for my class / show me where i went wrong / buy one get one free poster / order in the court joke / add insult to injury meaning
remind him about the rent politely / remind me why i hired him / every little helps slogan / every time i save it crashes / at first i liked it / at 10 dollars a head can we afford 30 guests
in 3 words describe my brand / tomorrow never dies cast / timer keeps going off on my oven / i love my wife write her a card / i use a wheelchair is this place accessible
my city has no buses what can i do / my phone is dead can you ring it / message on a bottle for the wedding / text for a birthday invite / tell me how to tell my boss i quit
email list of vendors in a table / take me through my options / way too expensive reply to them / weather proof paint for a fence / time off request to my manager / 2 bedroom flats in croydon
split ends remedy / half of my team is on leave write a notice / 10 downing street history / copy editing rates / save our park petition / print shop near the station / refresh my cv
back pain exercises / next of kin form / watch strap for my casio / keep my mum posted / check in online for my flight / draw up a rota / take a letter to the bank
@page
new tap please / open three new tabs / close this tab and the next one / close the tab with my bank / close every tab except this one / close the tabs on the right / close it / get rid of this tab
i closed a tab by mistake bring it back / move this tab to a new window / pin this tab / mute this tab / duplicate this tab / tab key not working / what tabs do i have open / which tab is playing music
make a table with two tabs / go back to what you were doing / take me back to the google results / refresh my memory about world war 2 / refresh my resume wording
keep scrolling until you find the refund policy / scroll down to the comments / go down to the shops list / make the letters bigger i cant read / zoom meeting at 5 with ravi / zoom link for todays class
find the cheapest one on this page / find the mistake on this page / where does it say cancellation on this page / bookmark this / save this page as a pdf / print two copies / print only the first page
copy this link / paste without formatting / cut the crap and answer / select the best option for me / undo the last three changes / save it as final version 2 / save the date card for our wedding
history of the roman empire / show my history homework / clear my history / search that / search for it on amazon / find it cheaper / look for typos / look for the submit button
search this page for refund / find where it says price on this page / go to the login page / copy the link and send it to priya / open this in a new tab / open this link in safari / open link
make this smaller / zoom to 150 / fill this form for me / sign me in / accept the cookies / translate this to english / read it out / is this website safe / right to the bottom
@win
open my computer / windows key not working / windows 11 price / turn on narrator
@shop
not that one the black one / add it to the cart / buy it / sort my emails by date / sort out my life / filter coffee recipe / only the paranoid survive summary / put the cheapest one in the cart
which one should i get / is this any good
@youtube
open my playlist / what is this video about / who is the singer / second hand cars for sale / first aid for burns / top ten movies of all time / download this video / is this channel monetized
write a comment saying great video
@video
carry on / make it smaller / go to where i parked my car / go to where the comments are / where is thor from / when does the movie come out / who is fighting thor here
go to the part of the report about sales / skip school excuse note / skip the part where he sings / the part where he apologises should be in the email / play it in 1080p / change the speed to 1.5
turn on autoplay / like and subscribe / save this to watch later / share this with maya / go to the last scene / skip to the good part / skip intro / go 5 minutes ahead
who is this actor / whats this song / pause at the end / close this video / next one / play next / subtitles in hindi
@word
make this bold / make the title bigger / change the font to arial / type hello world / delete the last paragraph / find and replace colour with color / copy everything / translate this into spanish
add a table with 3 columns / check spelling / word count / insert a page break / new document / go to page 5
@excel
sum column b / make a budget for my trip to japan / sort column a / add a row for groceries 45 dollars / make the first row bold / delete row 4 / what is the total of column c / put 500 in b2
make a chart of sales by month / find the highest value / average of 10 20 and 30 / freeze the top row
`;
test('what is done without a model', () => {
  const wrong: string[] = []; for (const [where, line] of rows(said)) { const at = line.indexOf(' => '), words = line.slice(0, at), want = line.slice(at + 4), got = does(words, places[where]!); if (!fits(want, got)) wrong.push(`${where}: ${words}\n  want ${want}\n  got  ${got}`); }
  assert.deepEqual(wrong, []);
});
test('what only looks like a quick command', () => {
  const wrong: string[] = []; for (const [where, line] of rows(model)) for (const words of line.split(' / ')) { const got = does(words, places[where]!); if (got !== 'null') wrong.push(`${where}: ${words}\n  got  ${got}`); }
  assert.deepEqual(wrong, []);
});
test('what was taken back is never done', () => {
  for (const w of ['open chrome, no wait, close it', 'open safari, sorry, close it and open the third one', 'mute it, no wait, call my mom']) assert.deepEqual(parts(w), [w], w);
  for (const w of ['open chrome, no wait, close it', 'quit safari no wait leave it', 'open whatsapp and lock the box', 'close safari and burn it']) assert.equal(instant(w, { ...places.mac!, now }), null, w);
});

test('from real use: the thing first, and a "no no" in the middle', () => {
  const k = { apps: ['Brave Browser', 'Safari'], mac: true, site: 'youtube' as const, app: 'Brave Browser' }, does = (w: string) => JSON.stringify(instant(w, k));
  assert.equal(does('Can you close this No no no don’t close make this video full screen'), does('make this video full screen')); assert.match(does('Avenger endgame trailer you can search'), /search_query=Avenger%20endgame%20trailer/i); assert.match(does('Best Buy on Brave'), /bestbuy\.com/);
  assert.match(does('Now minimise the screen and go to Best Buy'), /minimize.*bestbuy\.com/); for (const w of ['places you can visit', 'email Ravi no don’t email him call him']) assert.equal(instant(w, k), null, w);
});

test('a new Word or Excel file is the app and its key for a new one', () => {
  for (const [w, app] of [['open a blank word document', 'Microsoft Word'], ['open a new excel file', 'Microsoft Excel'], ['open Excel with a new workbook', 'Microsoft Excel'], ['start a blank document in Word', 'Microsoft Word']] as const) assert.match(JSON.stringify(instant(w, { apps: ['Microsoft Word', 'Microsoft Excel'], mac: true, app: 'Finder' } as never)), new RegExp(`"${app}".*cmd\\+n`), w);
});
