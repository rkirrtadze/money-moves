import type { Face } from '../faces';

// სვეტების ზომები და შუქი, რომელიც მათგან ამოდის.

export const COLUMN = { width: 76, pitch: 84, left: 16, chip: 58, bottom: 12, radius: 22 };

/** ყველაზე დიდი თანხა მთელ სიმაღლეს იკავებს, ძალიან პატარაზე კი ხატულა და თანხა მაინც ეტევა */
export const columnTall = (total: number, max: number, height: number) => Math.max(72, (total / max) * height);
export const columnMax = (columns: { total: number; prev: number }[]) => Math.max(1, ...columns.map((c) => Math.max(c.total, c.prev)));

/** ერთი შუქი: x — სვეტის შუა, tall — სვეტის სიმაღლე, wide — რამდენჯერ განიერია ჩვეულებრივზე */
export type Light = { key: string; face: Face; x: number; tall: number; wide?: number };

/** დღიურში ყოველ სვეტს თავისი შუქი აქვს */
export function columnLights(columns: { face: Face; total: number; prev: number }[], height: number): Light[] {
  const max = columnMax(columns);
  return columns.map((c, i) => ({ key: c.face, face: c.face, x: COLUMN.left + i * COLUMN.pitch + COLUMN.width / 2, tall: columnTall(c.total, max, height) }));
}

/** ერთი ფერი: შუაში დიდი შუქი, გვერდებზე ორი პატარა */
const ONE = [[0.5, 150, 1.7], [0.16, 60, 1.1], [0.86, 90, 1.2]] as const;
/** სვეტების გარეშე ფერები მთელ სიგანეზე ნაწილდება */
export function pageLights(faces: Face[], width: number): Light[] {
  if (faces.length === 1) return ONE.map(([at, tall, wide], i) => ({ key: `${faces[0]}${i}`, face: faces[0], x: at * width, tall, wide }));
  const list = faces.slice(0, 5);
  return list.map((face, i) => ({ key: `${face}${i}`, face, x: ((i + 0.5) / list.length) * width, tall: 150 - i * (90 / list.length) }));
}

/** ფერი ცარიელ თვეში, როცა ჯერ არაფერია დასანათებელი */
export const REST: Face[] = ['telecom', 'fun', 'education'];
