**Say it or type it, and Asku does it on your computer.** Free and open source.

| Your computer | Download |
|---|---|
| Mac with Apple silicon (M1 or newer), macOS 14 or newer | **Asku-Pilot-Mac.dmg** |
| Windows 10 or 11 with Intel or AMD, 64-bit | **Asku-Pilot-Windows.exe** |
| Windows 11 on ARM, such as Snapdragon X | **Asku-Pilot-Windows-ARM.exe** |

**What is new in 1.0.1**

**New**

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

**Fixed**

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

**The first time you open it**

- **Mac:** open the file, drag Asku Pilot to Applications and open it. Apple has checked it.
- **Windows:** open the file. Asku Pilot is not registered with Microsoft yet, so on the blue message press **More info**,
  then **Run anyway**. You only do this once.

`SHA256SUMS.txt` lets you check that a download is the file built here from the public code.
