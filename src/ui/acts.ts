import type { Face } from '../faces';

/** ხატულის პოზა დროის მომენტში (at: 0–1). turn — გრადუსი, tall / wide — გაწელვა */
export type Pose = { at: number; x?: number; y?: number; turn?: number; wide?: number; tall?: number; fade?: number };
/** ნაწილაკი ხატულის ირგვლივ. x, y — საიდან, ხატულის ცენტრიდან; dx, dy — რამდენს გაივლის */
export type Bit = {
  color: string; size: number; shape?: 'dot' | 'soft' | 'ring';
  x: number; y: number; dx?: number; dy?: number;
  /** ზომა დასაწყისში და ბოლოს */ from?: number; to?: number;
  delay: number; ms: number;
  /** ჩნდება და ქრება; ამის გარეშე მხოლოდ ქრება */ swell?: boolean;
};
/** hang — ზემოდან ჰკიდია და ისე ქანაობს */
export type Act = { ms: number; poses: Pose[]; bits?: Bit[]; hang?: boolean };

const turns = (...list: number[]): Pose[] => list.map((turn, i) => ({ at: i / (list.length - 1), turn }));
const sparks = (colors: string[], count: number, delay: number): Bit[] =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 2 * Math.PI - Math.PI / 2;
    const far = 24 + (i % 3) * 7;
    return { color: colors[i % colors.length], size: 5 + (i % 2) * 2, x: 0, y: 0, dx: Math.cos(angle) * far, dy: Math.sin(angle) * far, to: 0.3, delay, ms: 640 };
  });

const HOP: Act = { ms: 760, poses: [{ at: 0 }, { at: 0.25, wide: 1.18, tall: 0.78 }, { at: 0.5, y: -14, wide: 0.92, tall: 1.12 }, { at: 0.75, wide: 1.12, tall: 0.86 }, { at: 1 }] };
const DRIVE: Act = {
  ms: 1150,
  poses: [{ at: 0 }, { at: 0.18, x: -5, turn: -5 }, { at: 0.45, x: 38, fade: 0 }, { at: 0.46, x: -38, fade: 0 }, { at: 0.85, x: 4, turn: 4 }, { at: 1 }],
  bits: [{ color: '#8C8C96', size: 9, x: -18, y: 6, dx: -12, from: 0.4, to: 1.6, delay: 200, ms: 520 }],
};
const COINS: Act = { ms: 760, poses: [{ at: 0 }, { at: 0.4, wide: 1.3, tall: 1.3, turn: -8 }, { at: 1 }], bits: sparks(['#FFC93C', '#F2A900'], 10, 120) };

/** ფული ისრის მიმართულებით გადის და ბრუნდება; ჩარიცხული იქიდანვე მოდის */
const SEND: Act = { ms: 900, poses: [{ at: 0 }, { at: 0.2, x: -4, y: 4 }, { at: 0.55, x: 13, y: -13 }, { at: 1 }] };
const RECEIVE: Act = { ms: 900, poses: [{ at: 0 }, { at: 0.35, x: 13, y: -13 }, { at: 0.7, x: -3, y: 3, wide: 1.08, tall: 0.92 }, { at: 1 }] };

