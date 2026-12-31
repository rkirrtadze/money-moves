import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { askNames } from '../src/ask.ts';
import type { Expense } from '../src/types.ts';

const real = globalThis.fetch;
afterEach(() => { globalThis.fetch = real; });
const e = (id: string, name: string): Expense => ({ id, name, amount: 100, category: 'other', date: '2026-12-29', createdAt: 1 });
/** რამდენი კითხვა გაიგზავნა და რამდენი იყო ერთდროულად */
function server(status = 200) {
  const seen = { calls: 0, most: 0 };
  let open = 0;
  globalThis.fetch = (async () => {
    seen.calls++;
    seen.most = Math.max(seen.most, ++open);
    await new Promise((done) => setTimeout(done, 1));
    open--;
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"category":"home"}' }] } }] }), { status });
  }) as typeof fetch;
  return seen;
}
const SHOPS = Array.from({ length: 60 }, (_, i) => e(`sms-${i}`, ['ობიექტი ა', 'ობიექტი ბ', 'ობიექტი გ'][i % 3]));

test('ერთ სახელზე ერთი კითხვა, რიგრიგობით', async () => {
  const seen = server();
  const ask = askNames();
  const got: [number, string][] = [];
  const answer = (same: Expense[], category: string) => { got.push([same.length, category]); };
  await Promise.all([ask('k', SHOPS, answer), ask('k', [e('x', 'ობიექტი ა')], answer)]);
  assert.deepEqual(got, [[20, 'home'], [20, 'home'], [20, 'home'], [1, 'home']]);
  assert.deepEqual(seen, { calls: 3, most: 1 });
});
test('ამოწურულ ლიმიტზე დანარჩენებს აღარ ეკითხება, მერე კი ისევ ცდის', async () => {
  const spent = server(429);
  const ask = askNames();
  await ask('k', SHOPS, () => assert.fail());
  assert.equal(spent.calls, 2);
  const seen = server();
  await ask('k', SHOPS, () => {});
  assert.equal(seen.calls, 3);
});
