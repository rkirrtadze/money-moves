import { useCallback, useMemo, useRef, useState } from 'react';
import * as db from '../db';
import { nameKey } from '../parser/categories';
import type { Expense, Learned } from '../types';

/** ჩანაწერები და ნასწავლი კატეგორიები: ჯერ ბაზაში იწერება, მერე ეკრანზე ჩანს. */
export function useExpenses() {
  const [expenses, setExpenses] = useState<Expense[]>(db.loadExpenses);
  const [learned, setLearned] = useState<Learned>(db.loadLearned);
  // ასინქრონულ პასუხს (Gemini, ბუფერი) ყოველთვის უახლესი სია სჭირდება და არა ის, რაც გაშვებისას იყო
  const latest = useRef(expenses);

  const commit = useCallback((next: Expense[]) => {
    latest.current = next;
    setExpenses(next);
  }, []);

  const upsert = useCallback((list: Expense[], files?: string[]) => {
    db.saveExpenses(list, files);
    const ids = new Set(list.map((e) => e.id));
    commit([...latest.current.filter((e) => !ids.has(e.id)), ...list]);
  }, [commit]);

  const remove = useCallback((list: Expense[]) => {
    const ids = new Set(list.map((e) => e.id));
    db.deleteExpenses([...ids]);
    commit(latest.current.filter((e) => !ids.has(e.id)));
  }, [commit]);

  const learn = useCallback((name: string, category: Expense['category']) => {
    const key = nameKey(name);
    db.saveLearned(key, category);
    setLearned((l) => ({ ...l, [key]: category }));
  }, []);

  /** სახელს რაც ახსოვდა, ის უბრუნდება; undefined — არაფერი ახსოვდა */
  const relearn = useCallback((name: string, category: Expense['category'] | undefined) => {
    if (category) return learn(name, category);
    const key = nameKey(name);
    db.forgetLearned(key);
    setLearned((l) => Object.fromEntries(Object.entries(l).filter(([name]) => name !== key)));
  }, [learn]);

  const current = useCallback(() => latest.current, []);

  return useMemo(
    () => ({ expenses, learned, current, upsert, remove, learn, relearn }),
    [expenses, learned, current, upsert, remove, learn, relearn],
  );
}

export type ExpenseStore = ReturnType<typeof useExpenses>;
