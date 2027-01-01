import { toISO } from './dates.ts';
import { isSmsId } from './id.ts';
import { daysBetween } from './recurring.ts';
import { isIncome } from './summary.ts';
import type { Cash, Expense } from './types.ts';

// ბანკომატიდან გატანილი ნაღდი ხარჯია. ხმით ან ხელით ჩაწერილი ყიდვა მისი ნაწილია და არა ახალი ხარჯი: ჯამი არ იზრდება.

/** გატანიდან ამდენი დღის მერე ჩაწერილი უკვე სხვა ფულია */
const WITHIN = 30;
export type Note = {
  cash: Cash;
  /** ჯერ არ ვიცით, რაში დაიხარჯა */ left: number;
  /** ანგარიშზე უკან შეტანილი: ხარჯი აღარ არის */ back: number;
  parts: { expense: Expense; amount: number }[];
};

/** დღის შიგნით დრო მხოლოდ მაშინ ვიცით, როცა SMS იმავე დღეს ჩაიწერა */
const timeOf = ({ date, createdAt }: Cash) => (createdAt && toISO(new Date(createdAt)) === date ? createdAt : 0);

/** ჯერ ბოლოს გატანილი იხარჯება, მერე წინა. skip — ყიდვები, რომლებიც ბარათით გადახდილსაც ჰგავს. */
export function notesOf(cash: Cash[], entries: Expense[], skip: ReadonlySet<string> = new Set()): Note[] {
  const notes = cash.filter((c) => !c.back).sort((a, b) => b.date.localeCompare(a.date) || timeOf(b) - timeOf(a))
    .map((c): Note => ({ cash: c, left: c.amount, back: 0, parts: [] }));
  const moves = [
    ...cash.filter((c) => c.back).map((c) => ({ date: c.date, at: timeOf(c) || Infinity, amount: c.amount, expense: null })),
    ...entries.filter((e) => !isSmsId(e.id) && !isIncome(e) && !e.foreign && !skip.has(e.id)).map((e) => ({ date: e.date, at: e.createdAt, amount: e.amount, expense: e })),
  ].sort((a, b) => a.date.localeCompare(b.date) || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  for (const { date, at, amount: whole, expense } of moves) {
    let need = whole;
    for (const n of notes) {
      if (!need) break;
      const from = n.cash.date;
      if (!n.left || from > date || (from === date && timeOf(n.cash) > at) || daysBetween(from, date) > WITHIN) continue;
      const amount = Math.min(need, n.left);
      n.left -= amount;
      need -= amount;
      if (expense) n.parts.push({ expense, amount });
      else n.back += amount;
    }
  }
  return notes;
}

/** დაუსახელებელი ნაწილი დღიურში ერთ ჩანაწერად. უცნობ დროს დღის ბოლოდ ვთვლით: ხელფასის დღეს გატანილი ახალი ფულია. */
export const cashEntry = ({ cash, left, parts }: Note): Expense => ({
  id: cash.id, name: 'ნაღდი', amount: left, category: 'cash', date: cash.date, createdAt: cash.createdAt ?? Date.parse(`${cash.date}T23:59:59`),
  ...(parts.length && { named: parts.reduce((n, p) => n + p.amount, 0) }),
});
