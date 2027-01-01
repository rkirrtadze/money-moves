import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Line, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import type { CarStop } from '../car';
import { buzzTap } from '../haptics';
import { money } from '../money';
import { ACT_MS, Beam, carHeight, FlatCar, Wind, type Act } from './FlatCar';
import { Glyph } from './Glyph';
import { spring } from './motion';
import { Around, Hero } from './Space';
import { C, EDGE, KIND, themed } from './theme';
import { Txt } from './Txt';

const HEIGHT = 312;
/** გზის ზედა კიდე */
const GROUND = 252;
/** მანძილი ხარჯებს შორის */
const STEP = 204;
const CAR = 194;
const DRIVE = spring(26, 9.5);
/** რამდენი ხარჯიდან მოდის გახსნისას; უფრო შორს მდგომი აბრა არ იხატება */
const FROM = 3;
const NEAR = FROM + 1;
/** ბორცვების ნახატი ამდენზე მეორდება */
const WAVE = 600;

/**
 * თვის გზა: ყოველი ხარჯი გზისპირა აბრაა. მანქანა at ხარჯთან მიდის, გზას მის ფერად ღებავს და იქ იმას აკეთებს, რაშიც გადაიხადე.
 * კადრების ციკლი არ აქვს: ფენები ერთხელ იხატება და მერე მხოლოდ სრიალებს.
 */
export function Road({ stops, at, width, label, onAt }: { stops: CarStop[]; at: number; width: number; label: string; onAt: (at: number) => void }) {
  const still = useReducedMotion();
  const last = stops.length - 1;
  /** სად დგას მანქანა ეკრანზე */
  const middle = Math.round(width * 0.415);
  /** სად არის გზაზე: 0 პირველი ხარჯია, 1 მეორე */
  const pos = useSharedValue(still ? at : Math.max(0, at - FROM));
  const goal = useSharedValue(at);
  const time = useSharedValue(0);
  const way = useDerivedValue(() => pos.get() * STEP * 3.6);
  const lean = useDerivedValue(() => Math.max(-3, Math.min(3, (goal.get() - pos.get()) * -3)));

  const id = stops[at].expense.id;
  const [acting, setAct] = useState<(Act & { stop: string }) | null>(null);
  // სხვა ხარჯისკენ დაძრულ მანქანას ძველი ქმედება აღარ მიჰყვება
  const act = acting?.stop === id ? acting : null;
  const count = useRef(0);
  const arrive = (i: number) => {
    const stop = stops[i];
    if (!stop || still) return;
    const { kind } = stop;
    count.current += 1;
    time.set(0);
    setAct({ id: count.current, kind, stop: stop.expense.id });
    time.set(withTiming(1, { duration: ACT_MS[kind], easing: Easing.linear }));
  };
  /** გზაშია: ქმედება მხოლოდ მისვლისას იწყება */
  const driving = useSharedValue(false);
  const held = useSharedValue(false);
  useAnimatedReaction(
    () => driving.get() && !held.get() && Math.abs(pos.get() - goal.get()) < 0.05,
    (there, before) => {
      if (!there || before) return;
      driving.set(false);
      scheduleOnRN(arrive, Math.round(goal.get()));
    },
  );
  const drive = (to: number, velocity = 0) => {
    if (Math.abs(pos.get() - to) > 0.05) time.set(0);
    driving.set(true);
    goal.set(to);
    pos.set(withSpring(to, { ...DRIVE, velocity }));
  };

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      pos.set(withDelay(260, withSpring(at, DRIVE)));
      // ჯერ ბარათიდან მოფრინავს
      setTimeout(() => driving.set(true), 620);
    } else if (!held.get()) drive(at);
  }, [at, id]); // eslint-disable-line react-hooks/exhaustive-deps -- მხოლოდ სხვა ხარჯთან გადასვლისას

  // გზა თითს მიჰყვება, გაშვებისას კი უახლოეს ხარჯთან ჩერდება
  const start = useRef(0);
  const near = (n: number) => Math.max(0, Math.min(last, Math.round(n)));
  const drag = usePanGesture({
    runOnJS: true,
    activeOffsetX: [-6, 6],
    failOffsetY: [-12, 12],
    onActivate: () => { held.set(true); start.current = pos.get(); time.set(0); setAct(null); },
    onUpdate: (e) => {
      const to = Math.max(-0.25, Math.min(last + 0.25, start.current - e.translationX / STEP));
      goal.set(to);
      pos.set(to);
      onAt(near(to));
    },
    onDeactivate: (e) => {
      const speed = -e.velocityX / STEP;
      const to = near(pos.get() + speed * 0.16);
      held.set(false);
      onAt(to);
      drive(to, still ? 0 : speed);
    },
    onFinalize: () => { if (held.get()) { held.set(false); drive(near(pos.get())); } },
  });
  const honk = () => { buzzTap(); arrive(at); };

  const world = useAnimatedStyle(() => ({ transform: [{ translateX: middle - pos.get() * STEP }] }));
  const dashes = useAnimatedStyle(() => ({ transform: [{ translateX: -((((pos.get() * STEP) % 40) + 40) % 40) }] }));
  const wind = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, Math.abs(goal.get() - pos.get()) - 0.35)) }));
  return (
    <GestureDetector gesture={drag} touchAction="pan-y">
      <Pressable
        onPress={honk}
        accessibilityRole="adjustable"
        accessibilityLabel="თვის გზა"
        accessibilityValue={{ text: label }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onAt(near(at + (e.nativeEvent.actionName === 'increment' ? 1 : -1)))}
        collapsable={false}
        style={{ height: HEIGHT }}
      >
        <Around style={styles.scene}>
          <Hills pos={pos} speed={0.1} top={GROUND - 128} height={130} wave={46} count={3} width={width} color={C.hillFar} />
          <Hills pos={pos} speed={0.3} top={GROUND - 88} height={90} wave={34} count={5} width={width} color={C.hillNear} />
          <View style={[styles.layer, styles.road]} />
          <Animated.View style={[styles.layer, { bottom: 0 }, world]}>
            {stops.map((s, i) => Math.abs(i - at) <= NEAR && <Paint key={s.expense.id} i={i} pos={pos} color={KIND[s.kind]} />)}
            {stops.map((s, i) => Math.abs(i - at) <= NEAR && <Billboard key={s.expense.id} stop={s} i={i} pos={pos} />)}
          </Animated.View>
          <Animated.View style={[styles.layer, { top: GROUND + 14 }, dashes]}>
            <Svg width={width + 80} height={4}><Line x1={0} x2={width + 80} y1={2} y2={2} stroke={C.bg} strokeWidth={4} strokeDasharray="22 18" /></Svg>
          </Animated.View>
          <View style={[styles.car, { left: middle - CAR / 2 }]}>
            <Beam width={CAR} />
            <Animated.View style={[StyleSheet.absoluteFill, wind]}><Wind width={CAR} /></Animated.View>
          </View>
        </Around>
        {/* მანქანა ჩარჩოს გარეთაა, რომ ბარათიდან მოფრენილი არ მოიჭრას */}
        <Hero style={[styles.car, styles.quiet, { left: middle - CAR / 2 }]}><FlatCar width={CAR} motion={{ act, time, way, lean }} /></Hero>
      </Pressable>
    </GestureDetector>
  );
}

