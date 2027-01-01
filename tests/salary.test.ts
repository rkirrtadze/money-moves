import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CategoryId } from '../src/parser/categories.ts';
import { parseSms } from '../src/parser/sms.ts';
import { cashEntry, notesOf } from '../src/cash.ts';
import { suggest } from '../src/recurring.ts';
import { nextPayday, paydays, salaryNow, salaryWords } from '../src/salary.ts';
import type { Cash, Expense } from '../src/types.ts';

// მონაცემები გამოგონილია.
let n = 0;
const entry = (name: string, category: CategoryId, date: string, lari: number, sms = true): Expense =>
  ({ id: `${sms ? 'sms-' : 'e'}${++n}`, name, category, date, amount: lari * 100, createdAt: n });
const pay = (date: string, lari = 3000) => entry('ჩარიცხვა', 'income', date, lari);
const got = (name: string, date: string, lari: number) => entry(name, 'transferIn', date, lari);
const spend = (date: string, lari: number, sms = true) => entry('ნიკორა', 'market', date, lari, sms);
/** ყოველ დღე ერთი და იგივე თანხა */
const daily = (from: number, to: number, lari: number, month = '2026-12') =>
  Array.from({ length: to - from + 1 }, (_, i) => spend(`${month}-${String(from + i).padStart(2, '0')}`, lari));
const now = (all: Expense[], today: string, cash: Cash[] = []) =>
  salaryNow([...all, ...notesOf(cash, all).map(cashEntry)], suggest(all, [], today), today);
const dates = (all: Expense[], today = '2026-12-20') => paydays(all, today).map((p) => p.date);

test('სიტყვა „salary“ პირველივე ჯერზე საკმარისია', () => {
  const { items } = parseSms('Salary deposit: GEL 3000.00\n10.12.2026', '2026-12-10');
  const all = items.map((p): Expense => ({ ...p, category: p.category!, createdAt: 1 }));
  assert.deepEqual(dates(all), ['2026-12-10']);
  const s = now([...all, spend('2026-12-12', 500)], '2026-12-13')!;
  assert.deepEqual([s.left, s.next, s.days, s.mood], [250000, '2027-01-10', 28, 'ok']);
  assert.equal(s.perDay, 8900);
});

test('სიტყვის გარეშე მეორე თვიდან ცნობს, შემთხვევით ჩარიცხვას კი არა', () => {
  const one = [got('SHPS ALFA', '2026-11-05', 2400), got('ნინო', '2026-11-09', 60)];
  assert.equal(now(one, '2026-11-20'), null);
  const two = [...one, got('ნინო', '2026-12-03', 2000), got('SHPS ALFA', '2026-12-04', 2450), got('ნინო', '2026-12-09', 60)];
  assert.deepEqual(dates(two), ['2026-12-04']);
  assert.equal(now([], '2026-12-20'), null);
});

test('ნაწილად მოსული და პრემია ერთი ხელფასია', () => {
  assert.deepEqual(paydays([pay('2026-11-10'), pay('2026-12-10', 2000), pay('2026-12-12', 1000), pay('2026-12-18', 200)], '2026-12-20').map((p) => [p.date, p.amount / 100]),
    [['2026-11-10', 3000], ['2026-12-10', 3200]]);
});

test('შემდეგი ხელფასის დღე: თვეში ერთხელ, ორჯერ, კვირაში ერთხელ, თვის ბოლოს', () => {
  const next = (...list: string[]) => nextPayday(paydays(list.map((d) => pay(d)), '2026-12-31'));
  assert.equal(next('2026-12-10'), '2027-01-10');
  assert.equal(next('2026-10-10', '2026-11-10', '2026-12-08'), '2027-01-10');
  assert.equal(next('2026-10-30', '2026-11-30', '2026-12-31'), '2027-01-30');
  assert.equal(next('2026-10-01', '2026-11-01', '2026-12-18'), '2027-01-18');
  assert.equal(next('2026-10-25', '2026-11-10', '2026-11-25', '2026-12-10'), '2026-12-25');
  assert.equal(next('2026-12-04', '2026-12-11', '2026-12-18'), '2026-12-25');
});

test('ეყოფა, არ ეყოფა, ცარიელია', () => {
  const base = [pay('2026-11-10'), ...daily(11, 30, 50, '2026-11'), pay('2026-12-10')];
  const ok = now([...base, ...daily(10, 19, 50)], '2026-12-20')!;
  assert.deepEqual([ok.left / 100, ok.days, ok.mood, ok.until], [2500, 21, 'ok', '2027-01-10']);
  const short = now([...base, ...daily(10, 19, 50), entry('ტელევიზორი', 'home', '2026-12-19', 1900)], '2026-12-20')!;
  assert.deepEqual([short.left / 100, short.mood, short.perDay / 100], [600, 'short', 28]);
  assert.ok(short.until >= '2026-12-30' && short.until < '2027-01-10', short.until);
  const empty = now([...base, entry('ავეჯი', 'home', '2026-12-19', 3400)], '2026-12-20')!;
  assert.deepEqual([empty.left, empty.mood, empty.perDay], [0, 'empty', 0]);
});

