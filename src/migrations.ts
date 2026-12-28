/** ბაზის ის ნაწილი, რომელიც მიგრაციებს სჭირდება. ტესტში მას node:sqlite ცვლის. */
export type Database = {
  execSync(sql: string): void;
  getFirstSync<T>(sql: string): T | null;
  withTransactionSync(task: () => void): void;
};

/**
 * ბაზის ვერსიები რიგით. უკვე გამოშვებული ნაბიჯი აღარ იცვლება: ახალი ცვლილება ბოლოში ემატება.
 * პირველი ნაბიჯი IF NOT EXISTS-ს იყენებს, რადგან ვერსიის გარეშე შექმნილი ბაზები უკვე არსებობს.
 */
export const MIGRATIONS: string[] = [
  `CREATE TABLE IF NOT EXISTS expenses (
     id TEXT PRIMARY KEY NOT NULL,
     name TEXT NOT NULL,
     amount INTEGER NOT NULL,
     category TEXT NOT NULL,
     date TEXT NOT NULL,
     created_at INTEGER NOT NULL,
     updated_at INTEGER NOT NULL,
     deleted_at INTEGER
   );
   CREATE INDEX IF NOT EXISTS expenses_date ON expenses (date);
   CREATE TABLE IF NOT EXISTS learned (name TEXT PRIMARY KEY NOT NULL, category TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS ignored (id TEXT PRIMARY KEY NOT NULL);
   CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);`,
  // დოლარი და ევრო: amount ლარში რჩება, original ცენტებია
  `ALTER TABLE expenses ADD COLUMN currency TEXT;
   ALTER TABLE expenses ADD COLUMN original INTEGER;
   ALTER TABLE expenses ADD COLUMN rate REAL;
   ALTER TABLE expenses ADD COLUMN rate_pending INTEGER NOT NULL DEFAULT 0;
   CREATE TABLE rates (date TEXT PRIMARY KEY NOT NULL, usd REAL NOT NULL, eur REAL NOT NULL);`,
  // ყველა ვალუტის კურსი JSON-ად. ძველი rates რჩება: აპის წინა ვერსია მის გარეშე ვერ გაიხსნება
  `CREATE TABLE day_rates (date TEXT PRIMARY KEY NOT NULL, rates TEXT NOT NULL);`,
  // რეგულარულ გადახდებზე მომხმარებლის პასუხები; თვითონ გადახდები expenses-შია
  `CREATE TABLE recurring (key TEXT PRIMARY KEY NOT NULL, is_on INTEGER NOT NULL, period TEXT NOT NULL, kept_at TEXT);`,
];

/** თითო ნაბიჯი ცალკე ტრანზაქციაა: შეცდომისას ბაზა წინა ვერსიაზე რჩება და მონაცემი არ იკარგება. */
export function migrate(db: Database, steps: string[] = MIGRATIONS): void {
  const version = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  for (let i = version; i < steps.length; i++) {
    db.withTransactionSync(() => {
      db.execSync(steps[i]);
      db.execSync(`PRAGMA user_version = ${i + 1}`);
    });
  }
}
