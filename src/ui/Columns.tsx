import { memo, useEffect, useImperativeHandle, useRef, useState, type ComponentRef, type Ref } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import Animated, { Easing, FadeOut, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { faceLabel, type Face } from '../faces';
import { money } from '../money';
import { COLUMN, columnMax, columnTall } from './lights';
import { LiveFace } from './LiveFace';
import { Press, Rise, OUT, SOFT } from './motion';
import { useTheme } from './theme';
import { Tint } from './Tint';
import { Txt } from './Txt';

export type Column = { face: Face; total: number; prev: number };

/** სვეტი ზრდისას მიზანს სცდება: ზემოთ ამდენი ადგილი რჩება */
const SPARE = 24;
const SWING = Easing.inOut(Easing.quad);
/** რამდენ მეზობლამდე აღწევს ტალღა */
const REACH = 4;
/** ბიძგი: საიდან მოდის და რა ძალით. 0 — მხოლოდ ხატულა მოძრაობს */
type Wave = { id: number; face: Face | null; force: number; landed: number };
export const stripHeight = (height: number) => height + SPARE + COLUMN.bottom;

export type ColumnsRef = {
  /** ასქროლებს სვეტამდე და აბრუნებს მისი ცენტრის x-ს */
  aim: (face: Face) => number;
  home: () => void;
};

/** კატეგორიების სვეტები. შეხება და ახალი თანხა სვეტს ჟელესავით არხევს, მეზობლებსაც გადაეცემა. სიის ჩამოწევისას (p: 0 → 1) პატარა ღილაკებად იკეცება. */
export function Columns({ ref, columns, height, width, p, slide, selected, opening, landed, onSelect, onScroll }: {
  ref: Ref<ColumnsRef>;
  columns: Column[];
  /** ყველაზე მაღალი სვეტი */
  height: number;
  /** ეკრანის სიგანე */
  width: number;
  p: SharedValue<number>;
  /** რამდენით არის სვეტები გვერდზე გადაწეული: შუქიც მათ მიჰყვება */
  slide: SharedValue<number>;
  selected: Face | null;
  opening: boolean;
  /** სად დაეშვა ახალი თანხა: ტალღა აქედან იწყება */
  landed: { face: Face; id: number } | null;
  onSelect: (face: Face) => void;
  onScroll: (x: number) => void;
}) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const still = useReducedMotion();
  const max = columnMax(columns);
  const total = columns.reduce((n, c) => n + c.total, 0);
  const content = columns.length * COLUMN.pitch + 24;

  const [wave, setWave] = useState<Wave>({ id: 0, face: null, force: 0, landed: 0 });
  if (landed && landed.id !== wave.landed) setWave({ id: wave.id + 1, face: landed.face, force: 1, landed: landed.id });
  const source = columns.findIndex((c) => c.face === wave.face);
  // გახსნისას ყველაზე დიდი კატეგორიის ხატულა გვესალმება
  const biggest = columns[0]?.face;
  useEffect(() => {
    if (!opening || !biggest) return;
    const timer = setTimeout(() => setWave((w) => (w.id ? w : { ...w, id: 1, face: biggest, force: 0 })), 1300);
    return () => clearTimeout(timer);
  }, [opening, biggest]);
  const select = (face: Face) => {
    setWave((w) => ({ ...w, id: w.id + 1, face, force: 0.45 }));
    onSelect(face);
  };

  useImperativeHandle(ref, () => ({
    aim: (face) => {
      const centre = COLUMN.left + Math.max(0, columns.findIndex((c) => c.face === face)) * COLUMN.pitch + COLUMN.width / 2;
      const x = Math.max(0, Math.min(content - width, centre - width / 2));
      scroll.current?.scrollTo({ x, animated: !still });
      return centre - x;
    },
    home: () => scroll.current?.scrollTo({ x: 0, animated: !still }),
  }));

  const sliding = useAnimatedScrollHandler((e) => {
    slide.set(e.contentOffset.x);
    scheduleOnRN(onScroll, e.contentOffset.x);
  });

  return (
    <Animated.ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      onScroll={sliding}
      scrollEventThrottle={16}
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
          wave={wave.id}
          away={source < 0 ? REACH + 1 : i - source}
          force={wave.force}
          settle={landed ? 380 : 0}
          onSelect={select}
        />
      ))}
    </Animated.ScrollView>
  );
}

const Bar = memo(function Bar({ face, total, prev, percent, index, max, height, p, on, dim, opening, wave, away, force, settle, onSelect }: {
  face: Face; total: number; prev: number; percent: number; index: number; max: number; height: number;
  p: SharedValue<number>; on: boolean; dim: boolean; opening: boolean; settle: number; onSelect: (face: Face) => void;
  wave: number; /** რამდენი სვეტით არის ტალღის წყაროდან; უარყოფითი — მარცხნივ */ away: number; force: number;
}) {
  const t = useTheme();
  const tall = columnTall(total, max, height);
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

  // ჟელე: სვეტი იჭყლიტება, იწელება და წყნარდება; მეზობლებს ტალღა გვიან და სუსტად მიდის
  const jelly = useSharedValue(0);
  const [seen] = useState(wave);
  const far = Math.abs(away);
  const push = far > REACH ? 0 : force / (1 + far * 1.15);
  useEffect(() => {
    if (wave === seen || !push) return;
    jelly.set(withDelay(far * 60, withSequence(...[1, -0.57, 0.27, 0].map((k) => withTiming(k * push, { duration: 190, easing: SWING })))));
  }, [wave]); // eslint-disable-line react-hooks/exhaustive-deps -- მხოლოდ ახალ ტალღაზე
  const side = Math.sign(away);

  const placed = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const lit = useAnimatedStyle(() => ({
    opacity: light.get(),
    transform: [{ translateX: side * 5 * jelly.get() }, { scaleX: 1 + 0.13 * jelly.get() }, { scaleY: 1 - 0.15 * jelly.get() }],
  }));
  // ფერის გადასვლა სვეტის ხილულ სიმაღლეს მიჰყვება
  const shade = useAnimatedStyle(() => ({ transform: [{ scaleY: (h.get() * (1 - p.get()) + COLUMN.chip * p.get()) / height }] }));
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
          <Animated.View style={[styles.block, { height: height + 2 * SPARE }, block]}>
            <Animated.View style={[styles.shade, { height }, shade]}><Tint face={face} radius={0} /></Animated.View>
            <View style={[styles.edge, { boxShadow: `inset 0px 2px 0px ${t.dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.75)'}` }]} />
          </Animated.View>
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
            <LiveFace face={face} beat={away === 0 ? wave : 0} />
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
  fill: { ...StyleSheet.absoluteFill, transformOrigin: 'bottom', pointerEvents: 'box-none' },
  window: { ...StyleSheet.absoluteFill, borderRadius: COLUMN.radius, overflow: 'hidden', pointerEvents: 'none' },
  block: { position: 'absolute', left: 0, right: 0, top: 0, borderRadius: COLUMN.radius, overflow: 'hidden' },
  shade: { position: 'absolute', left: 0, right: 0, top: 0, transformOrigin: 'top' },
  edge: { ...StyleSheet.absoluteFill, borderRadius: COLUMN.radius },
  ghost: { position: 'absolute', left: 0, right: 0, bottom: 0, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: COLUMN.radius, pointerEvents: 'none' },
  touch: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  label: { position: 'absolute', left: 0, right: 0, bottom: 9, pointerEvents: 'none' },
  percent: { lineHeight: 15, opacity: 0.72 },
});
