import { useCallback, useMemo, useRef, useState } from 'react';
import * as db from '../db';
import { nameKey } from '../parser/categories';
import type { Cash, Expense, Learned, Loan } from '../types';

/** ჩანაწერები და ნასწავლი კატეგორიები: ჯერ ბაზაში იწერება, მერე ეკრანზე ჩანს. */
export function useExpenses() {
  const [expenses, setExpenses] = useState<Expense[]>(db.loadExpenses);
  const [learned, setLearned] = useState<Learned>(db.loadLearned);
  const [cash, setCash] = useState<Cash[]>(db.loadCash);
  const [loans, setLoans] = useState<Loan[]>(db.loadLoans);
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

  /** ბანკომატიდან გატანილი ან უკან შეტანილი. ძველიც რჩება, თორემ გასული თვის ხარჯი შეიცვლებოდა */
  const addCash = useCallback((list: Cash[]) => {
    if (!list.length) return;
    const ids = new Set(list.map((c) => c.id));
    const next = [...db.loadCash().filter((c) => !ids.has(c.id)), ...list];
    db.saveCash(next);
    setCash(next);
  }, []);

  const dropCash = useCallback((ids: string[]) => {
    const next = db.loadCash().filter((c) => !ids.includes(c.id));
    db.saveCash(next);
    setCash(next);
  }, []);

  /** ბანკის შეხსენებები სესხზე; ერთი და იგივე SMS მეორედ არ ემატება */
  const addLoans = useCallback((list: Loan[]) => {
    if (!list.length) return;
    const ids = new Set(list.map((l) => l.id));
    const next = [...db.loadLoans().filter((l) => !ids.has(l.id)), ...list];
    db.saveLoans(next);
    setLoans(next);
  }, []);
  const dropLoans = useCallback((ids: string[]) => {
    const next = db.loadLoans().filter((l) => !ids.includes(l.id));
    db.saveLoans(next);
    setLoans(next);
  }, []);

  const current = useCallback(() => latest.current, []);

  return useMemo(
    () => ({ expenses, learned, cash, loans, addCash, dropCash, addLoans, dropLoans, current, upsert, remove, learn, relearn }),
    [expenses, learned, cash, loans, addCash, dropCash, addLoans, dropLoans, current, upsert, remove, learn, relearn],
  );
}

export type ExpenseStore = ReturnType<typeof useExpenses>;
