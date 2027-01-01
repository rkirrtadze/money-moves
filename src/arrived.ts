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

/** Shortcuts-ის გადმოცემული SMS-ები. თარიღის გარეშე მოსული იმ დღეს ეწერება, როცა მოვიდა, და არა აპის გახსნის დღეს. */
export function readArrived(list: Arrived[], known: Iterable<string>, learned: Record<string, CategoryId>, ownName: string): ArrivedResult {
  const taken = new Set(known);
  const days = new Map<string, string[]>();
  const result: ArrivedResult = { items: [], loans: [], skipped: [], strange: 0 };
  for (const { text, at } of list) {
    if (looksLikeBankSms(text)) {
      const day = toISO(new Date(at));
      days.set(day, [...(days.get(day) ?? []), text]);
    } else if (namesMoney(text)) result.strange++;
  }
  for (const [day, texts] of days) {
    const { items, loans, skipped } = parseSms(texts.join('\n---\n'), day, learned, ownName);
    result.loans.push(...loans);
    for (const item of items) {
      const id = freeId(item.id, taken);
      taken.add(id);
      result.items.push({ ...item, id });
    }
    for (const s of skipped) {
      if (!s.refund) { result.skipped.push(s); continue; }
      const id = freeId(s.refund.id, taken);
      taken.add(id);
      result.skipped.push({ ...s, refund: { ...s.refund, id } });
    }
  }
  return result;
}
