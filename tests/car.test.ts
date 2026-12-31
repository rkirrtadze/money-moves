import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carMonth, spentBy } from '../src/car.ts';
import type { CategoryId } from '../src/parser/categories.ts';
import { parseSms } from '../src/parser/sms.ts';
import type { Expense } from '../src/types.ts';

// მონაცემები გამოგონილია.
let n = 0;
const entry = (name: string, category: CategoryId, date: string, lari: number): Expense => ({ id: `e${++n}`, name, category, date, amount: lari * 100, createdAt: n });
const kinds = (list: [string, CategoryId][]) => carMonth(list.map(([name, c]) => entry(name, c, '2026-12-05', 10)), '2026-12')?.stops.map((s) => s.kind);

test('მხოლოდ მანქანის ხარჯები, თარიღით, და ჯამი ყოველ გაჩერებამდე', () => {
  const m = carMonth([
    entry('TEGETA', 'car', '2026-12-13', 120), entry('Wissol', 'fuel', '2026-12-04', 80), entry('ნიკორა', 'market', '2026-12-05', 50),
    entry('Parking', 'transport', '2026-12-13', 3), entry('ტაქსი', 'transport', '2026-12-14', 9), entry('Gulf', 'fuel', '2026-11-30', 70), entry('Gulf', 'fuel', '2026-12-20', 60),
  ], '2026-12')!;
  assert.deepEqual(m.stops.map((s) => [s.expense.name, s.total / 100]), [['Wissol', 80], ['TEGETA', 200], ['Parking', 203], ['Gulf', 263]]);
  assert.deepEqual([m.total, m.kinds.map((k) => [k.kind, k.total / 100])], [26300, [['fuel', 140], ['service', 120], ['parking', 3]]]);
  assert.deepEqual([spentBy(m, 1), spentBy(m, 3)], ['13 დეკემბრამდე დახარჯე', 'დეკემბერში დახარჯე']);
  assert.equal(carMonth([entry('ტაქსი', 'transport', '2026-12-14', 9)], '2026-12'), null);
});

test('სახეობა სახელიდან', () => {
  assert.deepEqual(
    kinds([['სამრეცხაო', 'car'], ['AUTO WASH', 'car'], ['დაზღვევა', 'car'], ['ხელოსანი', 'car'], ['ზეთი', 'car'], ['VIANOR', 'car'], ['ჯარიმა', 'car'], ['მანქანა', 'car'], ['პარკინგი', 'transport'], ['რამე', 'fuel']]),
    ['wash', 'wash', 'insurance', 'service', 'service', 'service', 'other', 'other', 'parking', 'fuel'],
  );
});

test('ბანკის SMS: მანქანის ადგილები თავისით ამოიცნობა', () => {
  const read = (name: string) => {
    const { items } = parseSms(`Purchase: GEL 25.00\nCard:***2222\n${name}\n10.12.2026`, '2026-12-10');
    const all = items.map((p): Expense => ({ ...p, category: p.category ?? 'other', createdAt: 1 }));
    return carMonth(all, '2026-12')?.stops[0].kind ?? null;
  };
  for (const [name, kind] of [
    ['WISSOL PETROLEUM', 'fuel'], ['GREENWAY', 'fuel'], ['TEGETA MOTORS', 'service'], ['VIANOR', 'service'], ['CASTROL SERVICE', 'service'], ['VULKANIZACIA', 'service'],
    ['SABURAVEBI', 'service'], ['AVTOSAMRECXAO', 'wash'], ['SAMRECXAO', 'wash'], ['CAR WASH', 'wash'], ['KEEPZ.ME LLC*GRINVOSH', 'other'], ['CITY PARKING', 'parking'], ['ALDAGI', 'insurance'], ['GPI HOLDING', 'insurance'],
    ['TEKDATVALIEREBA', 'other'], ['TECH INSPECTION', 'other'], ['POLICE.GE JARIMA', 'other'], ['NIKORA', null],
  ] as const) assert.equal(read(name), kind, name);
});
