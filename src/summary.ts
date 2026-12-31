import { addMonths, daysIn, monthIn, monthOn } from './dates.ts';
import { faceOf, type Face } from './faces.ts';
import { money } from './money.ts';
import { isIncomeCategory } from './parser/categories.ts';
import type { Expense } from './types.ts';

const sum = (list: Expense[]) => list.reduce((s, e) => s + e.amount, 0);
export const isIncome = (e: Expense) => isIncomeCategory(e.category);
export const newestFirst = (a: Expense, b: Expense) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt;

export type Kind = 'out' | 'in';
export const kindOf = (e: Expense): Kind => (isIncome(e) ? 'in' : 'out');

/** ერთი მიმართულება: ხარჯი ან შემოსავალი */
export type Side = {
  items: Expense[];
  total: number;
  /** მთლიანი წინა თვე */
  prev: number;
  /** კლებით; ბოლოში ისინიც, რომლებიც მხოლოდ წინა თვეში იყო */
  faces: { face: Face; total: number; prev: number; count: number; /** რამდენჯერ იყო წინა თვეში */ prevCount: number }[];
};

export function side(items: Expense[], before: Expense[]): Side {
  const faces = new Map<Face, Side['faces'][number]>();
  const at = (e: Expense) => {
    const face = faceOf(e);
    const f = faces.get(face) ?? { face, total: 0, prev: 0, count: 0, prevCount: 0 };
    faces.set(face, f);
    return f;
  };
  for (const e of items) { const f = at(e); f.total += e.amount; f.count++; }
  for (const e of before) { const f = at(e); f.prev += e.amount; f.prevCount++; }
  return { items, total: sum(items), prev: sum(before), faces: [...faces.values()].sort((a, b) => b.total - a.total || b.prev - a.prev) };
}

/** `out` დანახარჯია, `in` შემოსავალი; სიაში (`list`) ორივეა. */
export function monthSummary(entries: Expense[], month: string, today: string) {
  const prevMonth = addMonths(month, -1);
  const isCurrent = today.startsWith(month);
  const day = today.slice(8);
  const list = entries.filter((e) => e.date.startsWith(month)).sort(newestFirst);
  const before = entries.filter((e) => e.date.startsWith(prevMonth));
  const of = (kind: Kind) => side(list.filter((e) => kindOf(e) === kind), before.filter((e) => kindOf(e) === kind));
  const out = of('out');
  const daysCounted = isCurrent ? Number(day) : daysIn(month);

  const cumulative = (items: Expense[], days: number) => {
    const sums = Array.from({ length: days }, () => 0);
    for (const e of items) if (Number(e.date.slice(8)) <= days) sums[Number(e.date.slice(8)) - 1] += e.amount;
    for (let i = 1; i < days; i++) sums[i] += sums[i - 1];
    return sums;
  };

  return {
    month, prevMonth, isCurrent, list, out, in: of('in'),
    /** დღითი დღე დაგროვილი ხარჯი: ეს თვე დღემდე, წინა კი ბოლომდე */
    line: cumulative(out.items, daysCounted),
    prevLine: cumulative(before.filter((e) => !isIncome(e)), daysIn(prevMonth)),
    perDay: Math.round(out.total / daysCounted),
  };
}
export type Summary = ReturnType<typeof monthSummary>;

/** ხარჯი თვეების მიხედვით: პირველი ჩანაწერიდან დღემდე, სულ მცირე ორი თვე. */
export function monthTotals(entries: Expense[], today: string): { month: string; total: number }[] {
  const current = today.slice(0, 7);
  const first = entries.reduce((m, e) => (e.date.slice(0, 7) < m ? e.date.slice(0, 7) : m), addMonths(current, -1));
  const months: { month: string; total: number }[] = [];
  for (let m = first; m <= current; m = addMonths(m, 1)) months.push({ month: m, total: sum(entries.filter((e) => !isIncome(e) && e.date.startsWith(m))) });
  return months;
}

/**
 * წინა თვესთან, ყოველთვის მთლიანთან. სანამ თვე გრძელდება, მხოლოდ მისი ჯამი ჩანს: დაწყებულ თვეზე „ნაკლები“ არაფერს ნიშნავს.
 * ცარიელია, თუ შესადარებელი არაფერია.
 */
export function compare({ total, prev, isCurrent }: Compared, inPrev: string, onPrev: string): { diff: number; text: string } | null {
  if (!prev) return null;
  if (isCurrent) return { diff: 0, text: `${inPrev} სულ ${money(prev)}` };
  const diff = total - prev;
  return { diff, text: diff ? `${onPrev} ${money(Math.abs(diff))}-ით ${diff > 0 ? 'მეტი' : 'ნაკლები'}` : `იმდენივე, რამდენიც ${inPrev}` };
}
type Compared = { total: number; prev: number; isCurrent: boolean };
export const comparison = (c: Compared & { prevMonth: string }) => compare(c, monthIn(c.prevMonth), monthOn(c.prevMonth));

/** დღის ჯამშიც მხოლოდ დანახარჯია */
export function groupByDay(list: Expense[]) {
  const days: { date: string; total: number; items: Expense[] }[] = [];
  for (const e of list) {
    const last = days[days.length - 1];
    if (last?.date === e.date) { last.items.push(e); last.total += isIncome(e) ? 0 : e.amount; }
    else days.push({ date: e.date, total: isIncome(e) ? 0 : e.amount, items: [e] });
  }
  return days;
}
