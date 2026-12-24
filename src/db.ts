import { openDatabaseSync } from 'expo-sqlite';
import { migrate } from './migrations';
import type { Expense, Learned } from './types';

// წაშლა რბილია (deleted_at), updated_at კი მომავალი სინქრონიზაციისთვის ინახება.
// სახელი განზრახ ძველია: შეცვლისას შენახული ჩანაწერები აღარ გამოჩნდებოდა.
const db = openDatabaseSync('kharjebi.db');
db.execSync('PRAGMA journal_mode = WAL');
migrate(db);

export function loadExpenses(): Expense[] {
  return db.getAllSync<Expense>(
    'SELECT id, name, amount, category, date, created_at AS createdAt FROM expenses WHERE deleted_at IS NULL',
  );
}

export function saveExpenses(list: Expense[]): void {
  db.withTransactionSync(() => {
    for (const e of list) {
      db.runSync(
        `INSERT INTO expenses (id, name, amount, category, date, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, NULL)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, amount = excluded.amount, category = excluded.category,
           date = excluded.date, updated_at = excluded.updated_at, deleted_at = NULL`,
        [e.id, e.name, e.amount, e.category, e.date, e.createdAt, Date.now()],
      );
    }
  });
}

export function deleteExpenses(ids: string[]): void {
  const now = Date.now();
  db.withTransactionSync(() => {
    for (const id of ids) db.runSync('UPDATE expenses SET deleted_at = ?, updated_at = ? WHERE id = ?', [now, now, id]);
  });
}

export function loadLearned(): Learned {
  const rows = db.getAllSync<{ name: string; category: Learned[string] }>('SELECT name, category FROM learned');
  return Object.fromEntries(rows.map((r) => [r.name, r.category]));
}

export function saveLearned(name: string, category: Learned[string]): void {
  db.runSync('INSERT OR REPLACE INTO learned (name, category) VALUES (?, ?)', [name, category]);
}

/** ხელით წაშლილი SMS-ხარჯები: იმავე შეტყობინების ხელახლა ჩასმისას აღარ ბრუნდება. */
export const loadIgnored = (): string[] => db.getAllSync<{ id: string }>('SELECT id FROM ignored').map((r) => r.id);

export function setIgnored(id: string, on: boolean): void {
  db.runSync(on ? 'INSERT OR IGNORE INTO ignored (id) VALUES (?)' : 'DELETE FROM ignored WHERE id = ?', [id]);
}

/** მფლობელის სახელი: მასზე გადარიცხვა ხარჯად არ ითვლება. ტელეფონიდან არსად იგზავნება. */
export const loadOwnName = (): string =>
  db.getFirstSync<{ value: string }>("SELECT value FROM settings WHERE key = 'ownName'")?.value ?? '';

export const saveOwnName = (name: string): void => {
  db.runSync("INSERT OR REPLACE INTO settings (key, value) VALUES ('ownName', ?)", [name]);
};
