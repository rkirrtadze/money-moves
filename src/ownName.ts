import { addDays } from './dates.ts';
import { isSmsId } from './id.ts';
import { nameless, type OwnMove } from './own.ts';
import { samePerson } from './parser/sms.ts';
import type { Expense } from './types.ts';

// მფლობელის სახელი დღიურიდან: ფული ერთი ანგარიშიდან გავიდა, მეორეზე კი მოვიდა, და ერთ-ერთ SMS-ში სახელი ეწერა.

/** ბანკის SMS-იდან ჩაწერილი გადარიცხვები ადამიანის სახელით. ხელით შეცვლილს არ ვეხებით. */
const named = (list: Expense[]): (OwnMove & { name: string })[] =>
  list.filter((e) => isSmsId(e.id) && (e.category === 'transfer' || e.category === 'transferIn') && !nameless(e, false).length).map((e) => ({
    id: e.id, name: e.name, out: e.category === 'transfer', amount: e.foreign?.amount ?? e.amount, ...(e.foreign && { currency: e.foreign.currency }), date: e.date,
  }));

/** ვინ შეიძლება იყოს მფლობელი; null — ვერ მივხვდით. ეს მხოლოდ ვარაუდია: პასუხს მფლობელი ადასტურებს. */
export function guessOwner(list: Expense[]): string | null {
  const people = named(list);
  const blank = list.filter((e) => isSmsId(e.id)).flatMap((e) => nameless(e, false));
  const votes = new Map<string, number>();
  for (const a of people) {
    const pair = [...blank, ...people.filter((b) => samePerson(a.name, b.name))].some((b) => {
      const [from, to] = a.out ? [a, b] : [b, a];
      return a.out !== b.out && a.amount === b.amount && a.currency === b.currency && to.date >= from.date && to.date <= addDays(from.date, 1);
    });
    if (!pair) continue;
    const name = [...votes.keys()].find((n) => samePerson(n, a.name)) ?? a.name;
    votes.set(name, (votes.get(name) ?? 0) + 1);
  }
  return [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** უკვე ჩაწერილი გადარიცხვები, რომლებშიც მფლობელის სახელი წერია */
export const ownTransfers = (list: Expense[], names: string[]): OwnMove[] =>
  named(list).filter((e) => names.some((n) => samePerson(e.name, n))).map(({ name: _, ...move }) => move);
