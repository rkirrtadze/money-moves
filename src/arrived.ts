import { toISO } from './dates.ts';
import type { Arrived } from './inbox.ts';
import type { CategoryId } from './parser/categories.ts';
import { looksLikeBankSms, namesMoney, parseSms, type SmsResult } from './parser/sms.ts';

export type ArrivedResult = SmsResult & { /** თანხა ახსენა, მაგრამ ბანკისას არ ჰგავდა */ strange: number };
/** seen — რამდენი იყო უკვე ჩაწერილი */
export type HistoryResult = SmsResult & { seen: number };

const baseOf = (id: string) => id.split('-', 2).join('-');
const nth = (base: string, n: number) => (n > 1 ? `${base}-${n}` : base);

/** იგივე ტექსტი მეორედ თუ მოვიდა, ეს ცალკე გადახდაა: პირველი თავისუფალი id, იმავე „-2“, „-3“ წესით, რასაც parseSms იყენებს */
function freeId(id: string, taken: ReadonlySet<string>): string {
  let n = 1;
  while (taken.has(nth(baseOf(id), n))) n++;
  return nth(baseOf(id), n);
}

/** თარიღის გარეშე მოსული იმ დღეს ეწერება, როცა მოვიდა, ამიტომ დღეები ცალ-ცალკე იკითხება */
function parseDays(list: Arrived[], learned: Record<string, CategoryId>, ownNames: string[]): SmsResult[] {
  const days = new Map<string, string[]>();
  for (const { text, at } of list) {
    const day = toISO(new Date(at));
    days.set(day, [...(days.get(day) ?? []), text]);
  }
  return [...days].map(([day, texts]) => parseSms(texts.join('\n---\n'), day, learned, ownNames));
}

/** id-ს ყველა ნაწილი იღებს, საიდანაც ჩანაწერი ან ცვლილება კეთდება */
function rename(part: SmsResult['skipped'][number], idOf: (id: string) => string): SmsResult['skipped'][number] {
  const { refund, own, cash } = part;
  return { ...part, ...(refund && { refund: { ...refund, id: idOf(refund.id) } }), ...(own && { own: { ...own, id: idOf(own.id) } }), ...(cash && { cash: { ...cash, id: idOf(cash.id) } }) };
}

/** Shortcuts-ის გადმოცემული SMS-ები. ეს ახალი შეტყობინებებია: ნაცნობი ტექსტიც ახალი გადახდაა. */
export function readArrived(list: Arrived[], known: Iterable<string>, learned: Record<string, CategoryId>, ownNames: string[]): ArrivedResult {
  const taken = new Set(known);
  const take = (id: string) => {
    const free = freeId(id, taken);
    taken.add(free);
    return free;
  };
  const bank = list.filter((sms) => looksLikeBankSms(sms.text));
  const result: ArrivedResult = { items: [], loans: [], skipped: [], strange: list.filter((sms) => !looksLikeBankSms(sms.text) && namesMoney(sms.text)).length };
  for (const { items, loans, skipped } of parseDays(bank, learned, ownNames)) {
    result.loans.push(...loans);
    result.items.push(...items.map((item) => ({ ...item, id: take(item.id) })));
    result.skipped.push(...skipped.map((s) => rename(s, take)));
  }
  return result;
}

/**
 * ძველი SMS-ები, ძველიდან ახლისკენ. აქ ნაცნობი ტექსტი იგივე SMS-ია და არა ახალი გადახდა:
 * ერთნაირი სამი მოვიდა და ორი ჩაწერილია, ე.ი. მხოლოდ მესამე აკლია.
 */
export function readOld(list: Arrived[], known: Iterable<string>, learned: Record<string, CategoryId>, ownNames: string[]): HistoryResult {
  const have = new Set(known);
  const met = new Map<string, number>();
  const count = (id: string) => {
    const base = baseOf(id);
    met.set(base, (met.get(base) ?? 0) + 1);
    return nth(base, met.get(base)!);
  };
  const result: HistoryResult = { items: [], loans: [], skipped: [], seen: 0 };
  for (const { items, loans, skipped } of parseDays(list.filter((sms) => looksLikeBankSms(sms.text)), learned, ownNames)) {
    result.loans.push(...loans);
    for (const item of items) {
      const id = count(item.id);
      if (have.has(id)) result.seen++;
      else result.items.push({ ...item, id });
    }
    result.skipped.push(...skipped.map((s) => rename(s, count)));
  }
  return result;
}
