import { useEffect, useId, useRef } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';
import { buzzTap } from '../haptics';
import { browPath, FIELD, mouthPath, NOTES, pose, shape, type Mood } from './pocketShape';
import { Txt } from './Txt';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const THREAD = '#FFC56B';
const DARK = '#17171A';
/** სიმტკიცე და მილევა: რამდენად ზამბარიანია თითოეული ნაწილი */
const spring = (stiffness: number, damping: number) => ({ stiffness, damping, mass: 1 });
const FAT = [120, 9] as const;
const HOP = [170, 11] as const;
const GAP = [200, 14] as const;
const LOOK = [200, 13] as const;
/** ბიძგი და უკან დაბრუნება. ზამბარას უძრავი წერტილიდან მხოლოდ სიჩქარით ვერ დაძრავ, ამიტომ ჯერ სწრაფად იწევა */
const kick = (by: number, to: number, how: readonly [number, number]) =>
  withSequence(withTiming(to + by, { duration: 95, easing: Easing.out(Easing.quad) }), withSpring(to, spring(...how)));

/**
 * ცოცხალი ჯიბე: რაც მეტი დარჩა, მით მსუქანია და მეტი კუპიურა უჩანს.
 * კადრების მუდმივი ციკლი არ აქვს: ფორმა მხოლოდ მაშინ იხატება, როცა იცვლება, დანარჩენ დროს კი მხოლოდ თვალები ახამხამებს.
 */
