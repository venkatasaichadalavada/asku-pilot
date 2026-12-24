import { test } from 'node:test';
import assert from 'node:assert/strict';
import { instant, type Known } from '../../src/core/instant.ts';

const mac = { mac: true, app: 'Finder', window: '', browser: false } as unknown as Known;
const url = (t: string) => { const q = instant(t, mac)?.[0]; return q?.do === 'url' ? q.url : ''; };

test('food with no shop named: the places that deliver it nearby', () => {
  for (const t of ['order a pizza for me', 'Order pizza', 'get me a burger', 'order some biryani for dinner', 'can you order two pizzas please', 'I want sushi']) assert.match(url(t), /maps\/search\/.*delivery%20near%20me/, t);
  assert.match(url('order a large pepperoni pizza for me'), /pizza/);
  assert.match(url('order dinner for us'), /food%20delivery/);
});
test('a shop was named, or it is no food: left to the other ways', () => {
  for (const t of ['order a pizza from the place on Main Street', 'order macbook on bestbuy', 'order a desk lamp on IKEA', 'what is a pizza', 'order my files by date']) assert.equal(url(t), '', t);
});
