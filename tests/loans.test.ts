import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readArrived } from '../src/arrived.ts';
import { loansNow } from '../src/loans.ts';
import { loanLine } from '../src/messages.ts';
import { looksLikeBankSms, parseSms, splitMessages } from '../src/parser/sms.ts';
import { recurringMonth, rule } from '../src/recurring.ts';
import type { CategoryId } from '../src/parser/categories.ts';
import type { Expense, Loan } from '../src/types.ts';

// პირველი შეხსენება ლიბერთის ნამდვილი ფორმატია, თანხა და დღე შეცვლილია; სხვა ტექსტები გამოგონილია.
const TODAY = '2027-01-01';
const REMINDER = 'შეგახსენებთ სესხის დაფარვის\nთარიღს: 05.01.2027\nსესხის ტიპი: იპოთეკური სესხი\nთანხა: GEL 1,234.56';
const notices = (s: string, today = TODAY) => parseSms(s, today).loans.map((l) => [l.name, l.amount / 100, l.date]);
let n = 0;
const due = (date: string, lari = 1234.56, name = 'იპოთეკური სესხი'): Loan => ({ id: `sms-l${++n}`, name, amount: Math.round(lari * 100), date });
const paid = (date: string, lari = 1234.56, name = 'გადარიცხვა', category: CategoryId = 'transfer'): Expense => ({ id: `e${++n}`, name, amount: Math.round(lari * 100), category, date, createdAt: n });
const now = (loans: Loan[], today: string, all: Expense[] = []) => loansNow(all, loans, today).list.map((r) => [r.next, r.amount / 100, r.payments.length]);

test('სესხის შეხსენება იკითხება და ხარჯად არ იწერება', () => {
  assert.ok(looksLikeBankSms(REMINDER));
  const r = readArrived([{ text: REMINDER, at: new Date(2027, 0, 1, 12).getTime() }], [], {}, []);
  assert.deepEqual([r.items.length, r.skipped.length, r.strange], [0, 0, 0]);
  assert.deepEqual(notices(REMINDER), [['იპოთეკური სესხი', 1234.56, '2027-01-05']]);
  assert.equal(loanLine(due('2027-01-05')), 'რეგულარულს დაემატა: იპოთეკური სესხი 1\u00A0234.56\u00A0₾');
});

test('სხვა სიტყვებით ნათქვამი შეხსენება; ნაშთი გადასახადი არ არის', () => {
  for (const [text, want] of [
    ['თქვენი სამომხმარებლო სესხის გადახდის თარიღია 10.01.2027. სესხის ნაშთი: GEL 9,000.00, გადასახდელი თანხა: 350.00 GEL', ['სამომხმარებლო სესხი', 350, '2027-01-10']],
    ['Shegaxsenebt, sesxis dafarvis tarigi: 10/01/2027 tanxa: 350.00 GEL', ['სესხი', 350, '2027-01-10']],
    ['Reminder: your loan payment of GEL 350.00 is due on 10.01.2027', ['სესხი', 350, '2027-01-10']],
    ['შეგახსენებთ, 10.01.2027 უნდა გადაიხადოთ განვადების თანხა 80.00 ლარი', ['განვადება', 80, '2027-01-10']],
  ] as const) {
    assert.ok(looksLikeBankSms(text), text);
    assert.deepEqual(notices(text), [want], text);
  }
});

test('რეკლამა, ნათქვამი ფრაზა და ჩამოჭრა შეხსენება არ არის', () => {
  for (const s of ['შეგახსენებთ, დამტკიცებული გაქვთ სესხი 5000 GEL. ისარგებლეთ ხელსაყრელი გადახდით 31.01.2027-მდე', 'სესხის დაფარვა 300 ლარი', 'სესხი დაიფარა 300 ლარი'])
    assert.equal(looksLikeBankSms(s), false, s);
  const charge = parseSms('თანხის ჩამოჭრა: GEL 1,234.56\nიპოთეკური სესხის დაფარვა\nნაშთი: GEL 100.00\n05.01.2027', '2027-01-05');
  assert.deepEqual([charge.loans.length, charge.items.map((i) => [i.name, i.amount, i.category, i.date])], [0, [['იპოთეკური სესხი', 123456, 'home', '2027-01-05']]]);
  assert.ok(looksLikeBankSms('სესხი დაიფარა: 350.00 GEL'));
  // ადამიანისთვის გადარიცხულს თავისი სახელი რჩება
  assert.equal(parseSms('გასავალი: 500.00 GEL მიმღები: ნინო ბერიძე დანიშნულება: სესხი 24.12.2026', TODAY).items[0].name, 'ნინო ბერიძე');
});

