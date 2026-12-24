<p align="center"><img src="assets/icon.png" width="128" alt=""></p>
<h1 align="center">Asku Pilot</h1>
<p align="center">Say it or type it, and Asku does it on your computer.<br>A free, open source assistant that uses your computer for you, on macOS and Windows. By <a href="https://www.rentuku.com">Rentuku</a>.</p>

<p align="center">
  <a href="https://github.com/venkatasaichadalavada/asku-pilot/releases/latest/download/Asku-Pilot-Mac.dmg"><img src="docs/images/download-mac.svg" height="44" alt="Download for Mac"></a>
  &nbsp;
  <a href="https://github.com/venkatasaichadalavada/asku-pilot/releases/latest/download/Asku-Pilot-Windows.exe"><img src="docs/images/download-windows.svg" height="44" alt="Download for Windows"></a>
  <br><br>
  <a href="https://github.com/venkatasaichadalavada/asku-pilot/releases/latest/download/Asku-Pilot-Windows-ARM.exe">Windows on ARM (Snapdragon)</a>
</p>

<p align="center">
  <a href="#install">Install</a> · <a href="https://github.com/venkatasaichadalavada/asku-pilot/releases">Release notes</a> · <a href="#choose-a-model">Models</a> · <a href="#build-from-source">Build it</a> · <a href="PRIVACY.md">Privacy</a> · <a href="CONTRIBUTING.md">Contribute</a>
</p>

<p align="center"><a href="https://www.rentuku.com/asku-pilot#demo"><img src="docs/images/demo.webp" width="760" alt="Asku Pilot in one minute: he opens settings, writes a list, fills in a form and a sheet, writes an email and asks before he sends it, finds a scene in a video, fills a shop cart, draws a fox, sets a time and works without internet"></a></p>
<p align="center"><a href="https://www.rentuku.com/asku-pilot#demo">Watch it with sound</a> · <a href="docs/demo.mp4">Open the file</a><br><sub>A re-creation of the app at work, with some waits shortened.</sub></p>

<p align="center"><img src="docs/images/on-screen.webp" width="760" alt="Asku hearing a request, working on it, asking before he sends, and answering"></p>

Asku stands in a small glass circle at the top of your screen. Tell him what you want done and he opens the apps,
clicks, types and scrolls for you, while you watch. He answers in text, right on the screen. His buttons slide out when you
point at him.

<p align="center"><img src="docs/images/buttons.webp" width="760" alt="Asku alone, and with his buttons for typing, the microphone, settings and hiding"></p>

* **Speak or type.** Press <kbd>Control</kbd> <kbd>Space</kbd> on a Mac or <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>Space</kbd> on Windows, and he is listening. <kbd>Option</kbd> <kbd>Space</kbd>, or <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>Space</kbd> on Windows, closes the app.
* **Your model.** Use your own API key, or a model that runs on your computer and needs no internet.
* **Fast.** Opening apps, folders and sites, searching, scrolling, tabs and sums need no model and happen at once. For the
  rest, Asku plans several steps at once and uses an app's own controls and shortcuts before the mouse.
* **He works inside apps, too.** "Design an animated poster for a music night" makes real, editable layers in Photoshop, with
  the offline model as well. Online models can also script After Effects, Illustrator, Keynote, Excel and others.
* **He shows you how.** Ask "how do I…" and he writes and draws on the screen instead of clicking.
* **You stay in charge.** He asks before he sends, deletes, pays, installs or changes settings. Move your mouse and he
  lets go. Press <kbd>Esc</kbd> twice and he stops. If you like, turn on *Send simple messages by itself* in Settings, under
  Safety: short messages in your own words are shown for two seconds and then sent.
* **Shops and scenes.** "Order the best rated desk lamp under $50" uses the shop's own sorting and filters and puts one in your cart; you look it over and pay. "Go to where the rocket lifts off" looks through a video on YouTube for that scene. "Find this product" searches Google for what is on your screen. These work offline too, with a model on your computer.
* **Drawings and videos.** "Draw a red fox reading a book under a tree in autumn" gives you an SVG you can edit and a PNG, also offline. On a Mac, "cut the last ten seconds of my video, make it vertical and add a title" makes a new file; the original stays as it is.

  <img src="docs/images/drawings.webp" width="840" alt="Four drawings Asku made: a fox reading in autumn, an owl reading at night, a panda with tea in the forest, and a rocket in space">

* **Codes from your messages.** On a Mac, when a site texts you a code, Asku finds it in Messages and types it after your yes. No model sees it.
* **Routes.** Save a task you repeat and run it again by its name.
* **Show him once.** Say "watch me", do a task yourself, and say "done". Asku tells you what he saw and keeps it as a route. Say
  its name and he does it the same way, or ask for it a little differently: "weekly report with November instead of October".
  While he watches, nothing is sent anywhere, and he never keeps a password, a card number or a code.
