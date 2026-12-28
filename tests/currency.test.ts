import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { makeBackup, readBackup } from '../src/backup.ts';
import { addedLine } from '../src/messages.ts';
import { readForm } from '../src/parser/form.ts';
import { parse } from '../src/parser/parse.ts';
import { parseSms } from '../src/parser/sms.ts';
import { fetchRates, pickRate } from '../src/rates.ts';
import { toCSV } from '../src/summary.ts';
import type { Expense } from '../src/types.ts';

const TODAY = '2026-12-24';
const show = (p: { name: string; amount: number; currency?: string }) => `${p.name}|${p.amount / 100}|${p.currency ?? 'GEL'}`;

test('ნათქვამი დოლარი და ევრო', () => {
  const cases: [string, string[]][] = [
    ['ნეტფლიქსი 10 დოლარი', ['ნეტფლიქსი|10|USD']],
    ['ნეტფლიქსი ათი დოლარი', ['ნეტფლიქსი|10|USD']],
    ['სასტუმრო ას ოცი ევრო', ['სასტუმრო|120|EUR']],
    ['Steam $4.49', ['Steam|4.49|USD']],
    ['Steam 4,49$', ['Steam|4.49|USD']],
    ['Steam USD 4.49', ['Steam|4.49|USD']],
    ['Hetzner €5', ['Hetzner|5|EUR']],
    ['წიგნი ოთხი დოლარი და ორმოცდაცხრა ცენტი', ['წიგნი|4.49|USD']],
    ['წიგნი 50 ცენტი', ['წიგნი|0.5|USD']],
    ['წიგნი 20 აშშ დოლარი', ['წიგნი|20|USD']],
    ['100 დოლარად ფეხსაცმელი', ['ფეხსაცმელი|100|USD']],
    ['ყავა 5 და ნეტფლიქსი 10 დოლარი', ['ყავა|5|GEL', 'ნეტფლიქსი|10|USD']],
    ['ნეტფლიქსი 10 დოლარი ყავა 5 ლარი', ['ნეტფლიქსი|10|USD', 'ყავა|5|GEL']],
    ['ყავა ხუთი ლარი და სასტუმრო ორმოცი ევრო', ['ყავა|5|GEL', 'სასტუმრო|40|EUR']],
    ['iPhone 16 1200 დოლარი', ['iPhone 16|1200|USD']],
  ];
  for (const [said, want] of cases) assert.deepEqual(parse(said, TODAY).items.map(show), want, said);
});

test('„+“ ფანჯარაში არჩეული ვალუტა ნათქვამზე მეტია', () => {
  const run = (name: string, amount: number | null, currency?: 'USD' | 'EUR' | null) =>
    readForm(name, amount, { income: false, currency }, TODAY).map(show);
  assert.deepEqual(run('Netflix', 1000, 'USD'), ['Netflix|10|USD']);
  assert.deepEqual(run('Netflix', 1000), ['Netflix|10|GEL']);
  assert.deepEqual(run('Netflix 10 დოლარი', null), ['Netflix|10|USD']);
  assert.deepEqual(run('Netflix 10 დოლარი', null, 'EUR'), ['Netflix|10|EUR']);
  assert.deepEqual(run('Netflix 10 დოლარი', null, null), ['Netflix|10|GEL']);
});

test('ბანკის SMS უცხო ვალუტით', () => {
  const run = (s: string, own = '') => parseSms(s, TODAY, {}, own);
  assert.deepEqual(run('Deposit: 200.00USD (*1111) ACME LLC Bal: 210.00 USD 22/12/26 10:54').items.map((p) => [p.amount, p.currency, p.category]), [[20000, 'USD', 'income']]);
  assert.deepEqual(run('Purchase: EUR 7.20 Card: **** 2222 SOME SHOP Balance: GEL 100.00 22.12.2026').items.map(show), ['SOME SHOP|7.2|EUR']);
  assert.deepEqual(run('Purchase: TRY 90.00 Card: **** 2222 SOME SHOP Balance: GEL 100.00 22.12.2026').items.map(show), ['SOME SHOP|90|TRY']);
  assert.deepEqual(run('Purchase: HUF 12,500.00 Card: **** 2222 SOME SHOP Balance: HUF 100.00 22.12.2026').items.map(show), ['SOME SHOP|12500|HUF']);
  assert.deepEqual(run('Payment: 10.00 RUR (*1111) SOME SHOP Bal: 10.00 GEL 22/12/26').items.map(show), ['SOME SHOP|10|RUB']);
  assert.deepEqual(run('Purchase: THB 90.00 Card: **** 2222 SOME SHOP Balance: GEL 100.00 22.12.2026').skipped.map((s) => s.reason), ['currency']);
  assert.deepEqual(run('Currency conversion: USD 100.00 GEL 258.00 22.12.2026').skipped.map((s) => s.reason), ['own']);
  // ერთნაირი რიცხვი სხვადასხვა ვალუტაში საკუთარი გადარიცხვა არ არის
  const mixed = 'Outgoing transaction: USD70.00 GE16***0000USD Balance: USD213.69 15.12.2026\nჩარიცხვა: GEL 70.00\nანგარიშზე: GE00LB07***00\n15.12.2026';
  assert.equal(run(mixed).items.length, 2);
  assert.equal(run(mixed.replace('GEL 70.00', 'USD 70.00')).items.length, 0);
});