test('ხელფასის მოსვლამდე იმავე დღეს დახარჯული ახალს არ აკლდება', () => {
  const before = spend('2026-12-10', 80);
  const s = now([before, pay('2026-12-10'), spend('2026-12-10', 20)], '2026-12-10')!;
  assert.equal(s.left / 100, 2980);
});

test('იგვიანებს და მერე ქრება', () => {
  const all = [pay('2026-10-10'), pay('2026-11-10'), spend('2026-12-01', 100)];
  assert.deepEqual([now(all, '2026-12-10')!.mood, now(all, '2026-12-10')!.days], ['late', 0]);
  assert.equal(now(all, '2026-12-13')!.days, -3);
  assert.equal(now(all, '2026-12-25'), null);
});

test('რეგულარული, რომელიც კიდევ ჩამოიჭრება, დღიურ თანხას აკლდება, ხელფასის მერე ჩამოსაჭრელი კი არა', () => {
  const rent = ['2026-10-20', '2026-11-20'].map((d) => entry('ქირა', 'home', d, 1000));
  const net = ['2026-10-05', '2026-11-05', '2026-12-05'].map((d) => entry('Magti', 'telecom', d, 45));
  const third = entry('ქირა', 'home', '2026-09-20', 1000);
  const s = now([third, ...rent, ...net, pay('2026-12-10')], '2026-12-11')!;
  assert.deepEqual([s.ahead / 100, s.left / 100, s.perDay / 100], [1045, 3000, Math.floor(1955 / 30)]);
});

test('გატანილი ნაღდი აკლდება, ხელით ჩაწერილი ხარჯი კი მასში ითვლება', () => {
  const all = [pay('2026-12-10'), spend('2026-12-12', 30, false), spend('2026-12-12', 100)];
  const s = now(all, '2026-12-13', [{ id: 'sms-c', date: '2026-12-11', amount: 20000 }, { id: 'sms-old', date: '2026-12-01', amount: 90000 }])!;
  assert.equal(s.left / 100, 2700);
});

test('SMS-იდან გატანაც იკითხება და შეტანაც, ანაბარი კი არა', () => {
  const cash = (t: string) => parseSms(t, '2026-12-14').skipped.map((s) => s.cash && [s.cash.amount, s.cash.date, !!s.cash.back]);
  assert.deepEqual(cash('SOLO: Withdrawal: GEL 100.00 Card: **** 2222 Remaining balance: GEL 44.35 14.12.2026'), [[10000, '2026-12-14', false]]);
  assert.deepEqual(cash('Cash deposit: GEL 100.00 Card: **** 2222 14.12.2026'), [[10000, '2026-12-14', true]]);
  assert.deepEqual(cash('ანაბარზე თანხის შეტანა: GEL 100.00 14.12.2026'), [undefined]);
});

test('პატარა ფილის სიტყვა მოკლეა და ყოველ მდგომარეობას თავისი აქვს', () => {
  const base = [pay('2026-11-10'), ...daily(11, 30, 50, '2026-11'), pay('2026-12-10')];
  const word = (all: Expense[], today: string) => {
    const { value, note, tone } = salaryWords(now(all, today)!, today);
    return { value, note: note.replace(/\u00A0/g, ' '), tone };
  };
  const words = [
    word([...base, ...daily(10, 19, 50)], '2026-12-20'),
    word([...base, ...daily(10, 19, 50), entry('ტელევიზორი', 'home', '2026-12-19', 1900)], '2026-12-20'),
    word([...base, entry('ავეჯი', 'home', '2026-12-19', 3400)], '2026-12-20'),
    word([pay('2026-10-10'), pay('2026-11-10')], '2026-12-10'),
    word([pay('2026-10-10'), pay('2026-11-10')], '2026-12-13'),
  ];
  assert.deepEqual(words[0], { value: '21 დღე', note: '119 ₾ დღეში', tone: 'ok' });
  assert.match(words[1].note, /^\d+ (დეკ|იან)-მდე გეყოფა$/);
  assert.deepEqual(words[2], { value: '21 დღე', note: 'ცარიელია', tone: 'none' });
  assert.deepEqual(words.slice(3).map((w) => w.value), ['დღესაა', 'იგვიანებს']);
  assert.ok(words.every((w) => w.note.length <= 19), words.map((w) => w.note).join(', '));
});
