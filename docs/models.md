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

Asku Pilot downloads these from Hugging Face, checks each file against a fixed checksum, and runs them with
[llama.cpp](https://github.com/ggml-org/llama.cpp), which comes with the app. The list with the exact versions is in
[src/core/models.ts](../src/core/models.ts). All are open under Apache 2.0.

| Model | Maker | Download | Memory |
|---|---|---|---|
| Qwen3-VL 2B | Alibaba | 1.6 GB | 8 GB |
| Ministral 3 3B | Mistral | 3.0 GB | 8 GB |
| Gemma 4 E2B | Google | 3.4 GB | 8 GB |
| Qwen3-VL 4B | Alibaba | 3.0 GB | 16 GB |
| Gemma 4 E4B | Google | 5.2 GB | 16 GB |
| Qwen3-VL 8B | Alibaba | 5.8 GB | 24 GB |
| Ministral 3 8B | Mistral | 6.1 GB | 24 GB |
| Ministral 3 14B | Mistral | 9.1 GB | 32 GB |
| Gemma 4 26B | Google | 15.4 GB | 32 GB |
| Qwen3-VL 30B | Alibaba | 19.3 GB | 48 GB |
| Muse Glimmer 1.5 30B | Meta | 21.3 GB | 48 GB |

### What we measured

On a MacBook Pro with M1 Pro and 16 GB, December 2026: 26 everyday requests on a pretend computer, from "fill this form" to
"now send it". Time is for a whole request. You can run the same test with `npm run test:people`.

| Model | Went well | Usual time |
|---|---|---|
| Qwen3-VL 4B | 25 to 26 of 26 | 1.8 seconds |
| Ministral 3 3B | 24 of 26 | 1.4 seconds |
| Gemma 4 E2B | 20 of 26 | 0.8 seconds |
| Qwen3-VL 2B | 19 of 26, and it often repeated itself | 9 seconds |

The list has grown since to 66 requests, with corrections ("no, make it 7"), spreadsheets, lists and mixed-language requests.
On it Qwen3-VL 4B got 65 right, usually in 2 to 3 seconds. The other models have not been through the longer list.

A pretend computer is easier than a real one, and results change a little from run to run. We have not tested the bigger ones,
or any of these on a computer with 8 GB.

### Any other open model

Settings, Model, "Paste any model's link from Hugging Face". Asku looks for a small GGUF version and the `mmproj` file that lets
it see pictures, remembers the exact version and checks the download. A model file comes from whoever made it, so choose makers
you trust. Files in several parts don't work yet.

### What to expect from a small model

Good: opening apps, sites and folders, filling a form, pressing the right button, a short note, a question about what is on
screen. Not good: long tasks across several apps, or anything that needs judgment. Give it one thing at a time, or use an
API key. If its answer has a number that is not on the screen, Asku makes it look again, and tells you if it still isn't there.

## Add a model to the list

Add it to `localModels` in `src/core/models.ts`: the GGUF file, its `mmproj` file for pictures, both sizes and checksums, and
the least memory it needs. Say in the pull request how you tested it.
