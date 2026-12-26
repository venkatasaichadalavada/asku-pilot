# Privacy

Asku Pilot has no account, no analytics, no crash reports and no server of ours.

## What leaves your computer

| When | What | Where to |
|---|---|---|
| A task runs with an API key | Your request, a picture of the display you are using, the names and contents of the controls on it, your own instructions, and what Asku knows about you. This repeats after each group of steps | The provider you chose, under its own terms |
| A task runs with a model on your computer | Nothing | |
| You speak, on a Mac | Your voice, only for languages your Mac cannot turn into text by itself | Apple |
| Asku listens a second time, on a Mac | Nothing. The speech model Whisper is inside the app. The sound of the sentence stays in memory until the next one and is never saved | |
| You speak, on Windows | Nothing. Windows does it on the computer | |
| You ask Asku to keep checking a public page | A visit to that page every few minutes, without your sign-ins or cookies, until it ends. Its address and the last value are kept in `settings.json` for that long | That website |
| You ask for something out loud and a model behind an API key will do it | An empty request that opens the connection while you finish speaking, without your key, your words or your screen | The provider you chose |
| You open the model settings | A request for the list of models, with your key | The provider you chose |
| You download a model for your computer | A request for the files | Hugging Face |

Asku looks at the screen only while he works on something you asked for, or, with the microphone on or the bar open, to get
ready for it: then he reads the controls of the app in front, takes no picture, and what he reads stays on this computer. On a Mac he keeps a live view open during a task, and
macOS shows its purple screen sharing sign for that long. Only the newest picture is kept, in memory, and nothing is recorded to
a file. End it from that sign and the task stops too. He listens only after you turn on
the microphone. It then stays on, also after a restart, until you turn it off or hide Asku; a green ring shows it.

## What is left out

* Apps on your blocked list, and password managers, are not looked at while they are the app in front, and their windows are
  left out of the pictures of your screen.
* What is in a password field is never read.
* One-time codes, on a Mac. When a page asks for a code that was texted to you, Asku looks for it in Messages, shows you who sent
  it and types it after your yes. The code and your messages stay in the app: no model gets them and nothing is saved. Codes for
  payments are left to you. Add Messages to the blocked apps in Settings, Safety, to switch this off.
* Your files. "Find my resume" reads the names of files in Downloads, Desktop and Documents, on this computer only, and nothing in them.

## What Asku learns about you

Asku keeps short notes, such as your name or how you like emails, when you tell him. He can also notice which apps and sites you
use most, from the logbook on this computer. The notes go to the model you chose together with each task, so its answers fit
you. He also learns the names and addresses you type, and
how a name was misheard when you correct him, so he spells them right. Passwords, codes, ID and card numbers are never kept. You can read, delete or switch all of it off in Settings, under
Instructions.

## Your details for forms

Your name, email, phone, address and date of birth are kept in `settings.json` on this computer when you enter them in Settings,
under Instructions, say "my phone number is…", or answer when a form asks for one. Asku uses them only when you ask him to sign
you up or fill in a form, and types them in himself. The list is not given to a model and not written to the logbook. A model may
be asked what an unusual label on a form means; it gets the label and never what goes into it. If you start another task with an
online model while the filled form is still in front, that model sees the page like any other. Passwords, card and ID numbers are
never kept or typed.

## When you show Asku a task

Say "watch me" and Asku watches while you do a task yourself, until you say "done", press Escape twice, or five minutes or 60
steps have passed. The bar says that he is watching the whole time.

What he notes: the name and kind of each button, link, menu item or box you click, with the app it is in; what a text box holds
when you leave it; shortcuts such as Command S, Return and Tab; which app comes to the front; and the address of the page in a
browser, without anything after a question mark except the words of a search.

What he never notes: single key presses, where your mouse was, pictures of the screen, anything typed into a password box, and
anything that looks like a card number or a one-time code. For those the route only says "typed your password yourself", and when
he does the route again he stops there and leaves it to you. Nothing is noted from Asku's own window, from password managers, or
from the apps you listed in Settings, under Safety.

Nothing goes to any model or anywhere else while he watches. At the end he shows you the steps, and only if you say yes are they
kept, in `settings.json` on this computer, as a route. Text you typed into ordinary boxes is part of those steps. Delete the route
in Settings, under Routes, and they are gone. Later, when you run the route, Asku does the steps himself without a model. Only if
a button can no longer be found, or you ask for the route in a different way and a model is set up, does that model get the steps
in words, like any other task you give it.

## The camera

Asku never uses the camera himself. "Open the camera" opens the computer's own camera app, and Asku looks at its window. Faces
and hands are found on your computer by two small models that come with the app. Asku follows where a face is; he does not
recognize whose it is. The camera picture is not saved, and finding faces and hands sends nothing. But if you give Asku a task that needs an online model
while the camera app is open, the picture of your screen for that task shows the camera window too. Names, captions and scores
are gone when you close the camera app.

## What is kept on your computer

In `~/Library/Application Support/Asku Pilot` on a Mac and `%APPDATA%\Asku Pilot` on Windows:

* `settings.json`: your settings, instructions, what Asku remembers, your details for forms, and your routes, with the steps of those you showed him.
* `keys.json`: your API keys, encrypted with the Keychain on a Mac and with DPAPI on Windows.
* `models/`: the models you downloaded.
* `logbook.json`: the last 200 tasks and their steps. Pictures of the screen are never saved.

Settings can clear each of these. Deleting the folder removes everything.
