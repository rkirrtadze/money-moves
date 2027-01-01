import { File, Paths } from 'expo-file-system';
import { Linking, Share } from 'react-native';
import { buildHistoryShortcut, buildShortcut, readIdentity, type AppIdentity } from './shortcut';

/** iPhone მხოლოდ ხელმოწერილ Shortcut-ს იღებს; ხელმოწერა Mac-ს სჭირდება, ამიტომ ამ სერვისს ვთხოვთ. SMS-ები და ჩანაწერები მას არ ეგზავნება. */
const SIGNER = 'https://sign.shortcuty.app/api/v1/sign';

/** null: აპი Expo Go-დან ან App Store-დან არის გახსნილი, სადაც ეს ფაილი არ დევს */
export function appIdentity(): AppIdentity | null {
  try {
    const bytes = new File(Paths.bundle, 'embedded.mobileprovision').bytesSync();
    let text = '';
    for (const b of bytes) text += String.fromCharCode(b);
    return readIdentity(text);
  } catch {
    return null;
  }
}

/** ძველი SMS-ების Shortcut ამ სახელით ეშვება; სახელს iPhone ფაილიდან იღებს */
const HISTORY = 'MoneyMoves-SMS';

/** აწყობს Shortcut-ს ამ აპისთვის და გაზიარების ფანჯარას ხსნის, საიდანაც ის Shortcuts-ში გადადის */
export const installShortcut = (app: AppIdentity): Promise<void> => hand('MoneyMoves', buildShortcut(app));
export const installHistory = (app: AppIdentity): Promise<void> => hand(HISTORY, buildHistoryShortcut(app));

/** გახსნის Shortcuts-ს და უშვებს; დასრულებისას iPhone აპში თავისით აბრუნებს */
export const runHistory = (): Promise<void> =>
  Linking.openURL(`shortcuts://x-callback-url/run-shortcut?name=${HISTORY}&x-success=${encodeURIComponent('moneymoves://')}`);

async function hand(name: string, shortcut: string): Promise<void> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 45_000);
  const file = new File(Paths.cache, `${name}.shortcut`);
  try {
    const res = await fetch(SIGNER, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream', 'X-Filename': file.name },
      body: shortcut,
      signal: stop.signal,
    });
    if (!res.ok) throw new Error(`signer ${res.status}`);
    const signed = new Uint8Array(await res.arrayBuffer());
    if (String.fromCharCode(...signed.slice(0, 4)) !== 'AEA1') throw new Error('signer: not a signed shortcut');
    if (file.exists) file.delete();
    file.create();
    file.write(signed);
  } finally {
    clearTimeout(timer);
  }
  await Share.share({ url: file.uri });
}
