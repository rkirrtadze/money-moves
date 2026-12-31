import { addDays, monthName, monthTill } from './dates.ts';
import { faceOf } from './faces.ts';
import { isSmsId } from './id.ts';
import { money } from './money.ts';
import { nameKey } from './parser/categories.ts';
import { isNameless } from './parser/sms.ts';
import { after, daysBetween, median, onDate, plusMonths, type Recurring } from './recurring.ts';
import { usualPace } from './stats.ts';
import { isIncome } from './summary.ts';
import type { Cash, Expense } from './types.ts';

// ხელფასი: აპი ჩარიცხვებში თავად პოულობს და ითვლის, რამდენი დარჩა და გეყოფა თუ არა შემდეგამდე. არაფერი იწერება ხელით.

export type Salary = {
  /** როდის მოვიდა ბოლო */ since: string;
  /** მოსალოდნელი დღე და რამდენი დღეა დარჩენილი; ნული — დღესაა, უარყოფითი — იგვიანებს */ next: string; days: number;
  amount: number;
  /** რაც დარჩა, მთელ ლარებში; მინუსში არ ჩადის */ left: number;
  /** რეგულარული, რომელიც შემდეგ ხელფასამდე კიდევ ჩამოიჭრება */ ahead: number;
  /** დღეში რამდენი შეიძლება დაიხარჯოს */ perDay: number;
  /** ბოლო დღე, რომელსაც ფული ეყოფა; მხოლოდ მაშინ, როცა ხელფასამდე ვერ აღწევს */ until: string;
  /** გატანილი ნაღდი, რომელიც დარჩენილს აკლია */ cash: number;
  mood: 'ok' | 'short' | 'empty' | 'late';
};
type Payday = { date: string; at: number; amount: number };

const byDate = (a: Expense, b: Expense) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt;
const lari = (tetri: number) => Math.floor(tetri / 100) * 100;
/** ბანკმა ან მომხმარებელმა პირდაპირ დაარქვა ხელფასი. SMS-იდან „შემოსავალი“ მხოლოდ ასეთ ჩარიცხვას ეწერება. */
const named = (e: Expense) => faceOf(e) === 'salary' || (e.category === 'income' && isSmsId(e.id));
const sender = (e: Expense) => `${isNameless(e.name) ? '' : nameKey(e.name)}|${e.foreign?.currency ?? ''}`;
const size = (e: Expense) => e.foreign?.amount ?? e.amount;
/** დაგვიანებულ ხელფასს ამდენ დღეს ველოდებით, მერე ბარათი ქრება */
const PATIENCE = 14;

/** ერთი გამომგზავნის დიდი თანხა, რომელიც დაახლოებით ყოველ თვე მოდის: მეორედან ვცნობთ */
function monthly(incomes: Expense[]): Expense[] {
  const top = incomes.map((e) => e.amount).sort((a, b) => b - a).slice(0, 3);
  const big = incomes.filter((e) => e.amount >= median(top) / 2);
  return big.filter((x) => big.some((y) => {
    const gap = daysBetween(y.date, x.date);
    return gap >= 24 && gap <= 38 && sender(x) === sender(y) && Math.abs(size(x) - size(y)) <= size(x) * 0.25;
  }));
}

/** ხელფასის დღეები, ძველიდან ახლისკენ. ახლო დღეებში ან ნაწილად მოსული იმავე ხელფასს ემატება. */
export function paydays(all: Expense[], today: string): Payday[] {
  const incomes = all.filter((e) => isIncome(e) && e.date <= today && daysBetween(e.date, today) <= 200).sort(byDate);
  if (!incomes.length) return [];
  const told = incomes.filter(named);
  const found = told.length && daysBetween(told[told.length - 1].date, today) <= 45 ? told : monthly(incomes);
  if (!found.length) return [];
  const small = median(found.map((e) => e.amount)) * 0.35;
  const out: Payday[] = [];
  for (const e of found) {
    const last = out[out.length - 1];
    if (last && (e.amount < small || daysBetween(last.date, e.date) <= 5)) last.amount += e.amount;
    else out.push({ date: e.date, at: e.createdAt, amount: e.amount });
  }
  return out;
}

/** თვეში ერთხელ, ორჯერ ან კვირაში ერთხელ: წინა ხელფასების მიხედვით */
export function nextPayday(list: Payday[]): string {
  const recent = list.slice(-7).map((p) => p.date);
  const last = recent[recent.length - 1];
  const gap = recent.length > 1 ? median(recent.slice(1).map((d, i) => daysBetween(recent[i], d))) : 30;
  if (gap <= 10) return addDays(last, gap);
  if (gap <= 20) {
    const twin = plusMonths(recent[recent.length - 2], 1);
    return daysBetween(last, twin) >= 8 ? twin : addDays(last, gap);
  }
  const next = after(last, 'month', median(recent.map((d) => Number(d.slice(8)))));
  // ბოლო ხელფასი ჩვეულ დღეს ძალიან აცდა: მაშინ თვეს მისგან ვითვლით
  return Math.abs(daysBetween(last, next) - 30) > 9 ? plusMonths(last, 1) : next;
}

