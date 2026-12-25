# What a person still has to check on a real computer

Ten sentences that are said one after another in a first session are read and carried out by code that the tests cover:
`test/core/said.test.ts`, `mailing.test.ts`, `speech.test.ts`, `windows.test.ts`, `safety.test.ts`, `clips.test.ts`,
`tunes.test.ts`, `write.test.ts` and `instant.test.ts`. The tests use pretend screens, pretend file windows and a
pretend mail app. They never touch a real account. This page lists what only a run on a real computer can show, with
a person watching, a test account, and a recipient who expects the mail. Until each line is ticked, the feature is
"works in code", not "works".

Do every check on a Mac and on Windows unless it says otherwise. The Windows helper (`native/win/AskuHelper.cs`) got
two new methods, `windows` and `read_text`, that were written without a compiler at hand: build it first
(`npm run build:helper` on Windows) and fix what the compiler says.

## 1. "Asku?"

- [ ] With the microphone on, saying only the name shows "Yes? I'm listening." within a second, and the next sentence is
  taken as a request without the name.
- [ ] Typed with the microphone off, it turns the microphone on.
- [ ] While a card is up or a task runs, the name alone changes nothing.

## 2. "Open Brave and play a movie trailer on YouTube."

- [ ] With another browser as the default, the search opens in Brave, and a trailer plays (not a reaction, not an ad).
- [ ] The answer names the video and the browser. With Brave not installed he says so and opens nothing.
- [ ] Windows: the browser is started from its shortcut with the address; check that a running Brave gets a new tab.

## 3. "Keep that on one side."

- [ ] `windows` returns the windows of the display in front, front to back, with sensible rectangles (run
  `{"id":1,"method":"windows","params":{}}` against the helper).
- [ ] With nothing on the left half, the window goes left and he says "On the left half". With a window already on the
  left half, it goes right.
- [ ] After that, "open Word" puts Word on the other half. On a second display the halves are those of that display.

## 4. "Open Word and write a summary of this week's sprint from my notes."

- [ ] `read_text` returns the whole text of a note in Notes, a document in TextEdit, a document in Word and one in
  Notepad, for the app's pid, without bringing it to the front. It returns nothing for a password box.
- [ ] Word opens with an empty document and the summary is typed into it. Every fact in it is in the notes.
- [ ] With notes that say nothing about the sprint, the page stays empty and he says so.
- [ ] With no notes open: "I don't see your notes", and Word is not opened.
- [ ] Two apps with notes open: the one whose title fits is used, and the answer names it.

## 5. "Now email it to my manager, Jane."  Use a test account and a recipient who expects it.

Gmail in a browser:

- [ ] The address `https://mail.google.com/mail/u/0/?view=cm&fs=1&tf=1&to=…&su=…&body=…` opens a new message with the
  recipient, the subject and the text filled in. Compare the names a screen reader gets with the ones in
  `compose` (`src/core/mailing.ts`): "To recipients", "Subject", "Message Body", "Attach files", "Send".
- [ ] Pressing "Attach files" opens the system's file window. On a Mac, Command Shift G shows a box that takes the
  whole path, Return goes there with the file chosen, and Open takes it. On Windows the path goes into "File name:".
- [ ] The file's name then stands on the message, and only then does the card appear.
- [ ] With nobody known, typing "Jane" into the recipient's box shows Gmail's own list, and `offered` reads name and
  address from it. Two Janes there: he asks which.
- [ ] A signed-out browser: he says that Gmail wants a sign-in and writes nothing.
- [ ] After "Don't", the draft stays open and nothing is in Sent. After yes, the mail is in Sent once, with the file.
- [ ] Changing the recipient by hand while the card is up, then saying yes: nothing is sent.

Mail on a Mac:

- [ ] The script in `mailScript` makes a visible new message with recipient, subject, text and the file, and macOS asks
  once for permission to control Mail. With no account in Mail he goes to Gmail instead.
- [ ] The file's name is found on the message by `compose.holds`, the card appears, and "Send" is the button found by
  `compose.send`.

The file:

- [ ] A saved Word document: the document itself is attached. An unsaved one that he wrote: a copy of the text is made
  in Documents, in the folder Asku Pilot (a Word file on a Mac, RTF on Windows), and the card and the answer say that it is a copy.
- [ ] Contacts on a Mac: macOS asks once for permission, and `contactsScript` returns name and address lines.

## 6. "Looks good. Send it."

- [ ] Said while the card of check 5 is up, it sends. "Looks good" alone leaves the card. "Looks good, but send it
  tomorrow" does not send.
- [ ] A recognizer that hears it in two parts ("Looks good." then "Send it.") still ends in one send.

## 7. "Play some relaxing music."

- [ ] Mac with a playlist called something like "Chill" in Music: it plays, and he names the song and the playlist.
  macOS asks once for permission to control Music.
- [ ] No fitting playlist: YouTube opens with the search and something plays. With a music app installed, a model plays
  it there.

## 8. "I'm offline. Can you still turn my notes into a to-do list?"

- [ ] With the network off and a model downloaded, the bar shows "No internet, using this computer" at once, the notes
  are read, a new page opens in the app the notes are in, and the list is typed there.
- [ ] With the network off and no model downloaded: the advice says how to get one.
- [ ] Speech is recognized offline for the language in use (macOS: check before the session).

## 9. "Oh, one more thing, Asku. I forgot. Open your settings."

- [ ] His settings window opens at once, with no model.

## 10. "I think that's all for today. You can take a rest, Asku."

- [ ] He answers "See you later.", waves, the answer leaves by itself, and the microphone is off.
- [ ] The same words without his name, said by someone to another person in the room, do nothing.
