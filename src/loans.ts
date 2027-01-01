import { categorize } from './parser/categories.ts';
import { aboutLoan } from './parser/loan.ts';
import { after, byNext, daysBetween, median, near, plusMonths, size, type Recurring } from './recurring.ts';
import { isIncome } from './summary.ts';
import type { Expense, Loan } from './types.ts';

// სესხი რეგულარულ გადახდებში: ბანკი ყოველ თვე რამდენიმე დღით ადრე გვახსენებს, ამიტომ დადასტურება არ სჭირდება.
// შემდეგ თვეს თუ არც შეხსენება მოვიდა და არც თანხა ჩამოიჭრა, სიიდან თავისით ქრება.

/** დასვენების დღეებზე დაფარვა გადაიწევს, გადახდა კი ზოგჯერ ადრეც ხდება */
const SLACK = 5;
/** სესხად დასახელებული გადახდა ამდენი დღით შეიძლება აცდეს თავის თვეს; უფრო შორს ცალკე დაფარვაა */
const EARLY = 12;
/** ამდენ დღეში მეორედ მოსული შეხსენება იმავე თვისაა */
const SAME = 10;

type Debt = { notices: Loan[]; /** თითო თვეზე ბოლო შეხსენება */ dues: Loan[] };

const last = <T,>(list: T[]): T => list[list.length - 1];
const dayOf = (d: Debt) => median(d.dues.map((l) => Number(l.date.slice(8))));
const gap = (a: string, b: string) => Math.abs(daysBetween(a, b));
/** სესხის რომელი თვის დღეა ყველაზე ახლოს; ნაცნობ შეხსენებას თავისი ზუსტი დღე აქვს */
function dueNear(d: Debt, date: string): string {
  const known = d.dues.find((l) => gap(l.date, date) <= 15);
  return known?.date ?? [-1, 0, 1].map((n) => plusMonths(date, n, dayOf(d))).sort((a, b) => gap(a, date) - gap(b, date))[0];
}

/** რამდენი სესხია: ერთი სახელი და თვის ერთი დღე. ორი ერთნაირი სესხი თანხით განსხვავდება. */
function debts(loans: Loan[]): Debt[] {
  const out: Debt[] = [];
  for (const l of [...loans].sort((a, b) => a.date.localeCompare(b.date))) {
    const mine = out
      .filter(({ dues }) => {
        const before = last(dues);
        if (before.name !== l.name || before.foreign?.currency !== l.foreign?.currency) return false;
        return gap(before.date, l.date) <= SAME ? near(size(before), size(l), 0.05) : gap(dueNear({ notices: [], dues: [before] }, l.date), l.date) <= SLACK + 1;
      })
      .sort((a, b) => Math.abs(size(last(a.dues)) - size(l)) - Math.abs(size(last(b.dues)) - size(l)))[0];
    if (!mine) { out.push({ notices: [l], dues: [l] }); continue; }
    mine.notices.push(l);
    if (gap(last(mine.dues).date, l.date) <= SAME) mine.dues.pop();
    mine.dues.push(l);
  }
  return out;
}

/** ჩამოჭრის SMS ყოველთვის არ ამბობს, რომ სესხია: უსახელო გადარიცხვას ზუსტი თანხითა და დღით ვცნობთ */
const VAGUE = new Set(['transfer', 'other', 'unknown']);

/** რომელი ხარჯი რომელი სესხის რომელი თვისაა */
function match(all: Expense[], list: Debt[]): Map<Debt, Map<string, Expense>> {
  const found = list.flatMap((debt) => all.filter((e) => !isIncome(e)).flatMap((e) => {
    const due = dueNear(debt, e.date);
    const owed = debt.dues.find((l) => l.date === due) ?? last(debt.dues);
    const sameMoney = e.foreign?.currency === owed.foreign?.currency;
    const [paid, sum] = sameMoney ? [size(e), size(owed)] : [e.amount, owed.amount];
    const told = aboutLoan(e.name);
    const fits = told ? near(paid, sum, 0.35) && gap(e.date, due) <= EARLY : VAGUE.has(e.category) && sameMoney && paid === sum && gap(e.date, due) <= SLACK;
    return fits ? [{ debt, e, due, score: (told ? 0 : 1) + Math.abs(paid - sum) / sum + gap(e.date, due) / 1000 }] : [];
  })).sort((a, b) => a.score - b.score);
  const out = new Map(list.map((d) => [d, new Map<string, Expense>()]));
  const used = new Set<string>();
  for (const { debt, e, due } of found) {
    const mine = out.get(debt)!;
    if (used.has(e.id) || mine.has(due)) continue;
    used.add(e.id);
    mine.set(due, e);
  }
  return out;
}

/** paid — სესხში ჩათვლილი ხარჯების id-ები, მათ შორის იმ სესხებისაც, რომლებიც სიიდან უკვე გაქრა */
export function loansNow(all: Expense[], loans: Loan[], today: string): { list: Recurring[]; paid: Set<string> } {
  const paid = new Set<string>();
  const list: Recurring[] = [];
  if (!loans.length) return { list, paid };
  for (const [debt, byDue] of match(all, debts(loans))) {
    const payments = [...byDue.values()].sort((a, b) => a.date.localeCompare(b.date));
    for (const e of payments) paid.add(e.id);
    const notice = last(debt.dues);
    const day = dayOf(debt);
    /** ბოლო თვე, რომელზეც რამე ვიცით: შეხსენება ან გადახდა */
    const known = [notice.date, ...byDue.keys()].sort().pop()!;
    const following = after(known, 'month', day);
    if (daysBetween(following, today) > SLACK) continue;
    // ზოგი ბანკი ჩამოჭრაზე SMS-ს არ გზავნის: თვის ბოლომდე ველოდებით, მერე შემდეგზე გადავდივართ
    const over = byDue.has(known) || (daysBetween(known, today) > SLACK && today.slice(0, 7) > known.slice(0, 7));
    const from = payments.length && known > notice.date ? last(payments) : notice;
    const latest = payments.length ? last(payments) : undefined;
    list.push({
      key: `loan|${debt.notices[0].id}`, payments, period: 'month', day, varies: false, risen: 0, state: 'waiting',
      next: over ? following : known,
      amount: from.amount,
      last: {
        ...(latest ?? { ...notice, createdAt: 0, category: categorize(notice.name) ?? 'other' }),
        name: notice.name,
      },
      loan: debt.notices,
    });
  }
  return { list: list.sort(byNext), paid };
}
