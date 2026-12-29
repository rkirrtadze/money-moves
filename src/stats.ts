import { addDays, addMonths, daysIn, fromISO } from './dates.ts';
import { nameKey } from './parser/categories.ts';
import { faceOf, type Face } from './faces.ts';
import { isIncome, newestFirst } from './summary.ts';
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

/** რისი გვერდიც იხსნება სტატისტიკიდან: კატეგორია ან ერთი და იგივე სახელი */
export type Topic = { face: Face; /** ცარიელია, როცა მთელი კატეგორიაა */ name?: string };

const SPAN = 6;
/** ერთი კატეგორიის ან სახელის ექვსი თვე. თუ არჩეული თვე უფრო ძველია, ექვსეული მასზე მთავრდება. */
export function topicMonths(entries: Expense[], { face, name }: Topic, month: string, today: string) {
  const key = name === undefined ? null : nameKey(name);
  const own = entries.filter((e) => !isIncome(e) && (key === null ? faceOf(e) === face : nameKey(e.name) === key)).sort(newestFirst);
  const current = today.slice(0, 7);
  const last = month > addMonths(current, -SPAN) ? current : month;
  const sum = (list: Expense[]) => list.reduce((n, e) => n + e.amount, 0);
  return Array.from({ length: SPAN }, (_, i) => {
    const m = addMonths(last, i - SPAN + 1);
    const items = own.filter((e) => e.date.startsWith(m));
    // მიმდინარე თვეს წინა თვის იმავე რიცხვამდე ვადარებთ
    const before = own.filter((e) => e.date.startsWith(addMonths(m, -1)) && (m !== current || e.date.slice(8) <= today.slice(8)));
    return { month: m, items, total: sum(items), prev: sum(before) };
  });
}
