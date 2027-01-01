import { toISO } from './dates.ts';
import type { Arrived } from './inbox.ts';
import { looksLikeBankSms } from './parser/sms.ts';
import { daysBetween } from './recurring.ts';

// ძველი SMS-ები ერთ ფაილად მოდის: Shortcut ბოლო თვეების შეტყობინებებს კითხულობს და თანხიანებს აპს ერთად გადასცემს.

/** ამდენი თვის SMS-ებს ვითხოვთ */
export const HISTORY_MONTHS = 3;
/** ფაილის პირველი ხაზი. „GEL“ საჭიროა: უფულო ტექსტს „SMS-ის ჩაწერა“ არ ინახავს, „ვერაფერი ვიპოვე“ კი აპმა მაინც უნდა გაიგოს. */
export const HISTORY_HEAD = 'MONEYMOVES HISTORY GEL';
/** ამით იწყება ყოველი SMS-ის წინა ხაზი, მერე მოსვლის დრო წერია */
export const HISTORY_MARK = '@@SMS ';

/** ერთი ფაილი SMS-ებად, ძველიდან ახლისკენ; null — ჩვეულებრივი SMS-ია. უთარიღოს ვტოვებთ: არ ვიცით, რომელ დღეს ჩავწეროთ. */
export function readHistory(text: string): Arrived[] | null {
  if (!text.startsWith(HISTORY_HEAD)) return null;
  return text.split(new RegExp(`^${HISTORY_MARK}`, 'm')).slice(1)
    .map((part) => {
      const end = part.search(/\r?\n/);
      return end < 0 ? { text: '', at: NaN } : { text: part.slice(end).trim(), at: Date.parse(part.slice(0, end).trim()) };
    })
    .filter((sms) => sms.text && Number.isFinite(sms.at))
    .sort((a, b) => a.at - b.at);
}

/** at — როდის ჩაიტვირთა; newest — ჩატვირთულებში ბანკის ბოლო SMS როდის მოვიდა; added — რამდენი დაემატა დღიურს */
export type HistoryLoad = { at: number; newest: number | null; added?: number };
export type SmsTrouble = ReturnType<typeof smsTrouble>;

export const newestBank = (list: Arrived[]): number | null =>
  list.reduce<number | null>((last, sms) => (looksLikeBankSms(sms.text) ? Math.max(last ?? 0, sms.at) : last), null);

const LATE = 10 * 60_000;
const QUIET_DAYS = 3;

/**
 * რატომ შეიძლება აკლდეს დღიურს SMS-ები. missed — ბანკმა მოგვწერა, Shortcut-მა კი აპს არ გადასცა;
 * quiet — რამდენიმე დღეა არაფერი მოსულა, და არ ვიცით, ბანკი დუმს თუ Shortcut.
 * setup — როდის ჩართეს თავიდან: მანამდე დაკარგული აღარ ითვლება.
 */
export function smsTrouble(lastSms: number | null, load: HistoryLoad | null, today: string, setup: number | null = null): { kind: 'missed' } | { kind: 'quiet'; days: number } | null {
  if (lastSms === null) return null;
  if (load?.newest && load.newest > Math.max(lastSms, setup ?? 0) + LATE) return { kind: 'missed' };
  const days = daysBetween(toISO(new Date(Math.max(lastSms, load?.at ?? 0, setup ?? 0))), today);
  return days >= QUIET_DAYS ? { kind: 'quiet', days } : null;
}
