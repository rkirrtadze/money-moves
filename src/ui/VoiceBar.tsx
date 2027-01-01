import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { faceOf } from '../faces';
import { fullMoney } from '../money';
import type { Expense } from '../types';
import { Chip } from './Glyph';
import { Rise, type ViewRef } from './motion';
import { C, EDGE, themed } from './theme';
import { Txt } from './Txt';
import { where, type Point } from './where';

// ხმის ჩაწერის ნაწილები ქვედა ზოლში.

/** რამდენ ხანს ჩანს ამოცნობილი, სანამ ნიშნები გაფრინდება */
const READ_MS = 1250;
/** ამაზე მეტი ერთად არ ეტევა */
const SHOWN = 5;

/** ხმის სიმაღლე 0-დან 1-მდე, რბილად. ჩაწერის გარეშე თითქმის ნულია. */
export function useLoudness(level: () => number, listening: boolean) {
  const loud = useSharedValue(0);
  useEffect(() => {
    if (!listening) return loud.set(withTiming(0, { duration: 300 }));
    const timer = setInterval(() => loud.set(withTiming(level(), { duration: 140 })), 90);
    return () => clearInterval(timer);
  }, [listening]); // eslint-disable-line react-hooks/exhaustive-deps -- level ყოველთვის მიმდინარე ჩანაწერს კითხულობს
  return loud;
}

/** შავი ხაზები, რომლებიც ხმაზე იზრდება. from — რომელი ხაზიდან გრძელდება, რომ ორი მხარე ერთნაირად არ მოძრაობდეს. */
export function Bars({ loud, on, from }: { loud: SharedValue<number>; on: boolean; from: number }) {
  const still = useReducedMotion();
  const beat = useSharedValue(0);
  useEffect(() => {
    if (!on || still) return;
    beat.set(withRepeat(withTiming(1, { duration: 1400, easing: Easing.linear }), -1));
    return () => cancelAnimation(beat);
  }, [beat, on, still]);
  return <View style={styles.bars} aria-hidden>{[0, 1, 2, 3, 4].map((i) => <Bar key={i} i={i + from} loud={loud} beat={beat} />)}</View>;
}
function Bar({ i, loud, beat }: { i: number; loud: SharedValue<number>; beat: SharedValue<number> }) {
  const growing = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.14 + (0.1 + 0.76 * loud.get()) * (0.45 + 0.55 * Math.abs(Math.sin(Math.PI * (2 * beat.get() + i * 0.37)))) }] }));
  return <Animated.View style={[styles.bar, growing]} />;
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
  return <Txt size={16} weight="semibold" color={C.black}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</Txt>;
}

/** ვერ გამოვიდა: მიზეზი ზოლის თავზე */
export const Problem = ({ text }: { text: string }) => (
  <Rise key={text} delay={0} y={40} scale={0.8} ms={480} spring style={styles.problem}>
    <Txt size={16} weight="semibold" color={C.black} style={{ textAlign: 'center' }}>{text}</Txt>
  </Rise>
);

/** ამოცნობილი ზოლის თავზე ამოდის და იქიდან ღიმილზე მიფრინავს */
export function Heard({ items, left, onShown }: {
  items: Expense[]; /** სცენის მარცხენა კიდე */ left: number;
  onShown: (items: Expense[], from: (Point | null)[]) => void;
}) {
  const icons = useRef<(ViewRef | null)[]>([]);
  useEffect(() => {
    const timer = setTimeout(async () => {
      const from = await Promise.all(items.map((_, i) => where(icons.current[i] ?? null, left)));
      onShown(items, from);
    }, READ_MS);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- ერთხელ, გამოჩენისას
  return (
    <>
      {items.slice(0, SHOWN).map((e, i) => (
        <Rise key={e.id} delay={i * 130} y={60} scale={0.5} ms={560} spring style={styles.item}>
          <View ref={(node) => { icons.current[i] = node; }} collapsable={false}><Chip face={faceOf(e)} /></View>
          <Txt size={18} weight="bold" color={C.black} numberOfLines={1} style={{ flex: 1 }}>{e.name}</Txt>
          <Txt size={18} weight="bold" color={C.black}>{fullMoney(e)}</Txt>
        </Rise>
      ))}
      {items.length > SHOWN && <Rise delay={SHOWN * 130} y={40} style={styles.more}><Txt size={14} weight="semibold" color={C.black}>და კიდევ {items.length - SHOWN}</Txt></Rise>}
    </>
  );
}

const styles = themed(() => ({
  bars: { flex: 1, height: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly' },
  bar: { width: 4, height: 34, borderRadius: 1, backgroundColor: C.black },
  problem: { maxWidth: 340, borderRadius: 18, paddingHorizontal: 20, paddingVertical: 14, backgroundColor: C.white, ...EDGE },
  item: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, padding: 10, paddingRight: 16, backgroundColor: C.white, ...EDGE },
  more: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: C.white, ...EDGE },
}));
