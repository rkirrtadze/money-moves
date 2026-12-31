import { useEffect, useRef, type ReactNode } from 'react';
import { BackHandler, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewProps } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './Icon';
import { OUT, Press } from './motion';
import { useTheme } from './theme';
import { Txt } from './Txt';
import type { Rect } from './where';

const OPEN = Easing.bezier(0.3, 1.12, 0.5, 1);
export const CLOSE_MS = 260;
const GROW = Easing.bezier(0.25, 1, 0.4, 1);
const GROW_MS = 500;
const FOLD_MS = 340;
/** თავის სიმაღლე: მის ქვეშ იწყება შიგთავსი */
export const SHEET_HEAD = 68;
export const sheetTop = (insetTop: number) => Math.max(28, insetTop + 8);
const sheetBottom = (insetBottom: number) => Math.max(16, insetBottom);

export type SheetState = {
  up: SharedValue<number>;
  /** 0 — ფანჯარა იმ რიგის ადგილზეა, საიდანაც გაიხსნა; 1 — გაშლილია. რიგის გარეშე ყოველთვის 1-ია */
  grown: SharedValue<number>;
  from: Rect | null;
  /** down — ქვემოთ ჩადის, თუნდაც რიგიდან იყოს გახსნილი */
  close: (down?: boolean) => void;
};

/**
 * ფანჯარა ჯერ ჩადის და მხოლოდ მერე იხურება, ამიტომ დახურვა ყოველთვის `close`-ით ხდება.
 * from — რიგი, საიდანაც იშლება და სადაც უკან იკეცება; მის გარეშე ქვემოდან ამოდის.
 */
export function useSheet(onClosed: () => void, from: Rect | null = null): SheetState {
  const up = useSharedValue(from ? 1 : 0);
  const grown = useSharedValue(from ? 0 : 1);
  const still = useReducedMotion();
  const closing = useRef(false);
  useEffect(() => {
    if (from) grown.set(withTiming(1, { duration: GROW_MS, easing: GROW }));
    else up.set(withTiming(1, { duration: 520, easing: OPEN }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- მხოლოდ გახსნისას
  return {
    up, grown, from,
    close: (down) => {
      if (closing.current) return;
      closing.current = true;
      Keyboard.dismiss();
      const fold = from && !down;
      if (fold) grown.set(withTiming(0, { duration: FOLD_MS, easing: Easing.bezier(0.4, 0, 0.2, 1) }));
      else up.set(withTiming(0, { duration: CLOSE_MS, easing: Easing.bezier(0.4, 0, 1, 1) }));
      setTimeout(onClosed, still ? 0 : fold ? FOLD_MS : CLOSE_MS);
    },
  };
}

/** შიგთავსი ჩნდება, როცა ფანჯარა თითქმის გაშლილია: მანამდე მასზე რიგის ნაწილები გადაფრინდებოდა */
export function useAppear({ grown }: SheetState, start = 0.85) {
  return useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, (grown.get() - start) / (1 - start)));
    return { opacity: p, transform: [{ translateY: 14 * (1 - p) }] };
  });
}

