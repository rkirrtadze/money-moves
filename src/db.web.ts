import type { Decision } from './recurring';
import type { Expense, Learned, Rates } from './types';

// ბრაუზერის ვერსია მხოლოდ სწრაფი ნახვისთვისაა: მონაცემები localStorage-შია და ტელეფონს არ უკავშირდება.
const read = <T,>(key: string, empty: T): T => {
  const raw = localStorage.getItem(key);
  return raw ? (JSON.parse(raw) as T) : empty;
};
const write = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));

export const loadExpenses = (): Expense[] => read<Expense[]>('expenses', []);

export function saveExpenses(list: Expense[]): void {
  const byId = new Map(loadExpenses().map((e) => [e.id, e]));
  for (const e of list) byId.set(e.id, e);
  write('expenses', [...byId.values()]);
}

export function deleteExpenses(ids: string[]): void {
  write('expenses', loadExpenses().filter((e) => !ids.includes(e.id)));
}

export const loadLearned = (): Learned => read<Learned>('learned', {});

export const saveLearned = (name: string, category: Learned[string]): void =>
  write('learned', { ...loadLearned(), [name]: category });

export const loadIgnored = (): string[] => read<string[]>('ignored', []);

export const setIgnored = (id: string, on: boolean): void =>
  write('ignored', [...loadIgnored().filter((i) => i !== id), ...(on ? [id] : [])]);

export const loadOwnName = (): string => read('ownName', '');
export const saveOwnName = (name: string): void => write('ownName', name);

export const loadLastSms = (): number | null => read<number | null>('lastSms', null);
export const saveLastSms = (at: number): void => write('lastSms', at);

export const loadRates = (): Rates => read<Rates>('dayRates', {});
export const saveRates = (date: string, day: Rates[string]): void => write('dayRates', { ...loadRates(), [date]: day });

export const loadDecisions = (): Decision[] => read<Decision[]>('recurring', []);
export const saveDecision = (d: Decision): void => write('recurring', [...loadDecisions().filter((x) => x.key !== d.key), d]);
