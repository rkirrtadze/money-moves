import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { CarKind } from '../car';
import { Glyph } from './Glyph';
import { C, KIND } from './theme';

// ბრტყელი მანქანა. ყოველ გაჩერებაზე იმას აკეთებს, რაშიც გადაიხადე.

const BODY = 'M-116 -18V-46Q-116 -60 -102 -62L-72 -66L-46 -100Q-40 -108 -29 -108H30Q41 -108 48 -100L78 -65L102 -59Q117 -55 117 -41V-18Z';
const GLASS = 'M-60 -64L-37 -94Q-34 -97 -30 -97H28Q34 -97 38 -92L62 -64Z';
const WHEELS = [-64, 66];
/** ნახატის ჩარჩო; ნული გზაზე, მანქანის შუაშია */
const BOX = { x: -128, y: -116, width: 256, height: 120 };
export const carHeight = (width: number) => (width * BOX.height) / BOX.width;

const MovingPath = Animated.createAnimatedComponent(Path);
const MovingRect = Animated.createAnimatedComponent(Rect);

export type Act = { id: number; kind: CarKind };
/** რამდენ ხანს გრძელდება */
export const ACT_MS: Record<CarKind, number> = { fuel: 1700, wash: 1800, service: 1700, insurance: 1500, parking: 560, other: 560 };

/** მნიშვნელობა p მომენტში: at წერტილებს შორის to რბილად იცვლება */
function frames(p: number, at: readonly number[], to: readonly number[]) {
  'worklet';
  let i = 1;
  while (i < at.length - 1 && p > at[i]) i++;
  const q = Math.max(0, Math.min(1, (p - at[i - 1]) / (at[i] - at[i - 1])));
  return to[i - 1] + (to[i] - to[i - 1]) * q * q * (3 - 2 * q);
}

/** time — ქმედების მომენტი 0-დან 1-მდე; way — გავლილი გზა ბორბლებისთვის, გრადუსებში; lean — ძარის დახრა */
type Motion = { act: Act | null; time: SharedValue<number>; way: SharedValue<number>; lean: SharedValue<number> };

export function FlatCar({ width, under = C.bg, motion }: { width: number; /** რა ფერი ჩანს ბორბლის გარშემო */ under?: string; /** გვერდზე; ბარათზე მანქანა დგას */ motion?: Motion }) {
  const k = width / BOX.width;
  if (!motion) {
    return (
      <View style={{ width, height: carHeight(width) }} aria-hidden>
        <Paint k={k} />
        <Details k={k} under={under} />
        {WHEELS.map((x) => <View key={x} style={place(k, x - 21, -40, 42, 42)}><Wheel k={k} /></View>)}
      </View>
    );
  }
  return <Moving k={k} under={under} {...motion} />;
}

function Moving({ k, under, act, time, way, lean }: { k: number; under: string } & Motion) {
  const kind = act?.kind;
  const whole = useAnimatedStyle(() => {
    const p = time.get();
    if (kind === 'service') return { transform: [{ translateY: frames(p, [0, 0.26, 0.74, 1], [0, -30, -30, 0]) * k }, { scaleX: 1 }, { scaleY: 1 }] };
    if (kind === 'insurance') return { transform: [{ translateY: frames(p, [0, 0.36, 0.45, 0.6], [0, 0, 3, 0]) * k }, { scaleX: 1 }, { scaleY: 1 }] };
    if (kind === 'fuel') {
      const at = [0, 0.18, 0.31, 0.44, 0.57, 0.88];
      return { transform: [{ translateY: 0 }, { scaleX: frames(p, at, [1, 1, 1.015, 1, 1.015, 1]) }, { scaleY: frames(p, at, [1, 1, 0.97, 1.02, 0.98, 1]) }] };
    }
    if (kind === 'other' || kind === 'parking') return { transform: [{ translateY: frames(p, [0, 0.18, 0.5, 0.82, 1], [0, 2, -20, 2, 0]) * k }, { scaleX: 1 }, { scaleY: 1 }] };
    return { transform: [{ translateY: 0 }, { scaleX: 1 }, { scaleY: 1 }] };
  });
  const body = useAnimatedStyle(() => ({ transform: [{ rotate: `${lean.get()}deg` }] }));
  const rolling = useAnimatedStyle(() => ({ transform: [{ rotate: `${way.get() + (kind === 'service' ? frames(time.get(), [0, 0.24, 0.76, 1], [0, 0, 540, 540]) : 0)}deg` }] }));
  return (
    <View style={{ width: BOX.width * k, height: BOX.height * k }} aria-hidden>
      {kind === 'service' && <Lift k={k} time={time} />}
      <Animated.View style={[StyleSheet.absoluteFill, styles.ground, whole]}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.ground, body]}>
          <Paint k={k} />
          {kind === 'fuel' && <Filling k={k} time={time} />}
          {kind === 'wash' && <Gloss k={k} time={time} />}
          <Details k={k} under={under} />
        </Animated.View>
        {WHEELS.map((x) => <Animated.View key={x} style={[place(k, x - 21, -40, 42, 42), rolling]}><Wheel k={k} /></Animated.View>)}
      </Animated.View>
      {kind === 'fuel' && <Hose k={k} time={time} />}
      {kind === 'wash' && <Wash k={k} time={time} />}
      {kind === 'service' && <Wrench k={k} time={time} />}
      {kind === 'insurance' && <Dome k={k} time={time} />}
    </View>
  );
}

