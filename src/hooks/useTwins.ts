import { useMemo, useState } from 'react';
import * as db from '../db';
import { money } from '../money';
import { findTwins, mergeTwins, type Twins } from '../twins';
import type { ExpenseStore } from './useExpenses';
import type { ToastControls } from './useToast';

/** ხმითაც ჩაწერილი და SMS-ითაც მოსული: აპი ერთხელ კითხულობს, ერთი ყიდვაა თუ ორი. */
export function useTwins(store: ExpenseStore, toast: ToastControls, today: string) {
  const [apart, setApart] = useState(db.loadApart);
  const { expenses } = store;
  const list = useMemo(() => findTwins(expenses, apart, today), [expenses, apart, today]);
  const keep = ({ said }: Twins) => {
    const next = [...apart, said.id];
    db.saveApart(next);
    setApart(next);
  };
  const merge = (pair: Twins) => {
    const one = mergeTwins(pair);
    store.upsert([one]);
    store.remove([pair.said]);
    toast.show([`ერთი დარჩა: ${one.name} ${money(one.amount)}`], [{ label: 'გაუქმება', run: () => store.upsert([pair.said, pair.sms]) }]);
  };
  return { list, keep, merge };
}
