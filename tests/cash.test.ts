import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readArrived, readOld } from '../src/arrived.ts';
import { cashEntry, notesOf } from '../src/cash.ts';
import { topPlaces, monthStats, usualPace } from '../src/stats.ts';
import type { Cash, Expense } from '../src/types.ts';

// მონაცემები გამოგონილია.
const took = (id: string, date: string, lari: number, more: Partial<Cash> = {}): Cash => ({ id, date, amount: lari * 100, ...more });
const said = (date: string, lari: number, more: Partial<Expense> = {}): Expense =>
  ({ id: `e${date}${lari}`, name: 'ბაზარი', amount: lari * 100, category: 'market', date, createdAt: 5, ...more });
const left = (cash: Cash[], list: Expense[], skip?: Set<string>) =>
  Object.fromEntries(notesOf(cash, list, skip).map((n) => [n.cash.id, n.left / 100]));
const A = took('A', '2026-12-05', 300);

test('მერე ჩაწერილი ნაღდს აკლდება, მანამდე ჩაწერილი კი არა', () => {
  assert.deepEqual(left([A], [said('2026-12-06', 45)]), { A: 255 });
  assert.deepEqual(left([A], [said('2026-12-04', 45)]), { A: 300 });
  assert.deepEqual(left([took('B', '2026-12-30', 300)], [said('2027-01-03', 45)]), { B: 255 });
  assert.deepEqual(left([A], [said('2027-01-10', 45)]), { A: 300 });
});

test('ჯერ ბოლოს გატანილი იხარჯება, ზედმეტი კი ჩვეულებრივი ხარჯია', () => {
  assert.deepEqual(left([A], [said('2026-12-06', 350)]), { A: 0 });
  assert.deepEqual(left([A, took('B', '2026-12-20', 200)], [said('2026-12-21', 250)]), { A: 250, B: 0 });
});

test('SMS, ვალუტა, შემოსავალი და გაურკვეველი ტყუპი ნაღდს არ ეხება', () => {
  const pair = said('2026-12-06', 45);
  const foreign = { currency: 'USD' as const, amount: 1500, rate: 3 };
  assert.deepEqual(left([A], [said('2026-12-06', 45, { id: 'sms-1' }), said('2026-12-06', 45, { foreign }), said('2026-12-06', 45, { category: 'income' }), pair], new Set([pair.id])), { A: 300 });
});

test('იმავე დღეს დრო ითვლება, ძველი SMS-ის დრო კი არ ვიცით', () => {
  const at = (h: number, day = 5) => new Date(2026, 11, day, h).getTime();
  const early = said('2026-12-05', 45, { createdAt: at(9) });
  assert.deepEqual(left([{ ...A, createdAt: at(12) }], [early]), { A: 300 });
  assert.deepEqual(left([{ ...A, createdAt: at(8) }], [early]), { A: 255 });
  assert.deepEqual(left([{ ...A, createdAt: at(12, 20) }], [early]), { A: 255 });
});

test('ანგარიშზე დაბრუნებული ხარჯი აღარ არის', () => {
  const back = (date: string, lari: number) => took(`back${date}`, date, lari, { back: true });
  const [n] = notesOf([A, back('2026-12-08', 100)], [said('2026-12-06', 45)]);
  assert.deepEqual([n.left, n.back, cashEntry(n).named], [15500, 10000, 4500]);
  assert.deepEqual(left([A, back('2026-12-08', 500)], [said('2026-12-06', 45)]), { A: 0 });
  assert.deepEqual(left([A, back('2026-12-04', 100)], []), { A: 300 });
});

test('თარიღის გარეშე ერთნაირი ორი გატანა ორია, ძველების ჩატვირთვისას კი ნაცნობი იგივეა', () => {
  const sms = { text: 'Withdrawal: GEL 100.00 Card: **** 2222', at: new Date(2026, 11, 14, 12).getTime() };
  const ids = (r: ReturnType<typeof readOld> | ReturnType<typeof readArrived>) => r.skipped.map((s) => s.cash?.id);
  const [first] = ids(readArrived([sms], [], {}, []));
  assert.ok(first);
  assert.deepEqual(ids(readArrived([sms], [first], {}, [])), [`${first}-2`]);
  assert.deepEqual(ids(readOld([sms, sms], [first], {}, [])), [first, `${first}-2`]);
});

test('თვეში მხოლოდ ნაღდი თუა, სტატისტიკას ადგილი და დიდი ყიდვა არ აქვს და პროგნოზი მაინც ითვლება', () => {
  const only = Array.from({ length: 6 }, (_, i) => notesOf([took(`C${i}`, `2026-12-0${i + 1}`, 100)], [])).flat().map(cashEntry);
  assert.deepEqual(topPlaces(only), []);
  assert.equal(monthStats(only, '2026-12', '2026-12-10').biggest, null);
  assert.equal(usualPace(only, [], '2026-12-10').odd, null);
});
