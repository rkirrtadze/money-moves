import * as Clipboard from 'expo-clipboard';
import { Platform, Share } from 'react-native';
import { looksLikeBackup, makeBackup, readBackup } from '../backup';
import { newId } from '../id';
import { toCSV } from '../summary';
import type { Expense } from '../types';
import type { ExpenseStore } from './useExpenses';
import type { ToastControls } from './useToast';

type Options = {
  store: ExpenseStore;
  toast: ToastControls;
  /** true, თუ რამე ჩაიწერა */
  add: (text: string) => boolean;
};

const read = () => Clipboard.getStringAsync().catch(() => '');

/** ყველაფერი, რაც აპსა და ბუფერს შორის მოძრაობს: SMS-ების ჩასმა, CSV, სარეზერვო ასლი. */
export function useClipboard({ store, toast, add }: Options) {
  const restore = (text: string) => {
    const { added, same, broken } = readBackup(text, store.current(), newId);
    if (added.length) store.upsert(added);
    toast.show(
      [
        added.length ? `აღდგა ${added.length} ჩანაწერი` : 'ახალი ჩანაწერი არ არის',
        ...(same ? [`უკვე იყო: ${same}`] : []),
        ...(broken ? [`ვერ წავიკითხე: ${broken}`] : []),
      ],
      added.length ? [{ label: 'გაუქმება', run: () => store.remove(added) }] : undefined,
    );
  };

  return {
    /** ცარიელი პასუხი ნიშნავს, რომ ჩაისვა; სხვა შემთხვევაში აბრუნებს, რა უთხრას მომხმარებელს */
    paste: async (): Promise<string> => {
      const text = (await read()).trim();
      if (looksLikeBackup(text)) restore(text);
      else if (!text) return 'ჩასასმელი ტექსტი არ არის. ჯერ SMS დააკოპირე.';
      else if (!add(text)) return 'დაკოპირებულ ტექსტში თანხა ვერ ვიპოვე.';
      return '';
    },
    copyMonth: async (list: Expense[]) => {
      const ok = await Clipboard.setStringAsync(toCSV(list)).catch(() => false);
      toast.show([ok ? `CSV დაკოპირდა, ${list.length} ჩანაწერი.` : 'CSV ვერ დაკოპირდა. კიდევ სცადე.']);
    },
    backup: async () => {
      const all = store.current();
      const csv = makeBackup(all);
      try {
        if (Platform.OS === 'web') {
          if (!(await Clipboard.setStringAsync(csv))) throw new Error('clipboard');
          toast.show([`ასლი დაკოპირდა, ${all.length} ჩანაწერი. ჩასვი და შეინახე საიმედო ადგილას.`]);
        } else await Share.share({ message: csv });
      } catch {
        toast.show(['ასლის შენახვა ვერ მოხერხდა. კიდევ სცადე.']);
      }
    },
    restore: async () => {
      const text = await read();
      if (looksLikeBackup(text)) restore(text);
      else toast.show(['დაკოპირებული ტექსტი ასლი არ არის. დააკოპირე მთლიანად, პირველი ხაზის ჩათვლით.']);
    },
  };
}
