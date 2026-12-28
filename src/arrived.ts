import { toISO } from './dates.ts';
import type { Arrived } from './inbox.ts';
import type { CategoryId } from './parser/categories.ts';
import { looksLikeBankSms, namesMoney, parseSms, type SmsResult } from './parser/sms.ts';

export type ArrivedResult = SmsResult & { /** თანხა ახსენა, მაგრამ ბანკისას არ ჰგავდა */ strange: number };

/** იგივე ტექსტი მეორედ თუ მოვიდა, ეს ცალკე გადახდაა: პირველი თავისუფალი id, იმავე „-2“, „-3“ წესით, რასაც parseSms იყენებს */
function freeId(id: string, taken: ReadonlySet<string>): string {
  const base = id.split('-', 2).join('-');
  let next = base;
  for (let n = 2; taken.has(next); n++) next = `${base}-${n}`;
  return next;
}

/** ერთი SMS, რომელიც ორმა ტრიგერმა გადმოგვცა (მაგალითად USD და GEL): იგივე ტექსტი რამდენიმე წამში. seen ბოლო მოსვლებს იმახსოვრებს */
const SAME_SMS = 10_000;
export function dropRepeats(list: Arrived[], seen: Map<string, number>): Arrived[] {
  return list.filter(({ text, at }) => {
    const before = seen.get(text);
    if (before !== undefined && Math.abs(at - before) < SAME_SMS) return false;
    seen.set(text, at);
    return true;
  });
}

/** Shortcuts-ის გადმოცემული SMS-ები. თარიღის გარეშე მოსული იმ დღეს ეწერება, როცა მოვიდა, და არა აპის გახსნის დღეს. */
export function readArrived(list: Arrived[], known: Iterable<string>, learned: Record<string, CategoryId>, ownName: string): ArrivedResult {
  const taken = new Set(known);
  const days = new Map<string, string[]>();
  const result: ArrivedResult = { items: [], skipped: [], strange: 0 };
  for (const { text, at } of list) {
    if (looksLikeBankSms(text)) {
      const day = toISO(new Date(at));
      days.set(day, [...(days.get(day) ?? []), text]);
    } else if (namesMoney(text)) result.strange++;
  }
  for (const [day, texts] of days) {
    const { items, skipped } = parseSms(texts.join('\n---\n'), day, learned, ownName);
    for (const item of items) {
      const id = freeId(item.id, taken);
      taken.add(id);
      result.items.push({ ...item, id });
    }
    result.skipped.push(...skipped);
  }
  return result;
}
