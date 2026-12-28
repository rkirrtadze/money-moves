import * as Haptics from 'expo-haptics';
import { useRef } from 'react';
import { Keyboard, Platform } from 'react-native';
import { dropRepeats, readArrived } from '../arrived';
import { toISO } from '../dates';
import * as db from '../db';
import { askCategory } from '../gemini';
import { isSmsId, newId } from '../id';
import type { Arrived } from '../inbox';
import { addedLine, smsLines } from '../messages';
import { money, toLari } from '../money';
import { readForm, type FormChoice } from '../parser/form';
import { NO_NAME, parse, type Parsed } from '../parser/parse';
import { isNameless, looksLikeBankSms, parseSms, type SmsResult } from '../parser/sms';
import { isIncome } from '../summary';
import type { Currency, Expense } from '../types';
import type { ExpenseStore } from './useExpenses';
import type { RatesState } from './useRates';
import type { ToastControls } from './useToast';

type Options = {
  store: ExpenseStore;
  rates: RatesState;
  toast: ToastControls;
  apiKey: string | null;
  /** ახალი ჩანაწერის თვე ეკრანზე უნდა გამოჩნდეს */
  onMonth: (month: string) => void;
  onEdit: (e: Expense) => void;
  /** ხმით ან „+“-ით ახალი ჩანაწერები: ბაზაში უკვე არის, ეკრანზე კი მოძრაობით უნდა გამოჩნდეს */
  onAdded: (list: Expense[]) => void;
};

