import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promptAsk } from '../../src/core/prompts.ts';

const p = (t: string) => { const r = promptAsk(t); return r ? `${r.name}|${r.text}` : null; };
test('words for another assistant, the ways people say it', () => {
  assert.equal(p('write this prompt in Claude: build me a landing page for a bakery'), 'Claude|build me a landing page for a bakery');
  assert.equal(p('Can you open ChatGPT and type make a logo for my cafe'), 'ChatGPT|make a logo for my cafe');
  assert.equal(p('open chat gpt and ask what is the capital of France'), 'ChatGPT|what is the capital of France');
  assert.equal(p('write a prompt in codex to add dark mode'), 'Codex|add dark mode');
  assert.equal(p('open claude and write a prompt to build a todo app'), 'Claude|build a todo app');
  assert.equal(p('type in chatgpt write a poem about rain'), 'ChatGPT|write a poem about rain');
  assert.equal(p('ask gemini for dinner ideas'), 'Gemini|for dinner ideas');
  assert.equal(p('write a prompt to plan my week in Claude'), 'Claude|to plan my week'.replace('to plan', 'plan'));
  assert.match(promptAsk('ask chatgpt what is the capital of France')!.url, /^https:\/\/chatgpt\.com\/\?q=what%20is%20the%20capital/);
});
test('not words for an assistant', () => {
  for (const t of ['open ChatGPT', 'open claude and close it', 'what is chatgpt', 'write an email to Maya', 'type hello in the search box', 'ask Maya for the report', 'open claude settings']) assert.equal(p(t), null, t);
});
