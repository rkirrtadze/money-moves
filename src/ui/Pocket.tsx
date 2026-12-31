import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { buzzTap } from '../haptics';
import { formatAmount } from '../money';
import { kick, spring } from './motion';
import { FIELD, fullness, MOUTH, notePose, notesIn, shape } from './pocketShape';
import { C, mix } from './theme';
import { Txt } from './Txt';

const Shape = Animated.createAnimatedComponent(Path);
const COLORS = [C.green, C.cyan, C.yellow, C.pink, C.green, C.yellow];
const LARI = 'M-13 12H14M-9 12A13 13 0 1 1 13 1M-3 -13V-1M4 -13V-1';
const NOTE = { width: 68, height: 146 };
const DROP = [260, 15] as const;
const SWAY = [120, 9] as const;
const JUMP = [150, 14] as const;
/** როდის დგება შემდეგი კუპიურის ჯერი და რამდენ ხანს მიფრინავს */
const NEXT_MS = 170;
const AWAY_MS = 900;

/**
 * ჯიბე ხელფასით: რაც მეტი დარჩა, მით სავსეა. დახარჯული ჯიბიდან გადის: მცირე თანხა მონეტად, დიდი კუპიურებად.
 * უძრავი ჯიბე არაფერს ხატავს: ფორმა მხოლოდ მაშინ იცვლება, როცა რამე იძვრის.
 */
