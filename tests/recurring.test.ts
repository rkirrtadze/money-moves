import assert from 'node:assert/strict';
import { test } from 'node:test';
import { confirmed, decisionFor, keyFor, reason, recurringMonth, rule, suggest, whenNext, type Decision } from '../src/recurring.ts';
import type { CategoryId } from '../src/parser/categories.ts';
import type { Expense } from '../src/types.ts';

// მონაცემები გამოგონილია.
const TODAY = '2026-12-27';
let n = 0;
const pay = (name: string, category: CategoryId, date: string, lari: number, usd?: number): Expense =>
  ({ id: `e${++n}`, name, category, date, amount: lari * 100, createdAt: n, ...(usd && { foreign: { currency: 'USD', amount: usd * 100, rate: lari / usd } }) });
const monthly = (name: string, category: CategoryId, days: string[], amounts: number[]) => days.map((d, i) => pay(name, category, d, amounts[i] ?? amounts[0]));
const names = (list: { last: Expense }[]) => list.map((r) => r.last.name);
const yes = (key: string, period: Decision['period'] = 'month', rest: Partial<Decision> = {}): Decision => ({ key, on: true, period, ...rest });

const NET = monthly('Magti', 'telecom', ['2026-10-06', '2026-11-06', '2026-12-06'], [45]);
const GYM = monthly('სპორტდარბაზი', 'health', ['2026-09-30', '2026-10-31', '2026-11-30'], [90]);
const POWER = monthly('telmico', 'utilities', ['2026-10-05', '2026-11-06', '2026-12-05'], [51, 63, 58]);

test('რეგულარულს პოულობს: მუდმივი თანხა, თვის ბოლო, ცვალებადი კომუნალური', () => {
  const found = suggest([...NET, ...GYM, ...POWER], [], TODAY);
  assert.deepEqual(found.map((r) => [r.last.name, r.next, r.amount / 100, r.varies]), [
    ['სპორტდარბაზი', '2026-12-30', 90, false], ['telmico', '2027-01-05', 58, true], ['Magti', '2027-01-06', 45, false],
  ]);
  assert.deepEqual(found.map(rule), ['ყოველი თვის ბოლოს', 'ყოველი თვის 5-ში', 'ყოველი თვის 6-ში']);
  assert.equal(reason(found[2]), 'სამჯერ გადაიხადე ერთი და იგივე თანხა, ერთსა და იმავე რიცხვში.');
});

test('ჩვეულებრივ ხარჯს რეგულარულად არ თვლის', () => {
  const none = (list: Expense[]) => assert.deepEqual(names(suggest(list, [], TODAY)), []);
  none(monthly('NIKORA', 'market', ['2026-10-03', '2026-11-03', '2026-12-03'], [38, 41, 36]));
  none(monthly('ყავა', 'cafe', ['2026-10-03', '2026-11-03', '2026-12-03'], [7]));
  none(monthly('ზარა', 'clothes', ['2026-10-03', '2026-11-20', '2026-12-03'], [120]));
  none(monthly('ხელფასი', 'income', ['2026-10-01', '2026-11-01', '2026-12-01'], [3000]));
  none(monthly('Magti', 'telecom', ['2026-06-06', '2026-07-06', '2026-08-06'], [45])); // დიდი ხანია აღარ იხდის
});

test('ერთ სახელზე ორი გამოწერა ცალ-ცალკეა', () => {
  const both = [...monthly('APPLE.COM/BILL', 'fun', ['2026-10-10', '2026-11-10', '2026-12-10'], [8]), ...monthly('APPLE.COM/BILL', 'fun', ['2026-10-22', '2026-11-22', '2026-12-22'], [30])];
  assert.deepEqual(suggest(both, [], TODAY).map((r) => r.amount / 100), [8, 30]);
});

test('ვალუტის კურსი გაძვირება არ არის, ფასის მომატება კი არის', () => {
  const chat = [pay('OPENAI', 'fun', '2026-10-14', 52, 20), pay('OPENAI', 'fun', '2026-11-14', 58, 20), pay('OPENAI', 'fun', '2026-12-14', 55, 20)];
  assert.deepEqual(suggest(chat, [], TODAY).map((r) => [r.varies, r.risen, r.amount]), [[false, 0, 5500]]);
  const films = monthly('Netflix', 'fun', ['2026-10-14', '2026-11-14', '2026-12-14'], [19, 19, 24]);
  assert.equal(suggest(films, [], TODAY)[0].risen, 500);
});

