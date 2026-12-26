// Listens a second time: turns one spoken sentence into text with Whisper, on this Mac. The helper starts this program and
// writes to it; it has no microphone, no network and keeps no sound. It ends when its input closes.
//
//   in:   "<id> <samples> <languages> <bytes of hint>\n" <hint> <float32 mono sound at 16 kHz>
//   out:  {"id":1,"text":"open Safari","language":"en","sure":0.98,"silence":0.01,"ms":610}
//
// <languages> is one, "en", or several, "en,te": then the likeliest of those is taken, never one nobody here speaks.

#include "whisper.h"
#include <algorithm>
#include <chrono>
#include <cstdio>
#include <iostream>
#include <sstream>
#include <string>
#include <thread>
#include <vector>

static std::string quoted(const std::string & s) {
    std::string o = "\"";
    for (unsigned char c : s) { if (c == '"' || c == '\\') { o += '\\'; o += (char) c; } else if (c < 32) o += ' '; else o += (char) c; }
    return o + "\"";
}

int main(int argc, char ** argv) {
    if (argc < 2) return 2;
    whisper_log_set([](ggml_log_level, const char *, void *) {}, nullptr);
    auto cp = whisper_context_default_params(); cp.use_gpu = true; cp.flash_attn = true;
    auto * ctx = whisper_init_from_file_with_params(argv[1], cp);
    if (!ctx) { printf("{\"id\":0,\"error\":\"The model could not be opened.\"}\n"); return 1; }
    const int threads = std::max(2, std::min(6, (int) std::thread::hardware_concurrency() - 2));
    printf("{\"id\":0,\"ready\":true}\n"); fflush(stdout);

    std::string line;
    while (std::getline(std::cin, line)) {
        std::istringstream in(line); long id = 0; size_t n = 0, hint = 0; std::string languages;
        if (!(in >> id >> n >> languages >> hint) || n > 16000 * 60 || hint > 8000) return 3;
        std::string prompt(hint, ' '); std::cin.read(prompt.data(), (std::streamsize) hint);
        std::vector<float> pcm(n); std::cin.read((char *) pcm.data(), (std::streamsize) (n * sizeof(float))); if (!std::cin) return 0;
        const auto began = std::chrono::steady_clock::now();
        // Very short sound is refused by the model, so a word on its own gets silence behind it.
        if (pcm.size() < 16000 * 1.2) pcm.resize((size_t) (16000 * 1.2), 0.0f);

        std::vector<std::string> want; { std::istringstream l(languages); std::string one; while (std::getline(l, one, ',')) if (whisper_lang_id(one.c_str()) >= 0) want.push_back(one); }
        if (want.empty()) want.push_back("en");
        std::string language = want[0]; float sure = 1;
        if (want.size() > 1 && whisper_pcm_to_mel(ctx, pcm.data(), (int) pcm.size(), threads) == 0) {
            std::vector<float> p((size_t) whisper_lang_max_id() + 1, 0.0f);
            if (whisper_lang_auto_detect(ctx, 0, threads, p.data()) >= 0) {
                float all = 0, best = -1; for (auto & w : want) { const float q = p[(size_t) whisper_lang_id(w.c_str())]; all += q; if (q > best) { best = q; language = w; } }
                sure = all > 0 ? best / all : 0;
            }
        }
        auto p = whisper_full_default_params(WHISPER_SAMPLING_BEAM_SEARCH);
        // The model always looks at half a minute. Shown less it is faster, but it says sentences twice.
        p.beam_search.beam_size = 3; p.n_threads = threads; p.language = language.c_str(); p.initial_prompt = prompt.empty() ? nullptr : prompt.c_str();
        p.no_context = true; p.no_timestamps = true; p.single_segment = pcm.size() < 16000 * 29; p.suppress_nst = true;
        p.print_progress = p.print_realtime = p.print_timestamps = p.print_special = false;
        std::string text; float silence = 1;
        const bool ok = whisper_full(ctx, p, pcm.data(), (int) pcm.size()) == 0;
        if (ok) for (int i = 0; i < whisper_full_n_segments(ctx); i++) { text += whisper_full_get_segment_text(ctx, i); silence = std::min(silence, whisper_full_get_segment_no_speech_prob(ctx, i)); }
        const auto a = text.find_first_not_of(" \n"), b = text.find_last_not_of(" \n"); text = a == std::string::npos ? "" : text.substr(a, b - a + 1);
        const long ms = (long) std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - began).count();
        printf("{\"id\":%ld,\"text\":%s,\"language\":%s,\"sure\":%.3f,\"silence\":%.3f,\"ms\":%ld%s}\n", id, quoted(text).c_str(), quoted(language).c_str(), sure, silence, ms, ok ? "" : ",\"error\":\"failed\""); fflush(stdout);
    }
    whisper_free(ctx);
    return 0;
}
