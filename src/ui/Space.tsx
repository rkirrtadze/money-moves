import { createContext, use, useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { BackHandler, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { Fade } from './Fade';
import { Round } from './Round';
import { Rise, type ViewRef } from './motion';
import { C } from './theme';
import { Txt } from './Txt';
import { rectOf, type Rect } from './where';

const OPEN_MS = 560;
const CLOSE_MS = 320;

export type Stage = { width: number; height: number; left: number; top: number; bottom: number };
type Move = { frame: RefObject<ViewRef | null>; /** 0 ბარათზეა, 1 თავის ადგილზე */ p: SharedValue<number>; x: SharedValue<number>; y: SharedValue<number>; scale: SharedValue<number>; /** 1 ღიაა, დახურვისას 0 */ shown: SharedValue<number>; cover: SharedValue<number> };
const Moving = createContext<Move | null>(null);

/**
 * ხელფასის ან მანქანის სივრცე: მთელ ეკრანზე იხსნება. ნახატი დღიურის ბარათიდან თავის ადგილზე მოფრინავს და დახურვისას უკან ბრუნდება.
 * from — სად დგას ნახატი ბარათზე; null, თუ ვერ გაიზომა.
 */
export function Space({ title, from, stage, onClose, children }: { title: string; from: Rect | null; stage: Stage; onClose: () => void; children: ReactNode }) {
  const still = useReducedMotion();
  const frame = useRef<ViewRef>(null);
  const p = useSharedValue(from && !still ? 0 : 1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const scale = useSharedValue(1);
  const shown = useSharedValue(1);
  const cover = useSharedValue(0);

  /** რამდენით უნდა დაიძრას ნახატი, რომ ბარათზე დადგეს */
  const aim = () => {
    const to = rectOf(frame.current, stage.left);
    if (!from || !to) return false;
    x.set(from.x + from.width / 2 - to.x - to.width / 2);
    y.set(from.y + from.height / 2 - to.y - to.height / 2);
    scale.set(from.width / to.width);
    return true;
  };
  useLayoutEffect(() => {
    if (aim()) p.set(withTiming(1, { duration: OPEN_MS, easing: Easing.bezier(0.25, 1.15, 0.4, 1) }));
    else p.set(1);
    cover.set(withTiming(1, { duration: 240 }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- მხოლოდ გახსნისას

  const closing = useRef(false);
  const back = () => {
    if (closing.current) return;
    closing.current = true;
    if (aim()) p.set(withTiming(0, { duration: CLOSE_MS, easing: Easing.bezier(0.4, 0, 0.2, 1) }));
    shown.set(withTiming(0, { duration: 180 }));
    cover.set(withTiming(0, { duration: CLOSE_MS - 20 }));
    setTimeout(onClose, still ? 0 : CLOSE_MS);
  };
  const latest = useRef(back);
  useEffect(() => { latest.current = back; });
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { latest.current(); return true; });
    return () => sub.remove();
  }, []);
  // ეკრანის მარცხენა კიდიდან გასმა, როგორც iPhone-ის სხვა აპებში
  const swipe = usePanGesture({ runOnJS: true, activeOffsetX: 8, onDeactivate: (e) => { if (e.translationX > 60 || e.velocityX > 500) back(); } });

  const covering = useAnimatedStyle(() => ({ opacity: cover.get() }));
  const fading = useAnimatedStyle(() => ({ opacity: shown.get() * cover.get() }));
  return (
    <View style={styles.layer} aria-label={title} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg }, covering]} />
      <Animated.ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: stage.top + 66, paddingBottom: stage.bottom + 28 }}>
        <Moving value={{ frame, p, x, y, scale, shown, cover }}>{children}</Moving>
      </Animated.ScrollView>
      <Animated.View style={[styles.head, { height: stage.top + 62, paddingTop: stage.top + 10 }, fading]}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg }]} />
        <Fade color={C.bg} from="top" solid={0} style={{ top: '100%', height: 14 }} />
        <Round icon="chevron-left" label="უკან" onPress={back} />
        <Txt size={17} weight="semibold" accessibilityRole="header" numberOfLines={1} style={styles.title}>{title}</Txt>
        <View style={{ width: 44 }} />
      </Animated.View>
      <GestureDetector gesture={swipe}><View collapsable={false} style={styles.edge} /></GestureDetector>
    </View>
  );
}

/** სივრცის მთავარი ნახატი: ბარათიდან მოფრინავს */
export function Hero({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { frame, p, x, y, scale } = use(Moving)!;
  const flying = useAnimatedStyle(() => {
    const q = 1 - p.get();
    return { transform: [{ translateX: x.get() * q }, { translateY: y.get() * q }, { scale: 1 + (scale.get() - 1) * q }] };
  });
  return <View ref={frame} collapsable={false} style={[styles.hero, style]}><Animated.View style={flying}>{children}</Animated.View></View>;
}

/** ნახატის ირგვლივ: გვერდთან ერთად ჩნდება და ნახატზე ადრე ქრება */
export function Around({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { shown, cover } = use(Moving)!;
  const fading = useAnimatedStyle(() => ({ opacity: shown.get() * cover.get() }));
  return <Animated.View style={[style, fading]} aria-hidden>{children}</Animated.View>;
}

/** დანარჩენი ნაწილები: მიყოლებით ამოდის და დახურვისას ნახატზე ადრე ქრება */
export function Part({ order, style, children }: { order: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { shown } = use(Moving)!;
  const fading = useAnimatedStyle(() => ({ opacity: shown.get() }));
  return <Animated.View style={[style, fading]}><Rise delay={120 + order * 70} y={26} ms={480}>{children}</Rise></Animated.View>;
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, zIndex: 9 },
  head: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'flex-start' },
  title: { flex: 1, textAlign: 'center', lineHeight: 44 },
  hero: { zIndex: 2, pointerEvents: 'box-none' },
  edge: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 14 },
});