test('პასუხის მერე აღარ კითხულობს; „არა“ სიაში არ ჩანს', () => {
  const [{ key }] = suggest(NET, [], TODAY);
  assert.deepEqual(suggest(NET, [yes(key)], TODAY), []);
  assert.deepEqual(names(confirmed(NET, [yes(key)], TODAY)), ['Magti']);
  const no: Decision = { key, on: false, period: 'month' };
  assert.deepEqual([suggest(NET, [no], TODAY).length, confirmed(NET, [no], TODAY).length], [0, 0]);
  assert.deepEqual(confirmed([], [yes(key)], TODAY), []);
});

test('ახალი SMS თავისით ითვლება გადახდილად, შუაში ჩავარდნილი სხვა ხარჯი კი არა', () => {
  const key = suggest(NET, [], TODAY)[0].key;
  const extra = pay('Magti', 'telecom', '2026-12-18', 5);
  const [before] = confirmed([...NET, extra], [yes(key)], TODAY);
  assert.equal(before.next, '2027-01-06');
  const [paid] = confirmed([...NET, extra, pay('Magti', 'telecom', '2027-01-07', 45)], [yes(key)], '2027-01-08');
  assert.deepEqual([paid.last.date, paid.next, paid.state], ['2027-01-07', '2027-02-06', 'waiting']);
});

test('დაგვიანება, გაუქმება და „ჯერ კიდევ ვიხდი“', () => {
  const key = suggest(NET, [], TODAY)[0].key;
  const at = (today: string, rest = {}) => confirmed(NET, [yes(key, 'month', rest)], today)[0];
  assert.equal(at('2027-01-08').state, 'waiting');
  assert.equal(at('2027-01-11').state, 'late');
  assert.equal(at('2027-02-20').state, 'lost');
  const kept = at('2027-02-20', { keptAt: '2027-02-20' });
  assert.deepEqual([kept.state, kept.next], ['waiting', '2027-03-06']);
});

test('ორი დღით გვიან გადახდილი თვის ბოლო შემდეგ ვადას არ ცვლის', () => {
  const late = [...GYM, pay('სპორტდარბაზი', 'health', '2027-01-02', 90)];
  const [r] = confirmed(late, [yes(keyFor(GYM[0], GYM))], '2027-01-05');
  assert.equal(r.next, '2027-01-30');
});

test('თვის სურათი: გადახდილი, დარჩენილი, უფრო გვიან', () => {
  const rent = pay('ქირა', 'home', '2026-12-03', 800);
  const lesson = monthly('ინგლისური', 'education', ['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22'], [40]);
  const domain = pay('დომენი', 'other', '2026-03-10', 50);
  const all = [...GYM, rent, ...lesson, domain];
  const decided = [yes(keyFor(GYM[0], all)), yes(keyFor(rent, all)), yes(keyFor(lesson[0], all), 'week'), yes(keyFor(domain, all), 'year')];
  const m = recurringMonth(confirmed(all, decided, TODAY), TODAY);
  assert.deepEqual([names(m.soon), names(m.done), names(m.later)], [['ინგლისური', 'სპორტდარბაზი'], ['ქირა'], ['დომენი']]);
  assert.deepEqual([m.paid / 100, m.ahead / 100], [960, 130]);
});

test('ხელით მონიშნული: სხვადასხვა თანხიან სახელზე მხოლოდ ეს თანხა', () => {
  const all = [pay('გადარიცხვა', 'unknown', '2026-12-03', 800), pay('გადარიცხვა', 'unknown', '2026-12-09', 20), pay('ნინო', 'other', '2026-12-04', 100), pay('ნინო', 'other', '2026-12-11', 700)];
  const d = [yes(keyFor(all[0], all)), yes(keyFor(all[2], all))];
  assert.deepEqual(all.map((e) => !!decisionFor(e, d)), [true, false, true, false]);
});

test('როდის', () => {
  assert.deepEqual(['2026-12-27', '2026-12-28', '2026-12-30', '2026-12-20'].map((d) => whenNext(d, TODAY)), ['დღეს', 'ხვალ', '3 დღეში', '20 დეკემბერს ველოდი']);
});
