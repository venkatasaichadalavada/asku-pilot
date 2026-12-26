# Other people's work in Asku Pilot

| Part | License | What it does here |
|---|---|---|
| [Electron](https://www.electronjs.org), with Chromium and Node.js | MIT and others | The windows. Its license files are inside the app |
| [llama.cpp](https://github.com/ggml-org/llama.cpp) | MIT | Runs models on your computer |
| [Whisper large-v3-turbo](https://github.com/openai/whisper) by OpenAI, in the [smaller file](https://huggingface.co/ggerganov/whisper.cpp) made for whisper.cpp | MIT, Copyright (c) 2022 OpenAI | The speech model on a Mac. It is inside the app, and hears a sentence a second time |
| [whisper.cpp](https://github.com/ggml-org/whisper.cpp) 1.9.6, with ggml | MIT, Copyright (c) 2023-2026 The ggml authors | Runs the speech model on your Mac |
| [MediaPipe Tasks Vision](https://ai.google.dev/edge/mediapipe), with its face and hand models | Apache 2.0 | Finds faces and hands for names and games on the camera |
| Qwen3-VL, Ministral 3 | Apache 2.0 | The offline models. Not included: downloaded when you choose one |

## The terms of Whisper and whisper.cpp

Both are under the MIT license. In short: anyone may use, copy, change, share and sell them, also inside another app, as long as
the copyright lines and the text below stay with them. They come as they are, without any warranty. This file is a summary; the
text below is what counts. It is also inside the app, in `ears/LICENSE.txt`.

> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

OpenAI also gives advice that is not part of the license: test the model for your own use first, don't turn recordings of people
into text without their consent, and don't use it for decisions with high stakes or to guess what kind of person somebody is.
