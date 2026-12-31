import assert from 'node:assert/strict';
import test from 'node:test';
import type { Salary } from '../src/salary.ts';
import { smileOf } from '../src/smile.ts';

const side = (total: number) => ({ items: [], total, prev: 0, faces: [] });
const month = (out: number, income: number, isCurrent = true) => ({ isCurrent, out: side(out), in: side(income) });
const salary = { left: 120000, amount: 300000 } as Salary;

test('ღიმილი: მიმდინარე თვეში ხელფასიდან დარჩენილი, დახარჯული კი მთელი თვისაა', () => {
  assert.deepEqual(smileOf(month(200000, 300000), salary), { whole: 320000, left: 120000, share: 0.4 });
});
test('ღიმილი: სხვა თვეში შემოსავალს მინუს გასავალი, მინუსში არ ჩადის', () => {
  assert.deepEqual(smileOf(month(200000, 250000, false), salary), { whole: 250000, left: 50000, share: 0.2 });
  assert.deepEqual(smileOf(month(300000, 250000, false), null), { whole: 300000, left: 0, share: 0 });
});
test('ღიმილი: შემოსავლის გარეშე დარჩენილს არ ვამბობთ', () => {
  assert.equal(smileOf(month(200000, 0), null).left, null);
});
