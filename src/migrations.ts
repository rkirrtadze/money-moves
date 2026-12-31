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
  // „გადარიცხვა“ ცალკე კატეგორია გახდა. SMS-ის ტექსტი არ ინახება, ამიტომ „სხვაში“ ჩაწერილი ადამიანი გვარით ამოიცნობა
  `UPDATE expenses SET category = 'transfer' WHERE category IN ('unknown', 'other') AND name = 'გადარიცხვა';
   UPDATE expenses SET category = 'transfer' WHERE category = 'other' AND id LIKE 'sms-%' AND name LIKE '% %'
     AND (name || ' ' LIKE '%ძე %' OR name || ' ' LIKE '%შვილი %' OR name || ' ' LIKE '%dze %' OR name || ' ' LIKE '%shvili %');
   UPDATE expenses SET category = 'transferIn' WHERE category = 'income' AND id LIKE 'sms-%'
     AND name NOT LIKE '%ხელფას%' AND name NOT LIKE '%შემოსავ%' AND name NOT LIKE '%სტიპენდი%' AND name NOT LIKE '%პენსი%'
     AND name NOT LIKE '%პრემი%' AND name NOT LIKE '%ჰონორარ%' AND name NOT LIKE '%დივიდენდ%';`,
  // Keepz შუამავალია: სახელი მის მერე წერია. GrinVosh (სამრეცხაო და ტექდათვალიერება) მანამდე გართობად ითვლებოდა
  `UPDATE expenses SET category = 'car' WHERE id LIKE 'sms-%' AND name LIKE 'keepz%*%grinvosh%';
   DELETE FROM learned WHERE name LIKE 'keepz%*%grinvosh%';
   UPDATE expenses SET name = trim(substr(name, instr(name, '*') + 1)) WHERE id LIKE 'sms-%' AND name LIKE 'keepz%*_%';
   UPDATE OR REPLACE learned SET name = trim(substr(name, instr(name, '*') + 1)) WHERE name LIKE 'keepz%*_%';
   UPDATE OR REPLACE recurring SET key = trim(substr(key, instr(key, '*') + 1)) WHERE key LIKE 'keepz%*_%';`,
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
