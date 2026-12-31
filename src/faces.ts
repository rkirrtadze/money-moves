import { categoryLabel, isIncomeCategory, type CategoryId } from './parser/categories.ts';
import type { Expense } from './types.ts';

/** რა სურათით ჩანს ჩანაწერი: კატეგორია, ხელფასი კი ცალკე, თუმცა ბაზაში ისიც ჩვეულებრივი შემოსავალია. */
export type Face = CategoryId | 'salary';

export const faceOf = ({ category, name }: Pick<Expense, 'category' | 'name'>): Face =>
  isIncomeCategory(category) && /ხელფას|პენსი/.test(name) ? 'salary' : category;

export const isIncomeFace = (face: Face): boolean => face === 'salary' || isIncomeCategory(face);

export const faceLabel = (face: Face): string => (face === 'salary' ? 'ხელფასი' : categoryLabel(face));