const place = (k: number, x: number, y: number, width: number, height: number) =>
  ({ position: 'absolute', left: (x - BOX.x) * k, top: (y - BOX.y) * k, width: width * k, height: height * k }) as const;

/** ნახატის ნაწილი: ჩარჩო მანქანის კოორდინატებშია */
function Art({ k, x, y, w, h, children }: { k: number; x: number; y: number; w: number; h: number; children: ReactNode }) {
  return <Svg style={place(k, x, y, w, h)} width={w * k} height={h * k} viewBox={`${x} ${y} ${w} ${h}`}>{children}</Svg>;
}
const whole = { x: BOX.x, y: BOX.y, w: BOX.width, h: BOX.height };

const Paint = ({ k }: { k: number }) => <Art k={k} {...whole}><Path d={BODY} fill={C.red} /></Art>;

const Details = ({ k, under }: { k: number; under: string }) => (
  <Art k={k} {...whole}>
    <Path d={GLASS} fill={C.black} />
    <Defs><ClipPath id="glass"><Path d={GLASS} /></ClipPath></Defs>
    <G clipPath="url(#glass)"><Path d="M-46 -58L-22 -102M8 -58L32 -102M22 -58L46 -102" stroke="#3D3D3D" strokeWidth={7} /></G>
    <Path d="M-14 -98V-62" stroke={C.red} strokeWidth={9} />
    <Path d="M-14 -62V-22M-38 -50H-28M20 -50H30M-116 -34H-90M92 -34H117" stroke={C.black} strokeWidth={5} />
    <Rect x={100} y={-53} width={20} height={13} rx={3} fill={C.yellow} />
    <Rect x={-119} y={-53} width={12} height={13} rx={3} fill={C.black} />
    {WHEELS.map((x) => <Circle key={x} cx={x} cy={-19} r={24} fill={under} />)}
  </Art>
);

const Wheel = ({ k }: { k: number }) => (
  <Svg width={42 * k} height={42 * k} viewBox="-21 -21 42 42">
    <Circle r={19} fill={C.black} stroke="#3A3A3A" strokeWidth={3} />
    <Circle r={9} fill={C.white} />
    <Path d="M0 -9V9M-9 0H9" stroke={C.black} strokeWidth={3} />
  </Svg>
);

type Part = { k: number; time: SharedValue<number> };

const HOSE = 'M-64 -146C-64 -118 -152 -134 -150 -92C-149 -62 -128 -52 -108 -52';
const HOSE_LENGTH = 178;
/** შლანგი აბრიდან ბაკამდე */
function Hose({ k, time }: Part) {
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: frames(time.get(), [0, 0.2, 0.7, 0.9], [HOSE_LENGTH, 0, 0, HOSE_LENGTH]) }));
  return <Art k={k} x={-160} y={-150} w={110} h={106}><MovingPath animatedProps={drawn} d={HOSE} fill="none" stroke={KIND.fuel} strokeWidth={9} strokeDasharray={[HOSE_LENGTH, HOSE_LENGTH]} /></Art>;
}
/** საწვავი ძარაში ადის */
function Filling({ k, time }: Part) {
  const level = useAnimatedProps(() => ({ y: -112 + frames(time.get(), [0.2, 0.72], [98, 0]), fillOpacity: frames(time.get(), [0.74, 1], [1, 0]) }));
  return (
    <Art k={k} {...whole}>
      <Defs><ClipPath id="tank"><Path d={BODY} /></ClipPath></Defs>
      <G clipPath="url(#tank)"><MovingRect animatedProps={level} x={-120} width={240} height={98} fill={KIND.fuel} /></G>
    </Art>
  );
}

