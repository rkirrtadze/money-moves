import { useCallback, useMemo, useState } from 'react';
import * as db from '../db';
import { loansNow } from '../loans';
import { byNext, confirmed, recurringMonth, suggest, type Decision } from '../recurring';
import type { Expense, Loan } from '../types';

/** რეგულარული გადახდები: პასუხები ბაზაშია, დანარჩენი ყოველთვის დღიურიდან ითვლება. */
export function useRecurring(expenses: Expense[], loans: Loan[], today: string) {
  const [decided, setDecided] = useState<Decision[]>(db.loadDecisions);
  const decide = useCallback((d: Decision) => {
    db.saveDecision(d);
    setDecided((all) => [...all.filter((x) => x.key !== d.key), d]);
  }, []);
  const debts = useMemo(() => loansNow(expenses, loans, today), [expenses, loans, today]);
  // სესხის გადახდა სესხს ეკუთვნის: მეორედ, ჩვეულებრივ რეგულარულად აღარ ითვლება
  const rest = useMemo(() => (debts.paid.size ? expenses.filter((e) => !debts.paid.has(e.id)) : expenses), [expenses, debts]);
  const suggestions = useMemo(() => suggest(rest, decided, today), [rest, decided, today]);
  const list = useMemo(() => [...debts.list, ...confirmed(rest, decided, today)].sort(byNext), [debts, rest, decided, today]);
  const month = useMemo(() => recurringMonth(list, today), [list, today]);
  return useMemo(() => ({ decided, decide, suggestions, list, month }), [decided, decide, suggestions, list, month]);
}

export type RecurringState = ReturnType<typeof useRecurring>;
