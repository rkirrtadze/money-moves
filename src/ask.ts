import { askCategory, GeminiError } from './gemini.ts';
import { nameKey, type CategoryId } from './parser/categories.ts';
import type { Expense } from './types.ts';

/** Gemini-ს ერთდროულად ერთი კითხვა მიდის, და იმავე სახელზე მეორედ აღარ: უფასო ლიმიტი მალე იწურება. */
export function askNames() {
  const answers = new Map<string, CategoryId>();
  let queue = Promise.resolve();

  const run = async (key: string, list: Expense[], onAnswer: (same: Expense[], category: CategoryId) => void) => {
    const names = new Map<string, Expense[]>();
    for (const e of list) names.set(nameKey(e.name), [...(names.get(nameKey(e.name)) ?? []), e]);
    for (const [name, same] of names) {
      try {
        const category = answers.get(name) ?? await askCategory(key, same[0].name);
        answers.set(name, category);
        if (category !== 'other') onAnswer(same, category);
      } catch (e) {
        // ლიმიტი, ინტერნეტი ან გასაღები დანარჩენ სახელებზეც იმავეს იტყვის
        if (e instanceof GeminiError && e.code !== 'failed') return;
      }
    }
  };
  return (key: string, list: Expense[], onAnswer: (same: Expense[], category: CategoryId) => void): Promise<void> =>
    (queue = queue.then(() => run(key, list, onAnswer)));
}
