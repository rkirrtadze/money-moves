import { categoryLabel, type CategoryId } from './parser/categories.ts';
import type { Expense } from './types.ts';

/** რა სურათით ჩანს ჩანაწერი: კატეგორია, ხელფასი კი ცალკე, თუმცა ბაზაში ისიც ჩვეულებრივი შემოსავალია. */
export type Face = CategoryId | 'salary';

export const faceOf = ({ category, name }: Pick<Expense, 'category' | 'name'>): Face =>
  category === 'income' && /ხელფას|პენსი/.test(name) ? 'salary' : category;

export const categoryOf = (face: Face): CategoryId => (face === 'salary' ? 'income' : face);

export const faceLabel = (face: Face): string => (face === 'salary' ? 'ხელფასი' : categoryLabel(face));
