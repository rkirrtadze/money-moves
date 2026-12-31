import type { ReactNode } from 'react';
import { G, Path, Rect } from 'react-native-svg';

// თბილისი გზის უკან: 744 სიგანის ფილები, რომლებიც მეორდება. მიწა 250-ზეა. ღამით ფანჯრები ანათებს.

export const TILE = 744;
export const GROUND = 250;

type Colors = { far: string; tower: string; fort: string; roofs: string; near: string; walls: string[]; tops: string[]; window: string; trunk: string; leaf: string; road: string; edge: string; sky: string; cloud: number };
export const DAY: Colors = {
  far: '#C9D9F5', tower: '#8FA6D2', fort: '#B3C5EA', roofs: '#A9BBE2', near: '#BFE3C4',
  walls: ['#FFE1C9', '#D9E7FF', '#FFD3DA', '#FFF0C2', '#D6F1E0'], tops: ['#C9694F', '#5E7FC4', '#B9516E', '#B98336', '#3F8F68'],
  window: '#FFFFFF', trunk: '#8A6A52', leaf: '#4FA873', road: '#4A4F5E', edge: 'rgba(255,255,255,0.55)', sky: '#DCE9FF', cloud: 0.9,
};
export const NIGHT: Colors = {
  far: '#26345A', tower: '#566A9C', fort: '#34456F', roofs: '#3D5080', near: '#1F4034',
  walls: ['#5C473C', '#3C4A66', '#5E3F4A', '#5A4F34', '#36524A'], tops: ['#8A4A39', '#40588A', '#7C3A4D', '#7A5A2A', '#2F6249'],
  window: '#FFD98A', trunk: '#4B3B30', leaf: '#2C6B49', road: '#2E313B', edge: 'rgba(255,255,255,0.25)', sky: '#1A2745', cloud: 0.12,
};

const wave = (base: number, high: number, times: number, shift: number) => {
  let d = `M0 300V${base}`;
  for (let x = 0; x <= TILE; x += 12) {
    const a = (x / TILE) * Math.PI * 2 * times;
    d += `L${x} ${(base - high * Math.sin(a + shift) - high * 0.35 * Math.sin(a * 2 + shift * 2)).toFixed(1)}`;
  }
  return `${d}V300Z`;
};
const MOUNTAIN = wave(190, 26, 1, 0.4);
const HILL = wave(224, 13, 2, 1.7);
/** x, სიგანე, სიმაღლე */
const HOUSES = [[56, 44, 38], [104, 36, 52], [318, 50, 40], [504, 38, 50], [546, 46, 34]];
const TREES = [[60, 0.9], [86, 0.65], [330, 1], [520, 0.8], [700, 0.95]];

/** ერთი და იგივე ფილა ორჯერ, რომ გადაბმა არასდროს გამოჩნდეს */
const Twice = ({ children }: { children: ReactNode }) => <>{children}<G transform={`translate(${TILE} 0)`}>{children}</G></>;

/** მთები, ანძა და ნარიყალა */
export const Far = ({ c }: { c: Colors }) => (
  <Twice>
    <Path d={MOUNTAIN} fill={c.far} />
    <Path d="M150 168L158 66L166 168M153 130H163M155 104H161M158 66V46" fill="none" stroke={c.tower} strokeWidth={2.6} strokeLinecap="round" />
    <Path d="M153 98a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z" fill={c.tower} />
    <Path d="M468 214V178h8v-7h9v7h9v-7h9v7h26v-14h7v-7h9v7h9v-7h9v7h7v14h28v-7h9v7h8v36Z" fill={c.fort} />
    <Path d="M536 157l19-17 19 17Z" fill={c.roofs} />
  </Twice>
);

/** ძველი სახლები აივნებით */
export const Middle = ({ c }: { c: Colors }) => (
  <Twice>
    <Path d={HILL} fill={c.near} />
    {HOUSES.map(([x, w, h], i) => (
      <G key={x} transform={`translate(${x} 240)`}>
        <Rect y={-h} width={w} height={h} fill={c.walls[i]} />
        <Path d={`M-4 ${-h}L${w / 2} ${-h - 15}L${w + 4} ${-h}Z`} fill={c.tops[i]} />
        <Rect x={4} y={9 - h} width={w - 8} height={12} rx={2} fill={c.window} opacity={0.85} />
        {[0, 1, 2, 3].map((n) => <Rect key={n} x={6 + (n * (w - 14)) / 3} y={9 - h} width={2} height={12} fill={c.tops[i]} />)}
        <Rect x={w / 2 - 5} y={-14} width={10} height={14} rx={2} fill={c.tops[i]} opacity={0.7} />
      </G>
    ))}
  </Twice>
);

export const Near = ({ c }: { c: Colors }) => (
  <Twice>
    {TREES.map(([x, s]) => (
      <G key={x} transform={`translate(${x} ${GROUND}) scale(${s})`}>
        <Rect x={-3} y={-20} width={6} height={20} fill={c.trunk} />
        <Path d="M0 -84C16 -62 18 -34 12 -18H-12C-18 -34 -16 -62 0 -84Z" fill={c.leaf} />
      </G>
    ))}
  </Twice>
);
