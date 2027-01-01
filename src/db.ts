import { openDatabaseSync } from 'expo-sqlite';
import { migrate } from './migrations';
import type { HistoryLoad } from './history';
import type { OwnMove, OwnNames } from './own';
import type { Decision } from './recurring';
import type { Cash, Currency, Expense, Learned, Loan, Rates } from './types';

// წაშლა რბილია (deleted_at), updated_at კი მომავალი სინქრონიზაციისთვის ინახება.
// პირველ გამოყენებაზე იხსნება: შეცდომას ErrorScreen აჩვენებს და თავიდან ცდა ნამდვილად თავიდან იწყებს.
let opened: ReturnType<typeof openDatabaseSync> | undefined;
function db() {
  if (opened) return opened;
  const fresh = openDatabaseSync('moneymoves.db');
  fresh.execSync('PRAGMA journal_mode = WAL');
  migrate(fresh);
  return (opened = fresh);
}

type Row = Omit<Expense, 'foreign'> & { currency: Currency | null; original: number; rate: number; pending: number };

export function loadExpenses(): Expense[] {
  return db().getAllSync<Row>(
    `SELECT id, name, amount, category, date, created_at AS createdAt, currency, original, rate, rate_pending AS pending
     FROM expenses WHERE deleted_at IS NULL`,
  ).map(({ currency, original, rate, pending, ...e }) =>
    currency ? { ...e, foreign: { currency, amount: original, rate, ...(pending ? { pending: true } : {}) } } : e);
}

/** files — SMS-ის ფაილები, საიდანაც მოვიდა: ჩანაწერებთან ერთად ინიშნება, რომ მეორედ არ ჩაიწეროს */
export function saveExpenses(list: Expense[], files: string[] = []): void {
  db().withTransactionSync(() => {
    if (files.length) saveSetting('smsFiles', JSON.stringify(files));
    for (const e of list) {
      const f = e.foreign;
      db().runSync(
        `INSERT INTO expenses (id, name, amount, category, date, created_at, updated_at, deleted_at, currency, original, rate, rate_pending)
         VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, amount = excluded.amount, category = excluded.category,
           date = excluded.date, created_at = excluded.created_at, updated_at = excluded.updated_at, deleted_at = NULL,
           currency = excluded.currency, original = excluded.original, rate = excluded.rate, rate_pending = excluded.rate_pending`,
        [e.id, e.name, e.amount, e.category, e.date, e.createdAt, Date.now(), f?.currency ?? null, f?.amount ?? null, f?.rate ?? null, f?.pending ? 1 : 0],
      );
    }
  });
}

export function deleteExpenses(ids: string[]): void {
  const now = Date.now();
  db().withTransactionSync(() => {
    for (const id of ids) db().runSync('UPDATE expenses SET deleted_at = ?, updated_at = ? WHERE id = ?', [now, now, id]);
  });
}

export function loadLearned(): Learned {
  const rows = db().getAllSync<{ name: string; category: Learned[string] }>('SELECT name, category FROM learned');
  return Object.fromEntries(rows.map((r) => [r.name, r.category]));
}

export function saveLearned(name: string, category: Learned[string]): void {
  db().runSync('INSERT OR REPLACE INTO learned (name, category) VALUES (?, ?)', [name, category]);
}

export const forgetLearned = (name: string): void => { db().runSync('DELETE FROM learned WHERE name = ?', [name]); };

/** ხელით წაშლილი SMS-ხარჯები: იმავე შეტყობინების ხელახლა ჩასმისას აღარ ბრუნდება. */
export const loadIgnored = (): string[] => db().getAllSync<{ id: string }>('SELECT id FROM ignored').map((r) => r.id);

export function setIgnored(id: string, on: boolean): void {
  db().runSync(on ? 'INSERT OR IGNORE INTO ignored (id) VALUES (?)' : 'DELETE FROM ignored WHERE id = ?', [id]);
}

const loadSetting = (key: string): string | null => db().getFirstSync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key])?.value ?? null;
function saveSetting(key: string, value: string): void {
  db().runSync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value]);
}

/** უკვე ჩაწერილი SMS-ის ფაილები, რომლებიც შეიძლება ჯერ არ წაშლილა */
export const loadSmsFiles = (): string[] => JSON.parse(loadSetting('smsFiles') ?? '[]');

