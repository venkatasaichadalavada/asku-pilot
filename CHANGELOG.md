# Changelog

What is new and what was fixed in each version of Asku Pilot, newest first. The downloads on GitHub are always the newest
version.

## 1.0.2, in progress

### New

- **More without a model.** Someone's newest, oldest or third most viewed video, rows in Excel and Google Sheets, notes in Google
  Keep and simple shapes in Photoshop are done directly, so the offline model can do them too.
- **He reads the messages of other apps.** When Photoshop or another app you opened shows a small window, he reads it. In auto
  mode he answers an ordinary one, such as "OK" on a full disk warning or "Not now" on an offer, and tells you. Without auto
  mode, and always when it is about losing work, money, terms, permissions or updates, he asks you which button to press.
  "Close that prompt" and "what does this pop-up say" work too. Pop-ups of the system itself stay yours.
- **Questions about your computer.** "How much space is left", "what's the biggest file in my downloads", "what did I download
  today", and on a Mac "how much battery do I have" and "why is my Mac so slow": answered at once from its own numbers.
- **Written where you say.** "Write a birthday wish for my sister in Notes", "write a welcome speech in Google Docs", and then
  "make it shorter" or "add a smiley at the end".
- **Lists with sums.** "Make a budget with rent 900 and food 300" in Excel or Google Sheets, then the total, the cheapest or the
  average.
- **Timers can be cancelled.** "Cancel the timer" really stops it.
- **Every English, without choosing.** "Your English" in Settings, Voice, is now Automatic, and the list has 23 countries.
- **He listens twice** (Macs with Apple silicon). When you pause, the open source speech model Whisper hears your sentence again
  and corrects it, on your Mac and in English. Its license is on the About page. The app is about 550 MB larger for it.
- **Your own name for him.** "From now on I'll call you Jarvis", and he answers to Jarvis as well as Asku. You can also set it
  in Settings, General.
- **A spoken shopping list into a cart.** "Open Instacart and add these from Costco: one pound of grapes, air chilled chicken,
  bananas." He understands amounts and details, adds each item, and tells you what went in and what he could not find. He
  stops at the cart and never checks out.
- **Video summaries.** "Summarise this video": one paragraph, the key points with their times, and "go to the part about X".
- **Teaching with drawings.** "Teach me binary search", "explain a hash map like I'm a kid": a clean whiteboard that writes the
  explanation in step by step. Eight lessons are built in, others are written for you. "Save it" makes a GIF, "put it in my
  notes" makes a note.
- **Notes of a call** (Mac). "Take notes of this call": he writes down what is said, and gives a summary, decisions and action
  items at the end, with the transcript saved as a file. The words are turned into text on your Mac.
- **Sound triggers** (Mac). "When I clap twice, pause the music." A trigger never counts as a yes.
- **Reminders and calendar in the system.** A reminder also goes into Apple Reminders or Windows. "What's on my calendar today",
  "add lunch with Ravi tomorrow at 1", "move my 3 o'clock to 4".
- **Displays.** "Extend my display", "mirror my screen", "make the external monitor the main display", "turn on night shift".
- **Smart home commands.** "Turn off my lights" runs your Apple Shortcut, a saved web address, or a route you recorded.
- **Video quality by asking.** "Increase the video quality", "play it in 1080p", "set the quality to auto" on YouTube, at
  once and without a model.
- **A file to your phone** (Mac). "AirDrop this to my iPhone."
- **A mail with a file.** "Email it to my manager, Jane": he finds Jane in what you told him, your contacts (Mac) or the
  people Gmail knows, asks when two fit or nobody does, writes a short mail in Gmail or in Mail (Mac) and attaches the document.
  The card comes before anything is sent, and "Looks good. Send it." is a yes for it.
- **Written from your notes.** "Open Word and write a summary of this week's sprint from my notes", "turn my notes into a to-do
  list": he reads the notes you have open, or a file you name, and writes only what they say. Without notes he says so.
- **A browser and a video in one sentence.** "Open Brave and play a movie trailer on YouTube" opens the browser you named.
- **On one side.** "Keep that on one side" takes the half of the screen that is free and says which. The next window he opens
  takes the other half.
- **A kind of music.** "Play some relaxing music" plays where your music is, without asking where.
- **His name alone, and a goodbye.** "Asku?" and he answers that he listens. "That's all for today, you can take a rest": a
  short goodbye, a wave, and the microphone goes off.

