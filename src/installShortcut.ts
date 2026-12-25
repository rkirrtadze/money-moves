import { File, Paths } from 'expo-file-system';
import { Share } from 'react-native';
import { buildShortcut, readIdentity, type AppIdentity } from './shortcut';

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

/** აწყობს Shortcut-ს ამ აპისთვის და გაზიარების ფანჯარას ხსნის, საიდანაც ის Shortcuts-ში გადადის */
export async function installShortcut(app: AppIdentity): Promise<void> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 45_000);
  const file = new File(Paths.cache, 'MoneyMoves.shortcut');
  try {
    const res = await fetch(SIGNER, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream', 'X-Filename': file.name },
      body: buildShortcut(app),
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