export function Pocket({ left, amount, since, mood, width, small, live, opening }: {
  /** დარჩენილი და მთლიანი ხელფასი */ left: number; amount: number;
  /** ხელფასის დღე: შეცვლა ნიშნავს, რომ ახალი მოვიდა */ since: string;
  mood: Mood; width: number;
  /** ბარათზე: უფრო ახლოდან, სუნთქვისა და შეხების გარეშე */ small?: boolean;
  /** ჩანს: დამალული არც ახამხამებს */ live: boolean;
  /** გამოჩენისას კუპიურები სათითაოდ ამოდის */ opening: boolean;
}) {
  const still = useReducedMotion();
  const k = width / (small ? 260 : FIELD.width);
  const { fat: toFat, mouth: toMouth, worry: toWorry, notes: count } = pose(amount > 0 ? left / amount : 0, mood);
  const jump = opening && !still;

  const fat = useSharedValue(jump ? -0.2 : toFat);
  const gap = useSharedValue(0);
  const hop = useSharedValue(jump ? 0.9 : 0);
  const mouth = useSharedValue(toMouth);
  const worry = useSharedValue(toWorry);
  const lookX = useSharedValue(0);
  const lookY = useSharedValue(1);
  const lid = useSharedValue(1);
  const breath = useSharedValue(0);

  // ახალი ხარჯი, ახალი ხელფასი ან უბრალოდ სხვა რიცხვი
  const last = useRef<{ left: number; since: string } | null>(null);
  useEffect(() => {
    const before = last.current;
    last.current = { left, since };
    const paid = before !== null && before.since !== since;
    const spent = before !== null && !paid && left < before.left;
    fat.set(withSpring(toFat, spring(...FAT)));
    mouth.set(withSpring(toMouth, spring(120, 13)));
    worry.set(withSpring(toWorry, spring(90, 13)));
    if (!before && jump) hop.set(withSpring(0, spring(...HOP)));
    if (!paid && !spent) return;
    hop.set(kick(paid ? 0.5 : 0.22, 0, HOP));
    gap.set(kick(paid ? 0.5 : 0.4, 0, GAP));
    lookX.set(withSpring(0, spring(...LOOK)));
    lookY.set(withSpring(-9, spring(...LOOK)));
  }, [left, since, toFat, toMouth, toWorry]); // eslint-disable-line react-hooks/exhaustive-deps -- მხოლოდ რიცხვის შეცვლისას

  // დახამხამება და მზერა
  const moving = live && !still;
  useEffect(() => {
    if (!moving) return;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(() => {
        lid.set(withSequence(withTiming(0.08, { duration: 80 }), withTiming(1, { duration: 90 })));
        if (Math.random() < 0.6) {
          lookX.set(withSpring(Math.random() * 12 - 6, spring(...LOOK)));
          lookY.set(withSpring(Math.random() * 6 - 2, spring(...LOOK)));
        }
        next();
      }, 2000 + Math.random() * 2600);
    };
    next();
    return () => clearTimeout(timer);
  }, [moving]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!moving || small) return;
    breath.set(withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(breath);
  }, [breath, moving, small]);

  const poke = () => {
    buzzTap();
    if (still) return;
    hop.set(kick(0.28, 0, HOP));
    gap.set(kick(0.22, 0, GAP));
    fat.set(kick(0.12, toFat, FAT));
  };
  /** თვალები თითს მიჰყვება */
  const watch = ({ nativeEvent: { locationX, locationY } }: GestureResponderEvent) => {
    const [x, y] = [locationX / width - 0.5, locationY / (FIELD.height * k) - 0.55];
    const far = Math.hypot(x, y) || 1;
    const by = Math.min(1, far * 3) / far;
    lookX.set(withSpring(x * 9 * by, spring(...LOOK)));
    lookY.set(withSpring(y * 11 * by, spring(...LOOK)));
  };

  const drawn = useDerivedValue(() => shape(fat.get(), gap.get()));
  const body = useAnimatedProps(() => ({ d: drawn.get().body }));
  const back = useAnimatedProps(() => ({ d: drawn.get().back }));
  const stitch = useAnimatedProps(() => ({ d: drawn.get().stitch }));
  const hem = useAnimatedProps(() => ({ d: drawn.get().hem }));
  const paleBody = useAnimatedProps(() => ({ d: drawn.get().body, fillOpacity: Math.max(0, Math.min(1, worry.get())) }));
  const paleHem = useAnimatedProps(() => ({ d: drawn.get().hem, fillOpacity: Math.max(0, Math.min(1, worry.get())) }));
  const lips = useAnimatedProps(() => ({ d: mouthPath(mouth.get(), gap.get()), fillOpacity: mouth.get() > 0.5 || gap.get() > 0.16 ? 1 : 0 }));
  const brows = useAnimatedProps(() => ({ d: browPath(worry.get()), strokeOpacity: Math.max(0, Math.min(1, worry.get())) }));
  const jumping = useAnimatedStyle(() => {
    const up = Math.max(0, hop.get());
    const squash = Math.min(0, hop.get()) * 0.28;
    return { transform: [{ translateY: (1.6 * breath.get() - up * 70) * k }, { scaleX: 1 - squash }, { scaleY: 1 + squash - breath.get() * 0.008 }] };
  });
  const shade = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.max(0.3, (88 + fat.get() * 22 - Math.max(0, hop.get()) * 30) / 100) }] }));

  const id = `pocket${useId().replace(/\W/g, '')}`;
  const field = `0 0 ${FIELD.width} ${FIELD.height}`;
  const size = { width: FIELD.width * k, height: FIELD.height * k };
  const inside = (
    <View style={[styles.field, size, small && { left: -20 * k, top: -10 * k }]}>
      <Animated.View style={[styles.field, { left: 50 * k, top: 307 * k }, shade]}>
        <Svg width={200 * k} height={18 * k} viewBox="0 0 200 18"><Ellipse cx={100} cy={9} rx={100} ry={9} fill={DARK} opacity={0.13} /></Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.base, jumping]}>
        <Svg style={styles.field} {...size} viewBox={field}><AnimatedPath animatedProps={back} fill="#17306E" /></Svg>
        {NOTES.map((_, i) => <Note key={i} i={i} k={k} fat={fat} out={i < count} delay={jump ? 250 + i * 90 : 0} since={since} plain={small} opening={jump} />)}
        <Svg style={styles.field} {...size} viewBox={field}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#6FA2FA" /><Stop offset="1" stopColor="#2F6FE4" /></LinearGradient>
            <LinearGradient id={`${id}pale`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#8E9DD0" /><Stop offset="1" stopColor="#5B6FB0" /></LinearGradient>
          </Defs>
          <AnimatedPath animatedProps={body} fill={`url(#${id})`} />
          <AnimatedPath animatedProps={paleBody} fill={`url(#${id}pale)`} />
          <AnimatedPath animatedProps={hem} fill="#2F6FE4" />
          <AnimatedPath animatedProps={paleHem} fill="#5B6FB0" />
          <AnimatedPath animatedProps={stitch} fill="none" stroke={THREAD} strokeWidth={3.6} strokeDasharray="9 7" strokeLinecap="round" />
          <Ellipse cx={92} cy={216} rx={15} ry={9} fill="#FF8FA3" opacity={0.6} />
          <Ellipse cx={208} cy={216} rx={15} ry={9} fill="#FF8FA3" opacity={0.6} />
          <AnimatedPath animatedProps={brows} fill="none" stroke={DARK} strokeWidth={5.5} strokeLinecap="round" />
          <AnimatedPath animatedProps={lips} fill="#7A1F33" stroke={DARK} strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
        {[116, 184].map((x) => <Eye key={x} x={x} k={k} lid={lid} lookX={lookX} lookY={lookY} />)}
        {toWorry > 0 && !small && <Sweat k={k} moving={moving} />}
      </Animated.View>
    </View>
  );
  if (small) return <View style={[styles.card, { width, height: 300 * k }]} aria-hidden>{inside}</View>;
  return (
    <Pressable onPress={poke} onPressIn={watch} onTouchMove={watch} aria-hidden style={size}>
      <View style={styles.card}>{inside}</View>
    </Pressable>
  );
}

