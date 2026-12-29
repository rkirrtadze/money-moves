import { fullMoney, money } from './money.ts';
import { categoryLabel } from './parser/categories.ts';
import type { Refund, SkipReason, SmsResult } from './parser/sms.ts';
import { isIncome } from './summary.ts';
import type { Expense } from './types.ts';

export const addedLine = (e: Expense): string => `დაემატა: ${e.name} ${isIncome(e) ? '+' : ''}${fullMoney(e)} · ${categoryLabel(e.category)}`;

/** რომელ ყიდვას მოაკლდა დაბრუნებული თანხა */
export const refundLine = (refund: Refund, before: Expense, after: Expense | null): string =>
  after
    ? `დაბრუნდა: ${before.name}, ხარჯში ${fullMoney(after)} დარჩა`
    : `დაბრუნდა: ${before.name} ${refund.currency ? fullMoney(before) : money(refund.amount)}, ხარჯიდან ამოვიდა`;

/** იმავე სახელის სხვა ჩანაწერები ძველ კატეგორიაში დარჩა */
export const moreLike = (e: Expense, n: number): string => `„${e.name}“ კიდევ ${n > 1 ? `${n}-ჯერ` : 'ერთხელ'} წერია. იქაც „${categoryLabel(e.category)}“?`;

const SKIPPED: Record<SkipReason, string> = {
  refund: 'დაბრუნებული თანხა', cash: 'ნაღდი ფული', own: 'საკუთარ ანგარიშებს შორის',
  failed: 'შეუსრულებელი', code: 'კოდი', currency: 'უცხო ვალუტა', unknown: 'ვერ გავარჩიე',
};

export function skippedLine(skipped: SmsResult['skipped']): string {
  const counts = new Map<string, number>();
  for (const s of skipped) counts.set(SKIPPED[s.reason], (counts.get(SKIPPED[s.reason]) ?? 0) + 1);
  return `არ ჩაიწერა: ${[...counts].map(([k, n]) => (n > 1 ? `${k} (${n})` : k)).join(', ')}`;
}

const total = (list: Expense[]) => money(list.reduce((s, e) => s + e.amount, 0));

/** ჩაწერის შედეგი: ბევრ ჩანაწერს ცალ-ცალკე აღარ ჩამოვთვლით. */
export function smsLines(added: Expense[], seen: number, skipped: SmsResult['skipped'], strange = 0): string[] {
  const incomes = added.filter(isIncome);
  const spent = added.filter((e) => !isIncome(e));
  const lines = added.length > 3
    ? [
        ...(spent.length ? [`დაემატა ${spent.length} ხარჯი, ჯამი ${total(spent)}`] : []),
        ...(incomes.length ? [`დაემატა ${incomes.length} შემოსავალი, ჯამი ${total(incomes)}`] : []),
      ]
    : added.map(addedLine);
  if (seen) lines.push(`უკვე ნანახი: ${seen}`);
  if (skipped.length) lines.push(skippedLine(skipped));
  if (strange) lines.push(`ბანკისას არ ჰგავს და არ ჩაიწერა: ${strange} SMS`);
  return lines;
}