/** ბორცვები: რაც უფრო შორსაა, მით ნელა მოძრაობს */
function Hills({ pos, speed, top, height, wave, count, width, color }: { pos: SharedValue<number>; speed: number; top: number; height: number; wave: number; count: number; width: number; color: string }) {
  const going = useAnimatedStyle(() => ({ transform: [{ translateX: -((((pos.get() * STEP * speed) % WAVE) + WAVE) % WAVE) }] }));
  const step = WAVE / count;
  const waves = Array.from({ length: count * 2 }, (_, i) => `q${step / 4} ${-wave * (i % 2 ? 0.7 : 1)} ${step / 2} 0t${step / 2} 0`).join('');
  return (
    <Animated.View style={[styles.layer, { top }, going]}>
      <Svg width={WAVE + width} height={height}><Path d={`M0 ${height}V${height * 0.6}${waves}V${height}Z`} fill={color} /></Svg>
    </Animated.View>
  );
}

/** გავლილი გზა იმ ხარჯის ფერია, რომლისკენაც მიდიოდა */
function Paint({ i, pos, color }: { i: number; pos: SharedValue<number>; color: string }) {
  const width = i ? STEP - 4 : 260;
  const covering = useAnimatedStyle(() => {
    const done = i ? Math.max(0, Math.min(1, pos.get() - i + 1)) : 1;
    return { opacity: done > 0.01 ? 1 : 0, transform: [{ scaleX: Math.max(0.001, done) }] };
  });
  return <Animated.View style={[styles.paint, { left: i ? (i - 1) * STEP + 4 : -260, width, backgroundColor: color }, covering]} />;
}

function Billboard({ stop: { kind, expense }, i, pos }: { stop: CarStop; i: number; pos: SharedValue<number> }) {
  const nearing = useAnimatedStyle(() => {
    const off = i - pos.get();
    const far = Math.min(1, Math.abs(off));
    return { opacity: off > 0.5 ? 0.45 : 1 - far * 0.25, transform: [{ scale: 1.12 - far * 0.2 }] };
  });
  return (
    <Animated.View style={[styles.sign, { left: i * STEP - 69 }, nearing]}>
      <View style={[styles.leg, { left: 36 }]} />
      <View style={[styles.leg, { right: 36 }]} />
      <View style={[styles.board, { backgroundColor: KIND[kind] }]}>
        <Glyph kind={kind} size={42} style={styles.glyph} />
        <Txt size={20} weight="bold" color={C.black} numberOfLines={1} allowFontScaling={false} style={styles.price}>{money(expense.amount)}</Txt>
      </View>
    </Animated.View>
  );
}

const styles = themed(() => ({
  scene: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  layer: { position: 'absolute', left: 0, top: 0 },
  road: { right: 0, top: GROUND, height: 32, backgroundColor: C.road },
  paint: { position: 'absolute', top: GROUND, height: 32, transformOrigin: 'left' },
  sign: { position: 'absolute', bottom: HEIGHT - GROUND, width: 138, height: 188, transformOrigin: 'bottom' },
  leg: { position: 'absolute', bottom: 0, height: 98, width: 8, backgroundColor: C.leg },
  board: { height: 92, borderRadius: 18, overflow: 'hidden', ...EDGE },
  glyph: { position: 'absolute', right: 9, top: 9 },
  price: { position: 'absolute', left: 13, right: 8, bottom: 9, lineHeight: 22 },
  car: { position: 'absolute', top: GROUND + 2 - carHeight(CAR), width: CAR, height: carHeight(CAR) },
  quiet: { pointerEvents: 'none' },
}));