function Note({ i, k, fat, out, delay, since, plain, opening }: { i: number; k: number; fat: SharedValue<number>; out: boolean; delay: number; since: string; plain?: boolean; opening: boolean }) {
  const { color, x, turn } = NOTES[i];
  const up = useSharedValue(out && !opening ? 1 : 0);
  const first = useRef(since);
  useEffect(() => {
    // ახალი ხელფასი ჯიბეში სათითაოდ იყრება
    const wait = first.current !== since ? 250 + i * 90 : up.get() === 0 ? delay : 0;
    first.current = since;
    up.set(withDelay(wait, withSpring(out ? 1 : 0, spring(120, 11))));
  }, [out, since]); // eslint-disable-line react-hooks/exhaustive-deps
  const rising = useAnimatedStyle(() => ({
    opacity: up.get() < 0.05 ? 0 : 1,
    transform: [{ translateX: (113 + x * (0.86 + fat.get() * 0.2)) * k }, { translateY: (112 - up.get() * 84) * k }, { rotate: `${turn}deg` }],
  }));
  return (
    <Animated.View style={[styles.note, { width: 74 * k, height: 124 * k, borderRadius: 12 * k, backgroundColor: color }, rising]}>
      {!plain && <View style={[styles.ring, { inset: 7 * k, borderWidth: 3 * k, borderRadius: 8 * k }]} />}
      <View style={[styles.coin, { width: 34 * k, height: 34 * k, borderRadius: 17 * k, marginTop: 23 * k }]}>
        {!plain && <Txt weight="bold" size={22 * k} color={DARK} allowFontScaling={false}>₾</Txt>}
      </View>
    </Animated.View>
  );
}

function Eye({ x, k, lid, lookX, lookY }: { x: number; k: number; lid: SharedValue<number>; lookX: SharedValue<number>; lookY: SharedValue<number> }) {
  const blinking = useAnimatedStyle(() => ({ transform: [{ scaleY: lid.get() }] }));
  const looking = useAnimatedStyle(() => ({ transform: [{ translateX: lookX.get() * k }, { translateY: lookY.get() * k }] }));
  return (
    <Animated.View style={[styles.eye, { left: (x - 21) * k, top: 157 * k, width: 42 * k, height: 50 * k }, blinking]}>
      <Svg style={styles.field} width={42 * k} height={50 * k} viewBox="0 0 42 50"><Ellipse cx={21} cy={25} rx={21} ry={25} fill="#FFFFFF" /></Svg>
      <Animated.View style={[{ width: 22 * k, height: 22 * k, borderRadius: 11 * k, backgroundColor: DARK }, looking]}>
        <View style={[styles.glint, { left: 11 * k, top: 3 * k, width: 8 * k, height: 8 * k, borderRadius: 4 * k }]} />
      </Animated.View>
    </Animated.View>
  );
}

function Sweat({ k, moving }: { k: number; moving: boolean }) {
  const fall = useSharedValue(0.4);
  useEffect(() => {
    if (!moving) return;
    fall.set(0);
    fall.set(withRepeat(withTiming(1, { duration: 1800, easing: Easing.linear }), -1));
    return () => cancelAnimation(fall);
  }, [fall, moving]);
  const falling = useAnimatedStyle(() => ({ opacity: Math.sin(fall.get() * Math.PI), transform: [{ translateY: fall.get() * 34 * k }] }));
  return (
    <Animated.View style={[styles.field, { left: 216 * k, top: 144 * k }, falling]}>
      <Svg width={24 * k} height={34 * k} viewBox="-12 -16 24 34"><Path d="M0-13C8-2 9 4 9 7A9 9 0 0 1-9 7C-9 4-8-2 0-13Z" fill="#9BE0FF" stroke="#FFFFFF" strokeWidth={2} /></Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { pointerEvents: 'none' },
  field: { position: 'absolute', left: 0, top: 0 },
  /** ხტება და იჭყლიტება ძირიდან */
  base: { transformOrigin: '50% 93.3%' },
  note: { position: 'absolute', left: 0, top: 0, alignItems: 'center' },
  ring: { position: 'absolute', borderColor: 'rgba(255,255,255,0.75)' },
  coin: { backgroundColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center' },
  eye: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  glint: { position: 'absolute', backgroundColor: '#FFFFFF' },
});
