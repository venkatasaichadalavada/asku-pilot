<p align="center"><img src="assets/icon.png" width="128" alt=""></p>
<h1 align="center">Asku Pilot</h1>
<p align="center">Say it or type it, and Asku does it on your computer.<br>Free and open source, for macOS and Windows. By <a href="https://www.rentuku.com">Rentuku</a>.</p>

<p align="center"><img src="docs/images/on-screen.webp" width="760" alt="Asku resting, working, asking before he sends, and answering"></p>

Asku is a small head in a glass circle at the top of your screen. Tell him what you want done and he opens the apps,
clicks, types and scrolls for you, while you watch. He answers in text, right on the screen.

* **Speak or type.** Press <kbd>Control</kbd> <kbd>Space</kbd> on a Mac or <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>Space</kbd> on Windows.
* **Your model.** Use your own API key, or a model that runs on your computer and needs no internet.
* **Fast.** Asku plans several steps at once, and uses an app's own controls and shortcuts before the mouse.
* **He shows you how.** Ask "how do I…" and he writes and draws on the screen instead of clicking.
* **You stay in charge.** He asks before he sends, deletes, pays, installs or changes settings. Move your mouse and he
  lets go. Press <kbd>Esc</kbd> twice and he stops.
* **Routes.** Save a task you repeat and run it again by its name.
* **Yours.** Pick Asku's color, what his words sit on, where he sits and how fast he moves.

## Install

There is no ready-made download yet. [Build it from source](#build-from-source): it takes a few minutes.

On first start Asku Pilot asks for what it needs. On a Mac that is Screen Recording (to see), Accessibility (to click
and type) and, if you want to speak, the microphone and speech recognition.

## Choose a model

| | Model | Good to know |
|---|---|---|
| **Online, start here** | GPT-6.1 Terra | OpenAI key |
| Online | Claude Haiku 5.5 | Anthropic key |
| Online | Gemini 3.5 Flash-Lite | Google key |
| **On your computer, start here** | Qwen3-VL 4B | 3.3 GB download, for 16 GB of memory |
| On your computer | Qwen3-VL 8B, Gemma 4 E4B | For 24 GB of memory and up |

OpenRouter and any server that speaks the OpenAI format (LM Studio, llama.cpp, vLLM) work too. Models on your computer
run through [Ollama](https://ollama.com). [docs/models.md](docs/models.md) explains the choice, the prices and how to
time a model on your own computer.

## Safety and privacy

Asku Pilot has no account, no analytics and no server of ours. With an API key, a picture of your screen and the words
on it go straight from your computer to the provider you chose. With a model on your computer, nothing leaves it.
Keys are encrypted with the system's own key store. [PRIVACY.md](PRIVACY.md) lists everything that is kept and sent.

The rules about asking first, passwords, card numbers and blocked apps are checked in code
([src/core/safety.ts](src/core/safety.ts)), not left to the model. They are careful, not perfect: a model can misread a
screen, so watch him with anything that matters.

## Build from source

You need [Node.js](https://nodejs.org) 22.18 or newer. On a Mac you also need Xcode's command line tools
(`xcode-select --install`). Windows needs nothing more: its helper is built with the compiler that comes with Windows.

```sh
git clone https://github.com/venkatasaichadalavada/asku-pilot.git
cd asku-pilot
npm install
npm start          # run it
npm run check      # types and tests
npm run package    # an installer, in release/
```

## How it is made

A TypeScript app on Electron with no runtime dependencies, and one small native program per system that sees the screen
and presses the keys: Swift on macOS, C# on Windows. [docs/architecture.md](docs/architecture.md) is the tour.

[Contributions](CONTRIBUTING.md) are welcome. Report security problems [privately](SECURITY.md).

## License

The code is under the [MIT license](LICENSE). The Asku character and the Rentuku name and logo [are not](BRAND.md).
