import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readArrived, readOld } from '../src/arrived.ts';
import { HISTORY_HEAD, HISTORY_MARK, newestBank, readHistory, smsTrouble } from '../src/history.ts';
import { oldLines } from '../src/messages.ts';

// მონაცემები გამოგონილია.
const pack = (...list: [string, string][]) => [HISTORY_HEAD, ...list.map(([at, text]) => `${HISTORY_MARK}${at}\n${text}`)].join('\n');
const FARE = 'Purchase: GEL1.00\nCard:***2222\nMETRO\n21.12.2026';
const OLD = pack(
  ['2026-12-22T19:30:00+04:00', 'Deposit: GEL30.00 Balance: GEL80.00'],
  ['2026-12-21T18:00:00+04:00', FARE],
  ['2026-12-21T09:00:00+04:00', FARE],
);

test('ფაილი SMS-ებად იშლება, ძველიდან ახლისკენ, ჩვეულებრივი SMS კი ხელუხლებელია', () => {
  assert.deepEqual(readHistory(OLD)!.map((s) => [s.text.slice(0, 8), new Date(s.at).toISOString()]), [
    ['Purchase', '2026-12-21T05:00:00.000Z'], ['Purchase', '2026-12-21T14:00:00.000Z'], ['Deposit:', '2026-12-22T15:30:00.000Z'],
  ]);
  assert.equal(readHistory(FARE), null);
  assert.deepEqual(readHistory(`${HISTORY_HEAD}\n`), []);
  // დრო თუ ვერ წავიკითხეთ, დღესაც ვერ მივუწერთ
  assert.deepEqual(readHistory(pack(['გუშინ', FARE])), []);
});

test('ემატება მხოლოდ ის, რაც აკლდა, და მეორედ აღარაფერი', () => {
  const list = readHistory(OLD)!;
  const fare = readArrived([{ text: FARE, at: Date.parse('2026-12-21T09:00:02+04:00') }], [], {}, []).items[0].id;
  const first = readOld(list, [fare], {}, []);
  assert.deepEqual(first.items.map((i) => [i.amount, i.date]), [[100, '2026-12-21'], [3000, '2026-12-22']]);
  assert.equal(first.seen, 1);
  const again = readOld(list, [fare, ...first.items.map((i) => i.id)], {}, []);
  assert.deepEqual([again.items, again.seen], [[], 3]);
  assert.deepEqual(oldLines([], again.seen, [], 0), ['ახალი არაფერია: 3 SMS უკვე ჩაწერილი იყო']);
  assert.deepEqual(oldLines([], 0, [{ reason: 'cash', text: '' }], 0), ['ბანკის SMS-ები ვერ ვიპოვე']);
});

test('გვეუბნება, როცა SMS-ები აღარ მოდის', () => {
  const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).getTime();
  const newest = newestBank([{ text: FARE, at: at(20) }, { text: 'ხვალ 20 ლარი მომიტანე', at: at(23) }]);
  assert.equal(newest, at(20));
  assert.equal(smsTrouble(null, null, '2026-12-24'), null);
  assert.equal(smsTrouble(at(22), null, '2026-12-24'), null);
  assert.deepEqual(smsTrouble(at(20), null, '2026-12-24'), { kind: 'quiet', days: 4 });
  // ბანკიც დუმდა: ჩატვირთვის მერე აღარ ვაწუხებთ
  assert.equal(smsTrouble(at(20), { at: at(24), newest: at(20) }, '2026-12-24'), null);
  assert.deepEqual(smsTrouble(at(20), { at: at(24), newest: at(22) }, '2026-12-24'), { kind: 'missed' });
  // თავიდან ჩართვის მერე ძველ დანაკარგს აღარ ვახსენებთ
  assert.equal(smsTrouble(at(20), { at: at(24), newest: at(22) }, '2026-12-24', at(24, 13)), null);
});
