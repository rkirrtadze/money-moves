import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { daysIn, monthName } from '../dates';
import { buzzTick } from '../haptics';
import { money } from '../money';
import type { Summary } from '../summary';
import { curve, heightAt } from './curve';
import { useTheme } from './theme';
import { Txt } from './Txt';

const HEIGHT = 170;
const PAD = 11;
const SMOOTH = Easing.out(Easing.cubic);

/** დაგროვილი ხარჯი დღეების მიხედვით. თითის გასმა არჩეულ დღეს აჩვენებს; აშვებისას onDay(null). end — მოსალოდნელი ჯამი თვის ბოლოს. */
export function MonthLine({ summary, end, onDay }: { summary: Summary; end?: number; onDay?: (day: number | null) => void }) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const { month, line, prevLine, prevMonth, out: { total } } = summary;
  const prevTotal = prevLine[prevLine.length - 1];
  const length = daysIn(month);
  const days = Math.max(length, prevLine.length);
  const step = Math.max(0, width - 2 * PAD) / (days - 1);

  const { now, before, goal } = useMemo(() => {
    const max = Math.max(1, total, prevTotal, end ?? 0);
    const y = (v: number) => HEIGHT - PAD - (v / max) * (HEIGHT - 30);
    return { now: line.map(y), before: prevLine.map(y), goal: end === undefined ? null : y(end) };
  }, [line, prevLine, total, prevTotal, end]);
  const path = curve(now, PAD, step);

  const still = useReducedMotion();
  const drawn = useSharedValue(still ? 1 : 0);
  /** თითის ქვეშ მყოფი დღის ინდექსი; -1 — თითი აშვებულია */
  const finger = useSharedValue(-1);
  const held = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    drawn.set(0);
    drawn.set(withTiming(1, { duration: 1000, easing: SMOOTH }));
  }, [drawn, still, month]);

  const last = now.length - 1;
  // ხაზი იხატება: მარჯვენა ნაწილს ფანჯრის კიდე ფარავს
  const window = useAnimatedStyle(() => ({ width: drawn.get() < 1 ? Math.min(width, PAD + drawn.get() * last * step) : width }));
  const dot = useAnimatedStyle(() => {
    const at = finger.get() >= 0 ? finger.get() : drawn.get() * last;
    return { transform: [{ translateX: PAD + at * step }, { translateY: heightAt(now, at) }] };
  });
  const cursor = useAnimatedStyle(() => ({ opacity: held.get(), transform: [{ translateX: PAD + Math.max(0, finger.get()) * step }] }));

  const pick = (x: number) => {
    const day = Math.max(1, Math.min(line.length, Math.round((x - PAD) / step) + 1));
    if (finger.get() !== day - 1) buzzTick();
    finger.set(day - 1);
    onDay?.(day);
  };
  // მხოლოდ გვერდზე გასმა: ზევით-ქვევით მოძრაობა გვერდს ჩვეულებრივად ასქროლებს
  const scrub = usePanGesture({
    enabled: !!onDay,
    runOnJS: true,
    activeOffsetX: [-6, 6],
    failOffsetY: [-12, 12],
    onActivate: (e) => { held.set(1); pick(e.x); },
    onUpdate: (e) => pick(e.x),
    onFinalize: () => {
      onDay?.(null);
      if (finger.get() < 0) return;
      held.set(withTiming(0, { duration: 300 }));
      finger.set(withTiming(last, { duration: 300, easing: SMOOTH }, (done) => { if (done) finger.set(-1); }));
    },
  });

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ marginTop: 12 }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`დაგროვილი ხარჯი: ${monthName(month)} ${money(total)}, ${monthName(prevMonth)} სულ ${money(prevTotal)}${end === undefined ? '' : `, თვის ბოლოს დაახლოებით ${money(end)}`}`}
    >
      <GestureDetector gesture={scrub} touchAction="pan-y">
        <View style={{ height: HEIGHT }} collapsable={false}>
          {width > 0 && (
            <>
              {prevTotal > 0 && (
                <Svg width={width} height={HEIGHT} fill="none" style={styles.layer}>
                  <Path d={curve(before, PAD, step)} stroke={t.dash} strokeWidth={2.5} strokeLinecap="round" strokeDasharray="2 7" />
                </Svg>
              )}
              {goal !== null && length > line.length && (
                <Svg width={width} height={HEIGHT} fill="none" style={styles.layer}>
                  <Path d={`M${PAD + last * step} ${now[last]}L${PAD + (length - 1) * step} ${goal}`} stroke={t.accent} strokeWidth={3} strokeLinecap="round" strokeDasharray="5 8" />
                  <Circle cx={PAD + (length - 1) * step} cy={goal} r={6} fill={t.bg} stroke={t.accent} strokeWidth={3} />
                </Svg>
              )}
              <Animated.View style={[styles.layer, window]}>
                <Svg width={width} height={HEIGHT} fill="none">
                  <Defs>
                    <LinearGradient id="month-fill" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0" stopColor={t.accent} stopOpacity={0.28} />
                      <Stop offset="1" stopColor={t.accent} stopOpacity={0} />
                    </LinearGradient>
                  </Defs>
                  <Path d={`${path}V${HEIGHT}H${PAD}Z`} fill="url(#month-fill)" />
                  <Path d={path} stroke={t.accent} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
              </Animated.View>
              <Animated.View style={[styles.cursor, { backgroundColor: t.dash }, cursor]} />
              <Animated.View style={[styles.dot, dot]}>
                <View style={[styles.halo, { backgroundColor: t.accent }]} />
                <View style={[styles.core, { backgroundColor: t.accent, borderColor: t.bg }]} />
              </Animated.View>
            </>
          )}
        </View>
      </GestureDetector>
      <View style={styles.axis}>
        {[1, 8, 15, 22, length].map((d) => <Txt key={d} size={12} color={t.softOnGlow}>{d}</Txt>)}
      </View>
      <View style={styles.legend}>
        <Key color={t.accent} label={monthName(month)} />
        {goal !== null && length > line.length && <Key color={t.accent} dots={2} label="მოსალოდნელი" />}
        {prevTotal > 0 && <Key color={t.dash} dots={3} label={monthName(prevMonth)} />}
      </View>
    </View>
  );
}

/** ნიმუში ისეთივეა, როგორიც ხაზი: მთლიანი ან რამდენიმე ნაწილად */
function Key({ color, label, dots }: { color: string; label: string; dots?: 2 | 3 }) {
  const t = useTheme();
  return (
    <View style={styles.key}>
      {dots
        ? <View style={styles.dashes}>{[0, 1, 2].slice(0, dots).map((i) => <View key={i} style={[styles.stroke, { width: dots === 2 ? 6 : 4, backgroundColor: color }]} />)}</View>
        : <View style={[styles.stroke, { backgroundColor: color }]} />}
      <Txt size={13} color={t.softOnGlow}>{label}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  cursor: { position: 'absolute', left: -0.75, top: 6, width: 1.5, height: HEIGHT - 6 },
  dot: { position: 'absolute', left: -16, top: -16, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: 32, height: 32, borderRadius: 16, opacity: 0.18 },
  core: { width: 19, height: 19, borderRadius: 9.5, borderWidth: 3 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 2, marginTop: 10 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dashes: { flexDirection: 'row', gap: 3 },
  stroke: { width: 14, height: 4, borderRadius: 2 },
});
