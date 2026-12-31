import { monthIn, monthTill } from './dates.ts';
import type { Expense } from './types.ts';

// მანქანის ხარჯები: მხოლოდ ის, რაც უკვე ჩაწერილია. სერვისის თარიღს არ ვვარაუდობთ.

export type CarKind = 'fuel' | 'service' | 'wash' | 'parking' | 'insurance' | 'other';
/** გაჩერება გზაზე; total — თვის დასაწყისიდან ამ ხარჯის ჩათვლით */
export type CarStop = { expense: Expense; kind: CarKind; total: number };
export type CarMonth = { month: string; stops: CarStop[]; total: number; /** დიდიდან პატარისკენ */ kinds: { kind: CarKind; total: number }[] };

export const KIND_LABEL: Record<CarKind, string> = {
  fuel: 'საწვავი', service: 'ავტოსერვისი', wash: 'სამრეცხაო', parking: 'პარკინგი', insurance: 'დაზღვევა', other: 'სხვა',
};

const PARKING = /parking|პარკინგ|პარკირ|სადგომ/;
/** რიგი მნიშვნელოვანია: „AUTO WASH“ სამრეცხაოა, „TBC INSURANCE AUTO“ კი დაზღვევა */
const KINDS: [CarKind, RegExp][] = [
  // GrinVosh-ს სამრეცხაოც აქვს და ტექდათვალიერებაც: სახელით ვერ გავარჩევთ
  ['other', /gr(?:i|ee)n ?(?:vosh|wash)/],
  ['wash', /wash|samrec|samretskh|samretsx|სამრეცხაო|გარეცხ|რეცხვ/],
  ['parking', PARKING],
  ['insurance', /insur|dazgvev|დაზღვევ|\bgpi\b|aldagi|ალდაგ/],
  ['other', /jarima|ჯარიმ|tekdat|ტექდათვ|inspection|police/],
  ['service', /tegeta|თეგეტა|servi[cs]|სერვის|ხელოს|vulkani|ვულკანიზ|saburav|საბურავ|\bt[iy]res?\b|vianor|castrol|(?:^|\s)ზეთ|ნაწილ|აკუმულატ|avto|\bauto|motors/],
];

function kindOf({ category, name }: Expense): CarKind | null {
  if (category === 'fuel') return 'fuel';
  const key = name.toLowerCase();
  if (category === 'transport') return PARKING.test(key) ? 'parking' : null;
  if (category !== 'car') return null;
  return KINDS.find(([, re]) => re.test(key))?.[0] ?? 'other';
}

/** null — ამ თვეში მანქანაზე არაფერი დახარჯულა */
export function carMonth(all: Expense[], month: string): CarMonth | null {
  const stops: CarStop[] = [];
  const sums = new Map<CarKind, number>();
  let total = 0;
  const mine = all.filter((e) => e.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  for (const expense of mine) {
    const kind = kindOf(expense);
    if (!kind) continue;
    total += expense.amount;
    sums.set(kind, (sums.get(kind) ?? 0) + expense.amount);
    stops.push({ expense, kind, total });
  }
  if (!stops.length) return null;
  return { month, stops, total, kinds: [...sums].map(([kind, sum]) => ({ kind, total: sum })).sort((a, b) => b.total - a.total) };
}

/** ბოლო გაჩერებაზე მთელი თვის ჯამია, უფრო ადრე კი იმ დღემდე დახარჯული */
export const spentBy = ({ month, stops }: CarMonth, at: number) =>
  at >= stops.length - 1 ? `${monthIn(month)} დახარჯე` : `${Number(stops[at].expense.date.slice(8))} ${monthTill(month)} დახარჯე`;
