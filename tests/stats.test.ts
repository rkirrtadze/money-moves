import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aboutEnd, changes, forecast, monthStats, rangeStats, topicMonths, type Forecast } from '../src/stats.ts';
import { confirmed, recurringMonth } from '../src/recurring.ts';
import { monthSummary } from '../src/summary.ts';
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
  assert.deepEqual([cafe[5].total, cafe[5].prev, cafe[4].total], [800, 1300, 1300]);
  assert.deepEqual(cafe[5].items.map((i) => i.date), ['2026-12-10', '2026-12-02']);
  assert.equal(topicMonths(list, { face: 'cafe', name: 'SPAR' }, '2026-12', '2026-12-15')[5].total, 1500);
  // ძველი თვიდან გახსნილი გვერდი იმ თვეზე მთავრდება
  assert.equal(topicMonths(list, { face: 'cafe' }, '2026-06', '2026-12-15')[5].month, '2026-06');
  assert.equal(topicMonths(list, { face: 'cafe' }, '2026-07', '2026-12-15')[5].month, '2026-12');
});
test('კვირა და წელი', () => {
  // 2026-12-15 სამშაბათია, კვირა 14-ში იწყება
  const list = [e('2026-12-14', 100, 'ყავა'), e('2026-12-15', 300, 'ყავა'), e('2026-12-13', 700, 'ლანჩი'), e('2025-12-31', 50, 'ყავა')];
  const week = rangeStats(list, 'week', 0, '2026-12-15');
  assert.deepEqual([week.title, week.total, week.prev, week.isCurrent, week.older], ['14–20 დეკემბერი', 400, 700, true, true]);
  assert.deepEqual(week.bars.map((b) => b.total), [100, 300, 0, 0, 0, 0, 0]);
  assert.deepEqual([week.bars[0].label, week.bars[1].full], ['ორშ', 'დღეს, 15 დეკემბერი']);
  assert.equal(rangeStats(list, 'week', 2, '2026-12-15').title, '30 ნოე – 6 დეკ');
  const year = rangeStats(list, 'year', 0, '2026-12-15');
  assert.deepEqual([year.title, year.total, year.prev, year.bars.length, year.bars[11].total], ['2026', 1100, 50, 12, 1100]);
  assert.equal(rangeStats(list, 'year', 1, '2026-12-15').older, false);
});
const none = { list: [], month: { ahead: 0 } };
test('თვის ბოლოს პროგნოზი', () => {
  // ყოველ დღე 10 ლარი 1 ნოემბრიდან 20 დეკემბრამდე
  const days = Array.from({ length: 50 }, (_, i) => e(new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10), 1000, `ხარჯი ${i}`));
  const f = forecast(days, none, '2026-12-20') as Forecast;
  assert.deepEqual([f.spent, f.pace, f.days, f.end, f.prev, f.perDay], [20000, 1000, 11, 31000, 30000, Math.round(10000 / 11)]);
  assert.equal(aboutEnd({ ...f, end: 31400 }), 31000);
  assert.equal(aboutEnd({ ...f, end: 20100, spent: 20100 }), 20100);
  // რეგულარული ტემპში არ ითვლება, მაგრამ კიდევ ჩამოსაჭრელი ემატება
  const net = [e('2026-10-25', 5000, 'ინტერნეტი'), e('2026-11-25', 5000, 'ინტერნეტი')];
  const all = [...days, ...net];
  const list = confirmed(all, [{ key: 'ინტერნეტი|', on: true, period: 'month' }], '2026-12-20');
  const g = forecast(all, { list, month: recurringMonth(list, '2026-12-20') }, '2026-12-20') as Forecast;
  assert.deepEqual([g.ahead, g.pace, g.end], [5000, 1000, 36000]);
  // ერთჯერადი დიდი ხარჯი ტემპს არ ზრდის
  const h = forecast([...days, e('2026-12-10', 200000, 'ტელევიზორი')], none, '2026-12-20') as Forecast;
  assert.deepEqual([h.odd?.name, h.pace, h.spent], ['ტელევიზორი', 1000, 220000]);
});
test('პროგნოზი ნაადრევად არ ჩანს', () => {
  const some = [e('2026-12-24', 1000, 'ყავა'), e('2026-12-28', 1000, 'ყავა')];
  assert.equal(forecast(some, none, '2027-01-07'), 'early');
  assert.notEqual(forecast(some, none, '2027-01-08'), 'early');
  // ექვსდღიანი დღიური თვის ბოლო დღეებს ეყოფა, შუა თვეს კი არა
  assert.notEqual(forecast(some, none, '2026-12-29'), 'early');
  assert.equal(forecast([e('2026-12-10', 1000, 'ყავა')], none, '2026-12-15'), 'early');
});
test('რა შეიცვალა', () => {
  const m = (date: string, amount: number, category: Expense['category']) => ({ ...e(date, amount, category), category });
  const s = monthSummary([m('2026-12-01', 5000, 'cafe'), m('2026-11-01', 2000, 'cafe'), m('2026-11-02', 9000, 'fuel'), m('2026-12-03', 1050, 'fun'), m('2026-11-03', 1000, 'fun')], '2026-12', '2027-01-02');
  const { more, less } = changes(s.out.faces);
  assert.deepEqual(more.map((c) => [c.face, c.diff]), [['cafe', 3000]]);
  assert.deepEqual(less.map((c) => [c.face, c.diff, c.count, c.prevCount]), [['fuel', -9000, 0, 1]]);
});
