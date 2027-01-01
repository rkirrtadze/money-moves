import { useRef } from 'react';
import { Keyboard } from 'react-native';
import { readArrived, readOld } from '../arrived';
import { notesOf } from '../cash';
import { addDays, toISO } from '../dates';
import * as db from '../db';
import { askNames } from '../ask';
import { buzzDone, buzzTap } from '../haptics';
import { isSmsId, newId } from '../id';
import type { Arrived } from '../inbox';
import { addedLine, cashBackLine, cashLines, fromCashLine, loanLine, moreLike, oldLines, ownLine, ownRemoved, refundLine, smsLines } from '../messages';
import { money, toLari } from '../money';
import { nameless, pairOwn, type OwnNames } from '../own';
import { ownTransfers } from '../ownName';
import { categoryLabel, nameKey } from '../parser/categories';
import { readForm, type FormChoice } from '../parser/form';
import { NO_NAME, parse, type Parsed } from '../parser/parse';
import { isNameless, looksLikeBankSms, parseSms, type SmsResult } from '../parser/sms';
import { refunded } from '../refund';
import { isIncome } from '../summary';
import { findTwins } from '../twins';
import type { Cash, Currency, Expense, Loan } from '../types';
import type { ExpenseStore } from './useExpenses';
import type { RatesState } from './useRates';
import type { ToastControls } from './useToast';

