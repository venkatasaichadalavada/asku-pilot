# Native helper protocol

Asku Pilot's app is written in TypeScript. Everything that touches the operating system goes through a small native
program that the app starts and talks to: `native/mac/main.swift` on macOS and `native/win/AskuHelper.cs` on
Windows. Both speak the protocol on this page, so the rest of the app does not know which system it runs on.

## Transport

* One JSON object per line, UTF-8, `\n` terminated, on stdin and stdout. Logs go to stderr.
* Request: `{"id": 7, "method": "click", "params": {...}}`
* Reply: `{"id": 7, "result": {...}}` or `{"id": 7, "error": {"code": "not_found", "message": "..."}}`
* Event (no id): `{"event": "user_input", "kind": "mouse"}`
* Requests run one at a time in the order they arrive, except `ping`, the `speech_` requests and `film_stop`,
  which are answered at once, and `notes_start` and `notes_stop`, which run beside whatever task is going on. The helper exits when stdin closes, so it can never outlive the app.

## Coordinates

Every point and rectangle is in the system's global screen coordinates, origin at the top left of the main display:
points on macOS, physical pixels on Windows (the helper is per-monitor DPI aware). A rectangle is `[x, y, w, h]`.

## Error codes

`permission` (the system has not allowed this; on Windows also a window that runs as administrator, which Windows
does not let the helper control), `not_found` (no such app, element or window), `blocked` (a password field), `stale`
(the element id is too old or unknown, or the element is gone), `moved` (another app came to the front, so nothing was
pressed), `stopped` and `blind` (a `film` run that was ended, or that could not see the screen), `bad_request`,
`failed`. For notes also
`permission_speech` (speech recognition is not allowed), `language` (this computer can't turn that language into text
by itself) and `busy` (notes are already being taken).

## Methods

