import assert from 'node:assert/strict';
import { test } from 'node:test';
import { looksLikeBackup, makeBackup, readBackup } from '../src/backup.ts';
import type { Expense } from '../src/types.ts';

const list: Expense[] = [
  { id: 'a', name: 'პური, "თეთრი"', amount: 120, category: 'market', date: '2026-12-01', createdAt: 1 },
  { id: 'b', name: '=1+1', amount: 6050, category: 'fuel', date: '2026-12-02', createdAt: 2 },
  { id: 'c', name: 'ყავა', amount: 500, category: 'cafe', date: '2026-12-02', createdAt: 3 },
  { id: 'd', name: 'ყავა', amount: 500, category: 'cafe', date: '2026-12-02', createdAt: 4 },
];
let n = 0;
const id = () => `n${n++}`;
const strip = (l: Expense[]) => l.map(({ name, amount, category, date }) => ({ name, amount, category, date }));

test('ასლიდან ყველაფერი უცვლელად ბრუნდება', () => {
  const csv = makeBackup(list);
  assert.equal(looksLikeBackup(csv), true);
  assert.deepEqual(strip(readBackup(csv.replace(/\n/g, '\r\n'), [], id).added), strip(list));
});
test('არსებული აღარ მეორდება, ორი ერთნაირი ხარჯი კი ორად რჩება', () => {
  const csv = makeBackup(list);
  assert.deepEqual(readBackup(csv, list, id), { added: [], same: 4, broken: 0 });
  assert.equal(readBackup(csv, list.slice(0, 3), id).added.length, 1);
});
test('დაზიანებული ხაზი გამოტოვდება', () => {
  assert.equal(readBackup(makeBackup(list) + '\n2026-99-01,x,5,სხვა\n2026-12-01,x,abc,სხვა', list, id).broken, 2);
  assert.equal(looksLikeBackup('ბენზინი 60 ლარი'), false);
});
test('SMS-ის კოდი ასლში ნარჩუნდება', () => {
  const sms: Expense = { id: 'sms-abc', name: 'SPAR', amount: 900, category: 'market', date: '2026-12-01', createdAt: 1 };
  const csv = makeBackup([sms, ...list]);
  assert.equal(readBackup(csv, [], id).added[0].id, 'sms-abc');
  // სახელი შეცვლილია, მაგრამ იგივე SMS-ია
  assert.deepEqual(readBackup(csv, [{ ...sms, name: 'პური' }, ...list], id).added, []);
});
