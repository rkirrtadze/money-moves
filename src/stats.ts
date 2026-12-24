import { addDays, daysIn, fromISO } from './dates.ts';
import { nameKey } from './parser/categories.ts';
import { faceOf, type Face } from './faces.ts';
import type { Expense } from './types.ts';

export function monthStats(list: Expense[], month: string, today: string) {
  const isCurrent = today.startsWith(month);
  const length = daysIn(month);
  const passed = isCurrent ? Number(today.slice(8)) : length;

  const daily = Array.from({ length }, (_, i) => ({ date: addDays(`${month}-01`, i), total: 0 }));
  for (const e of list) daily[Number(e.date.slice(8)) - 1].total += e.amount;

  // საშუალო კვირის დღეზე: რამდენი ასეთი დღე გავიდა, იმდენზე იყოფა. ორშაბათით იწყება.
  const weekdays = Array.from({ length: 7 }, () => ({ total: 0, count: 0 }));
  daily.slice(0, passed).forEach((d) => {
    const w = weekdays[(fromISO(d.date).getDay() + 6) % 7];
    w.total += d.total;
    w.count++;
  });

  const places = new Map<string, { name: string; face: Face; total: number; count: number }>();
  for (const e of list) {
    const k = nameKey(e.name);
    const p = places.get(k) ?? { name: e.name, face: faceOf(e), total: 0, count: 0 };
    p.total += e.amount;
    p.count++;
    places.set(k, p);
  }
  return {
    weekdays: weekdays.map((w) => (w.count ? Math.round(w.total / w.count) : 0)),
    places: [...places.values()].sort((a, b) => b.total - a.total).slice(0, 5),
    biggest: list.reduce<Expense | null>((m, e) => (!m || e.amount > m.amount ? e : m), null),
    /** დღე ხარჯის გარეშე, დღემდე */
    freeDays: daily.slice(0, passed).filter((d) => d.total === 0).length,
  };
}
