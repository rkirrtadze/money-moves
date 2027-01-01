import type { SQLInputValue } from 'node:sqlite';

// ტელეფონის SQLite-ის ნაცვლად Node-ის ნამდვილი SQLite: src/db.ts უცვლელად მოწმდება.
jest.mock('expo-sqlite', () => {
  const { DatabaseSync } = jest.requireActual<typeof import('node:sqlite')>('node:sqlite');
  return {
    openDatabaseSync: () => {
      const db = new DatabaseSync(':memory:');
      return {
        execSync: (sql: string) => db.exec(sql),
        getAllSync: (sql: string, args: SQLInputValue[] = []) => db.prepare(sql).all(...args).map((r) => ({ ...r })),
        getFirstSync: (sql: string, args: SQLInputValue[] = []) => db.prepare(sql).get(...args) ?? null,
        runSync: (sql: string, args: SQLInputValue[] = []) => db.prepare(sql).run(...args),
        withTransactionSync: (task: () => void) => {
          db.exec('BEGIN');
          try { task(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
        },
      };
    },
  };
});
jest.mock('expo-secure-store', () => ({ getItem: jest.fn(() => null), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));
jest.mock('expo-haptics', () => {
  const buzz = () => Promise.resolve();
  return { notificationAsync: buzz, impactAsync: buzz, selectionAsync: buzz, NotificationFeedbackType: { Success: 'success' }, ImpactFeedbackStyle: { Light: 'light' } };
});
jest.mock('expo-clipboard', () => ({ getStringAsync: jest.fn(() => Promise.resolve('')), setStringAsync: jest.fn(() => Promise.resolve(true)) }));
jest.mock('../../src/speech', () => ({ speechAvailable: () => true, speechNeedsKey: true, startSpeech: jest.fn() }));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
// ტელეფონის UI ნაკადს ამზადებს; ტესტში ასეთი ნაკადი არ არის
jest.mock('react-native-gesture-handler/lib/module/handlers/gestures/installUIRuntimeBindings', () => ({ installUIRuntimeBindings: () => {} }));
// ინტერნეტი ტესტში არ არის; კურსს ის ტესტი აძლევს, რომელსაც სჭირდება
globalThis.fetch = jest.fn(() => Promise.reject(new Error('offline')));
// SMS-ებს ნამდვილ ტელეფონზე Shortcuts დებს; ტესტი თავად აძლევს
jest.mock('../../src/inbox', () => ({ takeArrived: jest.fn() }));
jest.mock('../../src/installShortcut', () => ({ appIdentity: jest.fn(() => null), installShortcut: jest.fn(() => Promise.resolve()), installHistory: jest.fn(() => Promise.resolve()), runHistory: jest.fn(() => Promise.resolve()) }));