test('კურსი: იმ დღის, თუ არ არის — უახლოესი წინა', () => {
  const rates = { '2026-12-10': { USD: 2.5, EUR: 2.7 }, '2026-12-20': { USD: 2.6, EUR: 2.8 } };
  assert.deepEqual(pickRate(rates, 'USD', '2026-12-20'), { rate: 2.6, pending: false });
  assert.deepEqual(pickRate(rates, 'EUR', '2026-12-19'), { rate: 2.7, pending: true });
  assert.deepEqual(pickRate(rates, 'USD', '2026-12-01'), { rate: 2.5, pending: true });
  assert.equal(pickRate({}, 'USD', TODAY).pending, true);
  // დღე გვაქვს, მაგრამ ამ ვალუტის კურსი მასში არ არის
  assert.deepEqual(pickRate({ ...rates, '2026-12-12': { HUF: 0.0075 } }, 'HUF', '2026-12-20'), { rate: 0.0075, pending: true });
});

const real = globalThis.fetch;
afterEach(() => { globalThis.fetch = real; });
test('ეროვნული ბანკის პასუხი', async () => {
  let asked = '';
  const reply = (currencies: unknown[], status = 200) => {
    globalThis.fetch = (async (url: string) => { asked = url; return new Response(JSON.stringify([{ currencies }]), { status }); }) as typeof fetch;
  };
  reply([{ code: 'EUR', quantity: 10, rate: 28 }, { code: 'USD', quantity: 1, rate: 2.6 }, { code: 'HUF', quantity: 100, rate: 0.75 }, { code: 'XXX', quantity: 1, rate: 1 }]);
  assert.deepEqual(await fetchRates('2026-12-20'), { USD: 2.6, EUR: 2.8, HUF: 0.0075 });
  assert.match(asked, /date=2026-12-20/);
  reply([{ code: 'USD', quantity: 1, rate: 2.6 }]);
  await assert.rejects(fetchRates('2026-12-20'));
  reply([], 500);
  await assert.rejects(fetchRates('2026-12-20'));
});

const steam: Expense = { id: 'sms-x', name: 'STEAM', amount: 1167, category: 'fun', date: '2026-12-23', createdAt: 1, foreign: { currency: 'USD', amount: 449, rate: 2.6 } };
const bread: Expense = { id: 'b', name: 'პური', amount: 250, category: 'market', date: '2026-12-22', createdAt: 2 };
test('ვალუტა შეტყობინებაში, CSV-სა და ასლში', () => {
  assert.match(addedLine(steam), /^დაემატა: STEAM \$4\.49 = 11\.67\u00A0₾ · /);
  assert.equal(toCSV([bread]).split('\n')[0], 'თარიღი,დასახელება,თანხა,კატეგორია');
  assert.match(toCSV([steam, bread]), /,USD,4\.49,2\.6$/);

  const back = (list: Expense[], existing: Expense[] = []) => readBackup(makeBackup(list), existing, () => 'n');
  assert.deepEqual(back([steam, bread]).added.map((e) => [e.id, e.amount, e.foreign]), [['n', 250, undefined], ['sms-x', 1167, steam.foreign]]);
  // დროებითი კურსი აღდგენის შემდეგაც გასასწორებელია და გასწორებულს აღარ აორმაგებს
  const rough: Expense = { ...steam, id: 'r', amount: 1158, foreign: { currency: 'USD', amount: 449, rate: 2.58, pending: true } };
  assert.equal(back([rough]).added[0].foreign?.pending, true);
  assert.equal(back([rough], [{ ...steam, id: 'r' }]).same, 1);
});
