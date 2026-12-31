import type { Currency } from '../types.ts';
import { categorize, incomingCategory, isIncomeCategory, type CategoryId } from './categories.ts';
import { NO_NAME, parse, type Parsed } from './parse.ts';

const NO_NAME_INCOME = 'შემოსავალი';

/** „ხელფასი“, „ჩამერიცხა…“: ტიპი სახელიდანაც ჩანს. */
export const soundsLikeIncome = (name: string) => {
  const category = categorize(name.trim());
  return category !== null && isIncomeCategory(category);
};

/** შემოსავლად მონიშნული გადარიცხვა გადარიცხვად რჩება, სანამ სახელი ხელფასი არ გახდება */
export const incomeOf = (category: CategoryId | null, name: string): CategoryId =>
  category === 'transfer' || category === 'transferIn' ? incomingCategory(name) : 'income';

/** რას ირჩევს მომხმარებელი ფანჯარაში თავად; რაც არ არის, სახელიდან გამოდის */
export type FormChoice = { income: boolean; category?: CategoryId | null; date?: string | null; /** null — ლარი, undefined — არ აურჩევია */ currency?: Currency | null };

/** „+“ ფანჯრის ტექსტი ხარჯებად. თანხის ველი თუ ცარიელია, თანხა სახელში შეიძლება ეწეროს: „ყავა 5 და ტაქსი 12“. */
export function readForm(name: string, amount: number | null, { income, category, date, currency }: FormChoice, today: string, learned: Record<string, CategoryId> = {}): Parsed[] {
  const text = name.trim();
  if (!text && amount === null) return [];
  const found = parse(amount === null ? text : `${text} ${amount / 100} ლარი`, today, learned);
  // სახელში სხვა რიცხვიც შეიძლება იყოს („iPhone 16“): თანხა თუ არ დაემთხვა, ველებს ვენდობით და არა გარჩევას
  const items = amount === null ? found.items
    : found.items.length === 1 && found.items[0].amount === amount && !found.leftover.length ? found.items
    : [{ name: text || NO_NAME, amount, category: categorize(text, learned), date: today }];
  return items.map(({ currency: said, ...p }) => ({
    ...p,
    ...((currency ?? (currency === undefined && said)) && { currency: currency ?? said }),
    name: income && p.name === NO_NAME ? NO_NAME_INCOME : p.name,
    category: income ? incomeOf(category ?? p.category, p.name) : category ?? (p.category && isIncomeCategory(p.category) ? null : p.category),
    date: date ?? p.date,
  }));
}
