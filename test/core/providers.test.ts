import { beforeLoop, lines, patience, post } from '../../src/core/providers/http.ts';
import { textCalls } from '../../src/core/providers/text-tools.ts';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { after, before, test } from 'node:test';
import { ProviderProblem, connect, listModels } from '../../src/core/providers/index.ts';
import { chat } from '../../src/core/providers/chat.ts';
import { messages } from '../../src/core/providers/messages.ts';
import { responses } from '../../src/core/providers/responses.ts';
import { tools } from '../../src/core/tools.ts';
import type { Request } from '../../src/core/types.ts';

let server: Server, base = '', bodies: any[] = [], answers: { status?: number; body: string }[] = [], paths: string[] = [];
before(async () => {
  server = createServer((q, s) => { let b = ''; q.on('data', (d) => { b += d; }); q.on('end', () => { paths.push(q.url!); bodies.push(b ? JSON.parse(b) : null); const a = answers.shift() ?? { body: '' }; s.writeHead(a.status ?? 200); s.end(a.body); }); });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
after(() => server.close());
const ready = (...a: typeof answers) => { answers = a; bodies = []; paths = []; };
const sse = (...e: object[]) => ({ body: e.map((x) => `data: ${JSON.stringify(x)}\n\n`).join('') });
const o = () => ({ base, key: 'k', model: 'm', who: 'Test' });
const pic = { jpeg: 'AAAA', w: 10, h: 10 };
const request = (raw?: unknown): Request => ({ system: 'sys', tools, turns: [{ role: 'user', text: 'hi', image: pic }, { role: 'assistant', text: 'ok', calls: [{ id: 'c1', name: 'act', args: { say: 'x', steps: [] } }], raw }, { role: 'results', results: [{ id: 'c1', name: 'act', text: 'did' }], image: pic }] });

test('OpenAI: sends pictures and results, reads text and calls', async () => {
  ready(sse({ type: 'response.output_text.delta', delta: 'He' }, { type: 'response.output_text.delta', delta: 'y' }, { type: 'response.output_item.done', item: { type: 'function_call', id: 'fc_1', call_id: 'c2', name: 'act', arguments: '{"say":"Go"}', status: 'completed' } }, { type: 'response.completed', response: { usage: { input_tokens: 100, output_tokens: 7, input_tokens_details: { cached_tokens: 60 } } } }));
  const seen: string[] = [], r = await responses(o()).complete({ ...request(), onText: (t) => seen.push(t) });
  assert.equal(paths[0], '/responses'); assert.deepEqual(seen, ['He', 'Hey']); assert.deepEqual(r.calls, [{ id: 'c2', name: 'act', args: { say: 'Go' } }]); assert.deepEqual(r.usage, { input: 100, output: 7, cached: 60 });
  assert.deepEqual(r.raw, [{ type: 'function_call', call_id: 'c2', name: 'act', arguments: '{"say":"Go"}' }]);
  const b = bodies[0]; assert.equal(b.store, false); assert.equal(b.reasoning.effort, 'none'); assert.equal(b.input[0].content[1].type, 'input_image'); assert.equal(b.input[3].type, 'function_call_output'); assert.equal(b.input[4].content[1].type, 'input_image');
});
test('OpenAI: a model that must think is asked again', async () => {
  ready({ status: 400, body: '{"error":{"message":"Unsupported reasoning effort"}}' }, sse({ type: 'response.output_text.delta', delta: 'ok' }));
  assert.equal((await responses(o()).complete(request())).text, 'ok'); assert.equal(bodies[1].reasoning.effort, 'low');
});
test('chat format: joins call pieces, keeps signatures, sends the picture after the result', async () => {
  ready(sse({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'a', function: { name: 'act', arguments: '{"say"' }, extra_content: { google: { thought_signature: 's' } } }] } }] }, { choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: ':"Go"}' } }] } }] }, { choices: [], usage: { prompt_tokens: 5, completion_tokens: 2 } }));
  const r = await chat(o()).complete(request()); assert.deepEqual(r.calls[0], { id: 'a', name: 'act', args: { say: 'Go' }, extra: { google: { thought_signature: 's' } } });
  assert.deepEqual(bodies[0].messages.map((m: any) => m.role), ['system', 'user', 'assistant', 'tool', 'user']);
});
test('chat format: a server without tools or pictures still works', async () => {
  ready({ status: 400, body: 'this model does not support images' }, { status: 400, body: 'tools are not supported' }, sse({ choices: [{ delta: { content: '{"tool":"act","args":{"say":"Hi","steps":[]}}' } }] }));
  const r = await chat(o()).complete(request()); assert.equal(r.calls[0]!.name, 'act'); assert.ok(!bodies[2].tools); assert.match(bodies[2].messages[0].content, /only one JSON object/); assert.ok(!JSON.stringify(bodies[2]).includes('AAAA'));
});
test('Anthropic: merges turns, caches, reads streamed input', async () => {
  ready(sse({ type: 'message_start', message: { usage: { input_tokens: 10, cache_read_input_tokens: 90 } } }, { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'On it' } }, { type: 'content_block_start', index: 1, content_block: { type: 'tool_use', id: 't', name: 'act', input: {} } }, { type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json: '{"say":"Go"}' } }, { type: 'message_delta', usage: { output_tokens: 9 } }));
  const r = await messages(o()).complete(request()); assert.equal(r.text, 'On it'); assert.deepEqual(r.calls, [{ id: 't', name: 'act', args: { say: 'Go' } }]); assert.deepEqual(r.usage, { input: 100, cached: 90, output: 9 });
  const b = bodies[0]; assert.deepEqual(b.thinking, { type: 'disabled' }); assert.equal(b.messages[2].content[0].content[1].type, 'image'); assert.ok(b.messages[2].content[0].cache_control);
});
test('Anthropic: a model that chooses its own thinking', async () => {
  ready({ status: 400, body: 'thinking: disabled is not supported' }, sse({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'ok' } }));
  assert.equal((await messages(o()).complete(request())).text, 'ok'); assert.deepEqual(bodies[1].thinking, { type: 'between_tools' });
});
test('Anthropic: models that always think get low effort, and lose thoughts that no longer fit', async () => {
  const thinks = { ...o(), model: 'claude-sonnet-5-6' }, ok = () => sse({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'ok' } });
  ready(ok()); await messages(thinks).complete(request());
  assert.deepEqual(bodies[0].thinking, { type: 'adaptive', block_binding: { prefix_mismatch_behavior: 'drop_block' } }); assert.deepEqual(bodies[0].output_config, { effort: 'low' });
  const r = request(), said = r.turns.find((t) => t.role === 'assistant') as any; said.raw = [{ type: 'thinking', thinking: '', signature: 's' }, ...said.calls.map((c: any) => ({ type: 'tool_use', id: c.id, name: c.name, input: c.args }))];
  ready({ status: 400, body: 'messages.1.content.0: Invalid `signature` in `thinking` block.' }, ok());
  assert.equal((await messages(thinks).complete(r)).text, 'ok'); assert.ok(JSON.stringify(bodies[0]).includes('"signature"')); assert.ok(!JSON.stringify(bodies[1]).includes('"signature"')); assert.equal(bodies[1].messages[1].content[0].type, 'tool_use');
});
test('a small model that repeats itself is stopped, and its good steps are kept', async () => {
  const step = (id: number) => `{"do":"click","id":${id}}`, piece = (t: string) => ({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'a', function: { name: 'act', arguments: t } }] } }] });
  ready(sse(piece(`{"say":"Filling","done":true,"steps":[{"do":"fill","id":1,"text":"Maya"},${step(3)}`), piece(`,${step(3)}`), piece(`,${step(3)}`), piece(`,${step(3)}`), piece(`,${step(9)}]}`)));
  const r = await chat({ ...o(), cool: true } as any).complete(request()); assert.deepEqual(r.calls[0]!.args, { say: 'Filling', done: false, steps: [{ do: 'fill', id: 1, text: 'Maya' }, { do: 'click', id: 3 }] });
  assert.equal(beforeLoop(`{"steps":[${step(1)},${step(1)},${step(2)}]}`), null);
});
test('problems are said plainly', async () => {
  const kind = async (status: number, body = '') => { ready({ status, body }); return responses(o()).complete(request()).then(() => '', (e: ProviderProblem) => e.kind); };
  assert.equal(await kind(401), 'key'); assert.equal(await kind(404), 'missing'); assert.equal(await kind(429, 'insufficient_quota'), 'credit'); assert.equal(await kind(500), 'failed');
  assert.throws(() => connect({ provider: 'openai', model: 'm', key: '' }), /Add your OpenAI API key/);
});
test('lists models without the ones that cannot chat', async () => {
  ready({ body: JSON.stringify({ data: [{ id: 'b' }, { id: 'text-embedding-9' }, { id: 'models/a' }] }) });
  assert.deepEqual(await listModels({ provider: 'custom', model: '', key: '', base: `${base}/v1` }), ['a', 'b']); assert.equal(paths[0], '/v1/models');
});
test('a call written like the examples is still a call', () => {
  const r = textCalls('act {"say":"Opening","steps":[{"do":"open_app","name":"Safari"}]}', [{ name: 'act', description: '', parameters: {} }]);
  assert.equal(r.text, ''); assert.equal(r.calls[0]!.name, 'act'); assert.equal((r.calls[0]!.args as any).say, 'Opening');
});
test('a dropped connection is tried again before giving up', async () => {
  const real = globalThis.fetch; let n = 0;
  try {
    globalThis.fetch = (async () => { if (++n < 3) throw new TypeError('fetch failed'); return new Response('ok'); }) as typeof fetch;
    assert.equal((await post('https://x.test', {}, {}, 'Anthropic')).status, 200); assert.equal(n, 3);
    globalThis.fetch = (async () => { throw new TypeError('fetch failed'); }) as typeof fetch;
    await assert.rejects(post('https://x.test', {}, {}, 'Anthropic'), /can’t reach Anthropic/);
  } finally { globalThis.fetch = real; }
});
test('a model that stays silent does not hold a task for ever', async () => {
  const real = globalThis.fetch, was = { ...patience }; let n = 0;
  const silent = (async (_u: string, i: RequestInit) => { n++; return new Promise((_, no) => i.signal!.addEventListener('abort', () => no(i.signal!.reason), { once: true })); }) as unknown as typeof fetch;
  const problem = async (work: Promise<unknown>) => work.then(() => assert.fail('it answered'), (e) => e as ProviderProblem);
  try {
    patience.online = 60; patience.near = 60; globalThis.fetch = silent;
    // Online it is asked once more, then said. A slow computer nearby would only start from the beginning, so it is not.
    let e = await problem(post('https://x.test', {}, {}, 'Anthropic')); assert.equal(e.kind, 'offline'); assert.match(e.message, /Anthropic did not answer in time/); assert.equal(n, 2);
    n = 0; e = await problem(post('http://127.0.0.1:9', {}, {}, 'this computer')); assert.equal(e.kind, 'offline'); assert.equal(n, 1);
    // Stop still ends it at once, and is not taken for silence.
    patience.online = 60_000; const stop = new AbortController(), t = Date.now(); setTimeout(() => stop.abort(), 30);
    const left = await problem(post('https://x.test', {}, {}, 'Anthropic', stop.signal)); assert.ok(!(left instanceof ProviderProblem)); assert.ok(Date.now() - t < 2000);
    // It begins to answer and then nothing more comes.
    patience.online = 60; let closed = false;
    globalThis.fetch = (async () => new Response(new ReadableStream({ start: (c) => c.enqueue(new TextEncoder().encode('data: {"a":1}\n\n')), cancel: () => { closed = true; } }))) as typeof fetch;
    const got: string[] = []; e = await problem((async () => { for await (const l of lines(await post('https://x.test', {}, {}, 'Anthropic'))) if (l) got.push(l); })());
    assert.equal(got.length, 1); assert.equal(e.kind, 'offline'); assert.match(e.message, /broke off/); assert.ok(closed);
  } finally { globalThis.fetch = real; Object.assign(patience, was); }
});
test('Anthropic: a moment of thought when a request asks for one', async () => {
  const ok = () => sse({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'ok' } }), p = messages(o());
  ready(ok(), ok()); const r = request(), said = r.turns.find((t) => t.role === 'assistant') as any; said.raw = [{ type: 'thinking', thinking: '', signature: 's' }, ...said.calls.map((c: any) => ({ type: 'tool_use', id: c.id, name: c.name, input: c.args }))];
  await p.complete({ ...r, think: true }); assert.deepEqual(bodies[0].output_config, { effort: 'medium' }); assert.equal(bodies[0].thinking.type, 'adaptive'); assert.match(JSON.stringify(bodies[0].messages), /"thinking"/);
  await p.complete(r); assert.deepEqual(bodies[1].thinking, { type: 'disabled' }); assert.doesNotMatch(JSON.stringify(bodies[1].messages), /"thinking"/);
  ready({ status: 400, body: 'nope' }, ok(), ok()); const n = messages(o()); assert.equal((await n.complete({ ...r, think: true })).text, 'ok'); assert.deepEqual(bodies[1].thinking, { type: 'disabled' });
});