test('სხვა SMS-ებთან ერთად ჩასმული არცერთს არ კარგავს', () => {
  const shop = '17.80GEL\n(*1111)\nNIKORA\nBalance: 518.20GEL\n\n30/12/26 09:42';
  for (const text of [`${REMINDER}\n\n${shop}`, `${shop}\n\n${REMINDER}`, `${REMINDER}\n${REMINDER.replace('05.01', '20.01')}\n${shop}`]) {
    const r = parseSms(text, TODAY);
    assert.deepEqual([r.items.map((i) => i.name), r.loans.length], [['NIKORA'], splitMessages(text).length - 1], text);
  }
});

test('სესხი დღესვე ჩანს და გადახდამდე ველოდებით', () => {
  const loans = [due('2027-01-05')];
  assert.deepEqual(now(loans, TODAY), [['2027-01-05', 1234.56, 0]]);
  // ჩამოჭრის SMS თუ არ მოვიდა, თვის ბოლომდე დარჩენილში ითვლება, მერე შემდეგ თვეზე გადადის
  assert.deepEqual(now(loans, '2027-01-25'), [['2027-01-05', 1234.56, 0]]);
  assert.deepEqual(now(loans, '2027-02-01'), [['2027-02-05', 1234.56, 0]]);
  const { list } = loansNow([], loans, TODAY);
  assert.equal(rule(list[0]), 'ყოველი თვის 5-ში');
  assert.equal(list[0].last.category, 'home');
  const m = recurringMonth(list, TODAY);
  assert.deepEqual([m.ahead, m.paid, m.soon.length], [123456, 0, 1]);
});

test('მომავალ თვეს არც შეხსენება და არც ჩამოჭრა: სიიდან ქრება', () => {
  const loans = [due('2027-01-05')];
  const jan = paid('2027-01-05');
  assert.equal(now(loans, '2027-02-10', [jan]).length, 1);
  assert.equal(now(loans, '2027-02-11', [jan]).length, 0);
  // ახალი შეხსენება ან ჩამოჭრა ტოვებს, თუნდაც ერთი მათგანი
  assert.deepEqual(now([...loans, due('2027-02-05', 1240)], '2027-02-11', [jan]), [['2027-02-05', 1240, 1]]);
  assert.deepEqual(now(loans, '2027-02-11', [jan, paid('2027-02-05')]), [['2027-03-05', 1234.56, 2]]);
  // გამქრალი სესხის გადახდა ჩვეულებრივ რეგულარულად აღარ გვეკითხება
  assert.ok(loansNow([jan], loans, '2027-02-11').paid.has(jan.id));
});

test('ჩამოჭრილი თავის სესხს ემატება, სხვა ხარჯი კი არა', () => {
  const loans = [due('2027-01-05')];
  assert.deepEqual(now(loans, '2027-01-06', [paid('2027-01-05')]), [['2027-02-05', 1234.56, 1]]);
  assert.deepEqual(now(loans, '2027-01-06', [paid('2027-01-03', 1300, 'იპოთეკა', 'home')]), [['2027-02-05', 1234.56, 1]]);
  for (const other of [paid('2027-01-05', 1234.5), paid('2027-01-05', 1234.56, 'ZARA', 'clothes'), paid('2026-12-20'), paid('2027-01-05', 50, 'ნინოს სესხი', 'other')])
    assert.deepEqual(now(loans, '2027-01-06', [other]), [['2027-01-05', 1234.56, 0]], other.name);
});

test('განმეორებული შეხსენება ერთი სესხია, ორი სესხი კი ცალ-ცალკე რჩება', () => {
  assert.equal(now([due('2027-01-05'), due('2027-01-05'), due('2027-01-04', 1230)], TODAY).length, 1);
  const two = [due('2027-01-05', 300, 'სესხი'), due('2027-01-05', 900, 'სესხი')];
  assert.deepEqual(now(two, TODAY), [['2027-01-05', 900, 0], ['2027-01-05', 300, 0]]);
  const next = [...two, due('2027-02-05', 880, 'სესხი'), due('2027-02-05', 310, 'სესხი')];
  assert.deepEqual(now(next, '2027-02-02', [paid('2027-01-05', 300), paid('2027-01-05', 900)]), [['2027-02-05', 880, 1], ['2027-02-05', 310, 1]]);
});
