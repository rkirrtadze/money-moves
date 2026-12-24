import type { CategoryId } from './parser/categories';

export type Expense = {
  id: string;
  name: string;
  /** მთელი თეთრები */
  amount: number;
  category: CategoryId;
  /** YYYY-MM-DD */
  date: string;
  /** ms; დღის შიგნით დალაგებისთვის */
  createdAt: number;
};
export type Learned = Record<string, CategoryId>;
