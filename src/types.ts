import type { CategoryId } from './parser/categories';

export type Currency = 'USD' | 'EUR';
/** ეროვნული ბანკის კურსები დღეების მიხედვით: რამდენი ლარია ერთი ერთეული */
export type Rates = Record<string, Record<Currency, number>>;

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
  /** მხოლოდ დოლარითა და ევროთი ჩაწერილს აქვს */
  foreign?: Foreign;
  category: CategoryId;
  /** YYYY-MM-DD */
  date: string;
  /** ms; დღის შიგნით დალაგებისთვის */
  createdAt: number;
};
export type Learned = Record<string, CategoryId>;
