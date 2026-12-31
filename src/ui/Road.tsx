import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Line, Path } from 'react-native-svg';
import type { CarKind, CarStop } from '../car';
import { buzzTap } from '../haptics';
import { Bursts, useBursts } from './Bursts';
import { Car } from './Car';
import { STOP_BOX, StopArt } from './CarStops';
import { useEyes } from './Eye';
import { kick, spring } from './motion';
import { DAY, Far, GROUND, Middle, Near, NIGHT, TILE } from './roadArt';
import { useTheme } from './theme';

/** მანძილი გაჩერებებს შორის */
const STEP = 236;
const DRIVE = spring(26, 9.5);
const SQUASH = [190, 10] as const;
const HOP = [170, 10] as const;
const GAP = [190, 13] as const;
/** რა ჩანს ნახატიდან და სად დგას მანქანა */
const PAGE = { width: 372, top: 40, height: 260, x: 166, y: 288, scale: 0.72 };
const CARD = { width: 260, top: 128, height: 162, x: 112, y: 287, scale: 0.62 };
/** პატარა ფილის ძირი: მარცხნივ ზემოთ თანხა წერია, ამიტომ მანქანა მარჯვნივ დგას */
const TILE_VIEW = { width: 250, top: 186, height: 112, x: 174, y: 287, scale: 0.52 };
/** რამდენი გაჩერებიდან მოდის გახსნისას */
const FROM = { page: 4, card: 2 };
/** მხოლოდ ახლო გაჩერებები იხატება */
const NEAR = FROM.page + 1;
const DRIVE_MS = 1050;

/**
 * თვის გზა: ყოველი ხარჯი გაჩერებაა. მანქანა `at` გაჩერებასთან მიდის, ახალ ხარჯზე კი რეაგირებს.
 * კადრების ციკლი არ აქვს: ფენები ერთხელ იხატება და მერე მხოლოდ სრიალებს.
 */
