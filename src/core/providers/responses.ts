import type { Provider, Reply, Request, ToolCall } from '../types.ts';
import { ProviderProblem, events, parseArgs, post } from './http.ts';

/** OpenAI's Responses API, which its current models need for tool calls. */
export function responses(o: { base: string; key: string; model: string; who: string }): Provider {
  // Thinking is what costs time, so it starts off. A model that insists on it says so once.
  let effort: string | undefined = 'none';
  return {
    async complete(r: Request): Promise<Reply> {
      const input: unknown[] = [];
      for (const t of r.turns) {
        const picture = (i: { jpeg: string }) => ({ type: 'input_image', image_url: `data:image/jpeg;base64,${i.jpeg}`, detail: 'high' });
        if (t.role === 'user') input.push({ role: 'user', content: [{ type: 'input_text', text: t.text }, ...(t.image ? [picture(t.image)] : [])] });
        else if (t.role === 'assistant') {
          if (Array.isArray(t.raw)) input.push(...t.raw);
          else {
            if (t.text) input.push({ role: 'assistant', content: [{ type: 'output_text', text: t.text }] });
            for (const c of t.calls) input.push({ type: 'function_call', call_id: c.id, name: c.name, arguments: JSON.stringify(c.args) });
          }
        } else {
          for (const x of t.results) input.push({ type: 'function_call_output', call_id: x.id, output: x.text });
          if (t.image) input.push({ role: 'user', content: [{ type: 'input_text', text: 'The screen now:' }, picture(t.image)] });
        }
      }
      const body = () => ({
        model: o.model, instructions: r.system, input, stream: true, store: false, max_output_tokens: 9000,
        ...(effort ? { reasoning: { effort: r.think && effort === 'none' ? 'low' : effort } } : {}), include: ['reasoning.encrypted_content'],
        tools: r.tools.map((t) => ({ type: 'function', name: t.name, description: t.description, parameters: t.parameters, strict: false })),
      });
      const headers = { authorization: `Bearer ${o.key}` };
      let answer: Response;
      try { answer = await post(`${o.base}/responses`, body(), headers, o.who, r.signal); }
      catch (e) {
        if (!(e instanceof ProviderProblem) || e.status !== 400 || !/reasoning|effort|include/i.test(e.detail) || effort !== 'none') throw e;
        effort = 'low';
        answer = await post(`${o.base}/responses`, body(), headers, o.who, r.signal);
      }

      let text = '', final: any;
      const calls: ToolCall[] = [], raw: any[] = [];
      for await (const e of events(answer)) {
        if (e.type === 'response.output_text.delta') { text += e.delta; r.onText?.(text); }
        else if (e.type === 'response.output_item.done') {
          raw.push(e.item);
          if (e.item.type === 'function_call') calls.push({ id: e.item.call_id, name: e.item.name, args: parseArgs(e.item.arguments ?? '') });
        } else if (e.type === 'response.completed' || e.type === 'response.incomplete') final = e.response;
        else if (e.type === 'response.failed' || e.type === 'error') throw new ProviderProblem('failed', `${o.who} had a problem.`, 0, JSON.stringify(e).slice(0, 600));
      }
      // Server ids mean nothing when nothing is stored, and sending them back is refused.
      const items = raw.filter((i) => i.type !== 'reasoning' || i.encrypted_content).map(({ id: _id, status: _status, ...item }) => item);
      const u = final?.usage;
      return { text, calls, raw: items, usage: { input: u?.input_tokens ?? 0, output: u?.output_tokens ?? 0, cached: u?.input_tokens_details?.cached_tokens ?? 0 } };
    },
  };
}
