# Video summaries and lessons on the board

Two things Asku does without a model planning clicks: he reads what is said in a video, and he explains a topic with a drawing.

## Summarise a video

"Summarise this video", "what is this video about", "give me the key points", "summarise the first ten minutes", "open the latest … video and summarise it".

- `src/core/transcript.ts` understands the request, reads the lines of a transcript panel from the controls on the page, joins what was read while scrolling (`merge`), cuts it to what a model can take (`pieces`, `thin`, `room`) and reads the model's answer (`readSummary`).
- `src/main/study.ts` opens the transcript panel on YouTube ("…more" in the description, then "Show transcript", or the "More actions" menu), scrolls it to its end, and puts the page back as it was. With no transcript it uses the description and chapters, and the answer says so.
- The transcript is wrapped as information, never as instructions, the same way the words of a page are.
- A model on this computer gets pieces of about 5,000 letters and then summarises its own notes. A large model gets it whole.
- Afterwards "go to the part about X" and "go to the third point" use the times he already has.

## A lesson with a drawing

"Teach me binary search", "explain how a hash map works, like I'm a kid", "explain this with a drawing", "explain binary search from this video", "explain it in my Notes app".

A lesson is a small JSON form (`src/core/lesson.ts`). A model never gives a position or a size:

```json
{ "title": "Two pointers", "level": "plain", "steps": [
  { "say": "One or two short sentences.",
    "draw": [ { "shape": "array", "id": "a", "values": [1, 2, 4], "pointers": [{ "at": 0, "label": "left" }] } ],
    "highlight": ["a.0"] } ] }
```

Shapes: `array`, `tree`, `table`, `chain`, `box`, `text`, `line` (a number line) and `arrow` between two ids. A step without `draw` keeps the drawing and only moves the marker. `readLesson` repairs what a model wrote: unknown shapes are dropped, everything is cut to size, at most 12 steps.

- `src/core/board.ts` places the shapes on a board of any size and plans the pen: what stays, what slides, what is written and in which order.
- `src/core/lessons.ts` holds eight lessons that are ready, each in words for an adult and for a child. They need no model.
- `src/ui/board.ts` is the whiteboard window and its pen. Next, back and close work by button, by voice and with the arrow keys and Esc.
- "Save it" writes `Documents/Asku Pilot/Lessons/<title>.gif` and a PNG of each step (`src/core/gif.ts` writes the GIF). "Put it in my notes" makes a new note in Notes on a Mac, or in OneNote on Windows when it is open.
