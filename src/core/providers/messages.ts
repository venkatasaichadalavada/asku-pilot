import type { Provider, Reply, Request, ToolCall } from '../types.ts';
import { ProviderProblem, events, parseArgs, post } from './http.ts';

/** Anthropic's Messages API. */
export function messages(o: { base: string; key: string; model: string; who: string }): Provider {
  // Models differ in how they let thinking be kept short: off, only between tools, or a little at low effort. The ones that
  // always think also check that nothing before a thought was changed. Asku lets old pictures go, so thoughts that no longer
  // fit are dropped, which needs a beta header. The last way sends no thoughts back at all, and every model takes that.
  const ways: { extra: object; beta?: string; bare?: boolean }[] = [
    { extra: { thinking: { type: 'disabled' } } }, { extra: { thinking: { type: 'between_tools' } } },
    { extra: { thinking: { type: 'adaptive', block_binding: { prefix_mismatch_behavior: 'drop_block' } }, output_config: { effort: 'low' } }, beta: 'thinking-binding-controls-2026-08-01' },
    { extra: { output_config: { effort: 'low' } }, bare: true }, { extra: {}, bare: true },
  ];
  let way = /(opus|sonnet)-5-6|opus-5-5|fable|mythos/.test(o.model) ? 2 : 0;
  const binding = { thinking: { type: 'adaptive', block_binding: { prefix_mismatch_behavior: 'drop_block' } }, output_config: { effort: 'medium' } };
  let canThink = true;
  return {
    async complete(r: Request): Promise<Reply> {
      const picture = (i: { jpeg: string }) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: i.jpeg } });
      const list: { role: string; content: any[] }[] = [];
      const add = (role: string, content: any[]) => { const l = list.at(-1); if (l?.role === role) l.content.push(...content); else list.push({ role, content }); };
      for (const t of r.turns) {
        if (t.role === 'user') add('user', [{ type: 'text', text: t.text }, ...(t.image ? [picture(t.image)] : [])]);
        else if (t.role === 'assistant') add('assistant', Array.isArray(t.raw) && t.raw.length ? t.raw : [...(t.text ? [{ type: 'text', text: t.text }] : []), ...t.calls.map((c) => ({ type: 'tool_use', id: c.id, name: c.name, input: c.args }))]);
        else add('user', t.results.map((x, i) => ({ type: 'tool_result', tool_use_id: x.id, content: [{ type: 'text', text: x.text }, ...(t.image && i === t.results.length - 1 ? [picture(t.image)] : [])] })));
      }
      // The instructions, the tools and the conversation so far are read from cache on the next step.
      const tail = list.at(-1)?.content.at(-1);
      if (tail) list.at(-1)!.content[list.at(-1)!.content.length - 1] = { ...tail, cache_control: { type: 'ephemeral' } };
      const thought = (b: any) => b.type === 'thinking' || b.type === 'redacted_thinking';
      const bare = () => list.map((m) => ({ ...m, content: m.content.filter((b) => !thought(b)) })).filter((m) => m.content.length);
      // A moment of thought when the request asks for one. Without it, earlier thoughts stay behind.
      let think = !!r.think && canThink && !ways[way]!.bare;
      const how = () => (think ? { extra: binding, beta: ways[2]!.beta, bare: false } : way < 2 ? { ...ways[way]!, bare: true } : ways[way]!);
      const send = () => post(`${o.base}/messages`, {
        model: o.model, max_tokens: 9000, stream: true, messages: how().bare ? bare() : list,
        system: [{ type: 'text', text: r.system, cache_control: { type: 'ephemeral' } }],
        tools: r.tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters })),
        ...how().extra,
      }, { 'x-api-key': o.key, 'anthropic-version': '2023-06-01', ...(how().beta ? { 'anthropic-beta': how().beta! } : {}) }, o.who, r.signal);
      let answer: Response | undefined;
      while (!answer) {
        try { answer = await send(); } catch (e) {
          if (think && e instanceof ProviderProblem && e.status === 400) { think = canThink = false; continue; }
          if (way >= ways.length - 1 || !(e instanceof ProviderProblem) || e.status !== 400 || !/thinking|signature|effort|output_config|anthropic-beta/i.test(e.detail)) throw e;
          way++;
        }
      }

      let text = '';
      const blocks: any[] = [], usage = { input: 0, output: 0, cached: 0 };
      for await (const e of events(answer)) {
        if (e.type === 'message_start') {
          const u = e.message.usage; usage.cached = u.cache_read_input_tokens ?? 0;
          usage.input = (u.input_tokens ?? 0) + usage.cached + (u.cache_creation_input_tokens ?? 0);
        } else if (e.type === 'content_block_start') blocks[e.index] = { ...e.content_block, _json: '' };
        else if (e.type === 'content_block_delta') {
          const b = blocks[e.index], d = e.delta;
          if (d.type === 'text_delta') { b.text += d.text; text += d.text; r.onText?.(text); }
          else if (d.type === 'input_json_delta') b._json += d.partial_json;
          else if (d.type === 'thinking_delta') b.thinking = (b.thinking ?? '') + d.thinking;
          else if (d.type === 'signature_delta') b.signature = (b.signature ?? '') + d.signature;
        } else if (e.type === 'message_delta') { usage.output = e.usage?.output_tokens ?? usage.output; if (e.delta?.stop_reason === 'refusal') throw new ProviderProblem('refused', `${o.who} declined this request.`, 0, 'declined'); }
        else if (e.type === 'error') throw new ProviderProblem(e.error?.type === 'overloaded_error' ? 'busy' : 'failed', `${o.who} had a problem.`, 0, JSON.stringify(e.error));
      }
      const calls: ToolCall[] = [];
      const raw = blocks.filter((b) => b && !(b.type === 'text' && !b.text)).map(({ _json, ...b }) => {
        if (b.type !== 'tool_use') return b;
        const input = parseArgs(_json);
        calls.push({ id: b.id, name: b.name, args: input });
        return { type: 'tool_use', id: b.id, name: b.name, input };
      });
      return { text, calls, raw, usage };
    },
  };
}
