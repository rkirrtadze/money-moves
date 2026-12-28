import type { Currency, Expense } from './types.ts';

/** თანხა ყველგან მთელ თეთრებშია, რომ დამრგვალების ცდომილება არ დაგროვდეს. */
export function formatAmount(tetri: number): string {
  const lari = Math.floor(tetri / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
  const rest = tetri % 100;
  return rest ? `${lari}.${String(rest).padStart(2, '0')}` : lari;
}

export const money = (tetri: number) => `${formatAmount(tetri)}\u00A0₾`;

const SIGN: Partial<Record<Currency, string>> = { USD: '$', EUR: '€', GBP: '£' };
/** „$10“, ნიშნის გარეშე კი „HUF 5 000“ */
export const foreignMoney = (currency: Currency, cents: number) => (SIGN[currency] ?? `${currency}\u00A0`) + formatAmount(cents);

/** „$10 = 27 ₾“, ლარით ჩაწერილზე კი მხოლოდ „27 ₾“ */
export const fullMoney = ({ amount, foreign }: Pick<Expense, 'amount' | 'foreign'>) =>
  (foreign ? `${foreignMoney(foreign.currency, foreign.amount)} = ` : '') + money(amount);

export const toLari = (cents: number, rate: number) => Math.max(1, Math.round(cents * rate));

/** რედაქტირების ველიდან: „12,5“ → 1250. */
export function parseAmount(text: string): number | null {
  const clean = text.replace(/[\s\u00A0₾]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const t = Math.round(Number(clean) * 100);
  return t > 0 ? t : null;
}
