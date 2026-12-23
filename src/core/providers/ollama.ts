import type { Provider, Reply, Request, ToolCall } from '../types.ts';
import { ProviderProblem, lines, post } from './http.ts';
import { textCalls, toolsAsText } from './text-tools.ts';

/**
 * Ollama's own API rather than its OpenAI-style one: only here can the context size be set, and the default is too
 * small for a screen, which makes a model quietly forget its instructions.
 */
export function ollama(o: { base: string; model: string; context?: number }): Provider {
  let think: false | undefined = false, native = true, pictures = true;
  return {
    async complete(r: Request): Promise<Reply> {
      const build = () => {
        const out: any[] = [{ role: 'system', content: native ? r.system : `${r.system}\n\n${toolsAsText(r.tools)}` }];
        const image = (i?: { jpeg: string }) => (i && pictures ? { images: [i.jpeg] } : {});
        for (const t of r.turns) {
          if (t.role === 'user') out.push({ role: 'user', content: t.text, ...image(t.image) });
          else if (t.role === 'assistant') out.push(native
            ? { role: 'assistant', content: t.text, ...(t.calls.length ? { tool_calls: t.calls.map((c) => ({ function: { name: c.name, arguments: c.args } })) } : {}) }
            : { role: 'assistant', content: [t.text, ...t.calls.map((c) => JSON.stringify({ tool: c.name, args: c.args }))].filter(Boolean).join('\n') });
          else {
            if (native) for (const x of t.results) out.push({ role: 'tool', tool_name: x.name, content: x.text });
            else out.push({ role: 'user', content: t.results.map((x) => `Result of ${x.name}:\n${x.text}`).join('\n\n'), ...image(t.image) });
            if (native && t.image && pictures) out.push({ role: 'user', content: 'The screen now:', ...image(t.image) });
          }
        }
        return out;
      };
      const send = () => post(`${o.base}/api/chat`, {
        model: o.model, messages: build(), stream: true, keep_alive: '20m', ...(think === false ? { think } : {}),
        options: { num_ctx: o.context ?? 16384, num_predict: 1500, temperature: 0.1 },
        ...(native ? { tools: r.tools.map((t) => ({ type: 'function', function: t })) } : {}),
      }, {}, 'Ollama', r.signal);
      let answer: Response | undefined;
      while (!answer) {
        try { answer = await send(); } catch (e) {
          if (!(e instanceof ProviderProblem)) throw e;
          if (e.kind === 'offline') throw new ProviderProblem('offline', 'Ollama isn’t running on this computer.', 0, e.detail);
          if (e.kind === 'missing') throw new ProviderProblem('missing', `${o.model} isn’t downloaded yet.`, 404, e.detail);
          if (think === false && /think/i.test(e.detail)) think = undefined;
          else if (native && /tool/i.test(e.detail)) native = false;
          else if (pictures && /image|vision|multimodal/i.test(e.detail)) pictures = false;
          else throw e;
        }
      }
      let text = '', calls: ToolCall[] = [];
      const usage = { input: 0, output: 0, cached: 0 };
      for await (const line of lines(answer)) {
        if (!line.trim()) continue;
        let e: any; try { e = JSON.parse(line); } catch { continue; }
        if (e.error) throw new ProviderProblem('failed', 'The model on this computer had a problem.', 0, String(e.error));
        if (e.message?.content) { text += e.message.content; if (native) r.onText?.(text); }
        for (const c of e.message?.tool_calls ?? []) calls.push({ id: `ollama_${calls.length}_${Date.now().toString(36)}`, name: c.function.name, args: c.function.arguments ?? {} });
        if (e.done) { usage.input = e.prompt_eval_count ?? 0; usage.output = e.eval_count ?? 0; }
      }
      text = text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
      if (!calls.length) ({ text, calls } = textCalls(text, r.tools));
      return { text, calls, usage };
    },
  };
}
