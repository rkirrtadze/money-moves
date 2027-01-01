import { addDays, addMonths, dayTitle, daysIn, fromISO, monthName, monthTitle, WEEKDAYS } from './dates.ts';
import { nameKey } from './parser/categories.ts';
import { faceOf, type Face } from './faces.ts';
import { daysBetween, shortDate, type Recurring } from './recurring.ts';
import { isIncome, newestFirst, side } from './summary.ts';
import type { Expense } from './types.ts';

/** ხუთი სახელი, რომლებზეც ყველაზე მეტი დაიხარჯა */
export function topPlaces(list: Expense[]) {
  const places = new Map<string, { name: string; face: Face; total: number; count: number }>();
  for (const e of list) {
    if (e.category === 'cash') continue;
    const k = nameKey(e.name);
    const p = places.get(k) ?? { name: e.name, face: faceOf(e), total: 0, count: 0 };
    p.total += e.amount;
    p.count++;
    places.set(k, p);
  }
  return [...places.values()].sort((a, b) => b.total - a.total).slice(0, 5);
}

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

  return {
    weekdays: weekdays.map((w) => (w.count ? Math.round(w.total / w.count) : 0)),
    places: topPlaces(list),
    biggest: list.filter((e) => e.category !== 'cash').reduce<Expense | null>((m, e) => (!m || e.amount > m.amount ? e : m), null),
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
    const prevMonth = addMonths(m, -1);
    return { month: m, prevMonth, isCurrent: m === current, items, total: sum(items), prev: sum(own.filter((e) => e.date.startsWith(prevMonth))) };
  });
}

const spending = (entries: Expense[]) => entries.filter((e) => !isIncome(e));

/** კვირა ან წელი. back — რამდენით უკან: 0 მიმდინარეა. კვირა ორშაბათით იწყება. */
export function rangeStats(entries: Expense[], kind: 'week' | 'year', back: number, today: string) {
  const out = spending(entries).sort(newestFirst);
  const span = (n: number): [string, string] => {
    if (kind === 'year') { const y = Number(today.slice(0, 4)) - n; return [`${y}-01-01`, `${y}-12-31`]; }
    const monday = addDays(today, -((fromISO(today).getDay() + 6) % 7) - 7 * n);
    return [monday, addDays(monday, 6)];
  };
  const [from, to] = span(back);
  const within = ([a, b]: [string, string]) => out.filter((e) => e.date >= a && e.date <= b);
  const s = side(within([from, to]), within(span(back + 1)));
  const bar = (key: string, label: string, full: string) => {
    const items = s.items.filter((e) => e.date.startsWith(key));
    return { key, label, full, items, total: items.reduce((n, e) => n + e.amount, 0) };
  };
  const bars = kind === 'year'
    ? Array.from({ length: 12 }, (_, i) => addMonths(from.slice(0, 7), i)).map((m) => bar(m, monthName(m).slice(0, 3), monthTitle(m)))
    : Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => bar(d, WEEKDAYS[fromISO(d).getDay()].slice(0, 3), dayTitle(d, today)));
  const title = kind === 'year' ? from.slice(0, 4)
    : from.slice(0, 7) === to.slice(0, 7) ? `${Number(from.slice(8))}–${Number(to.slice(8))} ${monthName(to)}` : `${shortDate(from)} – ${shortDate(to)}`;
  return { ...s, bars, title, isCurrent: back === 0, older: out.some((e) => e.date < from) };
}

/** თვის პირველ კვირაში პროგნოზს არ ვაჩვენებთ */
export const FORECAST_FROM = 8;
const WINDOW = 30;
export type Forecast = {
  spent: number;
  /** რეგულარული, რომელიც ამ თვეში კიდევ ჩამოიჭრება */ ahead: number;
  /** დღეში საშუალოდ, რეგულარულის გარეშე */ pace: number;
  /** რამდენი დღე დარჩა დღევანდელის მერე */ days: number;
  end: number; prev: number;
  /** დღეში რამდენი რჩება წინა თვის ჯამამდე; null — შესადარებელი ან დღე აღარ არის */ perDay: number | null;
  /** ერთჯერადი დიდი ხარჯი, რომელიც ტემპში არ ითვლება */ odd: Expense | null;
};

/** დღეში ჩვეულებრივ რამდენი იხარჯება: ბოლო 30 დღე, რეგულარულისა და ერთი განსაკუთრებით დიდი ხარჯის გარეშე. known — რამდენი დღისაა დღიური. */
export function usualPace(out: Expense[], list: Recurring[], today: string) {
  const known = daysBetween(out.reduce((min, e) => (e.date < min ? e.date : min), today), today) + 1;
  const regular = new Set(list.flatMap((r) => r.payments.map((e) => e.id)));
  const from = addDays(today, 1 - WINDOW);
  const usual = out.filter((e) => e.date >= from && e.date <= today && !regular.has(e.id));
  const total = usual.reduce((n, e) => n + e.amount, 0);
  const biggest = usual.filter((e) => e.category !== 'cash').reduce<Expense | null>((m, e) => (!m || e.amount > m.amount ? e : m), null);
  const odd = usual.length >= 5 && biggest && biggest.amount > total / 2 ? biggest : null;
  return { known, odd, pace: (total - (odd?.amount ?? 0)) / Math.min(WINDOW, known) };
}

/** რამდენით დამთავრდება თვე: დახარჯული, რეგულარული და ბოლო 30 დღის ტემპი. early — თვის დასაწყისია ან დღიური ძალიან ახალია. */
export function forecast(entries: Expense[], { list, month: { ahead } }: { list: Recurring[]; month: { ahead: number } }, today: string): Forecast | 'early' {
  const out = spending(entries);
  const month = today.slice(0, 7);
  const sum = (items: Expense[]) => items.reduce((n, e) => n + e.amount, 0);
  const days = daysIn(month) - Number(today.slice(8));
  const { known, odd, pace } = usualPace(out, list, today);
  if (Number(today.slice(8)) < FORECAST_FROM || known < Math.min(14, Math.max(3, days))) return 'early';

  const spent = sum(out.filter((e) => e.date.startsWith(month)));
  const prev = sum(out.filter((e) => e.date.startsWith(addMonths(month, -1))));
  return { spent, ahead, pace: Math.round(pace), days, end: spent + ahead + Math.round(pace * days), prev, perDay: prev && days ? Math.round((prev - spent - ahead) / days) : null, odd };
}
/** „≈“ ნიშნით საჩვენებლად: ათ ლარამდე, მაგრამ დახარჯულზე ნაკლები არასდროს */
export const aboutEnd = ({ end, spent }: Forecast) => Math.max(spent, Math.round(end / 1000) * 1000);

/** რომელ კატეგორიაზე დაიხარჯა მეტი და რომელზე ნაკლები, ვიდრე წინა თვეში. ლარზე ნაკლებ სხვაობას არ ვაჩვენებთ. */
export function changes(faces: ReturnType<typeof side>['faces']) {
  const all = faces.map((f) => ({ ...f, diff: f.total - f.prev })).filter((f) => Math.abs(f.diff) >= 100).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
  return { more: all.filter((f) => f.diff > 0), less: all.filter((f) => f.diff < 0) };
}
