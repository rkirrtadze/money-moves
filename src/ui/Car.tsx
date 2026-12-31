import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Eye, type Eyes } from './Eye';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const INK = '#17171A';
const GLASS = '#CFE6FF';
/** ნახატის ველი: ბორბლები მიწას (0, 0)-ში ეხება */
const BOX = { left: -130, top: -156, width: 260, height: 166 };
const BODY = 'M-118 -34C-122 -66 -112 -78 -92 -80L-70 -82C-58 -132 -44 -146 -8 -146H12C46 -146 60 -128 74 -84C102 -80 120 -70 121 -44V-34C121 -24 116 -20 106 -20H-104C-113 -20 -118 -25 -118 -34Z';
const WHEEL = 25;

type Num = Pick<SharedValue<number>, 'get'>;
export type CarMotion = {
  /** ხტუნვა */ hop: Num; /** ჩაჯდომა */ squash: Num; /** ღია პირი */ gap: Num;
  /** ფარები */ beam: Num; /** გზაზე გავლილი, ნახატის ერთეულებში */ way: Num; /** აჩქარებისას უკან იხრება */ tilt: Num; eyes: Eyes;
};

/** ღიმილი; გაოცებულზე პირი უფრო იღება */
const smile = (gap: number) => {
  'worklet';
  const open = Math.max(0, gap) * 13;
  const y = (n: number) => Math.round(n * 10) / 10;
  return `M22 -62Q41 ${y(-45 + open * 1.7)} 60 -62Q41 ${y(-57 - open)} 22 -62Z`;
};

/** ცოცხალი მანქანა. x, y — სად დგას; k — მასშტაბი */
export function Car({ x, y, k, motion }: { x: number; y: number; k: number; motion: CarMotion }) {
  const { hop, squash, gap, beam, way, tilt, eyes } = motion;
  const jumping = useAnimatedStyle(() => {
    const s = squash.get() * 0.13 + Math.min(0, hop.get()) * 0.2;
    return { transform: [{ translateY: -Math.max(0, hop.get()) * 46 * k }, { rotate: `${tilt.get()}deg` }, { scaleX: 1 + s * 0.6 }, { scaleY: 1 - s }] };
  });
  const lips = useAnimatedProps(() => ({ d: smile(gap.get()) }));
  const lit = useAnimatedStyle(() => ({ opacity: Math.min(1, beam.get() * 1.6) }));
  const rolling = useAnimatedStyle(() => ({ transform: [{ rotate: `${(way.get() / WHEEL) * 57.3}deg` }] }));

  const id = `car${useId().replace(/\W/g, '')}`;
  const field = { width: BOX.width * k, height: BOX.height * k };
  const viewBox = `${BOX.left} ${BOX.top} ${BOX.width} ${BOX.height}`;
  return (
    <View style={[styles.box, { left: x + BOX.left * k, top: y + BOX.top * k, ...field }]}>
      <Svg style={styles.box} {...field} viewBox={viewBox}><Ellipse cx={2} cy={1} rx={122} ry={8} fill={INK} opacity={0.22} /></Svg>
      <Animated.View style={[StyleSheet.absoluteFill, styles.base, jumping]}>
        <Animated.View style={[styles.box, { left: (112 - BOX.left) * k, top: (-94 - BOX.top) * k }, lit]}>
          <Svg width={120 * k} height={82 * k} viewBox="112 -94 120 82">
            <Defs><LinearGradient id={`${id}l`}><Stop offset="0" stopColor="#FFF1B8" stopOpacity={0.95} /><Stop offset="1" stopColor="#FFF1B8" stopOpacity={0} /></LinearGradient></Defs>
            <Path d="M118 -62L230 -92V-14L118 -44Z" fill={`url(#${id}l)`} />
          </Svg>
        </Animated.View>
        <Svg style={styles.box} {...field} viewBox={viewBox}>
          <Defs><LinearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FF7A6B" /><Stop offset="1" stopColor="#E23A4B" /></LinearGradient></Defs>
          <Path d={BODY} fill={`url(#${id}b)`} />
          <Path d="M-70 -84L-62 -110C-56 -128 -44 -133 -14 -133V-84ZM-4 -133H12C38 -133 48 -116 60 -84H-4Z" fill={GLASS} />
          <Path d="M-60 -92L-46 -122L-36 -124L-52 -88Z" fill="#FFFFFF" opacity={0.7} />
          <Path d="M-9 -80V-28M-74 -80C-78 -60 -76 -44 -66 -28" fill="none" stroke={INK} strokeOpacity={0.16} strokeWidth={2.6} />
          <Rect x={-32} y={-72} width={17} height={6} rx={3} fill={INK} opacity={0.28} />
          <Rect x={-120} y={-68} width={13} height={19} rx={6} fill="#C2283A" />
          <Ellipse cx={114} cy={-56} rx={8} ry={12} fill="#FFF1B8" />
          <Path d="M-120 -30H121V-27C121 -20 116 -16 108 -16H-106C-115 -16 -120 -20 -120 -27Z" fill="#3B3F4C" />
          <Path d="M-92 -20A30 30 0 0 1 -32 -20ZM38 -20A30 30 0 0 1 98 -20Z" fill="#23232A" />
          <Ellipse cx={2} cy={-58} rx={10} ry={6} fill="#FFFFFF" opacity={0.33} />
          <Ellipse cx={80} cy={-58} rx={10} ry={6} fill="#FFFFFF" opacity={0.33} />
          <AnimatedPath animatedProps={lips} fill="#7A1F33" stroke={INK} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
        {[[17, -101], [47, -99]].map(([ex, ey]) => <Eye key={ex} x={ex - BOX.left} y={ey - BOX.top} rx={15} ry={19} pupil={8.5} k={k} eyes={eyes} />)}
      </Animated.View>
      {[-62, 68].map((wx) => (
        <Animated.View key={wx} style={[styles.box, { left: (wx - WHEEL - BOX.left) * k, top: (-23 - WHEEL - BOX.top) * k }, rolling]}>
          <Svg width={2 * WHEEL * k} height={2 * WHEEL * k} viewBox="-25 -25 50 50">
            <Circle r={25} fill="#23232A" />
            <Circle r={15} fill="#E9EDF5" />
            {[0, 72, 144, 216, 288].map((a) => <Rect key={a} x={-2.4} y={-13} width={4.8} height={9} rx={2} fill="#8D97AB" transform={`rotate(${a})`} />)}
            <Circle r={4.4} fill="#5B6478" />
          </Svg>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', left: 0, top: 0 },
  /** ხტება და იჭყლიტება ბორბლებიდან */
  base: { transformOrigin: `50% ${(-BOX.top / BOX.height) * 100}%` },
});
