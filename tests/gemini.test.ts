import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { askCategory, checkKey, GeminiError, transcribe } from '../src/gemini.ts';

const real = globalThis.fetch;
afterEach(() => { globalThis.fetch = real; });
const calls: { url: string; body: any }[] = [];
const mock = (...replies: [number, unknown][]) => {
  calls.length = 0;
  globalThis.fetch = (async (url: string, init: any) => {
    calls.push({ url, body: init.body && JSON.parse(init.body) });
    const [status, body] = replies.shift()!;
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
};
const answer = (v: unknown) => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(v) }] } }] });
const code = (c: string) => (e: unknown) => e instanceof GeminiError && e.code === c;

test('ხმა ტექსტად', async () => {
  mock([200, answer({ text: ' ყავა ხუთი ლარი ' })]);
  assert.equal(await transcribe('k', 'QUJD', 'audio/m4a'), 'ყავა ხუთი ლარი');
  assert.deepEqual(calls[0].body.contents[0].parts[1], { inline_data: { mime_type: 'audio/m4a', data: 'QUJD' } });
});
test('დროებით შეცდომაზე თავიდან ცდის', async () => {
  mock([429, {}], [200, answer({ category: 'home' })]);
  assert.equal(await askCategory('k', 'ვარცხნა'), 'home');
  assert.equal(calls.length, 2);
});
test('შეცდომები', async () => {
  mock([503, {}], [503, {}], [429, {}]);
  await assert.rejects(transcribe('k', '', 'audio/m4a'), code('limit'));
  // ამოწურულ მოდელს მეორედ აღარ ეკითხება
  mock([429, {}], [429, {}]);
  await assert.rejects(transcribe('k', '', 'audio/m4a'), code('limit'));
  assert.notEqual(calls[0].url, calls[1].url);
  mock([400, { error: { details: [{ reason: 'API_KEY_INVALID' }] } }]);
  await assert.rejects(transcribe('k', '', 'audio/m4a'), code('bad-key'));
  assert.equal(calls.length, 1);
  mock([200, answer({ category: 'nonsense' })]);
  assert.equal(await askCategory('k', 'x'), 'other');
  globalThis.fetch = (async () => { throw new TypeError('offline'); }) as typeof fetch;
  await assert.rejects(checkKey('k'), code('network'));
});
