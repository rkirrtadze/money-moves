import { useEffect, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

// ყველა მოძრაობის საერთო ენა. „მოძრაობის შემცირება“ თუ ჩართულია, Reanimated საბოლოო მდგომარეობას მაშინვე აჩვენებს.

export type ViewRef = ComponentRef<typeof View>;

/** სწრაფად იწყება და რბილად ჩერდება */
export const OUT = Easing.bezier(0.22, 1, 0.36, 1);
/** სცდება მიზანს და ბრუნდება */
export const SPRING = Easing.bezier(0.3, 1.5, 0.5, 1);
/** იგივე, უფრო მშვიდად: დიდი ზედაპირებისთვის */
export const SOFT = Easing.bezier(0.3, 1.3, 0.5, 1);

/** სიმტკიცე და მილევა: რამდენად ზამბარიანია ცოცხალი ნახატის ნაწილი */
export const spring = (stiffness: number, damping: number) => ({ stiffness, damping, mass: 1 });
/** ბიძგი და უკან დაბრუნება. ზამბარას უძრავი წერტილიდან მხოლოდ სიჩქარით ვერ დაძრავ, ამიტომ ჯერ სწრაფად იწევა */
export const kick = (by: number, to: number, how: readonly [number, number]) =>
  withSequence(withTiming(to + by, { duration: 95, easing: Easing.out(Easing.quad) }), withSpring(to, spring(...how)));

/** შემოდის გვერდიდან, ქვემოდან ან პატარადან. delay={null} — მოძრაობის გარეშე. მხოლოდ გამოჩენისას თამაშდება. */
export function Rise({ delay, x = 0, y = 0, scale = 1, turn = 0, ms = 460, spring, style, children }: {
  delay: number | null; x?: number; y?: number; scale?: number; /** საწყისი დახრა, გრადუსი */ turn?: number; ms?: number;
  spring?: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode;
}) {
  const [still] = useState(delay === null);
  const p = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) p.set(withDelay(delay ?? 0, withTiming(1, { duration: ms, easing: spring ? SPRING : OUT })));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- მხოლოდ გამოჩენისას
  const moving = useAnimatedStyle(() => {
    const q = 1 - p.get();
    return {
      opacity: Math.min(1, p.get() * 1.4),
      transform: [{ translateX: x * q }, { translateY: y * q }, { scale: 1 - (1 - scale) * q }, { rotate: `${turn * q}deg` }],
    };
  });
  return <Animated.View style={[style, moving]}>{children}</Animated.View>;
}

/** დიაგრამის სვეტი ან ზოლი, რომელიც ნულიდან იზრდება, როცა ეკრანზე გამოჩნდება (play). */
export function Grow({ axis, delay, play, style, children }: { axis: 'x' | 'y'; delay: number; play: boolean; style: StyleProp<ViewStyle>; children?: ReactNode }) {
  const p = useSharedValue(0);
  useEffect(() => {
    if (play) p.set(withDelay(delay, withTiming(1, axis === 'x' ? { duration: 700, easing: OUT } : { duration: 620, easing: SOFT })));
  }, [play]); // eslint-disable-line react-hooks/exhaustive-deps -- მხოლოდ გამოჩენისას
  const growing = useAnimatedStyle(() => ({ transform: [axis === 'x' ? { scaleX: p.get() } : { scaleY: p.get() }] }));
  return <Animated.View style={[style, { transformOrigin: axis === 'x' ? 'left' : 'bottom' }, growing]}>{children}</Animated.View>;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** ღილაკი, რომელიც დაჭერისას პატარავდება. */
export function Press({ style, to = 0.96, ...rest }: Omit<PressableProps, 'style' | 'onPressIn' | 'onPressOut'> & { style?: StyleProp<ViewStyle>; to?: number; ref?: Ref<ViewRef> }) {
  const scale = useSharedValue(1);
  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={() => scale.set(withTiming(to, { duration: 100 }))}
      onPressOut={() => scale.set(withTiming(1, { duration: 200, easing: SPRING }))}
      style={[style, pressed]}
    />
  );
}

/** ხატულა შეხტება, როცა `beat` ახალ მნიშვნელობას იღებს (0 — არაფერი). */
export function Bounce({ beat, by = 1.6, style, children }: { beat: unknown; by?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const p = useSharedValue(0);
  const [first] = useState(beat);
  useEffect(() => {
    if (!beat || beat === first) return;
    p.set(withSequence(withTiming(1, { duration: 180 }), withTiming(-0.35, { duration: 190 }), withTiming(0, { duration: 230 })));
  }, [beat]); // eslint-disable-line react-hooks/exhaustive-deps
  const jumping = useAnimatedStyle(() => ({ transform: [{ scale: 1 + (by - 1) * p.get() }, { rotate: `${-14 * p.get()}deg` }] }));
  return <Animated.View style={[style, jumping]}>{children}</Animated.View>;
}

export type Box = { x: number; width: number };

/** არჩეულის მონიშვნა: ერთი ღილაკიდან მეორეზე სრიალებს. null — არაფერია არჩეული. */
export function Highlight({ box, color, radius = 20, inset = 4, shadow }: { box: Box | null; color: string; radius?: number; inset?: number; shadow?: string }) {
  const x = useSharedValue(box?.x ?? 0);
  const width = useSharedValue(box?.width ?? 0);
  const shown = useSharedValue(box ? 1 : 0);
  useEffect(() => {
    if (box && shown.get() > 0) {
      x.set(withTiming(box.x, { duration: 420, easing: SOFT }));
      width.set(withTiming(box.width, { duration: 420, easing: SOFT }));
    } else if (box) {
      x.set(box.x);
      width.set(box.width);
    }
    shown.set(withTiming(box ? 1 : 0, { duration: 200 }));
  }, [box?.x, box?.width]); // eslint-disable-line react-hooks/exhaustive-deps
  const sliding = useAnimatedStyle(() => ({ opacity: shown.get(), width: width.get(), transform: [{ translateX: x.get() }] }));
  return <Animated.View style={[styles.slider, { top: inset, bottom: inset, borderRadius: radius, backgroundColor: color, boxShadow: shadow }, sliding]} />;
}

/** ღილაკების ადგილები მონიშვნისთვის: `measure(i)` ღილაკის onLayout-ია. */
export function useBoxes(count: number) {
  const [boxes, setBoxes] = useState<(Box | null)[]>(() => Array.from({ length: count }, () => null));
  const measure = (i: number) => (e: { nativeEvent: { layout: Box } }) => {
    const { x, width } = e.nativeEvent.layout;
    setBoxes((b) => (b[i]?.x === x && b[i]?.width === width ? b : b.map((old, j) => (j === i ? { x, width } : old))));
  };
  return { boxes, measure };
}

const styles = StyleSheet.create({ slider: { position: 'absolute', left: 0, pointerEvents: 'none' } });
