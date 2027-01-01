import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readArrived } from '../src/arrived.ts';
import { nameless, pairOwn, type Nameless, type OwnMove } from '../src/own.ts';
import { guessOwner, ownTransfers } from '../src/ownName.ts';
import { latinName, parseSms, samePerson } from '../src/parser/sms.ts';
import type { Expense } from '../src/types.ts';

// მონაცემები გამოგონილია.
const OWN = ['ნინო ბერიძე', 'Nino Beridze'];
const SENT = 'თანხის გადარიცხვა: 2,400.00 GEL მიმღები: Nino Beridze 24-12-2026 12:48:06';
const GOT = 'ჩარიცხვა: GEL 2400.00\nანგარიშზე: GE00LB07***00\n24.12.2026';
const move = (o: Partial<OwnMove> = {}): OwnMove => ({ id: 'm', out: true, amount: 240000, date: '2026-12-24', ...o });
const entry = (o: Partial<Nameless> = {}): Nameless => ({ id: 'e', out: false, amount: 240000, date: '2026-12-24', fresh: true, ...o });

test('სახელი ორივე დამწერლობით: ბანკის ლათინური ვარიანტი ქართულს შეიძლება არ ემთხვეოდეს', () => {
  const reasons = (name: string, own: string[]) => parseSms(`ჩარიცხვა: GEL20.00\n${name}\n24.12.2026`, '2026-12-24', {}, own).skipped.map((s) => s.reason);
  assert.deepEqual(reasons('CHICHUA JANO', ['ჯანო ჭიჭუა']), ['own']);
  assert.deepEqual(reasons('TCHITCHUA JANO', ['ჯანო ჭიჭუა']), []);
  assert.deepEqual(reasons('TCHITCHUA JANO', ['ჯანო ჭიჭუა', 'Jano Tchitchua']), ['own']);
  assert.deepEqual(reasons('ჭიჭუა ჯანო', ['ჯანო ჭიჭუა', 'Jano Tchitchua']), ['own']);
  assert.deepEqual(reasons('ჭიჭუა ჯანო', ['', '']), []);
});

test('SMS, რომელშიც სახელი წერია, მეორე მხარეს ეძებს', () => {
  const r = parseSms(`${SENT}\n---\n${GOT}`, '2026-12-24', {}, OWN);
  const own = r.skipped.flatMap((s) => s.own ?? []);
  assert.deepEqual(own.map(({ id: _, ...m }) => m), [{ out: true, amount: 240000, date: '2026-12-24' }]);
  const list = r.items.flatMap((p) => nameless(p, true));
  assert.deepEqual(pairOwn(own, list), { hits: [r.items[0].id], used: [own[0].id] });
});

test('მეორე მხარე: იგივე თანხა და ვალუტა, საპირისპირო მიმართულება, იმავე ან მეორე დღეს', () => {
  const hits = (m: Partial<OwnMove>, e: Partial<Nameless>) => pairOwn([move(m)], [entry(e)]).hits.length;
  assert.equal(hits({}, { fresh: false }), 1);
  assert.equal(hits({}, { date: '2026-12-25' }), 1);
  assert.equal(hits({ out: false, date: '2026-12-25' }, { out: true }), 1);
  assert.equal(hits({}, { date: '2026-12-26' }), 0);
  assert.equal(hits({}, { date: '2026-12-23' }), 0);
  assert.equal(hits({}, { amount: 240001 }), 0);
  assert.equal(hits({}, { currency: 'USD' }), 0);
  assert.equal(hits({}, { out: true }), 0);
  assert.equal(hits({ used: true }, {}), 0);
});

test('ერთი გადარიცხვა მხოლოდ ერთ ჩანაწერს ხსნის', () => {
  const list = [entry({ id: 'later', date: '2026-12-25' }), entry({ id: 'same' }), entry({ id: 'third' })];
  assert.deepEqual(pairOwn([move()], list).hits, ['same']);
  assert.deepEqual(pairOwn([move(), move({ id: 'm2' })], list).hits, ['same', 'third']);
});

test('სახელი არცერთს უწერია: მხოლოდ იმავე დღეს და მხოლოდ ახალ SMS-ზე', () => {
  const pair = (out: Partial<Nameless>) => pairOwn([], [entry(), entry({ id: 'o', out: true, fresh: false, ...out })]).hits;
  assert.deepEqual(pair({}), ['e', 'o']);
  assert.deepEqual(pair({ date: '2026-12-23' }), []);
  assert.deepEqual(pairOwn([], [entry({ fresh: false }), entry({ id: 'o', out: true, fresh: false })]).hits, []);
});

test('ხელით შეცვლილს და სახელიანს არ ვეხებით', () => {
  const e = { id: 'e', name: 'ჩარიცხვა', amount: 100, date: '2026-12-24', category: 'transferIn' as const };
  assert.equal(nameless(e, false).length, 1);
  assert.equal(nameless({ ...e, name: 'ლევანი' }, false).length, 0);
  assert.equal(nameless({ ...e, category: 'income' }, false).length, 0);
  assert.equal(nameless({ ...e, name: 'გადარიცხვა', category: 'home' }, false).length, 0);
  assert.deepEqual(nameless({ ...e, amount: 270, foreign: { currency: 'USD', amount: 100, rate: 2.7 } }, false).map((x) => [x.amount, x.currency]), [[100, 'USD']]);
});

test('ორი ერთნაირი საკუთარი გადარიცხვა ორ სხვადასხვა id-ს იღებს', () => {
  const ids = (known: string[] = []) => readArrived([{ text: SENT, at: 1 }], known, {}, OWN).skipped.map((s) => s.own!.id);
  const first = ids();
  assert.deepEqual(ids(first), [`${first[0]}-2`]);
});

test('მფლობელის სახელს წყვილი გადარიცხვებიდან ვხვდებით, სხვისას კი არ ვურევთ', () => {
  let n = 0;
  const sms = (name: string, category: Expense['category'], amount: number, date = '2026-12-20'): Expense => ({ id: `sms-${++n}`, name, category, amount, date, createdAt: n });
  const pair = [sms('BERIDZE NINO', 'transfer', 5000), sms('ჩარიცხვა', 'transferIn', 5000, '2026-12-21')];
  const friend = [sms('ლევან მაისურაძე', 'transfer', 700), sms('ლევან მაისურაძე', 'transferIn', 900)];
  assert.equal(guessOwner([...friend, ...pair]), 'BERIDZE NINO');
  assert.equal(guessOwner(friend), null);
  assert.equal(guessOwner([sms('ნინო ბერიძე', 'transfer', 300), sms('NINO BERIDZE', 'transferIn', 300)]), 'ნინო ბერიძე');
  // ფული ჯერ მოვიდა და მეორე დღეს გავიდა: ეს ერთი გადარიცხვა არ არის
  assert.equal(guessOwner([sms('ლევანი', 'transferIn', 300), sms('გადარიცხვა', 'transfer', 300, '2026-12-21')]), null);
  assert.deepEqual(ownTransfers([...friend, ...pair], ['ნინო ბერიძე', '']).map(({ id: _, ...m }) => m), [{ out: true, amount: 5000, date: '2026-12-20' }]);
});

test('სახელი ლათინურად', () => {
  assert.equal(latinName('ნინო ყიფიანი-ჭავჭავაძე'), 'Nino Qipiani-Chavchavadze');
  assert.ok(samePerson(latinName('ნინო ყიფიანი'), 'ნინო ყიფიანი'));
});
