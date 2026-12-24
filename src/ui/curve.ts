// დაგროვილი ხარჯის ხაზი.

/** მონოტონური კუბურის დახრილობები: დაგროვილი ჯამი ეკრანზეც არასდროს ეცემა. */
function tangents(y: number[]): number[] {
  'worklet';
  const slope = y.slice(1).map((v, i) => v - y[i]);
  return y.map((_, i) => {
    if (i === 0 || i === y.length - 1) return slope[Math.min(i, slope.length - 1)] ?? 0;
    const a = slope[i - 1];
    const b = slope[i];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
}

/** SVG ხაზი თანაბარი ბიჯით x0-დან. */
export function curve(y: number[], x0: number, step: number): string {
  const m = tangents(y);
  const r = (v: number) => Math.round(v * 100) / 100;
  let d = '';
  for (let i = 0; i < y.length; i++) {
    const x = x0 + i * step;
    d += i === 0 ? `M${r(x)} ${r(y[0])}`
      : `C${r(x - (step * 2) / 3)} ${r(y[i - 1] + m[i - 1] / 3)} ${r(x - step / 3)} ${r(y[i] - m[i] / 3)} ${r(x)} ${r(y[i])}`;
  }
  return d;
}

/** ხაზის სიმაღლე წილად ინდექსზე: წერტილი ზუსტად მრუდზე მოძრაობს. */
export function heightAt(y: number[], at: number): number {
  'worklet';
  const i = Math.max(0, Math.min(y.length - 2, Math.floor(at)));
  if (y.length < 2) return y[0] ?? 0;
  const m = tangents(y);
  const s = Math.max(0, Math.min(1, at - i));
  const q = 1 - s;
  const a = y[i] + m[i] / 3;
  const b = y[i + 1] - m[i + 1] / 3;
  return q * q * q * y[i] + 3 * q * q * s * a + 3 * q * s * s * b + s * s * s * y[i + 1];
}