| Method | Params | Result |
|---|---|---|
| `ping` | | `{version, platform}` where platform is `mac` or `win` |
| `permissions` | `{request?: "screen" \| "control" \| "speech"}` | `{screen, control, speech}` each `granted`, `denied` or `unknown`. With `request`, first asks the system to show its prompt. Windows has no such prompts: `granted` |
| `snapshot` | `{maxEdge, image, quality, elements, limit, excludePids}` | see below |
| `element_at` | `{x, y}` | `{role, name, secure}` of the deepest element there, empty strings when unknown |
| `click` | `{element?, x?, y?, button: "left"\|"right", count: 1\|2, restorePointer, pid?, own?}`. A point with a `pid` is pressed only while that app is in front, or fails with `moved` | `{method: "action"\|"pointer", x, y}` |
| `drag` | `{fromX, fromY, toX, toY}` | `{}` |
| `hover` | `{x, y}` | `{x, y}` where the pointer was. Moves it and leaves it there, for pages that show something under it |
| `scroll` | `{x, y, dx, dy}` in lines, positive `dy` shows content further down | `{}` |
| `type` | `{text, element?, pid?, whole?, own?}` | `{}` |
| `key` | `{keys}` such as `cmd+shift+s`, `enter`, `f5` | `{}` |
| `open_app` | `{name}` | `{app}` the name that was opened |
| `quit_app` | `{name, own?}` | `{app}` asks the app to quit, so it can still ask about unsaved work. On Windows every window of the best fitting app gets a close request (`WM_CLOSE`, never an end by force) and the result also has `asked`, how many windows that was. `own` is the app's own pid. The helper never asks Asku Pilot, the shell (`explorer.exe`) or a system process, and answers `not_found` when nothing by that name is open |
| `clear_notices` | `{look?}` | `{cleared, found, opened}`. `found` says that the notification center was there to look at, `opened` that the helper opened it (and closed it again). `look` clears nothing and adds `would`, what would be pressed. On macOS Notification Center is opened with the clock and `cleared` counts the groups. On Windows it is opened with Win+N (Windows 11) or Win+A (Windows 10), "Clear all" is pressed once through UI Automation (found by its English name, so not yet on a Windows in another language), and `cleared` is 1 when the button is gone afterwards; `left: true` is added when it was pressed and something is still there or can't be read |
| `film` | `{n, pid?, own?, stops: [{keys: string[]} \| {x}], y, rect, display, rest: [x, y], excludePids?, hideApps?}` | `{count}`. Goes through many places of a video: for each stop it presses the keys, or presses the seek bar at `x`, `y` and parks the pointer at `rest`, then waits until the picture inside `rect` has changed and stands still. Each picture is sent as a `film` event before the result. With no stops it only answers `{count: 0}`, which says that the method is known. Errors: `stopped`, `moved`, `blind` |
| `film_stop` | | `{}` ends a `film` that is running. Answered at once |
| `video` | `{clips: [{file, from?, to?, speed?, mute?}], titles?, music?, shape?, fill?, fade?, out}` | `{file, seconds, width, height}` makes a new video; the originals are only read (macOS) |
| `video_about` | `{file}` | `{seconds, width, height, sound}` (macOS) |
| `messages` | | `{rows}` the newest chats in Messages, one line each with sender, last message and time, read without bringing it to the front. Only used to find a one-time code; the lines never leave the app (macOS) |
| `open_url` | `{url}` http, https or mailto only | `{}` on macOS once the browser's window has a new title, after 400 ms at most |
| `apps` | | `{apps: [{name, pid, front}]}` visible apps only |
| `browser_page` | | `{pid, app, window}` the title of the usual browser's own front window while another app is in front; `{}` when it is not open. Nothing comes to the front (macOS) |
| `focus` | `{pid}` | `{}` brings that app to the front |
| `window` | `{id?, app?: "camera", excludePids?}` | `{id, rect, covered}`, or `{}` when there is no such window. Used to follow the camera app's window; `covered` when it is minimized, hidden, or another app (not in `excludePids`) is in front. On macOS the id is a CGWindowID, on Windows an HWND |
| `windows` | `{excludePids?}` | `{windows: [{pid, app, rect}], area}` the windows to be seen on the display of the window in front, front to back, and the part of that display windows can use. No titles |
| `read_text` | `{pid?, max?, excludePids?}` | `{app, window, text}` the longest text that app has open in its window, such as a note or a document, at most `max` letters (20,000 unless said, 60,000 at most). Without a `pid` it is the app in front. Never a password box; nothing comes to the front and nothing is changed |
| `close_window` | `{id}` | `{}` asks that window to close. Used with the camera app's window; on macOS the id is a CGWindowID |
| `arrange` | `{how, pid?, own?, excludePids?}` where `how` is `left`, `right`, `top`, `bottom`, `center`, `maximize`, `full`, `leave`, `minimize` or `restore` | Moves the window in front. `{app}` on macOS, `{}` on Windows. With a `pid` nothing moves when another app is in front by then: `moved`. `not_found` when no window is in front; on Windows that includes the desktop and the taskbar, which are never moved. On Windows `full` is the same as `maximize` (the app presses F11 where it wants a full screen) |
| `speech_start` | `{locale, hints?, file?, ears?}` ears is the folder with Whisper, which is loaded then and needed for `speech_check` (macOS); hints are words likely to be said, such as app names; file is a recording to use instead of the microphone, for tests (macOS) | `{}` then `speech` events |
| (snapshot) `hideApps` | `string[]` | apps whose name contains one of these words are left out of the picture |
| `wake` | | `{}` asks the app in front to get its list of controls ready, so the first look is not empty (macOS browsers) |
| `watch` | `{on}` | `{}` keeps a live view of the screen while a task runs, so `snapshot` has its picture at once. The event `watch_ended` says that the person ended it from the macOS menu bar (macOS) |
| `teach` | `{on, own?, blocked?}` `own` is the app's own pid, `blocked` a list of words in app names | `{on}` while on, what the person does themselves is sent as `shown` events. Turning it off waits until what the last box held has been sent. Turns itself off after six minutes |
| `shortcut` | `{keys, quit}` such as `Control+Space` and `Alt+Space`, or empty to stop | `{on}` takes these keys before other apps see them and sends the event `shortcut` with `what` as `open` or `quit` (macOS) |
| `speech_hints` | `{hints}` | `{}` words likely to be said from now on (macOS; Windows takes the call and does nothing) |
| `speech_check` | | `{text, silence, ms}` the sentence so far, read once more by Whisper; `silence` is 0 to 1, how likely nobody spoke. Error `failed` when there is no model, too little sound or more than 28 seconds of it (macOS) |
| `speech_next` | | `{}` the app has used the words so far; the next ones start a new phrase |
| `speech_stop` | | `{}` |
| `notes_start` | `{language, hints?, own?, pid?}` `own` is the app's own pid, so its sounds are left out; `pid` is the call's app | `{on: true, mic, window?}` then `notes` events. Listens to the sound the computer plays (ScreenCaptureKit, needs Screen Recording) and to the microphone, and turns both into text on this computer only, never through a speech service. `mic` is false when the microphone is not allowed, and then only the computer is heard. `window` is the front window of `pid`, for `window {id}` to tell when the call closes. Errors: `permission`, `permission_speech`, `language`, `busy`, `failed`. Ends by itself after a little over three hours and when the helper goes (macOS) |
| `notes_stop` | | `{on: false, was}` what was still being said is sent as final `notes` events before the answer (macOS) |
| `notes_probe` | `{own?}` | `{buffers, rate, silent}` opens the computer's sound for two seconds and counts what arrives, for checking a machine. Nothing is turned into text (macOS) |
| `sound_watch` | `{on}` | `{on, mic}` while on, claps, finger snaps, knocks and whistles heard by the microphone that `speech_start` opened are sent as `sound` events. No microphone is opened for this: `mic` false means there is nothing to hear right now (macOS) |
| `sound_selftest` | | `{ok, hits, missed, false, cases: [{name, want, got, ok}], known}` runs the sound detector on sounds made in code: claps, snaps, knocks, a whistle, talking, music, typing, a door. Needs no microphone. `known` lists weak spots that are shown and not counted (macOS) |

### `snapshot`

Looks at the app the person is using: the frontmost app that is not in `excludePids`. `maxEdge` is the longest side of
the picture in pixels, `quality` its JPEG quality from 0 to 1, `limit` the most elements to return.

