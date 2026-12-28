/**
 * ვალუტები, რომელთა კურსსაც ეროვნული ბანკი აქვეყნებს, და რამდენი ლარია ერთი ერთეული (2026-12-24).
 * ეს რიცხვები მხოლოდ მაშინ ჭირდება აპს, როცა ნამდვილი კურსი ჯერ ერთხელაც ვერ წამოიღო.
 */
export const START_RATES = {
  USD: 2.58, EUR: 2.76, GBP: 3.3, TRY: 0.0502, RUB: 0.0314, CHF: 2.99, AED: 0.704, AMD: 0.00723, AUD: 1.68, AZN: 1.52, BRL: 0.457,
  BYN: 0.858, CAD: 1.8, CNY: 0.386, CZK: 0.113, DKK: 0.369, EGP: 0.048, HKD: 0.33, HUF: 0.00752, ILS: 0.78, INR: 0.0278, IRR: 0.00000127,
  ISK: 0.0203, JPY: 0.016, KGS: 0.0296, KRW: 0.00193, KWD: 8.26, KZT: 0.0056, MDL: 0.138, NOK: 0.26, NZD: 1.39, PLN: 0.622, QAR: 0.709,
  RON: 0.516, RSD: 0.0234, SEK: 0.246, SGD: 1.99, TJS: 0.278, TMT: 0.738, UAH: 0.0574, UZS: 0.000214, ZAR: 0.145,
};

export type Currency = keyof typeof START_RATES;
export const CURRENCIES = Object.keys(START_RATES) as Currency[];
export const isCurrency = (code: string | undefined): code is Currency => CURRENCIES.includes(code as Currency);
