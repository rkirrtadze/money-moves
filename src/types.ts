import type { Currency } from './currencies';
import type { CategoryId } from './parser/categories';

export type { Currency };
/** ეროვნული ბანკის კურსები დღეების მიხედვით: რამდენი ლარია ერთი ერთეული */
export type Rates = Record<string, Partial<Record<Currency, number>>>;

/** რა თანხა იყო ვალუტაში, სანამ ლარად გადავიყვანეთ */
export type Foreign = {
  currency: Currency;
  /** მთელი ცენტები */
  amount: number;
  rate: number;
  /** იმ დღის კურსი ჯერ არ გვაქვს, დროებით ბოლო ცნობილით ვითვლით */
  pending?: boolean;
};

export type Expense = {
  id: string;
  name: string;
  /** მთელი თეთრები, ყოველთვის ლარში */
  amount: number;
  /** მხოლოდ უცხო ვალუტით ჩაწერილს აქვს */
  foreign?: Foreign;
  category: CategoryId;
  /** YYYY-MM-DD */
  date: string;
  /** ms; დღის შიგნით დალაგებისთვის */
  createdAt: number;
  /** მხოლოდ ნაღდს აქვს: მისი რა ნაწილია უკვე ცალკე ჩაწერილი */
  named?: number;
};
/** ბანკომატიდან გატანილი ნაღდი, ლარში; back — ანგარიშზე შეტანილი. დღიურში მისი დაუსახელებელი ნაწილი ჩანს, იხ. cash.ts */
export type Cash = Pick<Expense, 'id' | 'amount' | 'date'> & { createdAt?: number; back?: true };
/** ბანკის შეხსენება სესხზე: date დაფარვის დღეა. დღიურში არ ჩანს, სანამ თანხა არ ჩამოიჭრება */
export type Loan = Pick<Expense, 'id' | 'name' | 'amount' | 'foreign' | 'date'>;
export type Learned = Record<string, CategoryId>;
