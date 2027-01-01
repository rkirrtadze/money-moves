import { addDays } from './dates.ts';
import type { Currency } from './currencies.ts';
import type { CategoryId } from './parser/categories.ts';
import type { Expense } from './types.ts';

// გადარიცხვა შენს ანგარიშებს შორის ორ SMS-ად მოდის, ხშირად სხვადასხვა ბანკიდან და სხვადასხვა დროს.
// ერთ მათგანში შეიძლება შენი სახელი ეწეროს, მეორეში კი მხოლოდ თანხა: მეორეც შენივე ფულია.

/** ქართულად და ლათინურად: ბანკი ხან ასე წერს, ხან ისე */
export type OwnNames = { ka: string; latin: string };

/** SMS, რომელშიც შენი სახელი ეწერა. used — მეორე მხარე უკვე ვიპოვეთ */
export type OwnMove = { id: string; out: boolean; amount: number; currency?: Currency; date: string; used?: boolean };

/** ჩანაწერი, რომლის SMS-ში სახელი არ ეწერა: მხოლოდ ასეთი შეიძლება იყოს მეორე მხარე. fresh — ახლა მოსული */
export type Nameless = Omit<OwnMove, 'used'> & { fresh: boolean };

export const TRANSFER_NAME = 'გადარიცხვა';
export const INCOME_NAME = 'ჩარიცხვა';

/** თუ სახელი ან კატეგორია ხელით შეცვალეს, ჩანაწერს აღარ ვეხებით */
export function nameless(e: Pick<Expense, 'id' | 'name' | 'amount' | 'date'> & { category: CategoryId | null; currency?: Currency; foreign?: Expense['foreign'] }, fresh: boolean): Nameless[] {
  const into = e.name === INCOME_NAME && e.category === 'transferIn';
  const out = e.name === TRANSFER_NAME && (e.category === 'transfer' || e.category === 'unknown');
  if (!into && !out) return [];
  const currency = e.foreign?.currency ?? e.currency;
  return [{ id: e.id, out, amount: e.foreign?.amount ?? e.amount, ...(currency && { currency }), date: e.date, fresh }];
}

type Side = Pick<OwnMove, 'out' | 'amount' | 'currency' | 'date'>;
/** late — ჩარიცხვა რამდენი დღით შეიძლება დაგვიანდეს */
function opposite(a: Side, b: Side, late: number): boolean {
  const [from, to] = a.out ? [a, b] : [b, a];
  return a.out !== b.out && a.amount === b.amount && a.currency === b.currency && to.date >= from.date && to.date <= addDays(from.date, late);
}

/** hits — ჩანაწერები, რომლებიც შენივე ფულია; used — რომელ სახელიან SMS-ს ეკუთვნოდა */
export function pairOwn(moves: OwnMove[], list: Nameless[]): { hits: string[]; used: string[] } {
  const hits = new Set<string>();
  const used: string[] = [];
  for (const m of moves) {
    if (m.used) continue;
    const near = list.filter((e) => !hits.has(e.id) && opposite(m, e, 1));
    const hit = near.find((e) => e.date === m.date) ?? near[0];
    if (!hit) continue;
    hits.add(hit.id);
    used.push(m.id);
  }
  // არცერთს უწერია სახელი: მხოლოდ იმავე დღეს, და თუ ერთი მაინც ახლა მოვიდა
  for (const e of list) {
    if (!e.fresh || hits.has(e.id)) continue;
    const hit = list.find((x) => !hits.has(x.id) && opposite(e, x, 0));
    if (hit) { hits.add(e.id); hits.add(hit.id); }
  }
  return { hits: [...hits], used };
}