/** ხელით ჩაწერილი ნაღდით გადახდილიც შეიძლება იყოს: ორჯერ რომ არ დაითვალოს, გატანილს აკლდება */
function cashSpent(cash: Cash[], out: Expense[]): Expense[] {
  const list = [...cash].sort((a, b) => a.date.localeCompare(b.date));
  return list.map((c, i): Expense => {
    const end = list[i + 1]?.date ?? '9999';
    const written = out.reduce((n, e) => n + (!isSmsId(e.id) && e.date >= c.date && e.date < end ? e.amount : 0), 0);
    return { ...c, amount: Math.max(0, c.amount - written), name: 'ნაღდი', category: 'other', createdAt: Infinity };
  });
}

/** null — ხელფასი ჯერ ვერ ვიცანით, ან დიდი ხანია აღარ მოსულა */
export function salaryNow(all: Expense[], cash: Cash[], regular: Recurring[], today: string): Salary | null {
  const list = paydays(all, today);
  if (!list.length) return null;
  const last = list[list.length - 1];
  const next = nextPayday(list);
  const days = daysBetween(today, next);
  if (days < -PATIENCE) return null;

  const sum = (items: Expense[]) => items.reduce((n, e) => n + e.amount, 0);
  const spent = all.filter((e) => !isIncome(e));
  const taken = cashSpent(cash, spent);
  const out = [...spent, ...taken];
  // ხელფასის დღეს, მის მოსვლამდე დახარჯული ძველი ფული იყო
  const mine = (e: Expense) => e.date > last.date || (e.date === last.date && e.createdAt >= last.at);
  const left = lari(Math.max(0, last.amount - sum(out.filter(mine))));

  let ahead = 0;
  for (const r of regular) {
    if (r.state === 'lost') continue;
    for (let d = r.next; d < next; d = after(d, r.period, r.day)) ahead += r.amount;
  }
  const { known, pace } = usualPace(out, regular, today);
  const free = left - ahead;
  // ახალ დღიურში ჩვევა ჯერ არ ჩანს: მაშინ მხოლოდ იმას ვამბობთ, რაც დანამდვილებით ვიცით
  const lasts = free <= 0 ? 0 : known < 7 || pace <= 0 ? Infinity : Math.floor(free / pace);
  const mood = left <= 0 ? 'empty' : days <= 0 ? 'late' : lasts < days ? 'short' : 'ok';
  return {
    since: last.date, next, days, amount: last.amount, left, ahead, mood,
    perDay: days > 0 && free > 0 ? lari(free / days) : 0,
    until: mood === 'short' ? addDays(today, lasts) : next,
    cash: lari(sum(taken.filter(mine))),
  };
}

const tillDate = (date: string) => `${Number(date.slice(8))} ${monthTill(date.slice(0, 7))}`;

/** რას ამბობს: brief ბარათზეა, short პატარა ფილაზე, days თანხის ქვეშ, title და note კი ჯიბის სიტყვებია */
export function salaryWords(s: Salary, today: string): { brief: string; short: string; days: string; title: string; note: string } {
  const { mood, days, next, until, perDay, ahead } = s;
  const waiting = days === 0 ? 'ხელფასი დღეს უნდა მოვიდეს' : `ხელფასი ${-days} დღით იგვიანებს`;
  const line = days > 0 ? `შემდეგ ხელფასამდე ${days} დღეა` : waiting;
  const more = days > 0 ? `ხელფასი ${days}\u00A0დღეშია` : days === 0 ? 'ხელფასი დღესაა' : 'ხელფასი იგვიანებს';
  if (mood === 'empty') return { brief: `ცარიელია, ${more}`, short: 'ცარიელია', days: line, title: 'ცარიელი ვარ', note: 'ხელფასი რომ მოვა, შევივსები.' };
  if (mood === 'late') return { brief: days === 0 ? 'ხელფასი დღეს უნდა მოვიდეს' : 'ხელფასი იგვიანებს', short: days === 0 ? 'ხელფასი დღესაა' : 'ხელფასი იგვიანებს', days: line, title: days === 0 ? 'ხელფასს დღეს ველოდები' : `ხელფასს ${onDate(next)} ველოდი`, note: 'რომ მოვა, თვითონ შევივსები.' };
  if (mood === 'ok') {
    return {
      brief: `ხელფასამდე გეყოფა, კიდევ ${days}\u00A0დღე`, short: `კიდევ ${days}\u00A0დღე`, days: line,
      ...(s.since === today ? { title: 'ხელფასი მოვიდა!', note: `დღეში ${money(perDay)}-მდე გვეყოფა.` } : { title: 'ხელფასამდე გვეყოფა', note: `დღეში ${money(perDay)}-მდე დახარჯე.` }),
    };
  }
  if (!perDay) return { brief: `არ გეყოფა, ${more}`, short: 'არ გეყოფა', days: line, title: 'ხელფასამდე არ გვეყოფა', note: ahead ? `რეგულარულზე კიდევ ${money(ahead)} ჩამოიჭრება.` : 'თითქმის ცარიელი ვარ.' };
  return {
    brief: until === today ? 'მხოლოდ დღეს გეყოფა' : `მხოლოდ ${tillDate(until)} გეყოფა, ${more}`,
    short: until === today ? 'მხოლოდ დღეს გეყოფა' : `${Number(until.slice(8))}\u00A0${monthName(until.slice(0, 7)).slice(0, 3)}-მდე გეყოფა`, days: line,
    title: until === today ? 'მხოლოდ დღეს გვეყოფა' : `მხოლოდ ${tillDate(until)} გვეყოფა`, note: `ხელფასამდე რომ გაგვყვეს,\nდღეში ${money(perDay)} დახარჯე.`,
  };
}
