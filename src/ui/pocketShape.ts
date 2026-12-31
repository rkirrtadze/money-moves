// ჯიბის ფორმა 300×330 ველზე. fat: −0.35 ცარიელია, 1 სავსე; gap: რამდენად ღიაა პირი.

export const FIELD = { width: 300, height: 330 };
/** კუპიურები: ადგილი ჯიბეში და დახრა */
export const NOTES = [
  { color: '#8FE0B0', x: -52, turn: -13 }, { color: '#9CC9FF', x: 48, turn: 11 }, { color: '#FFD27A', x: -18, turn: -5 }, { color: '#C9B6FF', x: 24, turn: 6 },
  { color: '#FFB7A3', x: -68, turn: -19 }, { color: '#8FE0B0', x: 66, turn: 18 }, { color: '#9CC9FF', x: 2, turn: 1 },
];
export type Mood = 'ok' | 'short' | 'empty' | 'late';

/** როგორ გამოიყურება ჯიბე, როცა ხელფასის ეს ნაწილი დარჩა */
export function pose(part: number, mood: Mood) {
  return {
    fat: mood === 'empty' ? -0.35 : Math.max(-0.2, Math.min(1.1, (Math.sqrt(part) - 0.45) * 2)),
    mouth: { ok: 1, short: -0.6, empty: -1.2, late: 0.15 }[mood],
    worry: mood === 'short' || mood === 'empty' ? 1 : 0,
    notes: mood === 'empty' ? 0 : Math.max(1, Math.min(NOTES.length, Math.round(part * NOTES.length))),
  };
}

const p = (n: number) => {
  'worklet';
  return Math.round(n * 10) / 10;
};

export function shape(fat: number, gap: number) {
  'worklet';
  const b = 4 + 34 * fat;
  const l = 62 - fat * 8;
  const r = 238 + fat * 8;
  const o = gap * 16;
  const in_ = 26 - fat * 14;
  const k = 13;
  return {
    body: `M${p(l)} 108C${p(l - b)} 170 ${p(l - b * 1.1)} 232 ${p(l + in_)} 274Q150 ${p(318 + fat * 5)} ${p(r - in_)} 274C${p(r + b * 1.1)} 232 ${p(r + b)} 170 ${p(r)} 108Q150 ${p(108 + o * 1.6)} ${p(l)} 108Z`,
    back: `M${p(l + 2)} 112Q150 ${p(88 - o)} ${p(r - 2)} 112V130H${p(l + 2)}Z`,
    stitch: `M${p(l + k)} 146C${p(l - b * 0.8 + k)} 178 ${p(l - b + k)} 230 ${p(l + in_ + 10)} 266Q150 ${p(304 + fat * 5)} ${p(r - in_ - 10)} 266C${p(r + b - k)} 230 ${p(r + b * 0.8 - k)} 178 ${p(r - k)} 146M${p(l + 6)} 125Q150 ${p(126 + o * 2)} ${p(r - 6)} 125`,
    hem: `M${p(l - 5)} 104Q150 ${p(104 + o * 2)} ${p(r + 5)} 104Q${p(r + 9)} 118 ${p(r + 4)} 134Q150 ${p(136 + o * 2)} ${p(l - 4)} 134Q${p(l - 9)} 118 ${p(l - 5)} 104Z`,
  };
}

/** ღიმილი (1), სწორი (0) ან შეწუხებული (−1); გახსნილ ჯიბეს პირიც ღია აქვს */
export function mouthPath(mood: number, gap: number) {
  'worklet';
  const open = Math.max(0, gap) * 13;
  const y = p(226 - mood * 3);
  const line = `M126 ${y}Q150 ${p(226 + mood * 19 + open * 2)} 174 ${y}`;
  return mood > 0.5 || open > 2 ? `${line}Q150 ${p(226 + mood * 3 - open)} 126 ${y}Z` : line;
}

export function browPath(worry: number) {
  'worklet';
  const [low, mid, high] = [p(148 - worry * 2), p(142 - worry * 9), p(148 - worry * 13)];
  return `M96 ${low}Q114 ${mid} 132 ${high}M168 ${high}Q186 ${mid} 204 ${low}`;
}