export function Road({ stops, at, width, view = 'page', live, opening, label, onAt }: {
  stops: CarStop[]; at: number; width: number;
  /** ბარათსა და ფილაზე შეხებისა და თანხების გარეშეა */ view?: 'page' | 'card' | 'tile';
  live: boolean; opening: boolean; label?: string; onAt?: (at: number) => void;
}) {
  const t = useTheme();
  const still = useReducedMotion();
  const c = t.dark ? NIGHT : DAY;
  const small = view !== 'page';
  /** ფილაზე მხოლოდ გზა და მანქანაა */
  const bare = view === 'tile';
  const v = { page: PAGE, card: CARD, tile: TILE_VIEW }[view];
  const k = width / v.width;
  const last = stops.length - 1;
  const jump = opening && !still;

  /** სად არის მანქანა: 0 პირველი გაჩერებაა, 1 მეორე */
  const pos = useSharedValue(jump ? Math.max(0, at - (small ? FROM.card : FROM.page)) : at);
  const goal = useSharedValue(at);
  const hop = useSharedValue(0);
  const squash = useSharedValue(0);
  const gap = useSharedValue(0);
  const beam = useSharedValue(0);
  const tilt = useDerivedValue(() => Math.max(-2, Math.min(2, (pos.get() - goal.get()) * 2.5)));
  const way = useDerivedValue(() => (pos.get() * STEP) / v.scale);
  const { look, eyes } = useEyes(live && !still);
  const { list, burst } = useBursts();

  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, run: () => void) => { timers.current.push(setTimeout(run, ms)); };
  const flash = () => beam.set(withSequence(withTiming(1, { duration: 80 }), withDelay(350, withTiming(0, { duration: 500 }))));
  /** მანქანის ცენტრი ნახატში */
  const [cx, cy] = [v.x, v.y - 62 * v.scale];
  const react = (kind: CarKind) => {
    if (kind === 'fuel') {
      look(6, 5);
      squash.set(kick(0.8, 0, SQUASH));
      gap.set(kick(0.9, 0, GAP));
      later(520, () => hop.set(kick(0.2, 0, HOP)));
    } else if (kind === 'service') {
      burst('stars', cx, cy);
      squash.set(kick(0.7, 0, SQUASH));
      later(420, () => { burst('stars', cx, cy); squash.set(kick(-0.6, 0, SQUASH)); });
      later(760, () => { hop.set(kick(0.45, 0, HOP)); gap.set(kick(0.7, 0, GAP)); flash(); });
    } else if (kind === 'wash') {
      burst('foam', cx, cy);
      gap.set(kick(0.5, 0, GAP));
      later(1150, () => { burst('stars', cx, cy); hop.set(kick(0.32, 0, HOP)); });
    } else {
      look(7, -6);
      squash.set(kick(0.35, 0, SQUASH));
      flash();
    }
  };
  const honk = () => {
    buzzTap();
    if (still) return;
    hop.set(kick(0.45, 0, HOP));
    gap.set(kick(0.6, 0, GAP));
    flash();
  };

  const held = useRef(false);
  const drive = (to: number, velocity = 0) => {
    goal.set(to);
    pos.set(withSpring(to, { ...DRIVE, velocity }));
  };
  const seen = useRef<Set<string> | null>(null);
  const was = useRef(at);
  const ids = stops.map((s) => s.expense.id).join();
  useEffect(() => {
    const before = seen.current;
    seen.current = new Set(stops.map((s) => s.expense.id));
    const moved = was.current !== at;
    was.current = at;
    if (!before) {
      if (jump) pos.set(withDelay(small ? 0 : 250, withSpring(at, DRIVE)));
      return;
    }
    if (held.current) return;
    if (moved) drive(at);
    if (still) return;
    if (moved) burst('smoke', v.x - 122 * v.scale, v.y - 22 * v.scale);
    const { expense, kind } = stops[at];
    if (at === last && !before.has(expense.id)) later(moved ? DRIVE_MS : 200, () => react(kind));
  }, [at, ids]); // eslint-disable-line react-hooks/exhaustive-deps -- მხოლოდ გაჩერების ან ხარჯების შეცვლისას

  // გზა თითს მიჰყვება, გაშვებისას კი უახლოეს გაჩერებასთან ჩერდება
  const start = useRef(0);
  const near = (n: number) => Math.max(0, Math.min(last, Math.round(n)));
  const step = STEP * k * 0.87;
  const drag = usePanGesture({
    enabled: !!onAt,
    runOnJS: true,
    activeOffsetX: [-6, 6],
    failOffsetY: [-12, 12],
    onActivate: () => { held.current = true; start.current = pos.get(); },
    onUpdate: (e) => {
      if (!held.current) return;
      const to = Math.max(-0.25, Math.min(last + 0.25, start.current - e.translationX / step));
      goal.set(to);
      pos.set(to);
      onAt?.(near(to));
    },
    onDeactivate: (e) => {
      if (!held.current) return;
      held.current = false;
      const speed = -e.velocityX / step;
      const to = near(start.current - e.translationX / step + speed * 0.18);
      onAt?.(to);
      drive(to, speed);
    },
    onFinalize: () => { if (held.current) { held.current = false; drive(at); } },
  });

  const sliding = useAnimatedStyle(() => ({ transform: [{ translateX: (v.x - pos.get() * STEP) * k }] }));
  const dashes = useAnimatedStyle(() => ({ transform: [{ translateX: -((((pos.get() * STEP) % 62) + 62) % 62) * k }] }));
  const scene = (
    <View style={[styles.scene, { width, height: v.height * k }, view === 'card' && { borderRadius: 20, backgroundColor: c.sky }]}>
      {!bare && (
        <>
          <Svg style={styles.layer} width={width} height={60 * k} viewBox={`0 ${v.top} ${v.width} 60`}>
            <Path d={small ? 'M170 160h36a8 8 0 0 0 0-16 13 13 0 0 0-25-3 10 10 0 0 0-11 19Z' : 'M20 84h52a12 12 0 0 0 0-24 20 20 0 0 0-38-4 15 15 0 0 0-14 28ZM300 74h44a10 10 0 0 0 0-20 17 17 0 0 0-32-4 12 12 0 0 0-12 24Z'} fill="#FFFFFF" opacity={c.cloud} />
          </Svg>
          <Layer pos={pos} speed={0.12} from={44} top={v.top} k={k}><Far c={c} /></Layer>
          <Layer pos={pos} speed={0.3} from={170} top={v.top} k={k}><Middle c={c} /></Layer>
          <Layer pos={pos} speed={0.62} from={164} top={v.top} k={k}><Near c={c} /></Layer>
        </>
      )}
      <View style={[styles.layer, { top: (246 - v.top) * k, width, height: 60 * k, backgroundColor: bare ? t.path : c.road, borderTopWidth: bare ? 0 : 4 * k, borderColor: c.edge }]} />
      <Animated.View style={[styles.layer, { top: (276 - v.top) * k }, dashes]}>
        <Svg width={(v.width + 124) * k} height={8 * k} viewBox={`0 0 ${v.width + 124} 8`}>
          <Line x1={4} x2={v.width + 124} y1={4} y2={4} stroke="#FFFFFF" strokeWidth={5} strokeDasharray="34 28" strokeLinecap="round" />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.layer, { top: (GROUND - v.top) * k }, sliding]}>
        {!bare && stops.map((s, i) => Math.abs(i - at) <= NEAR && <Place key={s.expense.id} stop={s} i={i} k={k} pos={pos} plain={small} />)}
      </Animated.View>
      <Car x={v.x * k} y={(v.y - v.top) * k} k={v.scale * k} motion={{ hop, squash, gap, beam, way, tilt, eyes }} />
      <Bursts list={list} k={k} top={v.top} />
    </View>
  );
  if (small) return <View style={styles.quiet} aria-hidden>{scene}</View>;
  return (
    <GestureDetector gesture={drag} touchAction="pan-y">
      <Pressable
        onPress={honk}
        accessibilityRole="adjustable"
        accessibilityLabel="თვის გზა"
        accessibilityValue={{ text: label }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onAt?.(near(at + (e.nativeEvent.actionName === 'increment' ? 1 : -1)))}
        collapsable={false}
      >
        <View style={styles.quiet}>{scene}</View>
      </Pressable>
    </GestureDetector>
  );
}

