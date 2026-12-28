import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dropRepeats, readArrived } from '../src/arrived.ts';
import { smsLines } from '../src/messages.ts';
import { parseSms } from '../src/parser/sms.ts';

// მონაცემები გამოგონილია.
const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).getTime();
const read = (list: { text: string; at: number }[], known: string[] = [], own = '') => readArrived(list, known, {}, own);
const FARE = 'Purchase: GEL1.00\nCard:***2222\nMETRO\n21.12.2026';

test('SMS თარიღის გარეშე იმ დღეს ეწერება, როცა მოვიდა', () => {
  const { items } = read([
    { text: 'Deposit: GEL20.00 Balance: GEL50.00', at: at(20, 23) },
    { text: 'Deposit: GEL30.00 Balance: GEL80.00', at: at(22, 1) },
  ]);
  assert.deepEqual(items.map((i) => [i.amount, i.date]), [[2000, '2026-12-20'], [3000, '2026-12-22']]);
});

test('ერთნაირი SMS მეორედ ცალკე გადახდაა, ერთად მოვა თუ სხვადასხვა დროს', () => {
  const together = read([{ text: FARE, at: at(21) }, { text: FARE, at: at(21, 18) }]).items.map((i) => i.id);
  const first = read([{ text: FARE, at: at(21) }]).items[0].id;
  const second = read([{ text: FARE, at: at(21, 18) }], [first]).items[0].id;
  assert.deepEqual(together, [first, second]);
  assert.equal(new Set(together).size, 2);
  // ჩანიშვნიდან მოგვიანებით ჩასმული იგივე ორი SMS აღარ დაემატება
  assert.deepEqual(parseSms(`${FARE}\n---\n${FARE}`, '2026-12-24').items.map((i) => i.id), together);
});

test('ორი Shortcut-ის გადმოცემული ერთი SMS ერთხელ ითვლება', () => {
  const seen = new Map<string, number>();
  const t = at(21);
  assert.equal(dropRepeats([{ text: FARE, at: t }, { text: FARE, at: t + 400 }], seen).length, 1);
  assert.equal(dropRepeats([{ text: FARE, at: t + 3000 }], seen).length, 0);
  assert.equal(dropRepeats([{ text: FARE, at: t + 60_000 }, { text: 'სხვა', at: t + 60_000 }], seen).length, 2);
});

test('პირადი SMS არ იწერება, თანხიანზე გვეუბნება', () => {
  const r = read([{ text: 'ხვალ 20 ლარი მომიტანე', at: at(21) }, { text: 'angel, სად ხარ?', at: at(21) }]);
  assert.deepEqual(r, { items: [], skipped: [], strange: 1 });
  assert.deepEqual(smsLines([], 0, r.skipped, r.strange), ['ბანკისას არ ჰგავს და არ ჩაიწერა: 1 SMS']);
  assert.deepEqual(smsLines([], 0, [], 0), []);
});

test('საკუთარი გადარიცხვა არც აქ ითვლება', () => {
  const { items, skipped } = read([{ text: 'ჩარიცხვა: GEL20.00\nნინო ბერიძე\n21.12.2026', at: at(21) }], [], 'Nino Beridze');
  assert.equal(items.length, 0);
  assert.deepEqual(skipped.map((s) => s.reason), ['own']);
});
