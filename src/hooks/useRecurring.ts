import { useCallback, useMemo, useState } from 'react';
import * as db from '../db';
import { confirmed, recurringMonth, suggest, type Decision } from '../recurring';
import type { Expense } from '../types';

/** რეგულარული გადახდები: პასუხები ბაზაშია, დანარჩენი ყოველთვის დღიურიდან ითვლება. */
export function useRecurring(expenses: Expense[], today: string) {
  const [decided, setDecided] = useState<Decision[]>(db.loadDecisions);
  const decide = useCallback((d: Decision) => {
    db.saveDecision(d);
    setDecided((all) => [...all.filter((x) => x.key !== d.key), d]);
  }, []);
  const suggestions = useMemo(() => suggest(expenses, decided, today), [expenses, decided, today]);
  const list = useMemo(() => confirmed(expenses, decided, today), [expenses, decided, today]);
  const month = useMemo(() => recurringMonth(list, today), [list, today]);
  return useMemo(() => ({ decided, decide, suggestions, list, month }), [decided, decide, suggestions, list, month]);
}

export type RecurringState = ReturnType<typeof useRecurring>;
