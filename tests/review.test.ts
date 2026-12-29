import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readArrived } from '../src/arrived.ts';
import { parse } from '../src/parser/parse.ts';
import { parseSms } from '../src/parser/sms.ts';
import { dueThisMonth, suggest } from '../src/recurring.ts';
import { refunded } from '../src/refund.ts';
import { PAUSE_MS, silenceWatch } from '../src/silence.ts';
import { findTwins, mergeTwins } from '../src/twins.ts';
import type { Expense } from '../src/types.ts';

// მონაცემები გამოგონილია.
const TODAY = '2026-12-29'; // სამშაბათი
const e = (id: string, name: string, lari: number, date = TODAY, more: Partial<Expense> = {}): Expense =>
  ({ id, name, amount: lari * 100, category: 'other', date, createdAt: 1, ...more });

test('გასული დრო სიტყვებით', () => {
  const read = (s: string) => parse(s, TODAY).items.map((i) => [i.name, i.amount, i.date]);
  assert.deepEqual(read('გასულ კვირას კინო 20'), [['კინო', 2000, '2026-12-22']]);
  assert.deepEqual(read('ორი კვირის წინ კინო 20'), [['კინო', 2000, '2026-12-15']]);
  assert.deepEqual(read('კვირის წინ კინო 20'), [['კინო', 2000, '2026-12-22']]);
  assert.deepEqual(read('გასულ თვეში კინო 20'), [['კინო', 2000, '2026-11-29']]);
  assert.deepEqual(read('10 თვის წინ კინო 20'), [['კინო', 2000, '2026-02-28']]);
  assert.deepEqual(read('გასულ პარასკევს კინო 20'), [['კინო', 2000, '2026-12-25']]);
  assert.deepEqual(read('კვირას კინო 20'), [['კინო', 2000, '2026-12-27']]);
  assert.deepEqual(read('ბენზინი 60 ლარი ხვალ'), [['ბენზინი', 6000, TODAY]]);
  assert.deepEqual(read('ერთი ყავა ექვსი ლარი'), [['ყავა', 600, TODAY]]);
  assert.deepEqual(read('ორი ყავა ათი ლარი'), [['2 ყავა', 1000, TODAY]]);
});

const REVERSAL = 'Reversal: 5.00 GEL (*1111) JETSHR Balance: 461.34 GEL 27/11/26 15:45';
const refundOf = (text: string) => parseSms(text, TODAY).skipped[0].refund;

test('დაბრუნებული თანხა თავის ყიდვას პოულობს', () => {
  const refund = refundOf(REVERSAL)!;
  assert.deepEqual([refund.name, refund.amount, refund.date], ['JETSHR', 500, '2026-11-27']);
  const old = e('a', 'JETSHR', 5, '2026-11-20');
  const whole = refunded([old, e('b', 'JETSHR', 9, '2026-11-26'), e('c', 'JETSHR', 5, '2026-11-28')], refund);
  assert.deepEqual(whole, { before: old, after: null });
  assert.equal(refunded([e('b', 'jetshr', 9, '2026-11-26')], refund)?.after?.amount, 400);
  assert.equal(refunded([e('b', 'NIKORA', 5, '2026-11-26'), e('c', 'JETSHR', 4, '2026-11-26'), e('d', 'JETSHR', 5, '2026-07-01')], refund), null);
  assert.equal(refunded([e('b', 'JETSHR', 5, '2026-11-26', { foreign: { currency: 'USD', amount: 500, rate: 2.7 } })], refund), null);
});

test('ვალუტაში ნაწილის დაბრუნება იმავე კურსით ითვლება', () => {
  const before = e('a', 'TEMU', 27, '2026-12-01', { foreign: { currency: 'USD', amount: 1000, rate: 2.7 } });
  const { after } = refunded([before], { id: 'r', name: 'TEMU', amount: 400, currency: 'USD', date: '2026-12-10' })!;
  assert.deepEqual([after!.amount, after!.foreign!.amount], [1620, 600]);
});

