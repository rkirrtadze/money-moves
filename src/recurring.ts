import { monthName, monthTo, WEEKDAYS } from './dates.ts';
import { isIncomeCategory, nameKey } from './parser/categories.ts';
import { isNameless } from './parser/sms.ts';
import type { Expense, Loan } from './types.ts';

// რეგულარული გადახდები: აპი დღიურში თავად პოულობს, მაგრამ მხოლოდ მომხმარებლის თანხმობის შემდეგ ითვლის.

export type Period = 'week' | 'month' | 'year';
/** მომხმარებლის პასუხი ერთ გადახდაზე. off — „არა“ ან „აღარ ვიხდი“ */
export type Decision = {
  key: string;
  on: boolean;
  period: Period;
  /** „ჯერ კიდევ ვიხდი“: ამ დღემდე გამოტოვებულზე აღარ ვკითხავთ */
  keptAt?: string;
};
export type Recurring = {
  key: string;
  /** მხოლოდ თავის დროზე გადახდილები, ძველიდან ახლისკენ */
  payments: Expense[];
  last: Expense;
  period: Period;
  /** თვის რიცხვი, რომელშიც ჩვეულებრივ იხდის */
  day: number;
  /** მოსალოდნელი თანხა, თეთრებში */
  amount: number;
  /** თანხა ყოველ ჯერზე სხვაა, როგორც კომუნალურზე */
  varies: boolean;
  next: string;
  /** late — ვადა გავიდა; lost — იმდენი ხანია არ ჩანს, რომ ალბათ გაუქმდა */
  state: 'waiting' | 'late' | 'lost';
  /** რამდენით გაძვირდა ბოლო გადახდა: ლარში ან თავის ვალუტაში */
  risen: number;
  /** მხოლოდ სესხს აქვს: ბანკის შეხსენებები, ძველიდან ახლისკენ (loans.ts) */
  loan?: Loan[];
};

/** აქ განმეორება ბუნებრივია: ორი გადახდაც საკმარისია */
const LIKELY = new Set(['telecom', 'utilities']);
const SERVICES = /netflix|spotify|youtube|google|apple\.com|icloud|openai|chatgpt|claude|playstation|fitness|\bgym\b/i;
/** აქ დამთხვევა ხშირია: მხოლოდ ერთი და იგივე თანხა, სულ მცირე ოთხჯერ */
const EVERYDAY = new Set(['cafe', 'market', 'fuel', 'transport']);

const DAY = 864e5;
const num = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY;
const iso = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => num(to) - num(from);
export const median = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

/** n თვით მერე, მითითებულ რიცხვში; მოკლე თვეში ბოლო დღე */
export function plusMonths(date: string, n: number, day = Number(date.slice(8))): string {
  const first = new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1 + n, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return `${first.toISOString().slice(0, 8)}${String(Math.min(day, last)).padStart(2, '0')}`;
}
const step = (date: string, period: Period) => (period === 'week' ? iso(num(date) + 7) : plusMonths(date, period === 'month' ? 1 : 12));

/** 31-ის ნაცვლად 2 იანვარს გადახდილი დეკემბრისაა: შემდეგი ისევ იანვრის ბოლოა და არა თებერვლის */
export function after(date: string, period: Period, day: number): string {
  if (period !== 'month') return step(date, period);
  const [due] = [-1, 0, 1].map((n) => plusMonths(date, n, day)).sort((a, b) => Math.abs(daysBetween(a, date)) - Math.abs(daysBetween(b, date)));
  return plusMonths(due, 1, day);
}

/** რამდენი დღით შეიძლება აცდეს თავის დღეს */
const SLACK: Record<Period, number> = { week: 1, month: 4, year: 10 };
/** ვადიდან რამდენი დღის მერე ვფიქრობთ, რომ გაუქმდა */
const GONE: Record<Period, number> = { week: 14, month: 35, year: 45 };
const GRACE = 2;
const LENGTH: Record<Period, number> = { week: 7, month: 30, year: 365 };

/** ვალუტაში გადახდილს ვალუტით ვადარებთ: კურსის ცვლილება გაძვირება არ არის */
export const size = (e: Pick<Expense, 'amount' | 'foreign'>) => e.foreign?.amount ?? e.amount;
export const near = (a: number, b: number, by: number) => Math.abs(a - b) <= Math.max(a, b) * by;
const mayVary = (e: Expense) => LIKELY.has(e.category);
const alike = (a: Expense, b: Expense) => near(size(a), size(b), mayVary(b) ? 0.8 : 0.35);
const onTime = (date: string, before: string, period: Period) => Math.abs(daysBetween(step(before, period), date)) <= SLACK[period];

