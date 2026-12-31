import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { faceOf } from '../faces';
import { fullMoney } from '../money';
import type { Expense } from '../types';
import { FaceCircle } from './Face';
import { Drift } from './Glow';
import { Rise, type ViewRef } from './motion';
import { VOICE, useTheme } from './theme';
import { Txt } from './Txt';
import { where, type Point } from './where';

// ხმის ჩაწერა ქვედა ზოლში: ზოლი ლურჯ წყლად იქცევა, ეკრანი კი ადგილზე რჩება.

export const BAR = 66;
/** მიკროფონის სიგანე რგოლიანად: წყალი აქედან იშლება */
const SOURCE = 82;
/** რამდენ ხანს ჩანს ამოცნობილი, სანამ ხატულები გაფრინდება */
const READ_MS = 1250;
/** ამაზე მეტი ერთად არ ეტევა */
const SHOWN = 5;

/** ხმის სიმაღლე 0-დან 1-მდე, რბილად. ჩაწერის გარეშე ოდნავ მოძრაობს. */
export function useLoudness(level: () => number, listening: boolean) {
  const loud = useSharedValue(0);
  useEffect(() => {
    if (!listening) return loud.set(withTiming(0.2, { duration: 300 }));
    const timer = setInterval(() => loud.set(withTiming(level(), { duration: 140 })), 90);
    return () => clearInterval(timer);
  }, [listening]); // eslint-disable-line react-hooks/exhaustive-deps -- level ყოველთვის მიმდინარე ჩანაწერს კითხულობს
  return loud;
}

/** ნათება ეკრანის ქვემოდან: ხმაზე იზრდება */
export function Aura({ open, loud, width, busy }: { open: SharedValue<number>; loud: SharedValue<number>; width: number; busy: boolean }) {
  const size = width * 0.88;
  const rising = useAnimatedStyle(() => ({
    opacity: 0.85 * open.get(),
    transform: [{ translateY: 120 * (1 - open.get()) }, { scale: 1 + 0.4 * loud.get() }],
  }));
  return (
    <Animated.View exiting={FadeOut.duration(300)} aria-hidden style={styles.aura}>
      <Animated.View style={[styles.rising, rising]}>
        <Drift color={VOICE.sky} size={size} left={-0.36 * size} top={0.4 * size} to={[0.14, -0.07, 1.05]} ms={busy ? 1100 : 5000} />
        <Drift color={VOICE.deep} size={size} left={0.07 * size} top={0.36 * size} to={[-0.12, 0.05, 1.08]} ms={busy ? 1100 : 6500} />
        <Drift color={VOICE.violet} size={size} left={width - 0.68 * size} top={0.4 * size} to={[-0.1, -0.06, 1.04]} ms={busy ? 1100 : 4400} />
      </Animated.View>
    </Animated.View>
  );
}

/** ტალღების ფენები უკნიდან წინ: ფერი, ზედაპირი სიჩუმეში, რამდენს სწევს ხმა, სიმაღლე, ერთი გავლის დრო და მხარე */
const LAYERS = [
  { color: VOICE.back, rest: 15, lift: 11, height: 13, ms: 4000, way: 1 },
  { color: VOICE.middle, rest: 26, lift: 14, height: 11, ms: 3000, way: -1 },
  { color: VOICE.front, rest: 45, lift: 18, height: 9, ms: 2300, way: 1 },
] as const;