/** ფონის ფენა: რაც უფრო შორსაა, მით ნელა მოძრაობს */
function Layer({ pos, speed, from, top, k, children }: { pos: SharedValue<number>; speed: number; /** ფენის ზედა კიდე */ from: number; top: number; k: number; children: ReactNode }) {
  const going = useAnimatedStyle(() => ({ transform: [{ translateX: -((((pos.get() * STEP + 90) * speed) % TILE + TILE) % TILE) * k }] }));
  const height = GROUND - from;
  return (
    <Animated.View style={[styles.layer, { top: (from - top) * k }, going]}>
      <Svg width={2 * TILE * k} height={height * k} viewBox={`0 ${from} ${2 * TILE} ${height}`}>{children}</Svg>
    </Animated.View>
  );
}

/** გაჩერება: მანქანა რომ უახლოვდება, იზრდება */
function Place({ stop, i, k, pos, plain }: { stop: CarStop; i: number; k: number; pos: SharedValue<number>; plain?: boolean }) {
  const growing = useAnimatedStyle(() => ({ transform: [{ scale: plain ? 1 : 1.04 + Math.max(0, 1 - Math.abs(i - pos.get()) * 1.6) * 0.3 }] }));
  const { left, top, width, height } = STOP_BOX;
  return (
    <Animated.View style={[styles.layer, styles.base, { left: (i * STEP + left) * k, top: top * k, width: width * k, height: height * k }, growing]}>
      <StopArt stop={stop} k={k} plain={plain} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scene: { overflow: 'hidden' },
  layer: { position: 'absolute', left: 0, top: 0 },
  base: { transformOrigin: `50% ${(-STOP_BOX.top / STOP_BOX.height) * 100}%` },
  quiet: { pointerEvents: 'none' },
});
