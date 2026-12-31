// ღიმილის გეომეტრია: წრის რკალი ორ წერტილს შორის. ყველა ფუნქცია UI ნაკადზეც მუშაობს.

export type Frame = {
  /** რკალის ბოლოები */ x0: number; x1: number;
  /** ბოლოების სიმაღლე ღრმა ღიმილისას; გასწორებული რკალი ქვემოთ ჩამოდის, რომ წარწერას არ გადაეფაროს */ y: number;
};
/** რკალის სისქე და ღრიჭო ფერებს შორის */
export const THICK = 22;
const GAP = 3.5;
const FLAT = 72;

/** share: რა ნაწილი დარჩა. 1 — ფართო ღიმილი, 0 — თითქმის სწორი ხაზი */
export const depthOf = (share: number) => 12 + 112 * Math.sqrt(Math.max(0, Math.min(1, share)));

function circle({ x0, x1, y }: Frame, depth: number) {
  'worklet';
  const h = Math.max(depth, 2);
  const half = (x1 - x0) / 2;
  const r = (half * half + h * h) / (2 * h);
  const a = Math.asin(Math.min(1, half / r));
  return { r, angle: h > half ? Math.PI - a : a, cx: (x0 + x1) / 2, cy: y + Math.max(0, FLAT - h) + h - r };
}

/** წერტილი რკალზე: at 0 მარცხენა ბოლოა, 1 მარჯვენა */
export function pointAt(frame: Frame, depth: number, at: number) {
  'worklet';
  const { r, angle, cx, cy } = circle(frame, depth);
  const q = -angle + 2 * angle * at;
  return { x: cx + r * Math.sin(q), y: cy + r * Math.cos(q) };
}

/** რკალის ნაწილი a-დან b-მდე; სულ პატარა ნაწილთან ღრიჭოც ვიწროვდება, რომ ძაფად მაინც ჩანდეს */
export function piece(frame: Frame, depth: number, a: number, b: number, gap = true) {
  'worklet';
  const { r, angle, cx, cy } = circle(frame, depth);
  const cut = gap ? Math.min(GAP / 2 / (2 * angle * r), (b - a) * 0.24) : 0;
  const [from, to] = [a + (a > 0.001 ? cut : 0), b - (b < 0.999 ? cut : 0)];
  if (to <= from) return 'M0 0';
  const at = (p: number) => {
    const q = -angle + 2 * angle * p;
    return `${(cx + r * Math.sin(q)).toFixed(2)} ${(cy + r * Math.cos(q)).toFixed(2)}`;
  };
  return `M${at(from)}A${r.toFixed(1)} ${r.toFixed(1)} 0 ${(to - from) * 2 * angle > Math.PI ? 1 : 0} 0 ${at(to)}`;
}
