import type { Currency, Rates } from './types.ts';

// ეროვნული ბანკის ოფიციალური კურსი. ბანკს მხოლოდ თარიღი ეგზავნება.
const URL = 'https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/en/json/';
const TIMEOUT = 10_000;
/** პირველი გახსნისას ინტერნეტი თუ არ არის; კავშირის აღდგენისას ნამდვილი კურსი ცვლის */
const START: Record<Currency, number> = { USD: 2.58, EUR: 2.76 };

export type Rate = { rate: number; /** ამ დღის კურსი ჯერ არ გვაქვს, ეს ბოლო ცნობილია */ pending: boolean };

export function pickRate(rates: Rates, currency: Currency, date: string): Rate {
  if (rates[date]) return { rate: rates[date][currency], pending: false };
  const days = Object.keys(rates).sort();
  const near = days.filter((d) => d < date).pop() ?? days[0];
  return { rate: near ? rates[near][currency] : START[currency], pending: true };
}

/** შაბათ-კვირას ბანკი ბოლო გამოქვეყნებულ კურსს აბრუნებს. */
export async function fetchRates(date: string): Promise<Rates[string]> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT);
  try {
    const res = await fetch(`${URL}?date=${date}&currencies=USD&currencies=EUR`, { signal: abort.signal });
    if (!res.ok) throw new Error(`nbg ${res.status}`);
    const [day] = (await res.json()) as { currencies: { code: string; quantity: number; rate: number }[] }[];
    const of = (code: Currency) => {
      const c = day.currencies.find((x) => x.code === code);
      const rate = c ? c.rate / c.quantity : 0;
      if (!(rate > 0)) throw new Error(`nbg ${code}`);
      return rate;
    };
    return { USD: of('USD'), EUR: of('EUR') };
  } finally {
    clearTimeout(timer);
  }
}
