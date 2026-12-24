import { memo, useEffect, useImperativeHandle, useRef, type ComponentRef, type Ref } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { faceLabel, type Face } from '../faces';
import { money } from '../money';
import { FaceIcon } from './Face';
import { Bounce, Press, Rise, OUT, SOFT } from './motion';
import { pastel, useTheme } from './theme';
import { Txt } from './Txt';

export type Column = { face: Face; total: number; prev: number };

export const COLUMN = { width: 76, pitch: 84, left: 16, chip: 58, bottom: 12, radius: 22 };
/** სვეტი ზრდისას მიზანს სცდება: ზემოთ ამდენი ადგილი რჩება */
const SPARE = 24;
export const stripHeight = (height: number) => height + SPARE + COLUMN.bottom;

export type ColumnsRef = {
  /** ასქროლებს სვეტამდე და აბრუნებს მისი ცენტრის x-ს */
  aim: (face: Face) => number;
  home: () => void;
};

/** კატეგორიების სვეტები. სიის ჩამოწევისას (p: 0 → 1) პატარა ღილაკებად იკეცება. */
export function Columns({ ref, columns, height, width, p, selected, opening, landed, onSelect, onScroll }: {
  ref: Ref<ColumnsRef>;
  columns: Column[];
  /** ყველაზე მაღალი სვეტი */
  height: number;
  /** ეკრანის სიგანე */
  width: number;
  p: SharedValue<number>;
  selected: Face | null;
  opening: boolean;
  /** სად დაეშვა ახალი თანხა: ეს ხატულა შეხტება */
  landed: { face: Face; id: number } | null;
  onSelect: (face: Face) => void;
  onScroll: (x: number) => void;
}) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const still = useReducedMotion();
  const max = Math.max(1, ...columns.map((c) => Math.max(c.total, c.prev)));
  const total = columns.reduce((n, c) => n + c.total, 0);
  const content = columns.length * COLUMN.pitch + 24;

  useImperativeHandle(ref, () => ({
    aim: (face) => {
      const centre = COLUMN.left + Math.max(0, columns.findIndex((c) => c.face === face)) * COLUMN.pitch + COLUMN.width / 2;
      const x = Math.max(0, Math.min(content - width, centre - width / 2));
      scroll.current?.scrollTo({ x, animated: !still });
      return centre - x;
    },
    home: () => scroll.current?.scrollTo({ x: 0, animated: !still }),
  }));

  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      onScroll={(e) => onScroll(e.nativeEvent.contentOffset.x)}
      scrollEventThrottle={32}
      contentContainerStyle={{ width: Math.max(content, width) }}
    >
      {columns.map((c, i) => (
        <Bar
          key={c.face}
          face={c.face}
          total={c.total}
          prev={c.prev}
          percent={total ? Math.round((c.total / total) * 100) : 0}
          index={i}
          max={max}
          height={height}
          p={p}
          on={selected === c.face}
          dim={selected !== null && selected !== c.face}
          opening={opening}
          beat={landed?.face === c.face ? landed.id : 0}
          settle={landed ? 380 : 0}
          onSelect={onSelect}
        />
      ))}
    </ScrollView>
  );
}