export function Sheet({ title, name, sheet, full, covered, onBack, children }: {
  /** სათაური ან მის ადგილას გადამრთველი */
  title: ReactNode;
  /** ეკრანის წამკითხველისთვის */
  name: string;
  sheet: SheetState;
  /** თითქმის მთელი ეკრანი */
  full?: boolean;
  /** ზემოდან სხვა ფანჯარა ადევს */
  covered?: boolean;
  /** შიდა გვერდიდან დაბრუნება */
  onBack?: () => void;
  children: ReactNode;
}) {
  const { up, grown, from, close } = sheet;
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const drag = useSharedValue(0);
  const back = useRef(close);
  useEffect(() => { back.current = onBack ?? (() => close()); });
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back.current(); return true; });
    return () => sub.remove();
  }, []);
  const pull = usePanGesture({
    runOnJS: true,
    activeOffsetY: [-8, 8],
    onUpdate: (e) => drag.set(Math.max(0, e.translationY)),
    onDeactivate: (e) => {
      if (e.translationY > 90 || e.velocityY > 900) close(true);
      else drag.set(withTiming(0, { duration: 320, easing: OUT }));
    },
  });

  const scrim = useAnimatedStyle(() => ({ opacity: Math.min(1, up.get(), grown.get()) }));
  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: drag.get() }, { translateY: `${(1 - up.get()) * 104}%` }] }));
  // რიგიდან გაშლა: ორი ჩარჩო ერთმანეთში ჭრის ფანჯარას ზემოდან და ქვემოდან, შიგთავსი კი ადგილზე დგას
  const padding = sheetTop(insets.top);
  const above = from ? Math.max(0, from.y - padding) : 0;
  const under = from ? Math.max(0, screen.height - from.y - from.height) : 0;
  const outer = useAnimatedStyle(() => ({ opacity: Math.min(1, grown.get() * 24), transform: [{ translateY: drag.get() }, { translateY: `${(1 - up.get()) * 104}%` }, { translateY: above * (1 - grown.get()) }] }));
  const inner = useAnimatedStyle(() => ({
    borderBottomLeftRadius: 32 * (1 - grown.get()), borderBottomRightRadius: 32 * (1 - grown.get()),
    transform: [{ translateY: -(above + under) * (1 - grown.get()) }],
  }));
  const content = useAnimatedStyle(() => ({ transform: [{ translateY: under * (1 - grown.get()) }] }));
  const appear = useAppear(sheet, 0.4);
  const face = [styles.sheet, { backgroundColor: t.bg, paddingBottom: sheetBottom(insets.bottom) }];
  const body = (
    <>
      <GestureDetector gesture={pull}>
        <Animated.View collapsable={false} style={from && appear}>
          <View style={[styles.grab, { backgroundColor: t.line }]} />
          <View style={styles.head}>
            {onBack && (
              <Press onPress={onBack} accessibilityRole="button" accessibilityLabel="უკან" style={[styles.round, { backgroundColor: t.raise, boxShadow: t.shadow }]}>
                <Icon name="chevron-left" />
              </Press>
            )}
            {typeof title === 'string' ? <Txt size={20} weight="bold" accessibilityRole="header" style={{ flexShrink: 1 }}>{title}</Txt> : title}
            <View style={{ flex: 1 }} />
            <Press onPress={() => close()} accessibilityRole="button" accessibilityLabel="დახურვა" style={[styles.round, { backgroundColor: t.raise, boxShadow: t.shadow }]}>
              <Icon name="x" />
            </Press>
          </View>
        </Animated.View>
      </GestureDetector>
      {children}
    </>
  );
  return (
    <View style={styles.layer} accessibilityViewIsModal={!covered} aria-label={name}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: t.scrim }, scrim]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => close()} accessibilityLabel="ფანჯრის დახურვა" />
      </Animated.View>
      <KeyboardAvoidingView behavior="padding" style={[styles.fill, { paddingTop: padding }]}>
        {from ? (
          <Animated.View style={[styles.frame, styles.rounded, outer]}>
            <Animated.View style={[styles.frame, inner]}>
              <Animated.View style={[face, { flex: 1 }, content]}>{body}</Animated.View>
            </Animated.View>
          </Animated.View>
        ) : (
          <Animated.View style={[face, full && { flex: 1 }, rising]}>
            {/* ამოსვლისას ფანჯარა ოდნავ მაღლა ახტება: ქვეშ ღრიჭო არ უნდა გამოჩნდეს */}
            <View style={[styles.below, { backgroundColor: t.bg }]} />
            {body}
          </Animated.View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

/** ფანჯრის გრძელი შიგთავსი ეკრანის ქვედა კიდემდე სრიალებს და ღილაკების ზოლის თავზე არ იჭრება. */
export function SheetScroll({ style, contentContainerStyle, ...rest }: ScrollViewProps) {
  const bottom = sheetBottom(useSafeAreaInsets().bottom);
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      style={[style, { marginBottom: -bottom }]}
      contentContainerStyle={[contentContainerStyle, { paddingBottom: bottom + 12 }]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, zIndex: 10, overflow: 'hidden' },
  fill: { flex: 1, justifyContent: 'flex-end', pointerEvents: 'box-none' },
  sheet: { borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 20, flexShrink: 1 },
  frame: { flex: 1, overflow: 'hidden' },
  rounded: { borderTopLeftRadius: 32, borderTopRightRadius: 32 },
  below: { position: 'absolute', left: 0, right: 0, top: '100%', height: 100 },
  grab: { width: 38, height: 5, borderRadius: 3, alignSelf: 'center', marginTop: 8, marginBottom: 3 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
