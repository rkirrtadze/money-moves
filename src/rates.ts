import { CURRENCIES, START_RATES, type Currency } from './currencies.ts';
import type { Rates } from './types.ts';

// ეროვნული ბანკის ოფიციალური კურსი. ბანკს მხოლოდ თარიღი ეგზავნება.
const URL = 'https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/en/json/';
const TIMEOUT = 10_000;

export type Rate = { rate: number; /** ამ დღის კურსი ჯერ არ გვაქვს, ეს ბოლო ცნობილია */ pending: boolean };

export function pickRate(rates: Rates, currency: Currency, date: string): Rate {
  const exact = rates[date]?.[currency];
  if (exact) return { rate: exact, pending: false };
  const days = Object.keys(rates).filter((d) => rates[d][currency]).sort();
  const near = days.filter((d) => d < date).pop() ?? days[0];
  return { rate: (near && rates[near][currency]) || START_RATES[currency], pending: true };
}

/** შაბათ-კვირას ბანკი ბოლო გამოქვეყნებულ კურსს აბრუნებს. */
export async function fetchRates(date: string): Promise<Rates[string]> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT);
  try {
    const res = await fetch(`${URL}?date=${date}`, { signal: abort.signal });
    if (!res.ok) throw new Error(`nbg ${res.status}`);
    const [day] = (await res.json()) as { currencies: { code: string; quantity: number; rate: number }[] }[];
    const out: Rates[string] = {};
    for (const { code, quantity, rate } of day.currencies) {
      const known = CURRENCIES.find((c) => c === code);
      if (known && rate / quantity > 0) out[known] = rate / quantity;
    }
    // ამ ორის გარეშე პასუხი არასრულია
    if (!out.USD || !out.EUR) throw new Error('nbg incomplete');
    return out;
  } finally {
    clearTimeout(timer);
  }
}
