import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { migrate, MIGRATIONS } from '../src/migrations.ts';

function open() {
  const sqlite = new DatabaseSync(':memory:');
  const db = {
    execSync: (sql: string) => sqlite.exec(sql),
    getFirstSync: <T,>(sql: string) => (sqlite.prepare(sql).get() as T | undefined) ?? null,
    withTransactionSync: (task: () => void) => {
      sqlite.exec('BEGIN');
      try { task(); sqlite.exec('COMMIT'); } catch (e) { sqlite.exec('ROLLBACK'); throw e; }
    },
  };
  const version = () => db.getFirstSync<{ user_version: number }>('PRAGMA user_version')!.user_version;
  return { sqlite, db, version };
}
const ROW = "INSERT INTO expenses (id, name, amount, category, date, created_at, updated_at, deleted_at) VALUES ('a', 'ყავა', 500, 'cafe', '2026-12-24', 1, 1, NULL)";
const count = (sqlite: DatabaseSync) => (sqlite.prepare('SELECT count(*) AS n FROM expenses').get() as { n: number }).n;

test('ახალი ბაზა ბოლო ვერსიამდე ადის, განმეორება არაფერს ცვლის', () => {
  const { sqlite, db, version } = open();
  migrate(db);
  assert.equal(version(), MIGRATIONS.length);
  sqlite.exec(ROW);
  migrate(db);
  assert.equal(count(sqlite), 1);
});

test('ვერსიის გარეშე შექმნილ ბაზაში ჩანაწერები რჩება', () => {
  const { sqlite, db, version } = open();
  sqlite.exec(MIGRATIONS[0].replaceAll('IF NOT EXISTS', ''));
  sqlite.exec(ROW);
  assert.equal(version(), 0);
  migrate(db);
  assert.equal(version(), MIGRATIONS.length);
  assert.equal(count(sqlite), 1);
});

test('შემდეგი ნაბიჯი მხოლოდ ერთხელ სრულდება, შეცდომისას კი უკან ბრუნდება', () => {
  const { sqlite, db, version } = open();
  migrate(db);
  sqlite.exec(ROW);
  const next = [...MIGRATIONS, "ALTER TABLE expenses ADD COLUMN note TEXT NOT NULL DEFAULT ''"];
  migrate(db, next);
  migrate(db, next);
  assert.equal(version(), next.length);
  assert.throws(() => migrate(db, [...next, 'DELETE FROM expenses; SELECT * FROM missing']));
  assert.equal(version(), next.length);
  assert.equal(count(sqlite), 1);
});

test('ძველი გადარიცხვები ახალ კატეგორიაში გადადის', () => {
  const { sqlite, db } = open();
  migrate(db, MIGRATIONS.slice(0, 4));
  const rows: [id: string, name: string, before: string, after: string][] = [
    ['sms-1', 'გადარიცხვა', 'unknown', 'transfer'],
    ['sms-2', 'Nino Beridze', 'other', 'transfer'],
    ['sms-3', 'მაისურაძე ლევანი', 'other', 'transfer'],
    ['sms-4', 'ლევან მაისურაშვილი', 'home', 'home'],
    ['sms-5', 'AMAZON MARKETPLACE', 'other', 'other'],
    ['sms-6', 'ბარათით გადახდა', 'unknown', 'unknown'],
    ['sms-7', 'ჩარიცხვა', 'income', 'transferIn'],
    ['sms-8', 'ნოემბრის ხელფასი', 'income', 'income'],
    ['v1', 'ნინო ბერიძე', 'other', 'other'],
    ['v2', 'საჩუქარი დედისგან', 'income', 'income'],
  ];
  const add = sqlite.prepare('INSERT INTO expenses (id, name, amount, category, date, created_at, updated_at) VALUES (?, ?, 100, ?, ?, 1, 1)');
  for (const [id, name, before] of rows) add.run(id, name, before, '2026-12-24');
  migrate(db);
  const now = sqlite.prepare('SELECT category FROM expenses WHERE id = ?');
  for (const [id, name, , after] of rows) assert.equal((now.get(id) as { category: string }).category, after, name);
});

test('Keepz-ით გადახდილს ობიექტის სახელი რჩება, GrinVosh კი მანქანაა', () => {
  const { sqlite, db } = open();
  migrate(db, MIGRATIONS.slice(0, 5));
  sqlite.exec(`INSERT INTO expenses (id, name, amount, category, date, created_at, updated_at) VALUES
    ('sms-1', 'KEEPZ.ME LLC*GRINVOSH', 2500, 'fun', '2026-12-24', 1, 1), ('sms-2', 'KEEPZ.ME LLC*CAFE X', 900, 'cafe', '2026-12-24', 2, 1), ('sms-3', 'GOOGLE*YOUTUBE', 100, 'fun', '2026-12-24', 3, 1);
    INSERT INTO learned VALUES ('keepz.me llc*grinvosh', 'fun'), ('keepz.me llc*cafe x', 'cafe')`);
  migrate(db);
  const all = (sql: string) => sqlite.prepare(sql).all().map((r) => Object.values(r as object));
  assert.deepEqual(all('SELECT name, category FROM expenses ORDER BY id'), [['GRINVOSH', 'car'], ['CAFE X', 'cafe'], ['GOOGLE*YOUTUBE', 'fun']]);
  assert.deepEqual(all('SELECT * FROM learned'), [['cafe x', 'cafe']]);
});