export function Pocket({ left, amount, perDay = 0, width, small, opening }: {
  /** დარჩენილი და მთლიანი ხელფასი */ left: number; amount: number;
  /** დღეში რამდენი შეიძლება დაიხარჯოს: ჯიბის ეტიკეტზე წერია */ perDay?: number;
  width: number; /** ბარათზე: შეხებისა და ეტიკეტის გარეშე */ small?: boolean; /** გამოჩენისას კუპიურები თავიდან ამოდის */ opening?: boolean;
}) {
  const still = useReducedMotion();
  const k = width / FIELD.width;
  const n = notesIn(left, amount);
  const target = fullness(left, amount);
  const full = useSharedValue(target);
  const sag = useSharedValue(0);
  const sway = useSharedValue(0);
  const jump = useSharedValue(0);
  const coin = useSharedValue(0);
  const inside = useSharedValue(left <= 0 ? 1 : 0);

  const before = useRef(left);
  useEffect(() => {
    const spent = before.current - left;
    const gone = notesIn(before.current, amount) - n;
    before.current = left;
    full.set(withSpring(target, spring(170, 15)));
    inside.set(withDelay(left <= 0 && gone > 0 ? gone * NEXT_MS + 260 : 0, withSpring(left <= 0 ? 1 : 0, spring(190, 13))));
    if (!spent) return;
    sag.set(kick(8, 0, DROP));
    if (spent > 0 && gone < 1 && !small && !still) coin.set(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: AWAY_MS, easing: Easing.linear })));
  }, [left, amount]); // eslint-disable-line react-hooks/exhaustive-deps -- მხოლოდ თანხის შეცვლისას

  const poke = () => {
    buzzTap();
    if (still) return;
    sag.set(kick(9, 0, DROP));
    jump.set(kick(1, 0, JUMP));
    sway.set(kick(5, 0, SWAY));
  };
  const swing = usePanGesture({
    enabled: !small && !still,
    runOnJS: true,
    activeOffsetX: [-6, 6],
    failOffsetY: [-12, 12],
    onUpdate: (e) => sway.set(Math.max(-34, Math.min(34, e.translationX * 0.24))),
    onFinalize: () => sway.set(withSpring(0, spring(...SWAY))),
  });

  const drawn = useDerivedValue(() => shape(full.get(), sag.get()));
  const front = useAnimatedProps(() => ({ d: drawn.get().front }));
  const stitch = useAnimatedProps(() => ({ d: drawn.get().stitch }));
  const hem = useAnimatedProps(() => ({ d: drawn.get().hem }));
  const tag = useAnimatedStyle(() => ({ opacity: 1 - inside.get(), transform: [{ translateY: sag.get() * 0.5 * k }, { rotate: `${sway.get() * 0.12}deg` }] }));
  const lining = useAnimatedStyle(() => {
    const out = inside.get();
    return { opacity: out > 0.02 ? 1 : 0, transform: [{ translateY: sag.get() * k }, { rotate: `${sway.get() * 0.35}deg` }, { scaleX: 0.7 + 0.3 * Math.min(1, out) }, { scaleY: Math.max(0.01, out) }] };
  });
  const size = { width: (FIELD.width + 12) * k, height: (FIELD.height + 6) * k };
  const box = `-6 0 ${FIELD.width + 12} ${FIELD.height + 6}`;
  const drawing = (
    <View style={[styles.field, { width, height: FIELD.height * k }]} aria-hidden>
      <Svg width={width} height={96 * k} viewBox="0 0 220 96" style={styles.layer}><Path d="M18 92V76Q18 62 34 62H186Q202 62 202 76V92Z" fill={mix(C.purple, C.black, 0.42)} /></Svg>
      {/* ჩარჩო კუპიურებს მხოლოდ ქვემოდან ჭრის, სადაც ჯიბე ფარავს */}
      <View style={[styles.notes, { left: -90 * k, top: -560 * k, width: 400 * k, height: (560 + MOUTH) * k }]}>
        {COLORS.map((color, i) => (
          <Note key={i} i={i} n={n} k={k} color={color} sway={sway} jump={jump} sag={sag} fly={!small && !still} opening={!!opening && !still} />
        ))}
        {!small && <Coin k={k} away={coin} />}
      </View>
      <Svg {...size} viewBox={box} style={[styles.layer, { left: -6 * k }]}>
        <Shape animatedProps={front} fill={C.purple} />
        <Shape animatedProps={stitch} fill="none" stroke={C.black} strokeWidth={5} strokeDasharray="13 10" />
        <Shape animatedProps={hem} fill="none" stroke={C.black} strokeWidth={5} strokeDasharray="13 10" />
      </Svg>
      <Animated.View style={[styles.tag, { top: 123 * k, height: 59 * k }, tag]}>
        {small || perDay <= 0
          ? <Svg width={60 * k} height={60 * k} viewBox="-18 -18 36 36"><Path d={LARI} fill="none" stroke={C.black} strokeWidth={5} strokeLinecap="round" /></Svg>
          : (
            <View style={[styles.label, { width: 112 * k, height: 60 * k, borderRadius: 12 * k }]}>
              <Txt size={14.5 * k} weight="semibold" color={C.lilac} allowFontScaling={false}>დღეში</Txt>
              <View style={styles.sum}>
                <Txt size={(perDay >= 1000000 ? 21 : 26) * k} weight="black" allowFontScaling={false} style={{ lineHeight: 30 * k }}>{formatAmount(perDay)}</Txt>
                <Txt size={21 * k} weight="bold" allowFontScaling={false} style={{ lineHeight: 30 * k }}>{'\u00A0₾'}</Txt>
              </View>
            </View>
          )}
      </Animated.View>
      <Animated.View style={[styles.layer, styles.top, { left: 36 * k, top: 60 * k, width: 148 * k, height: 96 * k }, { transformOrigin: [74 * k, 28 * k, 0] }, lining]}>
        <Svg width={148 * k} height={96 * k} viewBox="36 -28 148 124">
          <Path d="M48 0C44 -22 74 -27 110 -25C146 -27 176 -22 172 0L179 60Q180 82 158 85Q110 93 62 85Q40 82 41 60Z" fill="#E9DFFF" />
          <Path d="M58 8L53 58Q52 71 66 73Q110 80 154 73Q168 71 167 58L162 8" fill="none" stroke={C.black} strokeWidth={4} strokeDasharray="9 8" />
        </Svg>
      </Animated.View>
    </View>
  );
  if (small) return drawing;
  return (
    <GestureDetector gesture={swing} touchAction="pan-y">
      <Pressable onPress={poke} aria-hidden>{drawing}</Pressable>
    </GestureDetector>
  );
}