* **He gets to know you.** Tell him your name or how you like things, and his work fits you. You can read and delete all of it.
* **Yours.** Pick Asku's color, what his words sit on, where he sits and how fast he moves.

<p align="center"><img src="docs/images/settings.webp" width="820" alt="Settings: the model, automations, what Asku knows about you, and his look"></p>

## Install

| Your computer | |
|---|---|
| **Mac** with Apple silicon (M1 or newer), macOS 14 or newer | [**Download for Mac**](https://github.com/venkatasaichadalavada/asku-pilot/releases/latest/download/Asku-Pilot-Mac.dmg) |
| **Windows** 10 or 11 with Intel or AMD, 64-bit | [**Download for Windows**](https://github.com/venkatasaichadalavada/asku-pilot/releases/latest/download/Asku-Pilot-Windows.exe) |
| **Windows 11 on ARM**, such as Snapdragon X | [**Download for Windows on ARM**](https://github.com/venkatasaichadalavada/asku-pilot/releases/latest/download/Asku-Pilot-Windows-ARM.exe) |

- **Mac:** open the file, drag Asku Pilot to Applications and open it. Apple has checked it.
- **Windows:** open the file. Asku Pilot is not registered with Microsoft yet, so on the blue message press **More info**,
  then **Run anyway**. You only do this once.

> **Heads-up for Windows.** Windows warns about apps it has not seen often and that carry no paid signature from their
> maker. Asku Pilot is new, free and open source, and has no such signature yet. Nothing is wrong with the file.
>
> * **A blue "Windows protected your PC" message:** press **More info**, then **Run anyway**.
> * **"Smart App Control blocked this app", with no button to run it:** Smart App Control is on. To use Asku Pilot, turn it
>   off under Settings, Privacy & security, Windows Security, App & browser control, Smart App Control settings. Know this
>   first: on most versions of Windows 11 it cannot be turned on again without resetting Windows, and it then stops
>   checking other apps too. If you would rather keep it on, wait for the signed version.
> * **Built it yourself and the helper is blocked:** the same applies. A file you build is unsigned unless you sign it.
>
> To be sure your download is ours, compare it with the checksum beside the release:
> `Get-FileHash .\Asku-Pilot-Windows.exe -Algorithm SHA256` in PowerShell. More in
> [docs/code-signing.md](docs/code-signing.md).

Every download is built from the code you see here, and [its checksum](https://github.com/venkatasaichadalavada/asku-pilot/releases/latest)
is next to it. You can also [build it yourself](#build-from-source).

On first start Asku Pilot asks for what it needs. On a Mac that is Screen Recording (to see), Accessibility (to click
and type) and, if you want to speak, the microphone and speech recognition.

## More he can do

- **Automations.** Say "every weekday at 9, open my email" or "remind me in 20 minutes to check the oven", or add one in
  Settings. The app has to be open and the computer unlocked. He gives you 10 seconds to skip it.
- **Keeps checking.** Say "look at this video until it reaches 100K views", "keep refreshing until the price is below $200" or "check my inbox
  every 10 minutes until 6 pm". Public pages are read in the background, without a model, while you go on working. Say "stop checking" to end it.
- **Shops.** "Find the best rated air fryer under $100 on Amazon" uses the shop's own sorting and filters. "Order a desk lamp on IKEA" puts
  one in your cart. Looking over the order and paying stay with you. Works offline.
- **Scenes in a video.** With a video open, say "go to where Thor is fighting". He looks through it and jumps there. "Not that one" finds another place.
- **What you see.** "Find this product on Google" takes the name from the page or the picture on your screen and opens the shops that have it.
- **Earphones, Wi-Fi and Bluetooth.** "Connect my earphones" opens Bluetooth in Settings and presses Connect. "Turn off Wi-Fi" presses the switch, and "play the sound through the speakers" chooses them. On a Mac and on Windows 10 and 11.
- **Notifications and apps.** "Clear all my notifications" opens the notification center and clears it. "Quit Spotify" asks the app to close, so unsaved work still gets its question.
- **Signing up.** "Sign me up here" fills in your name, email, phone and address, which stay on your computer. The password and the terms are yours.
- **Forms.** He fills text boxes, menus, checkboxes, radio buttons and dates, asks for what is missing, and stops before Submit.
- **Camera.** Asku opens the computer's own camera app and draws on it. Say "open the camera, my name is Ana and his name is Sam" and the names stay above your heads. Say "let's play
  rock paper scissors" and he keeps score. On your own, you play against him. Say "swap names" if they are the wrong way round.

## Choose a model

**On your computer.** Open Settings, Model and press Download. Asku Pilot runs open source models by itself: nothing else
to install, no account, no cost, and it works offline. It marks the best one for your memory:

| Memory | Model | Download |
|---|---|---|
| 8 GB | Ministral 3 3B | 3.0 GB |
| 16 GB or more | Qwen3-VL 4B | 3.0 GB |

We keep the list short on purpose: only models that did well in [our tests](docs/models.md). The app looks at your
computer's memory and shows the best one for it first.

**Any other open model.** Paste its link from Hugging Face in Settings, Model. It needs GGUF files and has to see pictures.

**Online, with your own API key.** Better at long tasks, and used first once you add one; the model on your computer steps in
when there is no internet or credit. Choose any model your key offers: OpenAI (start with GPT-6.1 Terra), Anthropic (Claude), Google
(Gemini), xAI (Grok), OpenRouter, or any server that speaks the OpenAI format, such as Ollama, LM Studio or vLLM.

[docs/models.md](docs/models.md) has the prices, the timings we measured and what small models can and can't do.

## Speed and cost, measured

The same 30 real tasks on a MacBook Pro (M1 Pro, 16 GB), once with each model:

| | Claude Haiku 5.5, your key | Claude Sonnet 5.6, your key | Qwen3-VL 4B, offline |
|---|---|---|---|
| Done right | 28 of 30 | 27 of 30 | 27 of 30 |
| Cost of all 30 | $0.013 | about $0.25 | $0 |

16 of the 30 needed no model and took about a second. With a key, a task that uses the model costs about a tenth of a
cent on Haiku, so 100 tasks a day is roughly $1.50 a month. With both, and "Short tasks" set to "This computer", the same 30 cost half as much and 28 were right. With a downloaded model it is free and nothing leaves the
computer. Every task, time and mistake is in [docs/benchmarks.md](docs/benchmarks.md).

## Safety and privacy

Asku Pilot has no account, no analytics and no server of ours. With an API key, a picture of your screen and the words
on it go straight from your computer to the provider you chose. With a model on your computer, nothing leaves it.
Keys are encrypted with the system's own key store. [PRIVACY.md](PRIVACY.md) lists everything that is kept and sent.

The rules about asking first, passwords, card numbers and blocked apps are checked in code
([src/core/safety.ts](src/core/safety.ts)), not left to the model. They are careful, not perfect: a model can misread a
screen, so watch him with anything that matters.

## Code signing policy

The Mac download is signed and checked by Apple. The Windows downloads are not signed yet, so Windows warns before it runs
them and Smart App Control blocks them. Who signs what, and how a release is made, is in
[docs/code-signing.md](docs/code-signing.md).

## Questions

**Is it really free?** Yes. The app is free and its code is open under the MIT license. It needs no account and no plan. With a model on
your computer nothing is paid to anyone. With your own API key you pay that provider for what you use.

**Does it work without the internet?** Yes, with a model on your computer. Websites still need the internet, of course.

**What does it cost?** Nothing. If you add your own API key, you pay that provider for what you use.

**Which computers does it run on?** Macs with Apple silicon and macOS 14 or newer, and Windows 10 or 11, also on ARM. 8 GB of memory is enough for the
small offline model, 16 GB for the better one.

**Can it send or buy things without me?** It asks before it sends, deletes, pays or installs. Short messages in your own words can go out by themselves
if you turn that on.

## Build from source

You need [Node.js](https://nodejs.org) 22.18 or newer. On a Mac you also need Xcode's command line tools
(`xcode-select --install`). Windows needs nothing more: its helper is built with the compiler that comes with Windows.

```sh
git clone https://github.com/venkatasaichadalavada/asku-pilot.git
cd asku-pilot
npm install
npm start          # run it
npm run check      # types and tests
npm run package    # an installer, in release/ (Apple silicon, 64-bit Windows or Windows on ARM)
```

## How it is made

A TypeScript app on Electron with no runtime dependencies, one small native program per system that sees the screen and
presses the keys (Swift on macOS, C# on Windows), and [llama.cpp](https://github.com/ggml-org/llama.cpp) for local models. [docs/architecture.md](docs/architecture.md) is the tour.

[Contributions](CONTRIBUTING.md) are welcome. Report security problems [privately](SECURITY.md).

## License

The code is under the [MIT license](LICENSE). The Asku character and the Rentuku name and logo [are not](BRAND.md). [THIRD-PARTY.md](THIRD-PARTY.md) lists
the open source it is built on.