test('ქეშბექი ყიდვას არ აკლდება, მეორედ მოსული დაბრუნება კი ცალკეა', () => {
  assert.equal(refundOf('Purchase: 10.00 GEL (*1111) NIKORA დაგიბრუნდათ 0.10 GEL 27/11/26 15:45'), undefined);
  const twice = readArrived([{ text: REVERSAL, at: 1 }, { text: REVERSAL, at: 1 }], [], {}, '').skipped.map((s) => s.refund!.id);
  assert.equal(new Set(twice).size, 2);
});

test('ხმით და SMS-ით ჩაწერილი ერთი ყიდვა', () => {
  const said = e('v1', 'ვისოლი', 60, TODAY, { category: 'fuel', createdAt: 5 });
  const sms = e('sms-1', 'WISSOL', 60, TODAY, { createdAt: 9 });
  assert.deepEqual(findTwins([said, sms], [], TODAY), [{ said, sms }]);
  assert.deepEqual(findTwins([said, sms], ['v1'], TODAY), []);
  // ერთ SMS-ს ერთი წყვილი აქვს; სხვა დღე, თანხა ან შემოსავალი არ ითვლება
  assert.equal(findTwins([said, { ...said, id: 'v2' }, sms], [], TODAY).length, 1);
  for (const other of [{ date: '2026-12-28' }, { amount: 6100 }, { category: 'income' as const }]) assert.deepEqual(findTwins([said, { ...sms, ...other }], [], TODAY), []);
  assert.deepEqual(mergeTwins({ said, sms }), { ...sms, name: 'ვისოლი', category: 'fuel', createdAt: 5 });
  assert.deepEqual(mergeTwins({ said: e('v', 'ხარჯი', 60), sms: { ...sms, category: 'fuel' } }), { ...sms, category: 'fuel', createdAt: 1 });
});

test('პროგნოზის კითხვა: მხოლოდ ამ თვეში ჩამოსაჭრელი', () => {
  const rent = ['08', '09', '10', '11'].map((m) => e(`r${m}`, 'ქირა', 900, `2026-${m}-30`, { category: 'home' }));
  const gym = ['10', '11', '12'].map((m) => e(`g${m}`, 'ვარჯიში', 100, `2026-${m}-05`, { category: 'fun' }));
  assert.equal(dueThisMonth(suggest([...rent, ...gym], [], TODAY), TODAY)?.last.name, 'ქირა');
  assert.equal(dueThisMonth(suggest(gym, [], TODAY), TODAY), null);
});

test('ჩაწერა პაუზაზე ჩერდება, ლაპარაკამდე კი ელოდება', () => {
  const run = (levels: number[]) => { const watch = silenceWatch(); return levels.findIndex((l) => watch(l, 100)); };
  const pause = PAUSE_MS / 100;
  const many = (n: number, l: number) => Array.from({ length: n }, () => l);
  assert.equal(run(many(200, 0.1)), -1);
  assert.equal(run([...many(5, 0.1), ...many(10, 0.7), ...many(pause, 0.1)]), 15 + pause - 1);
  // მოკლე პაუზა სიტყვებს შორის და ერთი ხმაური არ აჩერებს
  assert.equal(run([0.1, ...many(10, 0.7), ...many(15, 0.1), ...many(10, 0.7)]), -1);
  assert.equal(run([0.1, 0.9, ...many(60, 0.1)]), -1);
  // ხმაურიან ოთახში ზღვარი მაღლა იწევს
  assert.equal(run([...many(5, 0.45), ...many(10, 0.9), ...many(pause, 0.45)]), 15 + pause - 1);
  // მიკროფონი ჩართვისას ნულს აბრუნებს: ზღვარი ამას არ უნდა მიჰყვეს
  assert.equal(run([0, 0, ...many(5, 0.4), ...many(10, 0.9), ...many(pause, 0.4)]), 17 + pause - 1);
  assert.equal(run([0, 0, ...many(200, 0.4)]), -1);
  // ლაპარაკი მაშინვე დაიწყო
  assert.equal(run([...many(25, 0.75), ...many(pause, 0.1)]), 25 + pause - 1);
});