/** რას აკეთებს თითოეული ხატულა, როცა ეხები ან ახალი თანხა მოდის */
export const ACTS: Record<Face, Act> = {
  cafe: {
    ms: 1500,
    poses: [{ at: 0 }, { at: 0.2, turn: -14 }, { at: 0.45, turn: -14 }, { at: 0.62, turn: 6 }, { at: 0.78 }, { at: 1 }],
    bits: [-7, 1, 9].map((x, i) => ({ color: '#A08468', size: 15, shape: 'soft', x, y: -11, dx: i % 2 ? 5 : -5, dy: -22, from: 0.5, to: 1.5, delay: i * 170, ms: 1150, swell: true })),
  },
  transport: DRIVE,
  car: DRIVE,
  utilities: {
    ms: 1200,
    poses: [{ at: 0 }, { at: 0.3, wide: 1.22, tall: 1.22 }, { at: 0.7, wide: 1.12, tall: 1.12 }, { at: 1 }],
    bits: [{ color: '#FFCE28', size: 60, shape: 'soft', x: 0, y: 0, from: 0.7, delay: 0, ms: 380, swell: true }, { color: '#FFCE28', size: 60, shape: 'soft', x: 0, y: 0, delay: 320, ms: 880, swell: true }],
  },
  telecom: {
    ms: 1000,
    poses: [...turns(0, -13, 13, -13, 13, -9, 9, 0).map((p) => ({ ...p, at: p.at * 0.62 })), { at: 1 }],
    bits: [0, 240].map((delay) => ({ color: '#4B8BE8', size: 32, shape: 'ring', x: 0, y: 0, from: 0.7, to: 1.6, delay, ms: 760 })),
  },
  health: { ms: 820, poses: [{ at: 0 }, { at: 0.5, y: -14, turn: 200 }, { at: 1, turn: 360 }] },
  home: HOP,
  other: HOP,
  market: {
    ms: 1000,
    poses: [{ at: 0 }, { at: 0.25, x: -13, turn: -10 }, { at: 0.5, x: 13, turn: 8 }, { at: 0.75, x: -4 }, { at: 1 }],
    bits: ['#E5484D', '#F5A524', '#46A758'].map((color, i) => ({ color, size: 8, x: i * 7 - 7, y: -36, dy: 30, to: 0.7, delay: 180 + i * 130, ms: 560, swell: true })),
  },
  fuel: {
    ms: 1050,
    poses: [{ at: 0 }, { at: 0.25, turn: -24 }, { at: 0.5, turn: -24 }, { at: 0.75, turn: 8 }, { at: 1 }],
    bits: [0, 1, 2].map((i) => ({ color: '#E8833A', size: 6, x: -15, y: -3, dx: -3, dy: 22, from: 0.4, delay: 260 + i * 170, ms: 460, swell: true })),
  },
  clothes: { ms: 1150, hang: true, poses: turns(0, 18, -15, 10, -6, 0) },
  beauty: {
    ms: 1000,
    poses: [{ at: 0 }, { at: 0.2, wide: 1.1, tall: 0.82 }, { at: 0.45, wide: 0.96, tall: 1.08 }, { at: 0.65, wide: 1.06, tall: 0.92 }, { at: 1 }],
    bits: [-9, 0, 10].map((x, i) => ({ color: '#F08CC0', size: 9 - i, shape: 'ring', x, y: -10, dx: i % 2 ? 4 : -4, dy: -26, from: 0.4, to: 1.2, delay: 160 + i * 130, ms: 700 })),
  },
  education: { ms: 960, poses: [{ at: 0 }, { at: 0.15, wide: 1.1, tall: 0.86 }, { at: 0.5, y: -20, turn: 180 }, { at: 0.85, turn: 360, wide: 1.08, tall: 0.9 }, { at: 1, turn: 360 }] },
  travel: DRIVE,
  fun: { ms: 820, poses: turns(0, -26, 6, -20, 4, 0) },
  gifts: {
    ms: 980,
    poses: [...turns(0, -11, 11, -11, 11).map((p) => ({ ...p, at: p.at * 0.55 })), { at: 0.72, y: -15, wide: 1.18, tall: 1.18 }, { at: 0.86, wide: 1.1, tall: 0.88 }, { at: 1 }],
    bits: sparks(['#F04F78', '#FFC93C', '#4B8BE8', '#46A758'], 10, 520),
  },
  transfer: SEND,
  transferIn: RECEIVE,
  salary: COINS,
  income: COINS,
  unknown: { ms: 760, poses: turns(0, -20, 16, -10, 0) },
};

/** მთელი ხანგრძლივობა, ბოლო ნაწილაკის ჩათვლით */
export const actLength = ({ ms, bits = [] }: Act) => Math.max(ms, ...bits.map((b) => b.delay + b.ms));

/** პოზა მოცემულ მომენტში: მეზობელ პოზებს შორის რბილად გადადის */
export function poseAt(poses: Pose[], p: number): Required<Pose> {
  'worklet';
  let i = 1;
  while (i < poses.length - 1 && p > poses[i].at) i++;
  const a = poses[i - 1];
  const b = poses[i];
  const s = Math.max(0, Math.min(1, (p - a.at) / (b.at - a.at)));
  const k = s * s * (3 - 2 * s);
  const mix = (from: number, to: number) => from + (to - from) * k;
  return {
    at: p, x: mix(a.x ?? 0, b.x ?? 0), y: mix(a.y ?? 0, b.y ?? 0), turn: mix(a.turn ?? 0, b.turn ?? 0),
    wide: mix(a.wide ?? 1, b.wide ?? 1), tall: mix(a.tall ?? 1, b.tall ?? 1), fade: mix(a.fade ?? 1, b.fade ?? 1),
  };
}