```json
{
  "app": "Mail", "pid": 412, "window": "New Message",
  "display": [0, 0, 1512, 982],
  "image": {"jpeg": "<base64>", "w": 1280, "h": 831},
  "elements": [
    {"id": 12, "role": "button", "name": "Send", "value": "", "rect": [120, 84, 40, 28], "focused": false, "enabled": true}
  ],
  "ms": {"image": 41, "elements": 60}
}
```

* The picture covers the whole display that holds the app's window. The app's own windows (`excludePids`) are left out.
* `elements` are the things a person could use or read in the focused window, plus open menus and dialogs: buttons,
  links, text fields, check boxes, radio buttons, pop-up buttons, sliders, menu items, tabs, rows, cells and visible
  text. Only what is visible on the display is listed, in reading order.
* `role` is one of `button link textfield textarea checkbox radio popup slider menuitem menu tab row cell text image
  other`. `value` is what a field or check box holds, cut at 200 characters (`on` or `off` for check boxes, radio buttons and tabs), and is always empty for password fields,
  whose `role` is `password`.
* `id` stays valid across snapshots until at least 800 newer ids have been given out, or its element is gone. Reading the elements may take at most about 700 ms (on Windows up to 2.5 s for the first look at a window, which for a browser may have to wait for the page); whatever was found by
  then is returned.

### Acting

* `click` with an `element` first tries the system's own accessibility action (press, open, select), which leaves the
  person's pointer alone. If that is not possible it clicks the middle of the element. With `restorePointer` the pointer
  goes back to where it was.
* `type` and `key` with a `pid` press nothing when another app is in front by then: error `moved`. On Windows, when the window of `own` is in front, the app of `pid` is brought forward first. `type` also stops as soon as that happens.
* `type` with an `element` focuses it first. It never types into a password field: error `blocked`.
* `keys` names: `cmd ctrl alt shift win` (also `command`, `control` and `option`), `enter return tab esc escape space
  backspace delete up down left right home end pageup pagedown f1` to `f12`, `volumeup volumedown mute playpause
  nexttrack prevtrack`, and single characters. On Windows `cmd` and `command` mean `ctrl`, `option` means `alt`, and
  there are `printscreen` and `lock` as well. On macOS `win` means `cmd`, and there are `brightnessup` and
  `brightnessdown` as well.
* `type` with `whole` puts a long text into a page in one go where the system allows it (macOS). Windows always types.
* Everything the helper sends is marked, so its own clicks and keys are never reported as the person's.

## Events

| Event | Fields | When |
|---|---|---|
| `user_input` | `{kind: "mouse" \| "click" \| "key", x, y}` | The person moved the mouse at least 24 units within 250 ms, clicked, scrolled (also `click`) or pressed a key other than Escape or a bare modifier. At most one of each kind every 200 ms |
| `escape` | | The person pressed Escape (their own key press, not ours) |
| `front` | `{app, pid}` | Another app came to the front |
| `shown` | `{kind, app, window?, …}` | Only while `teach` is on, and never for the app's own window or an app in `blocked`. `click`: `{role, name, secure, right, double}` of the control under the pointer. `typed`: `{role, name, text, secure}` what a box holds when the person leaves it (next click, Return, Tab, a shortcut, another app); `text` is empty for a password box, for a box that can't be read and for more than 2000 letters. `key`: `{keys}` a shortcut, Return, Tab, Escape or an arrow outside typing, never a letter. `app`: another app in front. `url`: `{url}` the page a browser shows, when it changes. `scroll`: `{dy}` -1 up or 1 down, once a second at most |
| `speech` | `{text, final, playing?}` | Words heard so far; `final` when a phrase is complete. `playing` is true while another app plays sound through a loudspeaker, so the words may come from a film (macOS) |
| `speech_level` | `{level}` 0 to 1 | About ten times a second while listening |
| `film` | `{n, i, jpeg, w, h, sign}` | One place of a `film` run: `n` as given, `i` the stop, the picture at most 420 wide, and `sign` 144 gray values (16 by 9, row by row) to compare two pictures |
| `speech_error` | `{code, message}` | Listening stopped because of a problem |
| `notes` | `{who: "me" \| "them", text, final, at}` | While notes are taken. `them` is the computer's sound, `me` the microphone. `at` (milliseconds since 1970) names one stretch of speech: every event with the same `who` and `at` replaces the one before, and `final` closes it. A stretch ends at a pause of about 1.6 seconds, and before the system's limit for one request |
| `notes_ended` | `{why: "person" \| "failed" \| "time"}` | Notes ended without `notes_stop`: from the system's sign in the menu bar, with an error, or after three hours |
| `sound` | `{kind: "clap" \| "snap" \| "knock" \| "whistle", at, strength, rise, playing}` | While `sound_watch` is on. One sound, never a pattern: what two claps mean is decided by the app. `at` is when it began (milliseconds since 1970), `strength` 0 to 1, `rise` dB above what was heard just before, `playing` whether the computer itself was making sound. A whistle is sent when it ends |
