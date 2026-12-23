# Speed

The goal: every task starts within a second of the last word, and a simple one is done by then. This page is the budget, and
says which requests still wait longer on purpose. The guards are
in `test/core/quick.test.ts`: the real Pilot with a pretend computer and a pretend clock.

The times below come from that clock, with typical costs filled in by hand: 15 ms to ask what is in front, 60 to 120 ms to read
the controls, 60 ms for a picture. They compare one version with another. They are not measurements of a real computer.

## From the last word to the start

| What was said | Silence | Why |
|---|---|---|
| Something only one command can mean | 450 ms | It is done without a model |
| A saved route, a time in a video, a clear request of more than five words | 800 ms | If more comes, he starts again with the whole sentence, as long as nothing was touched |
| Anything that writes, sends, buys, deletes or is kept for later, a scene or a video by its name, five words or fewer that no command matches | 1500 to 2200 ms | Half of it would be wrong and can't be taken back |
| A sentence that breaks off | 3 to 6 s | More is coming |

## Before the first action

| Path | What is waited for | Time |
|---|---|---|
| App | nothing | 0 |
| Site, search, shop | the window in front, once | 20 ms |
| Window | the window in front, once | 20 ms |
| Named video | the window in front, one look at the page | 140 ms |
| Message, text on an empty page | one look at the page | one look |
| Model on this computer | the window in front, the list of controls, no picture | 85 ms to its first question |
| Online model | the same with a picture; the connection is open already | one look |

## Rules

* Wait for a condition and not for a time. The old time stays as the limit.
* A look that proves a result is never left out. Looking more often is fine.
* Ask for the title alone when the title is enough (`elements: false`), and for a picture only when somebody looks at it.
* `stillInFront` gives the answer of a moment ago, only until something was done.
* A model on this computer keeps what it has read as long as the beginning stays the same: brief, tools, screen, and the
  request last. `Agent.warm` reads all of it ahead, once while the person speaks and once more in the pause.