const DROPS = [-76, -48, -18, 14, 46, 78];
const FOAM = [[-96, -62, 15], [-66, -76, 13], [-42, -104, 17], [-8, -112, 20], [28, -110, 16], [54, -92, 13], [78, -68, 15], [104, -58, 12]] as const;
function Wash({ k, time }: Part) {
  return (
    <>
      {DROPS.map((x, i) => <Drop key={x} k={k} time={time} x={x} i={i} />)}
      {FOAM.map(([x, y, r], i) => <Bubble key={x} k={k} time={time} x={x} y={y} r={r} i={i} />)}
    </>
  );
}
function Drop({ k, time, x, i }: Part & { x: number; i: number }) {
  const deep = i % 5 ? 34 : 62;
  const falling = useAnimatedStyle(() => {
    const at = (time.get() * ACT_MS.wash - ((i * 2) % 5) * 70) / 380;
    const p = at - Math.floor(at);
    return { opacity: at <= 0 || at >= 2 ? 0 : frames(p, [0, 0.2, 0.9, 1], [0, 1, 1, 0]), transform: [{ translateY: (-14 + (deep + 14) * p * p) * k }] };
  });
  return (
    <Animated.View style={[place(k, x - 9, -140, 18, 28), falling]}>
      <Svg width={18 * k} height={28 * k} viewBox="-9 0 18 28"><Path d="M0 0Q9 12 9 18A9 9 0 0 1 -9 18Q-9 12 0 0Z" fill={KIND.wash} /></Svg>
    </Animated.View>
  );
}
function Bubble({ k, time, x, y, r, i }: Part & { x: number; y: number; r: number; i: number }) {
  const growing = useAnimatedStyle(() => {
    const p = (time.get() * ACT_MS.wash - 240 - i * 45) / 900;
    return { opacity: p <= 0 || p >= 1 ? 0 : frames(p, [0.7, 1], [1, 0]), transform: [{ scale: frames(p, [0, 0.3, 0.7, 1], [0, 1.15, 1, 1.3]) }] };
  });
  return <Animated.View style={[place(k, x - r, y - r, 2 * r, 2 * r), { borderRadius: r * k, backgroundColor: i % 3 === 1 ? KIND.wash : C.foam }, growing]} />;
}
/** გარეცხილზე ბზინვა გადაირბენს */
function Gloss({ k, time }: Part) {
  const running = useAnimatedProps(() => {
    const s = frames(time.get(), [0.6, 0.98], [0, 330]);
    return { d: `M${-190 + s} -10L${-150 + s} -112H${-118 + s}L${-158 + s} -10ZM${-146 + s} -10L${-106 + s} -112H${-96 + s}L${-136 + s} -10Z`, fillOpacity: s > 1 ? 0.75 : 0 };
  });
  return (
    <Art k={k} {...whole}>
      <Defs><ClipPath id="gloss"><Path d={BODY} /></ClipPath></Defs>
      <G clipPath="url(#gloss)"><MovingPath animatedProps={running} fill={C.white} /></G>
    </Art>
  );
}

/** ხელოსანთან ამწე სწევს */
function Lift({ k, time }: Part) {
  const rising = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0.01, frames(time.get(), [0, 0.26, 0.74, 1], [0, 1, 1, 0])) }] }));
  return (
    <Animated.View style={[place(k, -72, -34, 144, 40), styles.ground, rising]}>
      <Svg width={144 * k} height={40 * k} viewBox="-72 -34 144 40">
        <Path d="M-48 4L48 -28M48 4L-48 -28" stroke={KIND.service} strokeWidth={8} />
        <Path d="M-66 -28H66" stroke={KIND.service} strokeWidth={9} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}
function Wrench({ k, time }: Part) {
  const turning = useAnimatedStyle(() => {
    const at = [0, 0.25, 0.42, 0.58, 0.75, 1];
    return { transform: [{ scale: frames(time.get(), at, [0, 1, 1, 1, 1, 0]) }, { rotate: `${frames(time.get(), at, [-60, 20, -45, 20, -45, 0])}deg` }] };
  });
  return <Animated.View style={[place(k, 74, -136, 48, 48), turning]}><Glyph kind="service" size={48 * k} color={KIND.service} /></Animated.View>;
}

const DOME_LENGTH = 450;
/** დაზღვევა გუმბათივით ეფარება */
function Dome({ k, time }: Part) {
  const drawn = useAnimatedProps(() => ({
    strokeDashoffset: frames(time.get(), [0, 0.38], [DOME_LENGTH, 0]),
    strokeWidth: frames(time.get(), [0.38, 0.5, 0.72], [8, 17, 8]),
    strokeOpacity: frames(time.get(), [0.72, 1], [1, 0]),
  }));
  return <Art k={k} x={-160} y={-142} w={320} h={150}><MovingPath animatedProps={drawn} d="M-146 4V-8A146 122 0 0 1 146 -8V4" fill="none" stroke={KIND.insurance} strokeDasharray={[DOME_LENGTH, DOME_LENGTH]} /></Art>;
}

/** ფარების შუქი */
export function Beam({ width }: { width: number }) {
  const k = width / BOX.width;
  return (
    <Art k={k} x={110} y={-96} w={194} h={104}>
      <Defs><LinearGradient id="beam" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={C.yellow} stopOpacity={C.light ? 0.85 : 0.36} /><Stop offset="1" stopColor={C.yellow} stopOpacity={0} /></LinearGradient></Defs>
      <Path d="M117 -46L300 -92V4H152Z" fill="url(#beam)" />
    </Art>
  );
}
/** სისწრაფის ხაზები მანქანის უკან */
export function Wind({ width }: { width: number }) {
  const k = width / BOX.width;
  return <Art k={k} x={-216} y={-90} w={90} h={64}><Path d="M-136 -84H-178M-140 -58H-212M-138 -32H-168" stroke={C.ink} strokeWidth={5} strokeLinecap="round" /></Art>;
}

const styles = StyleSheet.create({ ground: { transformOrigin: 'bottom' } });
