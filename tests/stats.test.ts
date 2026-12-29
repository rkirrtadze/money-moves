import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monthStats, topicMonths } from '../src/stats.ts';
import type { Expense } from '../src/types.ts';

const e = (date: string, amount: number, name: string): Expense => ({ id: date + name + amount, name, amount, category: 'cafe', date, createdAt: 0 });

test('თვის სტატისტიკა', () => {
  // 2026-12-01 სამშაბათია; 15 დეკემბრამდე სამი სამშაბათი გავიდა
  const s = monthStats([e('2026-12-01', 300, 'SPAR'), e('2026-12-08', 600, 'spar'), e('2026-12-08', 100, 'ყავა')], '2026-12', '2026-12-15');
  assert.equal(s.weekdays[1], 333);
  assert.equal(s.weekdays[0], 0);
  assert.deepEqual(s.places[0], { name: 'SPAR', face: 'cafe', total: 900, count: 2 });
  assert.equal(s.biggest!.amount, 600);
  assert.equal(s.freeDays, 13);
});
test('ცარიელი თვე', () => {
  const s = monthStats([], '2028-02', '2028-03-01');
  assert.equal(s.freeDays, 29);
  assert.equal(s.biggest, null);
});
test('კატეგორიის და სახელის ექვსი თვე', () => {
  const list = [
    e('2026-11-03', 400, 'ყავა'), e('2026-11-20', 900, 'ყავა'),
    e('2026-12-02', 500, 'Spar'), e('2026-12-10', 300, 'spar '),
    { ...e('2026-12-05', 700, 'spar'), category: 'market' as const },
    { ...e('2026-12-06', 100000, 'ხელფასი'), category: 'income' as const },
  ];
  const cafe = topicMonths(list, { face: 'cafe' }, '2026-12', '2026-12-15');
  assert.deepEqual(cafe.map((m) => m.month), ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
  // წინა თვე იმავე რიცხვამდე: 20 ნოემბერი არ ითვლება
  assert.deepEqual([cafe[5].total, cafe[5].prev, cafe[4].total], [800, 400, 1300]);
  assert.deepEqual(cafe[5].items.map((i) => i.date), ['2026-12-10', '2026-12-02']);
  assert.equal(topicMonths(list, { face: 'cafe', name: 'SPAR' }, '2026-12', '2026-12-15')[5].total, 1500);
  // ძველი თვიდან გახსნილი გვერდი იმ თვეზე მთავრდება
  assert.equal(topicMonths(list, { face: 'cafe' }, '2026-06', '2026-12-15')[5].month, '2026-06');
  assert.equal(topicMonths(list, { face: 'cafe' }, '2026-07', '2026-12-15')[5].month, '2026-12');
});