function Note({ i, n, k, color, sway, jump, sag, fly, opening }: {
  i: number; n: number; k: number; color: string; sway: SharedValue<number>; jump: SharedValue<number>; sag: SharedValue<number>;
  /** ამოღებული კუპიურა ზემოთ მიფრინავს და არა ჯიბეში იძირება */ fly: boolean; opening: boolean;
}) {
  const to = notePose(i, n);
  const x = useSharedValue(to.x);
  const y = useSharedValue(opening ? to.y + 70 : to.y);
  const turn = useSharedValue(to.turn);
  const away = useSharedValue(0);
  const was = useRef(n);
  useEffect(() => {
    const leaves = fly && i < was.current && i >= n;
    // ზედა კუპიურა პირველი მიდის
    const order = was.current - 1 - i;
    was.current = n;
    if (leaves) {
      const hidden = order * NEXT_MS + AWAY_MS;
      away.set(withDelay(order * NEXT_MS, withSequence(withTiming(1, { duration: AWAY_MS, easing: Easing.linear }), withTiming(0, { duration: 0 }))));
      y.set(withDelay(hidden, withTiming(to.y, { duration: 0 })));
      return;
    }
    x.set(withSpring(to.x, spring(...JUMP)));
    y.set(withDelay(opening ? i * 40 : 0, withSpring(to.y, spring(...JUMP))));
    turn.set(withSpring(to.turn, spring(...JUMP)));
  }, [n]); // eslint-disable-line react-hooks/exhaustive-deps -- მხოლოდ კუპიურების რაოდენობის შეცვლისას
  const standing = useAnimatedStyle(() => {
    const a = away.get();
    const up = Math.min(1, a / 0.3);
    const out = Math.max(0, (a - 0.3) / 0.7);
    return {
      opacity: y.get() > 232 ? 0 : 1 - Math.max(0, out - 0.6) / 0.4,
      transform: [
        { translateX: (90 + x.get() - NOTE.width / 2 + 120 * out) * k },
        { translateY: (560 + y.get() - NOTE.height + sag.get() * 0.4 - jump.get() * (19 + 2.5 * i) - 98 * (1 - (1 - up) * (1 - up)) - 300 * out * out) * k },
        { rotate: `${turn.get() + sway.get() * (0.45 + 0.11 * i) + 70 * out}deg` },
        { scale: 1 - 0.45 * out },
      ],
    };
  });
  return (
    <Animated.View style={[styles.layer, styles.root, { width: NOTE.width * k, height: NOTE.height * k, borderRadius: 9 * k, backgroundColor: color, padding: 8 * k }, standing]}>
      <View style={{ flex: 1, borderWidth: 4 * k, borderColor: C.black, borderRadius: 6 * k, alignItems: 'center' }}>
        <Svg width={36 * k} height={36 * k} viewBox="-18 -18 36 36" style={{ marginTop: 8 * k }}><Path d={LARI} fill="none" stroke={C.black} strokeWidth={5} strokeLinecap="round" /></Svg>
      </View>
    </Animated.View>
  );
}

/** მცირე ხარჯი: მონეტა ამოხტება და გადის */
function Coin({ k, away }: { k: number; away: SharedValue<number> }) {
  const flying = useAnimatedStyle(() => {
    const a = away.get();
    const up = Math.min(1, a / 0.32);
    const out = Math.max(0, (a - 0.32) / 0.68);
    return {
      opacity: a <= 0 || a >= 1 ? 0 : 1 - Math.max(0, out - 0.6) / 0.4,
      transform: [{ translateX: (90 + 110 - 21 + 130 * out) * k }, { translateY: (560 + 120 - 21 - 116 * (1 - (1 - up) * (1 - up)) - 280 * out * out) * k }, { rotate: `${160 * out}deg` }, { scale: 1 - 0.4 * out }],
    };
  });
  return (
    <Animated.View style={[styles.layer, flying]}>
      <Svg width={42 * k} height={42 * k} viewBox="-21 -21 42 42">
        <Path d="M-21 0a21 21 0 1 0 42 0a21 21 0 1 0 -42 0Z" fill={C.orange} />
        <Path d="M-15.5 0a15.5 15.5 0 1 0 31 0a15.5 15.5 0 1 0 -31 0Z" fill="none" stroke={C.black} strokeWidth={3} />
        <Path d={LARI} fill="none" stroke={C.black} strokeWidth={5} strokeLinecap="round" transform="scale(0.5)" />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  field: { pointerEvents: 'none' },
  layer: { position: 'absolute', left: 0, top: 0 },
  top: { alignItems: 'center' },
  notes: { position: 'absolute', overflow: 'hidden' },
  /** კუპიურა ძირიდან იხრება */
  root: { transformOrigin: 'bottom' },
  tag: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  label: { backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  sum: { flexDirection: 'row', alignItems: 'center' },
});
