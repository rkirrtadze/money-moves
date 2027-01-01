import type { HistoryLoad } from './history';
import type { OwnMove, OwnNames } from './own';
import type { Decision } from './recurring';
import type { Cash, Expense, Learned, Loan, Rates } from './types';

// ბრაუზერის ვერსია მხოლოდ სწრაფი ნახვისთვისაა: მონაცემები localStorage-შია და ტელეფონს არ უკავშირდება.
const read = <T,>(key: string, empty: T): T => {
  const raw = localStorage.getItem(key);
  return raw ? (JSON.parse(raw) as T) : empty;
};
const write = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));

export const loadExpenses = (): Expense[] => read<Expense[]>('expenses', []);

export function saveExpenses(list: Expense[], _files: string[] = []): void {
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

export const forgetLearned = (name: string): void => {
  const { [name]: _, ...rest } = loadLearned();
  write('learned', rest);
};

export const loadIgnored = (): string[] => read<string[]>('ignored', []);

export const setIgnored = (id: string, on: boolean): void =>
  write('ignored', [...loadIgnored().filter((i) => i !== id), ...(on ? [id] : [])]);

export const loadSmsFiles = (): string[] => [];

export const loadApart = (): string[] => read<string[]>('apart', []);
export const saveApart = (ids: string[]): void => write('apart', ids);

export const loadOwnNames = (): OwnNames => read<OwnNames>('ownNames', { ka: '', latin: '' });
export const saveOwnNames = (names: OwnNames): void => write('ownNames', names);

export const loadOwnMoves = (): OwnMove[] => read<OwnMove[]>('ownMoves', []);
export const saveOwnMoves = (list: OwnMove[]): void => write('ownMoves', list);

export const loadLastSms = (): number | null => read<number | null>('lastSms', null);
export const saveLastSms = (at: number): void => write('lastSms', at);

export const loadSmsSetup = (): number | null => read<number | null>('smsSetup', null);
export const saveSmsSetup = (at: number): void => write('smsSetup', at);

export const loadHistory = (): HistoryLoad | null => read<HistoryLoad | null>('history', null);
export const saveHistory = (load: HistoryLoad): void => write('history', load);

export const loadCash = (): Cash[] => read<Cash[]>('cash', []);
export const saveCash = (list: Cash[]): void => write('cash', list);

export const loadLoans = (): Loan[] => read<Loan[]>('loans', []);
export const saveLoans = (list: Loan[]): void => write('loans', list);

export const loadPocket = (): { since: string; left: number } | null => read<{ since: string; left: number } | null>('pocket', null);
export const savePocket = (seen: { since: string; left: number }): void => write('pocket', seen);

export const loadRates = (): Rates => read<Rates>('dayRates', {});
export const saveRates = (date: string, day: Rates[string]): void => write('dayRates', { ...loadRates(), [date]: day });

export const loadDecisions = (): Decision[] => read<Decision[]>('recurring', []);
export const saveDecision = (d: Decision): void => write('recurring', [...loadDecisions().filter((x) => x.key !== d.key), d]);