const byDate = (a: Expense, b: Expense) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt;
/** ყველა გადახდა ამ სახელზე, ან მხოლოდ ერთი და იგივე თანხა: ერთ მაღაზიაში ორი გამოწერა შეიძლება იყოს */
const nameOnly = (e: Expense) => `${nameKey(e.name)}|${e.foreign?.currency ?? ''}`;
const withSize = (e: Expense) => `${nameOnly(e)}|${size(e)}`;
const keysOf = (e: Expense) => (isIncomeCategory(e.category) ? [] : isNameless(e.name) ? [withSize(e)] : [nameOnly(e), withSize(e)]);

function groups(all: Expense[]): Map<string, Expense[]> {
  const out = new Map<string, Expense[]>();
  for (const e of all) for (const key of keysOf(e)) {
    const list = out.get(key);
    if (list) list.push(e);
    else out.set(key, [e]);
  }
  for (const list of out.values()) list.sort(byDate);
  return out;
}

function rhythm(list: Expense[]): Period | null {
  return (['week', 'month', 'year'] as const).find((p) => list.every((e, i) => !i || onTime(e.date, list[i - 1].date, p))) ?? null;
}

function describe(key: string, payments: Expense[], period: Period, today: string, keptAt = ''): Recurring {
  const last = payments[payments.length - 1];
  const prev = payments[payments.length - 2];
  const same = payments.every((e) => size(e) === size(last));
  const varies = mayVary(last) && !same;
  const day = median(payments.map((e) => Number(e.date.slice(8))));
  let next = after(last.date, period, day);
  while (keptAt && next <= keptAt) next = after(next, period, day);
  const overdue = daysBetween(next, today);
  const more = prev && !varies ? size(last) - size(prev) : 0;
  return {
    key, payments, last, period, day, varies, next,
    amount: varies ? median(payments.slice(-6).map((e) => e.amount)) : last.amount,
    state: overdue > GONE[period] ? 'lost' : overdue > GRACE ? 'late' : 'waiting',
    risen: more >= 100 && more > size(prev) * 0.05 ? more : 0,
  };
}

export const byNext = (a: Recurring, b: Recurring) => a.next.localeCompare(b.next) || b.amount - a.amount;

/** რასაც აპი ამჩნევს და მომხმარებლისთვის ჯერ არ უკითხავს. */
export function suggest(all: Expense[], decided: Decision[], today: string): Recurring[] {
  const known = new Set(decided.map((d) => d.key));
  const out: Recurring[] = [];
  const found = new Set<string>();
  for (const [key, list] of groups(all)) {
    const first = list[0];
    const whole = nameOnly(first);
    if (known.has(key) || known.has(whole) || found.has(whole)) continue;
    const exact = list.every((e) => size(e) === size(first));
    const strict = EVERYDAY.has(first.category) || isNameless(first.name);
    if (strict && !exact) continue;
    const need = isNameless(first.name) ? 3 : strict ? 4 : LIKELY.has(first.category) || SERVICES.test(first.name) ? 2 : 3;
    if (list.length < need) continue;
    const period = rhythm(list);
    if (!period || (period === 'week' && list.length < 4)) continue;
    if (!list.every((e, i) => !i || alike(e, list[i - 1]))) continue;
    // თუ ამ სახელის ერთი თანხა უკვე რეგულარულია, მთელ სახელზე აღარ ვკითხავთ
    if (key === whole && list.some((e) => known.has(withSize(e)))) continue;
    const item = describe(key, list, period, today);
    if (item.state === 'lost') continue;
    if (key === whole) found.add(key);
    out.push(item);
  }
  // ჯგუფების რიგი ჩანაწერებისაა: თანხის ჯგუფი შეიძლება თავის სახელზე ადრე შეხვდეს
  return out.filter((r) => found.has(r.key) || !found.has(nameOnly(r.last))).sort(byNext);
}

/** დადასტურებული გადახდები. ვისი ჩანაწერებიც წაიშალა, აღარ ჩანს. */
export function confirmed(all: Expense[], decided: Decision[], today: string): Recurring[] {
  const active = decided.filter((d) => d.on);
  if (!active.length) return [];
  const byKey = groups(all);
  return active.flatMap(({ key, period, keptAt }) => {
    const payments: Expense[] = [];
    for (const e of byKey.get(key) ?? []) {
      const before = payments[payments.length - 1];
      // იმავე სახელზე შუაში ჩავარდნილი სხვა ხარჯი ამ რიგს არ ეკუთვნის
      if (!before || (daysBetween(before.date, e.date) >= LENGTH[period] / 2 && (alike(e, before) || onTime(e.date, before.date, period)))) payments.push(e);
    }
    return payments.length ? [describe(key, payments, period, today, keptAt)] : [];
  }).sort(byNext);
}