const Bar = memo(function Bar({ face, total, prev, percent, index, max, height, p, on, dim, opening, beat, settle, onSelect }: {
  face: Face; total: number; prev: number; percent: number; index: number; max: number; height: number;
  p: SharedValue<number>; on: boolean; dim: boolean; opening: boolean; beat: number; settle: number; onSelect: (face: Face) => void;
}) {
  const t = useTheme();
  const tall = Math.max(72, (total / max) * height);
  const before = (prev / max) * height;
  const x = useSharedValue(COLUMN.left + index * COLUMN.pitch);
  const h = useSharedValue(0);
  const ghost = useSharedValue(0);
  const light = useSharedValue(1);
  const wait = opening ? 120 + index * 70 : 0;

  // ახალი თანხის შემდეგ სვეტი ჯერ იზრდება და მხოლოდ მერე იცვლის ადგილს
  useEffect(() => { x.set(withDelay(settle, withTiming(COLUMN.left + index * COLUMN.pitch, { duration: 500, easing: OUT }))); }, [index]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { h.set(withDelay(wait, withTiming(tall, { duration: 750, easing: SOFT }))); }, [tall]); // eslint-disable-line react-hooks/exhaustive-deps -- დაყოვნება მხოლოდ გახსნისასაა
  useEffect(() => { ghost.set(withDelay(wait, withTiming(before > 78 ? before : 0, { duration: 600, easing: OUT }))); }, [before]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { light.set(withTiming(dim ? 0.26 : 1, { duration: 300 })); }, [light, dim]);

  const placed = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const lit = useAnimatedStyle(() => ({ opacity: light.get() }));
  // სიმაღლე კი არ იცვლება, ფერადი ფილა ჩაცურდება ჩამოჭრილ ფანჯარაში: სქროლისას განლაგება თავიდან არ ითვლება
  const block = useAnimatedStyle(() => ({ transform: [{ translateY: height + SPARE - (h.get() * (1 - p.get()) + COLUMN.chip * p.get()) }] }));
  // დასაჭერი ადგილი ერთხელ იცვლება, შუა გზაზე
  const touch = useAnimatedStyle(() => ({ height: p.get() > 0.5 ? COLUMN.chip : tall }));
  const label = useAnimatedStyle(() => ({ transform: [{ translateY: 14 * p.get() }] }));
  const share = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - p.get() * 2.4) }));
  const outline = useAnimatedStyle(() => ({ height: ghost.get(), opacity: ghost.get() > 44 ? Math.max(0, 1 - p.get() * 3) : 0 }));

  return (
    <Animated.View exiting={FadeOut.duration(300)} style={[styles.column, { height: height + SPARE }, placed]}>
      <Animated.View style={[styles.fill, lit]}>
        <View style={styles.window}>
          <Animated.View style={[styles.block, { height: height + 2 * SPARE, backgroundColor: pastel(t, face) }, block]} />
        </View>
        <Animated.View style={[styles.ghost, { borderColor: t.dash }, outline]} />
        <Animated.View style={[styles.touch, touch]}>
          <Press
            onPress={() => onSelect(face)}
            to={1}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${faceLabel(face)} ${money(total)}, ${percent}%`}
            accessibilityHint={on ? 'ყველა ჩანაწერის ჩვენება' : 'მხოლოდ ამ კატეგორიის ჩვენება'}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        <Animated.View style={[styles.label, label]} aria-hidden>
          <Rise delay={opening ? 260 + index * 70 : 60} y={16} scale={0.6} ms={520} spring style={{ alignItems: 'center' }}>
            <Bounce beat={on ? 'on' : beat} by={on ? 1.45 : 1.7}><FaceIcon face={face} /></Bounce>
            <Txt tight weight="bold" numberOfLines={1} style={{ lineHeight: 18 }}>{money(total < 100 ? total : Math.round(total / 100) * 100)}</Txt>
            <Animated.View style={share}><Txt tight size={12} color={t.ink} style={styles.percent}>{percent}%</Txt></Animated.View>
          </Rise>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  column: { position: 'absolute', left: 0, bottom: COLUMN.bottom, width: COLUMN.width, pointerEvents: 'box-none' },
  fill: { ...StyleSheet.absoluteFill, pointerEvents: 'box-none' },
  window: { ...StyleSheet.absoluteFill, borderRadius: COLUMN.radius, overflow: 'hidden', pointerEvents: 'none' },
  block: { position: 'absolute', left: 0, right: 0, top: 0, borderRadius: COLUMN.radius },
  ghost: { position: 'absolute', left: 0, right: 0, bottom: 0, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: COLUMN.radius, pointerEvents: 'none' },
  touch: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  label: { position: 'absolute', left: 0, right: 0, bottom: 9, pointerEvents: 'none' },
  percent: { lineHeight: 15, opacity: 0.72 },
});
