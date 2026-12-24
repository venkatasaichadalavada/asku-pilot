# Architecture

```
 bar, overlay, home        src/ui        what you see
        │  messages        src/preload
 main process              src/main      windows, settings, keys, and Pilot, which joins everything
        │
 agent ── providers        src/core      the loop, the safety rules, one file per API format
        │  JSON lines
 native helper             native/       sees the screen, clicks, types, listens
```

## One task

A command with only one meaning, such as "open Photoshop", never reaches a model: `src/core/instant.ts` reads it and it is
done within half a second, for speech even before the sentence has ended. Everything else goes like this:

1. `Pilot.run` takes the words, finds a saved route with that name if there is one, and starts `Agent.run`.
2. The helper takes a snapshot: a picture of the display, and a numbered list of the controls in the front window.
3. The model answers with one `act` call that holds as many steps as it is sure of. This is where most of the speed
   comes from: opening an app, a shortcut, the text and Return cost one answer instead of four.
4. The agent carries out each step. Before each one it checks the blocked apps, password fields, card numbers and
   whether the step needs a yes. A control that appears only after an earlier step is found by its name.
5. The model gets a new snapshot and goes on, until it answers in words.

With *Send simple messages by itself* on (off by default), a message that `simpleMessage` in `safety.ts` accepts is shown for
two seconds in place of the question. Any sign from the person, or another window in front, leaves it as a draft.

If the person moves the mouse or presses a key, the helper reports it and the agent waits for Continue. New words during
a task are added to it. Escape twice ends it, including a request that is still waiting for the model.

## The parts

* **`src/core`** has no Electron in it, so its tests run anywhere. `Computer` and `Person` in `agent.ts` are the two
  doors to the outside; the tests put pretend ones there.
* **`src/core/providers`** has one file for each format: OpenAI's Responses, chat completions and Anthropic's Messages. When a server refuses a feature, the provider leaves it out and tries again. Models without tool support
  write their calls as text (`text-tools.ts`).
* **Models on the computer** use a shorter brief (`small.ts`) and get the screen as a list, with a picture only when the list
  says too little. `src/main/engine.ts` downloads them and runs them as a separate llama.cpp process that only this app can
  reach. It reads the screen ahead when the bar opens and while the person speaks, so a request adds only its own words.
  How long each step may take is in [speed.md](speed.md).
* **`src/main`** owns all state. Windows draw what they are sent and report what was pressed.
* **`src/ui`** is three pages with no framework: the bar (Asku's head and words), the overlay (his pointer and
  drawings) and home (first steps and settings).
* **`native`** has one program for each system, with the same [protocol](helper-protocol.md).

## Working inside an app

Clicking through Photoshop is slow and brittle, so there are two tools that skip its windows:

* **`poster`** (`src/core/poster.ts`) is our own Photoshop script. The model only picks the words, a style and colors, which
  is why even a small one gets a sound result. A new tool of this kind is the best way to teach Asku a larger task.
* **`script`** lets a stronger, online model write its own script for one app. `scriptProblem` in `safety.ts` refuses
  anything that reaches files, other programs or the network, and the person says yes once for each app and task.

`src/main/scripts.ts` runs both: AppleScript on a Mac, COM on Windows.

## Automations and the camera

`src/core/automation.ts` reads times out of ordinary sentences and says what is due. The main process looks every ten seconds
and marks a task as handled before it starts, so nothing runs twice. `src/core/camera.ts` holds the words for the camera, the
rules of the game and the tracking that keeps a name with its face. The main process opens the computer's own camera app and
keeps a clear window exactly on top of it. `src/ui/camera.ts` runs the models there, on what the camera app shows.

## Going back until something is so

`src/core/watch.ts` reads requests such as "until it reaches 100K views" and finds the value in the words of a page. `src/main/watcher.ts`
keeps the list and the times. `src/main/reader.ts` reads a public page in a hidden window with a session of its own: no sign-ins, no sound or
film, no private addresses, and nothing is clicked. What can't be read that way runs as an ordinary task. `npm run test:watch` checks it all.

## Shown once

"Watch me" turns on `teach` in the helper, which then tells what the person does as `shown` events: the control under a click,
what a box holds when they leave it, shortcuts, the app in front. `src/core/teach.ts` decides what may be kept (never a password,
a card number or a code), tidies it into steps by role and name, puts them in words, and saves them on a route as `shown`.
Running such a route replays the steps in plain code: each control is found again by its name on the screen of now, risky steps
go through the same yes as everywhere else, and nothing is paid. A model gets the steps in words only when a control is gone or
the route is asked for in a different way.

## Choices worth knowing

* The pages have no network access and no Node. They reach the main process only through the names listed in
  `src/preload/preload.ts`.
* The bar is a panel on a Mac, so it can take typing without making your app lose its place.
* The glass is drawn, not blurred. A window that floats over everything cannot blur what is behind it without costing
  speed on every frame.
* On Windows, Asku's windows are hidden from screen capture so he does not see himself. Your own screenshots leave him
  out too.