/** ჩაწერა ხმით, „+“ ფანჯრიდან ან SMS-იდან, გასწორება და წაშლა. */
export function useEntries({ store, rates, toast, apiKey, onMonth, onEdit, onAdded }: Options) {
  /** ვალუტაში ნათქვამი თანხა ლარად */
  const priced = (p: { amount: number; currency?: Currency; date: string }): Pick<Expense, 'amount' | 'foreign'> => {
    if (!p.currency) return { amount: p.amount };
    const { rate, pending } = rates.now(p.currency, p.date);
    return { amount: toLari(p.amount, rate), foreign: { currency: p.currency, amount: p.amount, rate, ...(pending && { pending }) } };
  };
  const settle = () => {
    rates.settle().then((fixed) => { for (const [before, after] of fixed) toast.replaceLine(addedLine(before), addedLine(after)); });
  };

  /** უცნობ სიტყვას კატეგორიას Gemini ურჩევს. თუ ვერ შეძლო, ჩანაწერი „სხვაში“ რჩება. */
  const askAI = async (e: Expense) => {
    if (!apiKey) return;
    const category = await askCategory(apiKey, e.name).catch(() => null);
    if (!category || category === 'other') return;
    // ამასობაში ჩანაწერი შეიძლება წაიშალა ან ხელით გასწორდა
    const now = store.current().find((x) => x.id === e.id);
    if (!now || now.category !== 'other' || now.name !== e.name) return;
    store.upsert([{ ...now, category }]);
    store.learn(e.name, category);
    toast.replaceLine(addedLine(now), addedLine({ ...now, category }));
  };

  const knownIds = () => new Set([...store.current().map((e) => e.id), ...db.loadIgnored()]);

  const recordSms = (fresh: SmsResult['items']): Expense[] => {
    const created = Date.now();
    const list = fresh.map((p, i): Expense => ({
      id: p.id, name: p.name, ...priced(p), category: p.category ?? 'other', date: p.date, createdAt: created + i,
    }));
    if (list.length) store.upsert(list);
    return list;
  };

  const reportSms = (list: Expense[], fresh: SmsResult['items'], lines: string[]) => {
    toast.show(lines, list.length ? [{ label: 'გაუქმება', run: () => store.remove(list) }] : undefined);
    settle();
    // Gemini-ს მხოლოდ მაღაზიის სახელი ეგზავნება, SMS-ის ტექსტი — არასდროს
    fresh.forEach((p, i) => { if (p.category === null) askAI(list[i]); });
  };

  /** ჩასმული SMS-ები */
  const addSms = (text: string): Expense[] => {
    const { items, skipped } = parseSms(text, toISO(new Date()), store.learned, db.loadOwnName());
    const known = knownIds();
    const fresh = items.filter((p) => !known.has(p.id));
    const list = recordSms(fresh);
    if (list.length) onMonth(list.reduce((d, e) => (e.date > d ? e.date : d), '').slice(0, 7));
    Keyboard.dismiss();
    reportSms(list, fresh, smsLines(list, items.length - fresh.length, skipped));
    return list;
  };

  /** თავად მოსული SMS-ები: რასაც მომხმარებელი ახლა აკეთებს, იმას არ ვაწყვეტინებთ */
  const seen = useRef(new Map<string, number>());
  const addArrived = (all: Arrived[]) => {
    const arrived = dropRepeats(all, seen.current);
    const { items, skipped, strange } = readArrived(arrived, knownIds(), store.learned, db.loadOwnName());
    const list = recordSms(items);
    const lines = smsLines(list, 0, skipped, strange);
    if (lines.length) reportSms(list, items, lines);
  };

  const record = (items: Parsed[], leftover: string[] = []): Expense[] => {
    const created = Date.now();
    const list = items.map((p, i): Expense => ({
      id: newId(), name: p.name, ...priced(p), category: p.category ?? 'other', date: p.date, createdAt: created + i,
    }));
    store.upsert(list);
    onAdded(list);
    onMonth(list[list.length - 1].date.slice(0, 7));
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    Keyboard.dismiss();

    const lines = smsLines(list, 0, []);
    if (leftover.length) lines.push(`თანხის გარეშე დარჩა: ${leftover.join(', ')}`);
    const unknown = items.findIndex((p) => p.category === null);
    const choose = () => {
      const e = store.current().find((x) => x.id === list[unknown].id);
      if (e) onEdit(e);
    };
    toast.show(lines, [
      ...(unknown >= 0 ? [{ label: 'კატეგორიის არჩევა', run: choose }] : []),
      { label: 'გაუქმება', run: () => store.remove(list) },
    ]);
    settle();
    items.forEach((p, i) => { if (p.category === null && p.name !== NO_NAME) askAI(list[i]); });
    return list;
  };

  /** ნათქვამი ან ჩასმული ტექსტი. null, თუ თანხა ვერ ვიპოვეთ */
  const add = (text: string): Expense[] | null => {
    if (looksLikeBankSms(text)) return addSms(text);
    const { items, leftover } = parse(text, toISO(new Date()), store.learned);
    return items.length ? record(items, leftover) : null;
  };

  /** „+“ ფანჯრიდან: ტიპი, და თუ მომხმარებელმა თავად აირჩია, კატეგორიაც და თარიღიც უკვე ცნობილია */
  const addForm = (name: string, amount: number | null, choice: FormChoice): Expense[] => {
    const items = readForm(name, amount, choice, toISO(new Date()), store.learned);
    if (!items.length) return [];
    if (choice.category && !choice.income) for (const p of items) if (p.name !== NO_NAME) store.learn(p.name, choice.category);
    return record(items);
  };

  const save = (before: Expense, after: Expense) => {
    store.upsert([after]);
    settle();
    // ტიპის შეცვლა ამ ერთ ჩანაწერს ეხება: იმავე სახელზე ფული ორივე მიმართულებით შეიძლება მოძრაობდეს
    const sameKind = isIncome(after) === isIncome(before);
    if (sameKind && after.category !== before.category && !isNameless(after.name)) store.learn(after.name, after.category);
    onMonth(after.date.slice(0, 7));
  };

  const del = (e: Expense) => {
    const sms = isSmsId(e.id);
    store.remove([e]);
    if (sms) db.setIgnored(e.id, true);
    const back = () => {
      store.upsert([e]);
      if (sms) db.setIgnored(e.id, false);
    };
    toast.show([`წაიშალა: ${e.name} ${money(e.amount)}`], [{ label: 'დაბრუნება', run: back }]);
  };

  return { add, addForm, addSms, addArrived, save, del };
}
