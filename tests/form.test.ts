import assert from 'node:assert/strict';
import { test } from 'node:test';
import { categoryLabel } from '../src/parser/categories.ts';
import { incomeOf, readForm, soundsLikeIncome, type FormChoice } from '../src/parser/form.ts';

const run = (name: string, amount: number | null, income = false, choice: Partial<FormChoice> = {}) =>
  readForm(name, amount, { income, ...choice }, '2026-12-24').map((p) => `${p.name}|${p.amount / 100}|${p.category}|${p.date.slice(5)}`);

test('„+“ ფანჯრის ველები', () => {
  assert.deepEqual(run('ყავა', 550), ['ყავა|5.5|cafe|12-24']);
  assert.deepEqual(run('გუშინ ბენზინი', 6000), ['ბენზინი|60|fuel|12-23']);
  assert.deepEqual(run('iPhone 16', 300000), ['iPhone 16|3000|null|12-24']);
  assert.deepEqual(run('ყავა 5 და ტაქსი 12', null), ['ყავა|5|cafe|12-24', 'ტაქსი|12|transport|12-24']);
  assert.deepEqual(run('ყავა', null), []);
  assert.deepEqual(run('', null), []);
});
test('ტიპს მომხმარებლის არჩევანი განსაზღვრავს', () => {
  assert.deepEqual(run('ყავა', 500, true), ['ყავა|5|income|12-24']);
  assert.deepEqual(run('ხელფასი', 500), ['ხელფასი|5|null|12-24']);
  assert.deepEqual(run('', 500, true), ['შემოსავალი|5|income|12-24']);
  assert.deepEqual(run('', 500), ['ხარჯი|5|null|12-24']);
});
test('ხელით არჩეული კატეგორია და თარიღი სახელს სჯობს', () => {
  assert.deepEqual(run('გუშინ ყავა', 500, false, { category: 'gifts', date: '2026-12-20' }), ['ყავა|5|gifts|12-20']);
  assert.deepEqual(run('ყავა', 500, true, { category: 'gifts' }), ['ყავა|5|income|12-24']);
});
test('გადარიცხვა ორივე მიმართულებით გადარიცხვად რჩება', () => {
  assert.deepEqual(run('გადარიცხვა', 500), ['გადარიცხვა|5|transfer|12-24']);
  assert.deepEqual(run('ქირის გადარიცხვა', 500), ['ქირის გადარიცხვა|5|home|12-24']);
  assert.deepEqual(run('გადარიცხვა', 500, true), ['გადარიცხვა|5|transferIn|12-24']);
  assert.equal(soundsLikeIncome('ჩარიცხვა'), true);
  assert.deepEqual([categoryLabel('transfer'), categoryLabel('transferIn')], ['გადარიცხვა', 'ჩარიცხვა']);
  assert.equal(incomeOf('transfer', 'ნინო ბერიძე'), 'transferIn');
  assert.equal(incomeOf('transfer', 'ხელფასი'), 'income');
  assert.equal(incomeOf('gifts', 'ნინო ბერიძე'), 'income');
});
test('შემოსავლის სიტყვები', () => {
  for (const s of ['ხელფასი', 'ნოემბრის ხელფასი', 'ჩამერიცხა', 'სტიპენდია', 'პენსია']) assert.equal(soundsLikeIncome(s), true, s);
  for (const s of ['', 'ყავა', 'შემოსავლის გადასახადი', 'საჩუქარი']) assert.equal(soundsLikeIncome(s), false, s);
});
