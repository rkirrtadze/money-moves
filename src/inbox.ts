import { Directory, File, Paths } from 'expo-file-system';

export type Arrived = { text: string; /** მილიწამებში */ at: number };

/**
 * SMS-ები, რომლებიც Shortcuts-მა აპს ფონურად გადასცა (plugins/SaveSmsIntent.swift). Expo Go-ში ყოველთვის ცარიელია.
 * handled — უკვე ჩაწერილი ფაილები: აპი ჩაწერასა და წაშლას შორის თუ დაიხურა, ფაილი დარჩა.
 */
export function takeArrived(save: (list: Arrived[], files: string[]) => void, handled: string[]): void {
  const inbox = new Directory(Paths.document, 'sms-inbox');
  if (!inbox.exists) return;
  const files = inbox.list().filter((f): f is File => f instanceof File && f.name.endsWith('.txt'));
  if (!files.length) return;
  files.sort((a, b) => a.name.localeCompare(b.name));
  const fresh = files.filter((f) => !handled.includes(f.name));
  if (fresh.length) save(fresh.map((f) => ({ text: f.textSync(), at: parseInt(f.name, 10) || Date.now() })), files.map((f) => f.name));
  // ჯერ ინახება და მერე იშლება: შეცდომისას SMS არ დაიკარგება
  for (const f of files) {
    try { f.delete(); } catch (e) { console.warn('sms-inbox', e); }
  }
}