/** ამ ჩანაწერის მოქმედი გადაწყვეტილება, თუ არის */
export const decisionFor = (e: Expense, decided: Decision[]): Decision | undefined => {
  const keys = keysOf(e);
  return decided.find((d) => d.on && keys.includes(d.key));
};

/** ხელით მონიშნულის გასაღები: თუ იმავე სახელზე სულ სხვა თანხებიც არის, მხოლოდ ეს თანხა ითვლება */
export function keyFor(e: Expense, all: Expense[]): string {
  const mixed = all.some((x) => x.id !== e.id && !isIncomeCategory(x.category) && nameOnly(x) === nameOnly(e) && !alike(x, e));
  return isNameless(e.name) || mixed ? withSize(e) : nameOnly(e);
}

/** ერთი თვის სურათი: რა გადაიხადა, რა არის წინ და რა უფრო გვიან. */
export function recurringMonth(list: Recurring[], today: string) {
  const month = today.slice(0, 7);
  const out = { paid: 0, ahead: 0, soon: [] as Recurring[], done: [] as Recurring[], later: [] as Recurring[], lost: [] as Recurring[] };
  for (const r of list) {
    const here = r.payments.filter((e) => e.date.startsWith(month));
    out.paid += here.reduce((n, e) => n + e.amount, 0);
    if (r.state === 'lost') { out.lost.push(r); continue; }
    if (r.next.slice(0, 7) <= month) {
      out.soon.push(r);
      for (let d = r.next, first = true; first || d.startsWith(month); d = after(d, r.period, r.day), first = false) out.ahead += r.amount;
    } else (here.length ? out.done : out.later).push(r);
  }
  out.done.sort((a, b) => b.last.date.localeCompare(a.last.date));
  return out;
}

/** რჩევა, რომელიც ამ თვეში კიდევ ჩამოიჭრება და პასუხს ელოდება: ყველაზე დიდი */
export const dueThisMonth = (suggestions: Recurring[], today: string): Recurring | null =>
  suggestions.filter((r) => r.state !== 'lost' && r.next.slice(0, 7) <= today.slice(0, 7)).sort((a, b) => b.amount - a.amount)[0] ?? null;

/** „თვეში სულ“ და „წელიწადში“ */
export const perYear = (r: Pick<Recurring, 'amount' | 'period'>) => r.amount * { week: 52, month: 12, year: 1 }[r.period];

const to = (word: string) => (word.endsWith('ი') ? `${word.slice(0, -1)}ს` : `${word}ს`);
/** „29 დეკემბერს“ */
export const onDate = (date: string) => `${Number(date.slice(8))} ${monthTo(date.slice(0, 7))}`;
export const shortDate = (date: string) => `${Number(date.slice(8))} ${monthName(date.slice(0, 7)).slice(0, 3)}`;
/** „ყოველი თვის 6-ში“ */
export function rule({ period, day, last, next }: Pick<Recurring, 'period' | 'day' | 'last' | 'next'>): string {
  if (period === 'week') return `ყოველ ${to(WEEKDAYS[new Date(`${last.date}T00:00:00Z`).getUTCDay()])}`;
  if (period === 'year') return `ყოველ წელს, ${onDate(next)}`;
  return day >= 29 ? 'ყოველი თვის ბოლოს' : `ყოველი თვის ${day}-ში`;
}
/** „დღეს“, „ხვალ“, „3 დღეში“ */
export function whenNext(next: string, today: string): string {
  const n = daysBetween(today, next);
  return n < 0 ? `${onDate(next)} ველოდი` : n === 0 ? 'დღეს' : n === 1 ? 'ხვალ' : `${n} დღეში`;
}

const TIMES = ['', '', 'ორჯერ', 'სამჯერ', 'ოთხჯერ', 'ხუთჯერ'];
/** რატომ ჰგავს რეგულარულს */
export function reason({ payments, period }: Recurring): string {
  const count = TIMES[payments.length] ?? `${payments.length}-ჯერ`;
  const same = payments.every((e) => size(e) === size(payments[0]));
  const steady = payments.every((e) => e.date.slice(8) === payments[0].date.slice(8));
  const when = period === 'week' ? 'კვირაში ერთხელ' : steady ? 'ერთსა და იმავე რიცხვში' : 'დაახლოებით ერთსა და იმავე რიცხვში';
  return same ? `${count} გადაიხადე ერთი და იგივე თანხა, ${when}.` : `${count} გადაიხადე, ${when}. თანხა ოდნავ იცვლება.`;
}
