/** აბრეშუმის ძაფები: ფერად მხარეზე სამი ჯგუფია და თითოში სამი ძაფი, უკანა ჯგუფი უფრო ღიაა */
export const GROUPS = [0, 1, 2] as const;
/** რამდენი ადგილი სჭირდება ყველაზე მაღალ ტალღას */
export const SILK_HEIGHT = 156;

/** სად იკვანძება ორი ფერი: ხარჯის წილი სიგანეში. ერთ-ერთი თუ ნულია, კვანძი ეკრანს გარეთაა. */
export function knotAt(out: number, income: number, width: number): number {
  if (!income) return width + 60;
  if (!out) return -60;
  return 16 + Math.max(28, Math.min(width - 60, ((width - 32) * out) / (out + income)));
}

/** ერთი ჯგუფის ძაფები a-დან b-მდე, SVG გზად. კვანძთან ყველა ძაფი ერთ წერტილში იკრიბება. */
export function strands(group: number, a: number, b: number, knot: number, t: number): string {
  'worklet';
  if (b - a < 2) return '';
  const steps = Math.ceil((b - a) / 13);
  let d = '';
  for (let n = group * 3; n < group * 3 + 3; n++) {
    let px = 0;
    let py = 0;
    for (let i = 0; i <= steps; i++) {
      const x = a + ((b - a) * i) / steps;
      const loose = Math.min(1, Math.abs(x - knot) / 90);
      const swell = 0.72 + 0.28 * Math.sin(x / 61 + t * 0.5 + n * 0.4);
      const y = 74 + 16 * Math.sin(x / 70 - t * 0.5) + loose * (50 - n * 3) * swell * Math.sin(x / 52 - t * 0.7 + n * 0.2);
      // წერტილებს შორის რბილი მოსახვევია, ამიტომ ცოტა წერტილიც კმარა
      if (i === 0) d += `M${x.toFixed(1)} ${y.toFixed(1)}`;
      else if (i === 1) d += `L${((px + x) / 2).toFixed(1)} ${((py + y) / 2).toFixed(1)}`;
      else d += `Q${px.toFixed(1)} ${py.toFixed(1)} ${((px + x) / 2).toFixed(1)} ${((py + y) / 2).toFixed(1)}`;
      if (i === steps) d += `L${x.toFixed(1)} ${y.toFixed(1)}`;
      px = x;
      py = y;
    }
  }
  return d;
}