/** წყალი მიკროფონიდან ორივე მხარეს იშლება და ზოლს ავსებს */
export function Waves({ open, loud, width, busy }: { open: SharedValue<number>; loud: SharedValue<number>; width: number; busy: boolean }) {
  const spreading = useAnimatedStyle(() => ({ opacity: Math.min(1, open.get() * 5), width: SOURCE + (width - SOURCE) * open.get() }));
  // შიგთავსი ადგილზე დგას, მხოლოდ ჭრილი იზრდება
  const still = useAnimatedStyle(() => ({ transform: [{ translateX: -((width - SOURCE) / 2) * (1 - open.get()) }] }));
  return (
    <Animated.View exiting={FadeOut.duration(300)} aria-hidden style={styles.pool}>
      <Animated.View style={[styles.water, spreading]}>
        <Animated.View style={[{ width, height: BAR }, still]}>
          <Svg width={width} height={BAR} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="water" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={VOICE.top} />
                <Stop offset="1" stopColor={VOICE.back} />
              </LinearGradient>
            </Defs>
            <Rect width={width} height={BAR} fill="url(#water)" />
          </Svg>
          {LAYERS.map((layer) => <Wave key={layer.color} loud={loud} width={width} busy={busy} {...layer} />)}
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

function Wave({ loud, width, busy, color, rest, lift, height, ms, way }: { loud: SharedValue<number>; width: number; busy: boolean } & (typeof LAYERS)[number]) {
  const p = useSharedValue(0);
  useEffect(() => {
    // სიჩქარე იცვლება, ტალღა კი იმავე ადგილიდან აგრძელებს
    const from = p.get() % 1;
    p.set(from);
    p.set(withRepeat(withTiming(from + 1, { duration: busy ? 900 : ms, easing: Easing.linear }), -1));
    return () => cancelAnimation(p);
  }, [p, busy, ms]);
  const flowing = useAnimatedStyle(() => {
    const at = p.get() % 1;
    return { transform: [{ translateX: -width * (way > 0 ? at : 1 - at) }, { translateY: rest - lift * loud.get() }] };
  });
  const half = width / 4;
  const line = `M0 0 q${half / 2} ${-height} ${half} 0 ${`t${half} 0 `.repeat(7)}`;
  return (
    <Animated.View style={[styles.layer, flowing]}>
      <Svg width={width * 2} height={BAR + 20} viewBox={`0 -10 ${width * 2} ${BAR + 20}`}>
        <Path d={`${line}V${BAR + 10} H0 Z`} fill={color} />
      </Svg>
    </Animated.View>
  );
}

/** რამდენი წამია ვუსმენთ */
export function Clock() {
  const [from] = useState(Date.now);
  const [now, setNow] = useState(from);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.floor((now - from) / 1000);
  return <Txt size={16} weight="semibold" color={VOICE.ink} style={{ fontVariant: ['tabular-nums'] }}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</Txt>;
}

/** ვერ გამოვიდა: მიზეზი ზოლის თავზე */
export function Problem({ text }: { text: string }) {
  const t = useTheme();
  return (
    <Rise key={text} delay={0} y={40} scale={0.8} ms={480} spring style={[styles.problem, { backgroundColor: t.raise, boxShadow: t.shadow }]}>
      <Txt size={16} weight="semibold" style={{ textAlign: 'center' }}>{text}</Txt>
    </Rise>
  );
}

/** ამოცნობილი ზოლის თავზე ამოდის და იქიდან თავის სვეტში მიფრინავს */
export function Heard({ items, left, onShown }: {
  items: Expense[]; /** სცენის მარცხენა კიდე */ left: number;
  onShown: (items: Expense[], from: (Point | null)[]) => void;
}) {
  const t = useTheme();
  const icons = useRef<(ViewRef | null)[]>([]);
  useEffect(() => {
    const timer = setTimeout(async () => {
      const from = await Promise.all(items.map((_, i) => where(icons.current[i] ?? null, left)));
      onShown(items, from);
    }, READ_MS);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- ერთხელ, გამოჩენისას
  const box = { backgroundColor: t.raise, boxShadow: t.shadow };
  return (
    <>
      {items.slice(0, SHOWN).map((e, i) => (
        <Rise key={e.id} delay={i * 130} y={60} scale={0.5} ms={560} spring style={[styles.item, box]}>
          <View ref={(node) => { icons.current[i] = node; }} collapsable={false}><FaceCircle face={faceOf(e)} size={46} icon={28} /></View>
          <Txt size={20} weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>{e.name}</Txt>
          <Txt size={20} weight="bold">{fullMoney(e)}</Txt>
        </Rise>
      ))}
      {items.length > SHOWN && (
        <Rise delay={SHOWN * 130} y={40} style={[styles.more, box]}><Txt size={14} weight="semibold">და კიდევ {items.length - SHOWN}</Txt></Rise>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  aura: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 300, zIndex: 5, pointerEvents: 'none' },
  rising: { flex: 1, transformOrigin: 'bottom' },
  pool: { ...StyleSheet.absoluteFill, alignItems: 'center', pointerEvents: 'none' },
  water: { height: BAR, borderRadius: BAR / 2, overflow: 'hidden' },
  layer: { position: 'absolute', left: 0, top: -10 },
  problem: { maxWidth: 330, borderRadius: 24, paddingHorizontal: 20, paddingVertical: 14 },
  item: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 32, padding: 8, paddingRight: 20 },
  more: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8 },
});
