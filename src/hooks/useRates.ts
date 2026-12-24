import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { toISO } from '../dates';
import * as db from '../db';
import { toLari } from '../money';
import { fetchRates, pickRate } from '../rates';
import type { Currency, Expense, Rates } from '../types';
import type { ExpenseStore } from './useExpenses';

/** ვალუტის კურსები: ერთხელ წამოღებული ტელეფონზე რჩება, უინტერნეტოდ ჩაწერილი კი კავშირის აღდგენისას სწორდება. */
export function useRates({ current, upsert }: ExpenseStore) {
  const [rates, setRates] = useState<Rates>(db.loadRates);
  const latest = useRef(rates);
  const loading = useRef(new Map<string, Promise<boolean>>());

  const load = useCallback((date: string): Promise<boolean> => {
    if (latest.current[date]) return Promise.resolve(true);
    const running = loading.current.get(date);
    if (running) return running;
    const job = fetchRates(date)
      .then((day) => {
        db.saveRates(date, day);
        latest.current = { ...latest.current, [date]: day };
        setRates(latest.current);
        return true;
      })
      .catch(() => false)
      .finally(() => loading.current.delete(date));
    loading.current.set(date, job);
    return job;
  }, []);

  /** დროებითი კურსით ჩაწერილების გასწორება. აბრუნებს წყვილებს: რა ეწერა და რა წერია. */
  const settle = useCallback(async (): Promise<[Expense, Expense][]> => {
    const waiting = () => current().filter((e) => e.foreign?.pending);
    for (const date of new Set(waiting().map((e) => e.date))) if (!(await load(date))) break;
    const fixed = waiting().flatMap((e): [Expense, Expense][] => {
      const { currency, amount } = e.foreign!;
      const { rate, pending } = pickRate(latest.current, currency, e.date);
      return pending ? [] : [[e, { ...e, amount: toLari(amount, rate), foreign: { currency, amount, rate } }]];
    });
    if (fixed.length) upsert(fixed.map(([, after]) => after));
    return fixed;
  }, [current, upsert, load]);

  useEffect(() => {
    const refresh = () => load(toISO(new Date())).then(settle);
    refresh();
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') refresh(); });
    return () => sub.remove();
  }, [load, settle]);

  const of = useCallback((currency: Currency, date: string) => pickRate(rates, currency, date), [rates]);
  /** ჩაწერისას: ეკრანის განახლებას არ ელოდება */
  const now = useCallback((currency: Currency, date: string) => pickRate(latest.current, currency, date), []);

  return useMemo(() => ({ of, now, load, settle }), [of, now, load, settle]);
}

export type RatesState = ReturnType<typeof useRates>;
