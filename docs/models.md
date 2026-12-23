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

The provider bills you directly. The logbook shows an estimate for each task.

## On your computer

These run through [Ollama](https://ollama.com), free and offline.

| Model | Download | Memory | Why |
|---|---|---|---|
| Qwen3-VL 4B (`qwen3-vl:4b`) | 3.3 GB | 16 GB | Suggested for most computers. Trained to read screens |
| Qwen3-VL 8B (`qwen3-vl:8b`) | 6.2 GB | 24 GB | More careful, slower |
| Gemma 4 E4B (`gemma4:e4b`) | 6.6 GB | 24 GB | Good all-rounder |

Small models are fine for short, clear tasks. They lose track of long ones, so give them one thing at a time. A recent
Mac with Apple silicon or a PC with a graphics card makes a large difference.

## Time it yourself

These suggestions come from the makers' descriptions, sizes and prices. We have not published our own timings yet.
Settings, Model, Speed check sends one real step to your model with a picture of your screen, and tells you how long the
answer took and whether the model used its tools properly. Under two seconds feels quick.
