import { isSmsId } from './id.ts';
import { NO_NAME } from './parser/parse.ts';
import { daysBetween } from './recurring.ts';
import { isIncome, newestFirst } from './summary.ts';
import type { Expense } from './types.ts';

// ერთი ყიდვა ორჯერ: ხმით ან ხელით ჩაწერილი და ბანკის SMS-იდან მოსული.

export type Twins = { said: Expense; sms: Expense };

/** უფრო ძველზე აღარ ვკითხავთ */
const WITHIN = 31;
const same = (a: Expense, b: Expense) =>
  a.foreign && b.foreign ? a.foreign.currency === b.foreign.currency && a.foreign.amount === b.foreign.amount : a.amount === b.amount;

/** ერთი დღე და ერთი თანხა. apart — ჩანაწერები, რომლებზეც უკვე გვიპასუხეს, რომ ცალკე ყიდვებია. */
export function findTwins(entries: Expense[], apart: string[], today: string): Twins[] {
  const asked = new Set(apart);
  const recent = entries.filter((e) => !isIncome(e) && daysBetween(e.date, today) <= WITHIN).sort(newestFirst);
  const free = recent.filter((e) => isSmsId(e.id));
  return recent.filter((e) => !isSmsId(e.id) && !asked.has(e.id)).flatMap((said) => {
    const i = free.findIndex((e) => e.date === said.date && same(e, said));
    return i < 0 ? [] : [{ said, sms: free.splice(i, 1)[0] }];
  });
}

const vague = (e: Expense) => e.category === 'other' || e.category === 'unknown';
/** რჩება SMS-ის ჩანაწერი, რომ იგივე შეტყობინება აღარ დაემატოს, ოღონდ ადამიანის დარქმეული სახელით. */
export const mergeTwins = ({ said, sms }: Twins): Expense => ({
  ...sms,
  name: said.name === NO_NAME ? sms.name : said.name,
  category: vague(said) ? sms.category : said.category,
  createdAt: said.createdAt,
});
