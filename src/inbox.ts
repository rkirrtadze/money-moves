import { Directory, File, Paths } from 'expo-file-system';

export type Arrived = { text: string; /** მილიწამებში */ at: number };

/** SMS-ები, რომლებიც Shortcuts-მა აპს ფონურად გადასცა (plugins/SaveSmsIntent.swift). Expo Go-ში ყოველთვის ცარიელია. */
export function takeArrived(save: (list: Arrived[]) => void): void {
  const inbox = new Directory(Paths.document, 'sms-inbox');
  if (!inbox.exists) return;
  const files = inbox.list().filter((f): f is File => f instanceof File && f.name.endsWith('.txt'));
  if (!files.length) return;
  files.sort((a, b) => a.name.localeCompare(b.name));
  save(files.map((f) => ({ text: f.textSync(), at: parseInt(f.name, 10) || Date.now() })));
  // ჯერ ინახება და მერე იშლება: შეცდომისას SMS არ დაიკარგება
  for (const f of files) f.delete();
}
