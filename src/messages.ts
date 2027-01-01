import { fullMoney, money } from './money.ts';
import { categoryLabel } from './parser/categories.ts';
import type { Refund, SkipReason, SmsResult } from './parser/sms.ts';
import { isIncome } from './summary.ts';
import type { Cash, Expense, Loan } from './types.ts';

export const addedLine = (e: Expense): string => `დაემატა: ${e.name} ${isIncome(e) ? '+' : ''}${fullMoney(e)} · ${categoryLabel(e.category)}`;

/** სესხის შეხსენება: ხარჯად ჯერ არ იწერება */
export const loanLine = (l: Loan): string => `რეგულარულს დაემატა: ${l.name} ${fullMoney(l)}`;

/** ბანკომატიდან გატანილი; ბევრს ცალ-ცალკე აღარ ჩამოვთვლით */
export const cashLines = (taken: Cash[]): string[] =>
  taken.length > 3
    ? [`დაემატა ნაღდი, ${taken.length} გატანა, სულ ${money(taken.reduce((n, c) => n + c.amount, 0))}`]
    : taken.map((c) => `დაემატა: ნაღდი ${money(c.amount)}`);

/** ანგარიშზე შეტანილი ნაღდი */
export const cashBackLine = (amount: number): string => `${money(amount)} ანგარიშზე დააბრუნე, ხარჯს მოვაკელი`;

/** ხმით ან ხელით ჩაწერილიდან რამდენი მოაკლდა გატანილ ნაღდს */
export const fromCashLine = (from: number, whole: number): string =>
  from < whole ? `აქედან ${money(from)} ნაღდს მოვაკელი` : 'ნაღდს მოვაკელი, ხარჯი იგივეა';

/** რომელ ყიდვას მოაკლდა დაბრუნებული თანხა */
export const refundLine = (refund: Refund, before: Expense, after: Expense | null): string =>
  after
    ? `${before.name}: ნაწილი დაგიბრუნდა, ხარჯში ${fullMoney(after)} დარჩა`
    : `${before.name}: ${refund.currency ? fullMoney(before) : money(refund.amount)} დაგიბრუნდა, ხარჯიდან ამოვიღე`;

/** უკვე ჩაწერილი, რომელიც მეორე ბანკის SMS-ით შენივე ფული აღმოჩნდა */
export const ownLine = (e: Expense): string => `${fullMoney(e)} შენივე ფულია, ${isIncome(e) ? 'შემოსავლიდან' : 'ხარჯიდან'} ამოვიღე`;

/** სახელი რომ გავიგეთ, დღიურიდან ამოღებული გადარიცხვები */
export const ownRemoved = (n: number): string => `შენს ანგარიშებს შორის გადატანილი ფული დღიურიდან ამოვიღე: ${n} ჩანაწერი`;

/** ძველი SMS-ების ჩატვირთვა. რაც ჩვეულებრივ არ იწერება, აქ არ ჩამოვთვლით: სამ თვეში ასეთი ბევრია. */
export function oldLines(added: Expense[], seen: number, skipped: SmsResult['skipped'], other: number): string[] {
  const lost = skipped.filter((s) => s.reason === 'unknown' || s.reason === 'currency');
  if (added.length || other) return smsLines(added, seen, lost);
  return [seen ? `ახალი არაფერია: ${seen} SMS უკვე ჩაწერილი იყო` : 'ბანკის SMS-ები ვერ ვიპოვე', ...(lost.length ? [skippedLine(lost)] : [])];
}

/** იმავე სახელის სხვა ჩანაწერები ძველ კატეგორიაში დარჩა */
export const moreLike = (e: Expense, n: number): string => `„${e.name}“ კიდევ ${n > 1 ? `${n}-ჯერ` : 'ერთხელ'} წერია. იქაც „${categoryLabel(e.category)}“ იყოს?`;

const SKIPPED: Record<SkipReason, string> = {
  refund: 'დაბრუნებული თანხა', cash: 'ნაღდი ფული', own: 'გადარიცხვა შენს ანგარიშებს შორის',
  failed: 'შეუსრულებელი გადახდა', code: 'ერთჯერადი კოდი', currency: 'უცნობი ვალუტა', unknown: 'ვერ გავიგე',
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
        ...(spent.length ? [`დაემატა ${spent.length} ხარჯი, სულ ${total(spent)}`] : []),
        ...(incomes.length ? [`დაემატა ${incomes.length} შემოსავალი, სულ ${total(incomes)}`] : []),
      ]
    : added.map(addedLine);
  if (seen) lines.push(`უკვე ჩაწერილი იყო: ${seen}`);
  if (skipped.length) lines.push(skippedLine(skipped));
  if (strange) lines.push(`${strange} SMS ბანკისას არ ჰგავს და არ ჩავწერე`);
  return lines;
}