### Fixed

- On a Windows computer without a calendar app, a reminder no longer opens the "pick an app" box, and he says that it is only
  with him instead of saying that it is in the calendar.
- "Play the third one" on YouTube scrolls to it when it is below the edge of a small window.
- "Close it" after he opened an app or a settings page closes that one.
- The voice of a video that plays is no longer taken as an order when it tells a story.
- Ideas, word meanings, heights, unit questions and "how do you say … in Hindi" are answered instead of pressing around on the
  page that is open.
- Keys no longer go nowhere while Asku's own card is the active window (Mac).
- He no longer says a note is written when it isn't there.
- The answer on the screen no longer flickers while a video plays, and he says sooner that he needs his name then.
- "Open … on YouTube" searches in the YouTube tab that is open, also when another app is in front of the browser (Mac), and no
  longer in a new one.
- "Asku, yes" and "Asku, no" answer a card, also while a video plays.
- **The second most viewed video.** "Now the second highest" goes on from the one before, on the same channel or in the same
  search, and so do the third and "the next most viewed".
- When a site asks to check that a person is there, he says so, waits while you do it, and then carries on with the task.
- A model that stays silent no longer holds a task for ever. Online he asks once more after 45 seconds, then uses the model on
  this computer if you have one, or says what is wrong.
- When the part that uses the screen stops or hangs, it starts again by itself. Before, nothing worked until you opened the
  app again.
- With no window open he can still open an app or a website. Before, he gave up with "No app is open".
- A button that was drawn again between his look and his press is found again, when there is only one like it.
- "No, can you open the camera" and "offline, offline, open the camera" are understood.
- "Minimize the camera", "close the camera app" and "bring back the camera" work, by voice too. On a Mac he knows that the
  camera is Photo Booth, and while its window is put away he hears everything you say again.
- He no longer presses the window's own zoom or minimize button for a request that has nothing to do with the window.
- Mac: what a video or a song says is no longer taken for a request. While another app plays aloud, he listens to what is said
  with his name, "Asku, pause the video", and a yes needs his name too. "Stop" always works, and with headphones nothing changes.
- When a model on this computer can't start with the graphics card, it is tried once without it.
- Windows: text no longer lands in Asku's own bar. One slow or frozen app no longer holds up everything else. The first look
  at a page in Chrome or Edge waits for the page. Store apps are found right after the computer starts. Ctrl with a number
  works on a French keyboard. These still have to be tried on a Windows computer.

## 1.0.1, December 24, 2026

### New

- **Wi-Fi, Bluetooth, earphones and sound on Windows.** "Turn off Wi-Fi", "turn on Bluetooth", "connect my earphones",
  "disconnect my mouse", "switch the sound to my headphones" and "connect to the Home wifi" now work on Windows 10 and 11
  as they do on a Mac. Asku opens the page in Settings and presses what you would press. A password stays yours, and when
  he can't read a page he says what he opened and what is left for you.
- **"Clear all my notifications" on Windows.** He opens the notification center, presses Clear all and closes it again.
- **"Quit Notepad", "close Spotify" on Windows**, at once and without a model. The app is asked to close the usual way, so
  unsaved work still gets its question. Windows itself is never closed.
- **Scenes in a video are found faster on Windows.** "Go to where Thor is fighting" now looks through the video in one go,
  as on a Mac.
- **Usage**, a new page in Settings: roughly what your API key has cost today, in the last 7 days and this month, by model,
  with charts of cost and tasks for the last 14 days coloured by model, what was done for free on your computer, what the same
  work would cost on other models, and a task by task list with date, time, model and cost. They are estimates from list
  prices. It all stays on your computer.
- **Your algorithm**, a new page in Settings. It shows what Asku has learned about you: what you use most, what you ask him
  to do, what he knows about you and the names he learned. It is kept only on your computer, and one button clears it.
- **Auto mode**, a switch in Settings, Safety. With it on Asku does not stop to ask. What he sends is shown for 2 seconds
  first, so Esc or a word still stops it. Paying and deleting always ask, and so do updating, restarting or erasing the
  computer, and your own instructions.

### Fixed

- Windows: Asku now opens with Ctrl + Shift + Space and closes completely with Alt + Shift + Space, so Excel, code editors,
  input methods and other launchers keep their own keys. You can change the keys in Settings.
