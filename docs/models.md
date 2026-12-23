# Models

Asku needs a model that can look at pictures and use tools. Speed matters most: a task is a handful of answers, and you
wait for each one.

## With an API key

Prices are dollars for a million tokens, from each maker's own page in December 2026. They change; the maker's page is
the one that counts.

| Model | In | Out | Why |
|---|---|---|---|
| GPT-6.1 Terra (`gpt-6.1-terra`) | $1 | $5 | Suggested first. Its maker describes it as built for precise computer use |
| Claude Haiku 5.5 (`claude-haiku-5-5`) | from $0.10 | from $0.50 | Anthropic's fastest model, and the cheapest here |
| Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`) | $0.30 | $2.50 | Google's fastest 3.5 model |
| Grok 4.3 (`grok-4.3`) | $1.25 | $2.50 | The Grok that can answer without thinking first |

The provider bills you directly. The logbook shows an estimate for each task.

## On your computer

Asku Pilot downloads these from their maker's page on Hugging Face, checks each file against a fixed checksum, and runs
them with [llama.cpp](https://github.com/ggml-org/llama.cpp), which comes with the app. The list with the exact versions is
in [src/core/models.ts](../src/core/models.ts). All are open under Apache 2.0.

| Model | Download | Memory |
|---|---|---|
| Qwen3-VL 2B | 1.6 GB | 8 GB |
| Qwen3-VL 4B | 3.0 GB | 16 GB |
| Qwen3-VL 8B | 5.8 GB | 24 GB |
| Qwen3-VL 30B | 19.3 GB | 48 GB |

### What we measured

On a MacBook Pro with M1 Pro and 16 GB, December 2026, with a fixed set of short tasks in a small window. These time the
model's answer, not the whole task.

| Model | One step, after the first |
|---|---|
| Qwen3-VL 4B | 1.3 seconds |
| Qwen3.5 4B | 2.7 seconds |

Qwen3-VL also chose the right steps more often, so it is the one we suggest. We have not timed the 2B, 8B and 30B models or
any of these on Windows yet. The first answer takes longer because the model has to load and read the screen; Asku starts on
that as soon as you open the bar.

### What to expect from a small model

Good: opening apps, sites and folders, filling a form, pressing the right button, a short note, a question about what is on
screen. Not good: long tasks across several apps, or anything that needs judgment. Give it one thing at a time, or use an
API key. If its answer has a number that is not on the screen, Asku makes it look again, and tells you if it still isn't there.

## Add a model to the list

Add it to `localModels` in `src/core/models.ts`: the GGUF file, its `mmproj` file for pictures, both sizes and checksums, and
the least memory it needs. Say in the pull request how you tested it.
