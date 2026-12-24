import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatAmount, parseAmount } from '../src/money.ts';
import { comparison, groupByDay, monthSummary, monthTotals, toCSV } from '../src/summary.ts';
import type { Expense } from '../src/types.ts';

const e = (date: string, amount: number, name = 'ყავა'): Expense => ({ id: date + amount, name, amount, category: 'cafe', date, createdAt: amount });

test('მიმდინარე თვე წინა თვის იმავე რიცხვამდე დარდება', () => {
  const all = [e('2026-12-01', 100), e('2026-11-10', 200), e('2026-11-28', 400)];
  assert.equal(monthSummary(all, '2026-12', '2026-12-23').out.prev, 200);
  assert.equal(monthSummary(all, '2026-12', '2027-01-05').out.prev, 600);
  assert.equal(monthSummary([e('2025-12-31', 700)], '2026-01', '2026-02-01').out.prev, 700);
});

test('CSV', () => {
  assert.equal(toCSV([e('2026-12-02', 550, 'პური, ყველი'), e('2026-12-01', 6000, '=1+1')]),
    "თარიღი,დასახელება,თანხა,კატეგორია\n2026-12-01,'=1+1,60.00,კაფე და რესტორანი\n2026-12-02,\"პური, ყველი\",5.50,კაფე და რესტორანი");
});

test('თანხის ფორმატი', () => {
  assert.equal(formatAmount(125005), '1\u00A0250.05');
  assert.equal(parseAmount('12,5'), 1250);
  for (const bad of ['', '0', 'abc', '1.234', '-5']) assert.equal(parseAmount(bad), null);
});

test('დღიური საშუალო, კატეგორიის წინა თვე და გრაფიკი', () => {
  const all = [e('2026-12-01', 2300), e('2026-11-10', 200), e('2026-11-28', 400), e('2026-08-02', 100)];
  const s = monthSummary(all, '2026-12', '2026-12-23');
  assert.equal(s.perDay, 100);
  assert.equal(s.out.faces[0].prev, 200);
  assert.deepEqual(monthTotals(all, '2026-12-23').map((b) => [b.month, b.total]), [['2026-08', 100], ['2026-09', 0], ['2026-10', 0], ['2026-11', 600], ['2026-12', 2300]]);
  assert.equal(monthSummary(all, '2026-11', '2026-12-23').perDay, 20);
  assert.equal(s.line.length, 23);
  assert.equal(s.line[22], 2300);
  assert.deepEqual([s.prevLine.length, s.prevLine[9], s.prevLine[29]], [30, 200, 600]);
  // კატეგორია, რომელიც ამ თვეში აღარ არის, შედარებაში მაინც ჩანს
  assert.deepEqual(monthSummary([e('2026-11-02', 500)], '2026-12', '2026-12-23').out.faces, [{ face: 'cafe', total: 0, prev: 500, count: 0 }]);
  assert.deepEqual(monthTotals([], '2026-01-05').map((b) => b.month), ['2025-12', '2026-01']);
});

test('შედარების ტექსტი', () => {
  const text = (list: Expense[], month: string, today: string) => comparison(monthSummary(list, month, today), 'out', today)?.text.replaceAll('\u00A0', ' ');
  const all = [e('2026-12-01', 300), e('2026-11-01', 200)];
  assert.equal(text(all, '2026-12', '2026-12-24'), '1 ₾-ით მეტი, ვიდრე 1–24 ნოემბერს');
  assert.equal(text(all, '2026-12', '2027-01-02'), '1 ₾-ით მეტი, ვიდრე ნოემბერში');
  assert.equal(text([e('2026-12-01', 200), all[1]], '2026-12', '2026-12-01'), 'იმდენივე, რამდენიც 1 ნოემბერს');
  assert.equal(text([all[0]], '2026-12', '2026-12-24'), undefined);
});

test('შემოსავალი სიაშია, ხარჯის ჯამებში კი არა', () => {
  const pay = { ...e('2026-12-01', 90000, 'ხელფასი'), category: 'income' as const };
  const all = [pay, { ...pay, id: 'nov', date: '2026-11-01' }, e('2026-12-01', 500)];
  const s = monthSummary(all, '2026-12', '2026-12-23');
  assert.deepEqual([s.list.length, s.out.items.length, s.out.total, s.in.total, s.out.prev, s.in.prev], [2, 1, 500, 90000, 0, 90000]);
  assert.deepEqual(s.out.faces.map((f) => f.face), ['cafe']);
  assert.deepEqual(s.in.faces.map((f) => f.face), ['salary']);
  assert.equal(s.line[22], 500);
  assert.deepEqual(groupByDay(s.list).map((d) => d.total), [500]);
});
