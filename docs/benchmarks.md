# Benchmarks

Real tasks on a real computer, the same thirty with each model, one after another. Nothing here is simulated: Asku Pilot
was installed, the request was typed into his bar, and the clock ran until his answer stood there. Anything that would
send, buy or delete was answered with no.

**Computer:** MacBook Pro, M1 Pro, 16 GB memory, macOS 27. **Date:** December 23, 2026. **Version:** 1.0.0.

## The short version

| | Claude Haiku 5.5 (your key) | Claude Sonnet 5.6 (your key) | Qwen3-VL 4B (this computer) |
|---|---|---|---|
| Tasks done right, of 30 | 28 | 27 | 27 |
| Cost of all 30 | $0.013 | about $0.25 | $0 |
| Needs internet | yes | yes | no |
| What leaves the computer | the request, a picture of the screen | the same | nothing |

* **16 of the 30 tasks needed no model at all.** Opening apps and sites, moving windows, the calculator, settings,
  searching, comparing prices in a shop: Asku does these himself, in about a second, free, with or without a key.
* For the other 14, a key was faster on reading and answering questions (1 to 2 s against 4 to 8 s). The model on this
  computer was as fast or faster on filling a sheet and writing into a document.
* One run each. Times change with the internet connection and with what else the computer is doing.

## What a key costs

Asku shows the cost of every task in his logbook. Measured here with Claude Haiku 5.5: **about a tenth of a cent for a
task that uses the model**, and nothing for the ones that don't.

| If you ask this much | Claude Haiku 5.5 | Claude Sonnet 5.6 | On this computer |
|---|---|---|---|
| 20 tasks a day | about $0.30 a month | about $6 a month | $0 |
| 100 tasks a day | about $1.50 a month | about $30 a month | $0 |

These are rough: half the tasks counted as needing the model, at the measured price for Haiku, and twenty times that for
Sonnet, which is the difference in their list prices. A long task that looks at the screen many times costs more.

## A key and a model together

A fourth run used the Claude Haiku key with "Short tasks" set to "This computer". **28 of 30 right, for $0.006**: half
the cost of the key alone, and the best score of the four runs. Nine of the model tasks stayed on the computer; the long
letter, the translation and the summary went to the key. The short tasks took 3 to 8 s there, against 1 to 2 s with the key.

**To spend less:** with a key and a downloaded model, set Settings, Model, "Short tasks" to "This computer". Short tasks
then run on your computer for free and only long or creative ones use the key.

## Every task that used a model

| Task | Haiku 5.5 | Sonnet 5.6 | Qwen3-VL 4B, offline |
|---|---|---|---|
| Open Word and write a short thank you letter to my teacher and make it full screen | 27.6 s | 18.9 s | 6.4 s |
| What is the capital of Australia | 1.8 s | 1.9 s | 7.6 s |
| Translate good night into Telugu | 1.6 s | 1.3 s | wrong |
| Give me three ideas for a birthday gift for my mom | not done in 60 s | wrong | 3.6 s |
| Order a pizza for me | not done in 60 s | not done in 60 s | not done in 60 s |
| Write a leave letter to my manager for two days because I have fever | 2.4 s | not done in 60 s | not done in 60 s |
| Add thank you and my name Sam at the end | 7.9 s | 6.6 s | 4.8 s |
| What is on my screen | 4.2 s | 1.8 s | 3.0 s |
| How many days of leave does this letter ask for | 1.1 s | 1.2 s | 0.9 s |
| Make headers name and phone | 3.6 s | 3.3 s | 3.1 s |
| Put Maya 0400123456 and Ravi 0400654321 in two rows | 2.9 s | 3.5 s | 3.0 s |
| No, change the phone number of Ravi to 0400999999 | 2.5 s | 3.7 s | 2.1 s |
| When was he born | 1.6 s | 2.0 s | 4.5 s |
| Summarize this page in two lines | 1.8 s | 2.2 s | 5.5 s |

## The tasks no model was needed for

All three runs did these the same way. The slowest of the three times is shown.

| Task | Time |
|---|---|
| Exit full screen | 0.3 s |
| Use the calculator to work out 18 percent of 4500 | 1.2 s |
| Open bluetooth settings | 0.8 s |
| What time is it in Hyderabad right now | 0.3 s |
| Split 2400 between 5 people | 0.3 s |
| Keep this on the left half of the screen | 0.7 s |
| Make it full screen | 0.9 s |
| Now come out of full screen | 0.4 s |
| Open Wikipedia and search for Sachin Tendulkar | 0.8 s |
| Find the word captain on this page | 0.6 s |
| Scroll down a lot and then go to the top | 0.5 s |
| Open a new tab and search for weather in Hyderabad | 0.5 s |
| Directions from Hartford to Boston | 1.1 s |
| Find the cheapest wireless mouse on Amazon | 7.8 s |
| Find the best rated wireless mouse on Walmart | 9.2 s |
| Find the cheapest wireless mouse on eBay | 7.0 s |

## What went wrong

* "Order a pizza for me" counted as not done in all runs. With Claude he opened a pizza shop and asked "Pay for this?"
  before the order button, and the test says no to every such question. With the model on this computer he asked which
  pizza, and the test does not answer questions. Since this run he opens the places that deliver nearby right away.
* The leave letter that shows as "not done in 60 s" was written. The question from the task before was still open, so
  the test's clock never saw it finish.
* The model on this computer could not translate into Telugu. Both Claude models could.
* With Sonnet, one answer was about the task before it.

## Run it yourself

`scripts/local.mjs` downloads a model and does one task with it, the way the checks on GitHub do. The thirty tasks above
are in the table, word for word: type them into the bar and read the times in the logbook.
