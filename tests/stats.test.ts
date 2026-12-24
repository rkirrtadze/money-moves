import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monthStats } from '../src/stats.ts';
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
