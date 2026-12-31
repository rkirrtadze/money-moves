// თარიღები ინახება ადგილობრივ დღედ, ტექსტით YYYY-MM-DD.

const pad = (n: number) => String(n).padStart(2, '0');

export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function fromISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, n: number): string {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export const MONTHS = [
  'იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი',
  'ივლისი', 'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი',
];
export const WEEKDAYS = ['კვირა', 'ორშაბათი', 'სამშაბათი', 'ოთხშაბათი', 'ხუთშაბათი', 'პარასკევი', 'შაბათი'];

export const monthName = (month: string) => MONTHS[Number(month.slice(5, 7)) - 1];
/** ბრუნვები: „დეკემბრის“, „დეკემბერს“, „დეკემბერში“, „დეკემბერზე“ */
export const monthOf = (month: string) => monthName(month).replace(/ი$/, '').replace(/(ბერ|ვალ|ვარ)$/, (s) => s[0] + s[2]) + (/ო$/.test(monthName(month)) ? 'ს' : 'ის');
export const monthTo = (month: string) => `${monthName(month).replace(/ი$/, '')}ს`;
export const monthIn = (month: string) => `${monthName(month).replace(/ი$/, '')}ში`;
/** „იანვრიდან“ */
export const monthFrom = (month: string) => monthOf(month).replace(/ს$/, 'დან');
export const monthOn = (month: string) => `${monthName(month).replace(/ი$/, '')}ზე`;
/** „დეკემბრამდე“ */
export const monthTill = (month: string) => monthOf(month).replace(/ის$/, 'ა').replace(/ს$/, '') + 'მდე';
export const daysIn = (month: string) => new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate();
export const monthTitle = (month: string) => `${monthName(month)} ${month.slice(0, 4)}`;

export const clock = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function dayTitle(iso: string, today: string): string {
  const d = fromISO(iso);
  const date = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  if (iso === today) return `დღეს, ${date}`;
  if (iso === addDays(today, -1)) return `გუშინ, ${date}`;
  return `${WEEKDAYS[d.getDay()]}, ${date}`;
}
