import { daysBetween } from './recurring.ts';
import { toLari } from './money.ts';
import { nameKey } from './parser/categories.ts';
import type { Refund } from './parser/sms.ts';
import { isIncome } from './summary.ts';
import type { Expense } from './types.ts';

/** ამდენი დღის მერე დაბრუნებული იშვიათად ეხება ძველ ყიდვას */
const WITHIN = 92;

/** რომელ ყიდვას ეხება დაბრუნებული თანხა. after === null — მთლიანად დაბრუნდა; null — ასეთი ყიდვა დღიურში არ არის. */
export function refunded(entries: Expense[], refund: Refund): { before: Expense; after: Expense | null } | null {
  const paid = (e: Expense) => (e.foreign ? e.foreign.amount : e.amount);
  const key = nameKey(refund.name);
  const found = entries
    .filter((e) => {
      const ago = daysBetween(e.date, refund.date);
      return !isIncome(e) && nameKey(e.name) === key && e.foreign?.currency === refund.currency && paid(e) >= refund.amount && ago >= 0 && ago <= WITHIN;
    })
    .sort((a, b) => Number(paid(b) === refund.amount) - Number(paid(a) === refund.amount) || b.date.localeCompare(a.date) || b.createdAt - a.createdAt)[0];
  if (!found) return null;
  const left = paid(found) - refund.amount;
  if (!left) return { before: found, after: null };
  const { foreign } = found;
  return { before: found, after: foreign ? { ...found, amount: toLari(left, foreign.rate), foreign: { ...foreign, amount: left } } : { ...found, amount: left } };
}
