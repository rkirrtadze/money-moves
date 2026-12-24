import { CATEGORIES, categoryLabel } from './parser/categories.ts';
import { toCSV } from './summary.ts';
import type { Currency, Expense, Foreign } from './types.ts';

// ასლი ჩვეულებრივი CSV-ია: თვის CSV-საც კითხულობს და Excel-შიც იხსნება.

// SMS-იდან ჩაწერილს ბოლოში თავისი კოდიც აქვს, რომ აღდგენის შემდეგ იმავე SMS-ის ჩასმამ არ გააორმაგოს.
export const makeBackup = (all: Expense[]): string => toCSV(all, (e) => (e.id.startsWith('sms-') ? e.id : ''));

export const looksLikeBackup = (text: string): boolean => /^\uFEFF?\s*თარიღი,დასახელება,თანხა,კატეგორია/.test(text);

function parseRows(text: string): string[][] {
  const rows: string[][] = [[]];
  let field = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim() + '\n';
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',' || c === '\n') {
      rows[rows.length - 1].push(field);
      field = '';
      if (c === '\n') rows.push([]);
    } else field += c;
  }
  return rows.filter((r) => r.length > 1);
}

// კურსის გასწორებისას ლარი იცვლება, ვალუტაში თანხა კი არა
const key = ({ date, name, amount, foreign: f }: Pick<Expense, 'date' | 'name' | 'amount' | 'foreign'>) =>
  `${date}|${name}|${f ? f.currency + f.amount : amount}`;

function readForeign(currency: string | undefined, original: string | undefined, rate: string | undefined, amount: number): Foreign | null {
  const cents = Math.round(Number(original) * 100);
  if ((currency !== 'USD' && currency !== 'EUR') || !(cents > 0)) return null;
  return Number(rate) > 0
    ? { currency: currency satisfies Currency, amount: cents, rate: Number(rate) }
    : { currency, amount: cents, rate: amount / cents, pending: true };
}

/** აბრუნებს მხოლოდ იმ ჩანაწერებს, რომლებიც დღიურში ჯერ არ არის. */
export function readBackup(text: string, existing: Expense[], newId: () => string) {
  const have = new Map<string, number>();
  for (const e of existing) have.set(key(e), (have.get(key(e)) ?? 0) + 1);
  const ids = new Set(existing.map((e) => e.id));
  const added: Expense[] = [];
  let same = 0;
  let broken = 0;
  const now = Date.now();
  const [head, ...rows] = parseRows(text);
  const column = (row: string[], title: string) => row[head.indexOf(title)]?.trim();
  rows.forEach((row, i) => {
    const [date, name, amount, label] = row;
    const sms = column(row, 'კოდი');
    const tetri = Math.round(Number(amount) * 100);
    const clean = (name ?? '').replace(/^'(?=[=+\-@])/, '');
    if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date.trim()) || !(tetri > 0) || !clean) { broken++; return; }
    const foreign = readForeign(column(row, 'ვალუტა'), column(row, 'ვალუტით'), column(row, 'კურსი'), tetri);
    const e: Expense = {
      id: sms?.startsWith('sms-') ? sms : newId(), date: date.trim(), name: clean, amount: tetri, createdAt: now + i,
      category: CATEGORIES.find((c) => categoryLabel(c.id) === label?.trim())?.id ?? 'other',
      ...(foreign && { foreign }),
    };
    if (e.id.startsWith('sms-') && ids.has(e.id)) { same++; return; }
    const n = have.get(key(e)) ?? 0;
    if (n > 0) { have.set(key(e), n - 1); same++; } else { added.push(e); ids.add(e.id); }
  });
  return { added, same, broken };
}
