/** თანხა ყველგან მთელ თეთრებშია, რომ დამრგვალების ცდომილება არ დაგროვდეს. */
export function formatAmount(tetri: number): string {
  const lari = Math.floor(tetri / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
  const rest = tetri % 100;
  return rest ? `${lari}.${String(rest).padStart(2, '0')}` : lari;
}

export const money = (tetri: number) => `${formatAmount(tetri)}\u00A0₾`;

/** რედაქტირების ველიდან: „12,5“ → 1250. */
export function parseAmount(text: string): number | null {
  const clean = text.replace(/[\s\u00A0₾]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const t = Math.round(Number(clean) * 100);
  return t > 0 ? t : null;
}