- Windows: apps from the Microsoft Store (Calculator, Photos, WhatsApp, Spotify) are found by name, "open Chrome" brings the
  open window forward instead of starting a second one, "open Microsoft Word" finds Word, and "open Word and write a letter"
  no longer waits several seconds before it goes on.
- Windows: in Edge with several tabs the site in front is recognised again, so YouTube keys and searches on the site work.
- Windows: Mac shortcuts a model sends by mistake are turned into their Windows keys, and messages no longer point at Mac
  settings.
- With a model on this computer, a question about a page that is still loading waits for the page, and a summary reads the
  page itself and not the browser’s tabs and buttons.
- When a site asks to check that a person is there, he stops and tells you, and does not tick it himself.
- He no longer types your own spoken request into a search box when a small model loses its way.
- After a no to something he asked about, he touches nothing more until you speak again. "Update Now", "Install Now" and
  "Erase" buttons now always ask first.
- Far more everyday phrasings are done at once without a model: "forward a little bit, like 10 seconds", "go home and
  scroll", "keep scrolling", "bluetooth off", "play through the laptop speakers", "Hyderabad time", sums in words, and more.
- Requests he ignored after a pause ("next song", "volume up", "it's too loud", "I can't find my resume") are heard again,
  and small talk in the room ("good morning", "got it", "see you later") is left alone.
- Ideas and translations asked by voice are answered in words. A step that fails no longer leaves the bar working forever.
- Dictating into another app while his microphone is on: words that land in that app’s text box are not taken as a
  request for him. Say his name and he listens as before.
- The typing field folds back into the circle when nothing is typed for four seconds.
- "Asku, what's the time in Hyderabad": when the microphone writes his name as "ask you", it is still his name, and he answers
  instead of asking the question back.
- Talk to someone else is left alone: "you can call me directly", "I'll fix that", "was it restarted", a lone "yeah". In a call
  (FaceTime, Zoom, Teams, Meet) only what is said with his name, "Asku", reaches him.

## 1.0.0, update of December 24, 2026

### New

- A Route button among Asku's buttons: press it, it turns green and he watches what you do. Press it again, name it, and it is a
  route. "Do the route" runs it. "Do the same route for Ravi, with 0400999888" puts the new name and number where the old
  ones were typed. "Root" is heard as "route".
- "Open Bluetooth and connect to my mouse": any Bluetooth device by its name, also when the name was heard a little wrong. With no
  name, Asku asks which one (macOS).
- "Connect my earphones", "turn off Wi-Fi", "play the sound through the speakers" (macOS): Asku opens the page in System
  Settings and presses the switch, the Connect button or the output himself. No model is needed.
- "Connect to the Home wifi": Asku opens the Wi-Fi page and presses Connect on that network. A password stays yours (macOS).
- "Clear all my notifications": Asku opens Notification Center and clears every group (macOS).
- "Write this prompt in Claude: …", "open ChatGPT and type …", "ask Gemini …": the words go into that app. Without the app, its website
  opens in your browser with the words filled in.
- "Order a pizza for me": with no shop named, Asku opens the places that deliver it nearby at once and asks which one.
- "Watch me": do a task once yourself and say "done". Asku shows what he saw in plain words and keeps it as a route. He does it
  again by finding each button and box by its name, asks before anything that sends or deletes, never pays, and leaves passwords,
  card numbers and codes to you. "Weekly report for Ravi" puts the new value where the old one was typed. Nothing is sent to a
  model while he watches.
- Benchmarks: the same 30 real tasks with a Claude key and with a model on this computer. Time, cost and mistakes are in
  `docs/benchmarks.md`.
- Ads on YouTube: Asku presses "Skip" the moment YouTube offers it, for any video he puts on.

### Fixed

- "Can you watch me" starts Watch me, like "watch me" does.
- The offline model no longer answers "I can't connect your earphones": such requests are done in System Settings without a model.
- Windows: the README says why Windows warns about the download and how to get past it. See `docs/code-signing.md`.
- Settings and the bar: keyboard focus stays where it was in Settings, the close button no longer covers an answer, long choices stay inside
  their card, and the shortcut opens the typing box over a question.
- Shops: Asku presses the product's own cart button, not one for something sold beside it, and says "it is in your cart" only after the
  cart page itself shows it. A shop that is slow to load is waited for, and he says so plainly when its products never come.
