// ბრტყელი ჯიბე 220×230 ველზე. full: 0 ცარიელია, 1 სავსე; sag: რამდენად იწევა ქვემოთ პირი.

export const FIELD = { width: 220, height: 230 };
export const NOTES = 6;
/** ამის ქვემოთ კუპიურას ჯიბე ფარავს */
export const MOUTH = 140;

/** რამდენი კუპიურა ჩანს: სავსე ჯიბიდან ყველა, ბოლო ლარამდე კი ერთი მაინც */
export const notesIn = (left: number, amount: number) => (left <= 0 || amount <= 0 ? 0 : Math.min(NOTES, Math.ceil((left / amount) * NOTES)));
export const fullness = (left: number, amount: number) => Math.max(0, Math.min(1, 0.12 + (amount > 0 ? left / amount : 0) * 1.5));

/** სად დგას i-ური კუპიურა, როცა ჯიბეში n ცალია; სათავე ქვემოთ აქვს, ამიტომ მარაოსავით იშლება */
export function notePose(i: number, n: number) {
  if (i >= n) return { x: 110, y: 252, turn: 0 };
  const c = i - (n - 1) / 2;
  const tight = n > 4;
  return {
    x: 110 + c * (tight ? 12 : 19),
    y: 178 - 36 * Math.min(1, (n - 1) / 3) + Math.abs(c) * 6 - (i % 2) * 5,
    turn: n === 1 ? 7 : c * (tight ? 10 : 13),
  };
}

const p = (n: number) => {
  'worklet';
  return Math.round(n * 100) / 100;
};

export function shape(full: number, sag: number) {
  'worklet';
  const side = -7 + 16 * full;
  const lip = 6 + 14 * full;
  const low = -7 + 9 * full;
  const y = sag;
  return {
    front: `M14 ${p(82 + y)}Q110 ${p(82 + lip + y)} 206 ${p(82 + y)}C${p(206 + side * 1.7)} 106 206 126 206 150Q206 174 186 ${p(186 + low)}L122 ${p(222 + low)}Q110 ${p(228 + low)} 98 ${p(222 + low)}L34 ${p(186 + low)}Q14 174 14 150C14 126 ${p(14 - side * 1.7)} 106 14 ${p(82 + y)}Z`,
    stitch: `M26 ${p(98 + y)}C${p(26 - side * 1.5)} 118 26 130 26 149Q26 167 42 ${p(177 + low)}L103 ${p(211 + low)}Q110 ${p(215 + low)} 117 ${p(211 + low)}L178 ${p(177 + low)}Q194 167 194 149C194 130 ${p(194 + side * 1.5)} 118 194 ${p(98 + y)}`,
    hem: `M26 ${p(97 + y)}Q110 ${p(97 + lip + y)} 194 ${p(97 + y)}`,
  };
}
