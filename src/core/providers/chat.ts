import type { Provider, Reply, Request, ToolCall } from '../types.ts';
import { beforeLoop, ProviderProblem, events, parseArgs, post } from './http.ts';
import { meant, oneAct, textCalls, toolsAsText } from './text-tools.ts';

/** The chat completions format, spoken by Google, OpenRouter, LM Studio, llama.cpp, vLLM and many others. */
export function chat(o: { base: string; key: string; model: string; who: string; effort?: string; max?: number; /** Small models stay on track better with little chance in their answers. */ cool?: boolean }): Provider {
  let effort = o.effort, native = true, pictures = true;
  return {
    async complete(r: Request): Promise<Reply> {
      const messages = () => {
        const out: any[] = [{ role: 'system', content: native ? r.system : `${r.system}\n\n${toolsAsText(r.tools)}` }];
        const look = (text: string, image?: { jpeg: string }) => image && pictures
          ? [{ type: 'text', text }, { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image.jpeg}` } }] : text;
        for (const t of r.turns) {
          if (t.role === 'user') out.push({ role: 'user', content: look(t.text, t.image) });
          else if (t.role === 'assistant') {
            if (!native) out.push({ role: 'assistant', content: [t.text, ...t.calls.map((c) => JSON.stringify({ tool: c.name, args: c.args }))].filter(Boolean).join('\n') });
            else out.push({ role: 'assistant', content: t.text || null, ...(t.calls.length ? { tool_calls: t.calls.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.args) }, ...(c.extra ? { extra_content: c.extra } : {}) })) } : {}) });
          } else if (native) {
            for (const x of t.results) out.push({ role: 'tool', tool_call_id: x.id, content: x.text });
            if (t.image && pictures) out.push({ role: 'user', content: look('The screen now:', t.image) });
          } else out.push({ role: 'user', content: look(t.results.map((x) => `Result of ${x.name}:\n${x.text}`).join('\n\n'), t.image) });
        }
        return out;
      };
      const send = () => post(`${o.base}/chat/completions`, {
        model: o.model, messages: messages(), stream: true, stream_options: { include_usage: true }, max_tokens: r.max ?? o.max ?? 9000, ...(o.cool ? { temperature: 0.1, chat_template_kwargs: { enable_thinking: false } } : {}),   // a small model that thinks first takes many times longer
        ...(effort ? { reasoning_effort: effort } : {}),
        ...(native ? { tools: r.tools.map((t) => ({ type: 'function', function: t })) } : {}),
      }, o.key ? { authorization: `Bearer ${o.key}` } : {}, o.who, r.signal);

      let answer: Response | undefined;
      // Servers differ in what they accept. Whatever one refuses is left out, and stays out for this session.
      while (!answer) {
        try { answer = await send(); } catch (e) {
          if (!(e instanceof ProviderProblem) || (e.status !== 400 && e.status !== 422 && e.status !== 500)) throw e;
          if (effort && /reasoning|effort|thinking/i.test(e.detail)) effort = undefined;
          else if (pictures && /image|vision|multimodal|mmproj/i.test(e.detail)) pictures = false;
          else if (native && /tool|function|template/i.test(e.detail)) native = false;
          else throw e;
        }
      }

      let text = '', usage: any;
      const parts: { id: string; name: string; args: string; extra?: unknown }[] = [];
      let stuck = false;
      for await (const e of events(answer)) {
        if (e.error) throw new ProviderProblem('failed', `${o.who} had a problem.`, 0, JSON.stringify(e.error).slice(0, 600));
        if (e.usage) usage = e.usage;
        const d = e.choices?.[0]?.delta;
        if (!d) continue;
        if (typeof d.content === 'string' && d.content) { text += d.content; if (native) r.onText?.(text); }
        for (const c of d.tool_calls ?? []) {
          // Most servers number the parts; a few send every call whole with the same number.
          const known = c.id ? parts.find((p) => p.id === c.id) : parts[c.index ?? parts.length - 1];
          const p = known ?? parts[parts.push({ id: c.id || `call_${parts.length}_${Date.now().toString(36)}`, name: '', args: '' }) - 1]!;
          if (c.function?.name) p.name = c.function.name;
          if (c.function?.arguments) p.args += typeof c.function.arguments === 'string' ? c.function.arguments : JSON.stringify(c.function.arguments);
          if (c.extra_content) p.extra = c.extra_content;
          // Only what is done so far counts then, so it is not all of it.
          const good = o.cool ? beforeLoop(p.args) : null; if (good) { p.args = good.replace(/"done"\s*:\s*true/, '"done":false'); stuck = true; }
        }
        if (stuck) break;
      }
      let calls: ToolCall[] = parts.filter((p) => p.name).map((p) => ({ id: p.id, name: p.name, args: parseArgs(p.args), extra: p.extra }));
      if (!calls.length) ({ text, calls } = textCalls(text, r.tools));
      if (o.cool) { calls = oneAct(calls.map((c) => ({ ...c, ...meant(c, r.tools) }))); text = text.replace(/<\|?\/?(?:end_of_turn|start_of_turn|turn|eos|im_end|tool_call)\|?>(?:model\b)?/g, '').trim(); }
      return { text, calls, usage: { input: usage?.prompt_tokens ?? 0, output: usage?.completion_tokens ?? 0, cached: usage?.prompt_tokens_details?.cached_tokens ?? 0 } };
    },
  };
}