- "When was he born", "how much is this": questions about the page in front are answered from the page's own words.

## 1.0.0, first release, December 23, 2026

The first version: tasks by voice or text on macOS and Windows, your own API key or a local model, approvals, drawing on
the screen, routes, instructions and memory, a logbook, and Asku in any color.

- "Sign me up here", "create an account on example.com" and "fill this in with my details": Asku finds the form, fills in what he
  knows, asks for what is missing and leaves the password, the terms and any captcha to you. The last button waits for your yes.
  Your details are in Settings, under Instructions, and stay on your computer.
- "Search for…" stays on the site you have open, in the same tab: YouTube, Amazon, Wikipedia and others.
- "Open the … YouTube channel" and "play … on YouTube" search YouTube itself and then open what you asked for. If nobody goes by the
  full name, Asku tries fewer words of it, and says so when the channel isn't there.
- "Send this in Claude Code: …" and "message Maya on WhatsApp that…" are written at once, without a model, and sent after your yes.
- Shops: "the cheapest…", "the best rated… under $100" and "sort by price" use the shop's own sorting and filters. "Order a… on…" goes
  as far as the cart or the checkout, at any shop. The order itself is always yours.
- "Find this product on Google" and "order this" take the name from the page or the picture on the screen.
- Only the offline models that did best in our tests are offered.
- A new search replaces the words left in the search box.
- Illustrations as real vector files. Twenty animals, people, trees, places and objects come ready drawn, so nothing comes apart, and simple
  drawings need no model at all.
- Video edits: cut, join, speed, titles, music, vertical or square (videos on a Mac).
- A name or an email address that is spelled out letter by letter.
- One-time codes from Messages on a Mac, typed after your yes.
- Windows on ARM has its own download.
- Spreadsheets: write, move and clear cells in Excel and Google Sheets, one row for each person.
- Your instructions hold for every model, also what they say never to open. Reminders and tasks due at the same minute wait for each other.
- Local models follow a correction ("no, make it 7"), carry on with "and also…", write the whole list instead of its title, and answer
  simple questions without opening anything.
- A sound when Asku starts listening and another when he stops. You can turn them off in Settings, under Voice.
- Talk in the room is not taken for a request.
- "Open Brave and search for YouTube and search for songs" is done whole, in the browser you name. What Asku can't take apart goes to the
  model as a whole, and words said while he is busy are not lost.
- “Find the emails from Ravi about the invoice last week” searches Gmail at once. No model needed.
- Windows move on your word: smaller, bigger, full screen, one half, two apps side by side. No model needed.
- The microphone is allowed during setup, and Asku listens from the start. A small microphone on him is green while he listens, red and crossed out while he does not.
- "Go to where Thor is fighting", "the last fight", "the first time we see Hulk": Asku looks through the video in front, compares pictures from all of it and
  plays from where the scene begins. "Not that one" goes to the next best. "Go to 1:20" goes there at once. Works with the free offline model. "I think it's in the beginning" makes him look there again.
- "Play the most viewed…" and "play the highest grossed…" compare the views on YouTube, search again with better words when the first results are something else, and say which one was picked.
- "Open…" also finds apps kept outside the usual folders, and says so when an app is not on the computer.
- "Find the cheapest…", "the best rated…" or "the most reviewed…" on Amazon, Flipkart, eBay or Walmart compares what the shop shows and opens that product.
- "Keep headers like name, phone number, email" fills a new sheet without a model.
- "Play any one of the songs" and "open the second one" open that result on YouTube or in a web search at once.
- An app name that was cut short opens the app it clearly begins.
- Automations: tasks and reminders at a set time, or every few hours.
- "Keep checking until…" a number, a word, a change or a time: Asku goes back to the page or the task by himself, tells you when it is so,
  and stops when you said. Public pages need no model.
- Whole forms in one go, up to the last button.
- Names, scores and rock paper scissors on the computer's own camera app.
- Names heard right: Asku learns them from what you type and from your corrections, on your computer.
- Open models by Alibaba, Google, Mistral and Meta, and any other from Hugging Face by its link.
- Posters with real layers in Photoshop.
- Apple's Liquid Glass on macOS 26 and newer.
- "Send simple messages by itself", off until you turn it on in Settings, under Safety. A short message in your own words is shown for two
  seconds and then sent. Esc, "stop" or your mouse keeps it as a draft. Everything else still asks.