/** ხელით ჩაწერილები, რომლებზეც თქვეს, რომ იმავე თანხის SMS სხვა ყიდვაა */
export const loadApart = (): string[] => JSON.parse(loadSetting('apart') ?? '[]');
export const saveApart = (ids: string[]): void => saveSetting('apart', JSON.stringify(ids));

/** მფლობელის სახელი: მასზე გადარიცხვა ხარჯად არ ითვლება. ტელეფონიდან არსად იგზავნება. */
export function loadOwnNames(): OwnNames {
  const ka = loadSetting('ownName') ?? '';
  const latin = loadSetting('ownNameLatin');
  // ადრე ერთი ველი იყო და სახელი იქ ლათინურადაც შეიძლებოდა ჩაწერილიყო
  return latin === null && /[a-z]/i.test(ka) ? { ka: '', latin: ka } : { ka, latin: latin ?? '' };
}
export function saveOwnNames({ ka, latin }: OwnNames): void {
  saveSetting('ownName', ka);
  saveSetting('ownNameLatin', latin);
}

/** SMS-ები, რომლებშიც მფლობელის სახელი ეწერა: მეორე ბანკის SMS შეიძლება მოგვიანებით მოვიდეს */
export const loadOwnMoves = (): OwnMove[] => JSON.parse(loadSetting('ownMoves') ?? '[]');
export const saveOwnMoves = (list: OwnMove[]): void => saveSetting('ownMoves', JSON.stringify(list));

/** როდის მოვიდა ბოლო SMS Shortcuts-იდან, მილიწამებში; null — ჯერ არცერთი */
export const loadLastSms = (): number | null => Number(loadSetting('lastSms')) || null;
export const saveLastSms = (at: number): void => saveSetting('lastSms', String(at));

/** როდის ჩართეს SMS-ების მიღება ბოლოს, მილიწამებში */
export const loadSmsSetup = (): number | null => Number(loadSetting('smsSetup')) || null;
export const saveSmsSetup = (at: number): void => saveSetting('smsSetup', String(at));

/** როდის ჩაიტვირთა ძველი SMS-ები ბოლოს */
export const loadHistory = (): HistoryLoad | null => JSON.parse(loadSetting('history') ?? 'null');
export const saveHistory = (load: HistoryLoad): void => saveSetting('history', JSON.stringify(load));

export const loadCash = (): Cash[] => JSON.parse(loadSetting('cash') ?? '[]');
export const saveCash = (list: Cash[]): void => saveSetting('cash', JSON.stringify(list));

export const loadLoans = (): Loan[] => JSON.parse(loadSetting('loans') ?? '[]');
export const saveLoans = (list: Loan[]): void => saveSetting('loans', JSON.stringify(list));

/** რამდენი დარჩენილი ნახა ბოლოს ხელფასის გვერდზე: მას შემდეგ დახარჯული იქ თვალწინ გადის ჯიბიდან */
export const loadPocket = (): { since: string; left: number } | null => JSON.parse(loadSetting('pocket') ?? 'null');
export const savePocket = (seen: { since: string; left: number }): void => saveSetting('pocket', JSON.stringify(seen));

export const loadRates = (): Rates =>
  Object.fromEntries(db().getAllSync<{ date: string; rates: string }>('SELECT date, rates FROM day_rates').map((r) => [r.date, JSON.parse(r.rates) as Rates[string]]));

export const saveRates = (date: string, day: Rates[string]): void => {
  db().runSync('INSERT OR REPLACE INTO day_rates (date, rates) VALUES (?, ?)', [date, JSON.stringify(day)]);
};

export const loadDecisions = (): Decision[] =>
  db().getAllSync<{ key: string; is_on: number; period: Decision['period']; kept_at: string | null }>('SELECT key, is_on, period, kept_at FROM recurring')
    .map((r) => ({ key: r.key, on: r.is_on === 1, period: r.period, ...(r.kept_at && { keptAt: r.kept_at }) }));

export const saveDecision = ({ key, on, period, keptAt }: Decision): void => {
  db().runSync('INSERT OR REPLACE INTO recurring (key, is_on, period, kept_at) VALUES (?, ?, ?, ?)', [key, on ? 1 : 0, period, keptAt ?? null]);
};