/** ამდენ დღეს გვახსოვს SMS, რომელშიც მფლობელის სახელი ეწერა */
const KEEP_OWN = 92;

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

  const asker = useRef(askNames());
  /** უცნობ სახელებს კატეგორიას Gemini ურჩევს. რაზეც ვერ უპასუხა, „სხვაში“ რჩება. */
  const askAI = (list: Expense[]) => {
    if (!apiKey) return;
    asker.current(apiKey, list, (same, category) => {
      // ამასობაში ჩანაწერი შეიძლება წაიშალა ან ხელით გასწორდა
      const now = store.current().filter((e) => e.category === 'other' && same.some((x) => x.id === e.id && x.name === e.name));
      if (!now.length) return;
      store.upsert(now.map((e) => ({ ...e, category })));
      store.learn(now[0].name, category);
      for (const e of now) toast.replaceLine(addedLine(e), addedLine({ ...e, category }));
    });
  };

  const knownIds = () => new Set([...store.current().map((e) => e.id), ...db.loadIgnored(), ...db.loadOwnMoves().map((m) => m.id), ...db.loadCash().map((c) => c.id)]);
  const ownNames = () => Object.values(db.loadOwnNames());

  const entriesOf = (items: SmsResult['items']): Expense[] => {
    const created = Date.now();
    return items.map((p, i) => ({ id: p.id, name: p.name, ...priced(p), category: p.category ?? 'other', date: p.date, createdAt: created + i }));
  };
  const recordSms = (fresh: SmsResult['items'], files?: string[]): Expense[] => {
    const list = entriesOf(fresh);
    if (list.length || files?.length) store.upsert(list, files);
    return list;
  };

  /** შენს ანგარიშებს შორის გადატანილი ფული არც ხარჯია და არც შემოსავალი: მეორე ბანკის SMS ახლა მოვიდა თუ უკვე ჩაწერილი იყო */
  const sortOwn = (items: SmsResult['items'], skipped: SmsResult['skipped']) => {
    const saved = db.loadOwnMoves();
    const known = new Set(saved.map((m) => m.id));
    const moves = [...saved, ...skipped.flatMap(({ own }) => (own && !known.has(own.id) ? [own] : []))];
    const old = store.current().filter((e) => isSmsId(e.id));
    const { hits, used } = pairOwn(moves, [...items.flatMap((p) => nameless(p, true)), ...old.flatMap((e) => nameless(e, false))]);
    const mine = new Set(hits);
    const done = new Set(used);
    const since = addDays(toISO(new Date()), -KEEP_OWN);
    if (moves.length) db.saveOwnMoves(moves.filter((m) => m.date >= since).map((m) => (done.has(m.id) ? { ...m, used: true } : m)));

    const wrong = old.filter((e) => mine.has(e.id));
    const dropped = items.filter((p) => mine.has(p.id));
    if (wrong.length) store.remove(wrong);
    for (const id of hits) db.setIgnored(id, true);
    const back = () => {
      store.upsert([...wrong, ...entriesOf(dropped)]);
      for (const id of hits) db.setIgnored(id, false);
    };
    const all = [...skipped, ...dropped.map((): SmsResult['skipped'][number] => ({ reason: 'own', text: '' }))];
    // ამოღებულ ჩანაწერზე თავისი ხაზი ჩანს: იმავე გადარიცხვას მეორედ აღარ ვახსენებთ
    let told = wrong.length;
    return {
      fresh: items.filter((p) => !mine.has(p.id)),
      skipped: all.filter((s) => s.reason !== 'own' || told-- <= 0),
      lines: wrong.map(ownLine),
      undo: wrong.length ? [back] : [],
    };
  };

  /** ბანკომატიდან გატანილი ხარჯია, ანგარიშზე შეტანილი კი მას აკლდება. idle — შეტანილი, რომელსაც გატანა არ ჰქონდა */
  const sortCash = (all: SmsResult['skipped']) => {
    const known = new Set([...db.loadIgnored(), ...db.loadCash().map((c) => c.id)]);
    const fresh = all.flatMap((s) => (s.cash && !known.has(s.cash.id) ? [{ s, cash: s.cash }] : []));
    const now = Date.now();
    const list = fresh.map(({ cash: c }, i): Cash => ({ id: c.id, date: c.date, amount: priced(c).amount, createdAt: now + i, ...(c.back && { back: true }) }));
    const returned = () => notesOf(db.loadCash(), store.current()).reduce((n, x) => n + x.back, 0);
    const before = returned();
    store.addCash(list);
    const back = returned() - before;
    const taken = list.filter((c) => !c.back);
    return {
      taken: taken.length,
      seen: all.filter((s) => s.cash).length - fresh.length,
      idle: back > 0 ? [] : fresh.filter(({ cash }) => cash.back).map(({ s }) => s),
      lines: [...cashLines(taken), ...(back > 0 ? [cashBackLine(back)] : [])],
      undo: taken.length || back > 0 ? [() => store.dropCash(list.map((c) => c.id))] : [],
    };
  };

  /** დაბრუნებული თანხა თავის ყიდვას აკლდება. რასაც ყიდვა ვერ ვუპოვეთ, skipped-ში რჩება. */
  const takeBack = (all: SmsResult['skipped']) => {
    const cash = sortCash(all);
    const known = new Set(db.loadIgnored());
    const out = { ...cash, skipped: [...cash.idle] };
    for (const s of all) {
      if (s.cash) continue;
      const { refund } = s;
      if (refund && known.has(refund.id)) { out.seen++; continue; }
      const hit = refund && refunded(store.current(), refund);
      if (!hit) { out.skipped.push(s); continue; }
      const { before, after } = hit;
      const hidden = [refund.id, ...(!after && isSmsId(before.id) ? [before.id] : [])];
      if (after) store.upsert([after]);
      else store.remove([before]);
      for (const id of hidden) db.setIgnored(id, true);
      out.lines.push(refundLine(refund, before, after));
      out.undo.unshift(() => {
        store.upsert([before]);
        for (const id of hidden) db.setIgnored(id, false);
      });
    }
    return out;
  };

  /** სესხის შეხსენება ხარჯი ჯერ არ არის: რეგულარულ გადახდებში ჩანს. seen — უკვე ვიცოდით */
  const remember = (notices: SmsResult['loans']) => {
    const known = new Set(db.loadLoans().map((l) => l.id));
    const list = notices.filter((l) => !known.has(l.id)).map((l): Loan => ({ id: l.id, name: l.name, date: l.date, ...priced(l) }));
    store.addLoans(list);
    return { seen: notices.length - list.length, lines: list.map(loanLine), undo: list.length ? [() => store.dropLoans(list.map((l) => l.id))] : [] };
  };

  const reportSms = (list: Expense[], fresh: SmsResult['items'], lines: string[], undo: (() => void)[]) => {
    const back = () => { undo.forEach((run) => run()); store.remove(list); };
    toast.show(lines, list.length || undo.length ? [{ label: 'გაუქმება', run: back }] : undefined);
    settle();
    // Gemini-ს მხოლოდ მაღაზიის სახელი ეგზავნება, SMS-ის ტექსტი — არასდროს
    askAI(list.filter((_, i) => fresh[i].category === null));
  };

  /** ჩასმული SMS-ები */
  const addSms = (text: string): Expense[] => {
    const { items, loans, skipped } = parseSms(text, toISO(new Date()), store.learned, ownNames());
    const debts = remember(loans);
    const known = knownIds();
    const unseen = items.filter((p) => !known.has(p.id));
    const own = sortOwn(unseen, skipped);
    const { fresh } = own;
    const list = recordSms(fresh);
    if (list.length) onMonth(list.reduce((d, e) => (e.date > d ? e.date : d), '').slice(0, 7));
    Keyboard.dismiss();
    const back = takeBack(own.skipped);
    reportSms(
      list, fresh,
      [...smsLines(list, items.length - unseen.length + back.seen + debts.seen, back.skipped), ...own.lines, ...debts.lines, ...back.lines],
      [...own.undo, ...back.undo, ...debts.undo],
    );
    return list;
  };

  /** თავად მოსული SMS-ები: რასაც მომხმარებელი ახლა აკეთებს, იმას არ ვაწყვეტინებთ */
  const addArrived = (arrived: Arrived[], files?: string[]) => {
    const { items, loans, skipped, strange } = readArrived(arrived, knownIds(), store.learned, ownNames());
    const debts = remember(loans);
    const own = sortOwn(items, skipped);
    const list = recordSms(own.fresh, files);
    const back = takeBack(own.skipped);
    const lines = [...smsLines(list, 0, back.skipped, strange), ...own.lines, ...debts.lines, ...back.lines];
    if (lines.length) reportSms(list, own.fresh, lines, [...own.undo, ...back.undo, ...debts.undo]);
  };

  /** ხელით ჩატვირთული ძველი SMS-ები: ემატება მხოლოდ ის, რაც დღიურს აკლდა */
  const addOld = (old: Arrived[], files?: string[]): number => {
    const { items, loans, skipped, seen } = readOld(old, knownIds(), store.learned, ownNames());
    const debts = remember(loans);
    const own = sortOwn(items, skipped);
    const list = recordSms(own.fresh, files);
    const back = takeBack(own.skipped);
    const more = [...own.lines, ...debts.lines, ...back.lines];
    reportSms(list, own.fresh, [...oldLines(list, seen, back.skipped, more.length), ...more], [...own.undo, ...back.undo, ...debts.undo]);
    return list.length + back.taken;
  };

  /** მფლობელის სახელი. უკვე ჩაწერილი გადარიცხვებიც სწორდება: შენს ანგარიშებს შორის გადატანილი დღიურიდან ამოდის, მეორე მხარიანად. */
  const setOwner = (names: OwnNames) => {
    db.saveOwnNames(names);
    const moves = ownTransfers(store.current(), Object.values(names));
    if (!moves.length) return;
    const before = store.current();
    const ids = new Set(moves.map((m) => m.id));
    const mine = before.filter((e) => ids.has(e.id));
    store.remove(mine);
    const other = sortOwn([], moves.map((own) => ({ reason: 'own', text: '', own })));
    const gone = before.length - store.current().length;
    toast.show([ownRemoved(gone)], [{ label: 'გაუქმება', run: () => { other.undo.forEach((run) => run()); store.upsert(mine); } }]);
  };

  /** ახლა ჩაწერილიდან რამდენი მოაკლდა გატანილ ნაღდს */
  const fromCash = (list: Expense[]): number => {
    const ids = new Set(list.map((e) => e.id));
    const all = store.current();
    const twins = new Set(findTwins(all, db.loadApart(), toISO(new Date())).map((p) => p.said.id));
    const left = (entries: Expense[]) => notesOf(db.loadCash(), entries, twins).reduce((n, x) => n + x.left, 0);
    return left(all.filter((e) => !ids.has(e.id))) - left(all);
  };

  const record = (items: Parsed[], leftover: string[] = []): Expense[] => {
    const created = Date.now();
    const list = items.map((p, i): Expense => ({
      id: newId(), name: p.name, ...priced(p), category: p.category ?? 'other', date: p.date, createdAt: created + i,
    }));
    store.upsert(list);
    onAdded(list);
    onMonth(list[list.length - 1].date.slice(0, 7));
    buzzDone();
    Keyboard.dismiss();

    const lines = smsLines(list, 0, []);
    const from = fromCash(list);
    if (from > 0) lines.push(fromCashLine(from, list.reduce((n, e) => n + (isIncome(e) ? 0 : e.amount), 0)));
    if (leftover.length) lines.push(`თანხა აკლია და არ ჩავწერე: ${leftover.join(', ')}`);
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
    askAI(list.filter((_, i) => items[i].category === null && items[i].name !== NO_NAME));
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

  /** undo — ფანჯარა „შენახვის“ გარეშე დაიხურა: შეცვლილი ინახება, მაგრამ გაუქმებაც შეიძლება. undo იმას აბრუნებს, რაც აქ არ ინახება. */
  const save = (before: Expense, after: Expense, undo?: () => void) => {
    const known = store.learned[nameKey(after.name)];
    store.upsert([after]);
    settle();
    // ტიპის შეცვლა ამ ერთ ჩანაწერს ეხება: იმავე სახელზე ფული ორივე მიმართულებით შეიძლება მოძრაობდეს
    const sameKind = isIncome(after) === isIncome(before);
    const learning = sameKind && after.category !== before.category && !isNameless(after.name);
    if (learning) store.learn(after.name, after.category);
    onMonth(after.date.slice(0, 7));

    const others = learning ? store.current().filter((e) => e.id !== after.id && e.category === before.category && nameKey(e.name) === nameKey(after.name)) : [];
    const changeAll = () => {
      store.upsert(others.map((e) => ({ ...e, category: after.category })));
      toast.show([`კატეგორია კიდევ ${others.length} ჩანაწერს შეეცვალა: ${categoryLabel(after.category)}`], [{ label: 'გაუქმება', run: () => store.upsert(others) }]);
    };
    if (!undo && !others.length) return;
    toast.show(
      [...(undo ? [`შეინახა: ${after.name} ${money(after.amount)}`] : []), ...(others.length ? [moreLike(after, others.length)] : [])],
      [
        ...(undo ? [{ label: 'გაუქმება', run: () => { store.upsert([before]); if (learning) store.relearn(after.name, known); undo(); } }] : []),
        ...(others.length ? [{ label: others.length > 1 ? 'კი, ყველა' : 'კი, ისიც', run: changeAll }] : []),
      ],
    );
  };

  const del = (e: Expense) => {
    const sms = isSmsId(e.id);
    store.remove([e]);
    buzzTap();
    if (sms) db.setIgnored(e.id, true);
    const back = () => {
      store.upsert([e]);
      if (sms) db.setIgnored(e.id, false);
    };
    toast.show([`წაიშალა: ${e.name} ${money(e.amount)}`], [{ label: 'დაბრუნება', run: back }]);
  };

  /** გატანილი ხარჯიდან ამოდის: იმავე SMS-ის ხელახლა ჩატვირთვისას აღარ ბრუნდება */
  const delCash = (c: Cash) => {
    store.dropCash([c.id]);
    db.setIgnored(c.id, true);
    buzzTap();
    const back = () => { store.addCash([c]); db.setIgnored(c.id, false); };
    toast.show([`ხარჯიდან ამოვიღე: ნაღდი ${money(c.amount)}`], [{ label: 'დაბრუნება', run: back }]);
  };

  return { add, addForm, addSms, addArrived, addOld, setOwner, save, del, delCash };
}
