import { useEffect, useRef, type ReactNode } from 'react';
import { BackHandler, Keyboard, KeyboardAvoidingView, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './Icon';
import { OUT, Press } from './motion';
import { useTheme } from './theme';
import { Txt } from './Txt';

const OPEN = Easing.bezier(0.3, 1.12, 0.5, 1);
export const CLOSE_MS = 260;

export type SheetState = { up: SharedValue<number>; close: () => void };

/** ფანჯარა ჯერ ჩადის და მხოლოდ მერე იხურება, ამიტომ დახურვა ყოველთვის `close`-ით ხდება. */
export function useSheet(onClosed: () => void): SheetState {
  const up = useSharedValue(0);
  const still = useReducedMotion();
  const closing = useRef(false);
  useEffect(() => { up.set(withTiming(1, { duration: 520, easing: OPEN })); }, [up]);
  return {
    up,
    close: () => {
      if (closing.current) return;
      closing.current = true;
      Keyboard.dismiss();
      up.set(withTiming(0, { duration: CLOSE_MS, easing: Easing.bezier(0.4, 0, 1, 1) }));
      setTimeout(onClosed, still ? 0 : CLOSE_MS);
    },
  };
}

export function Sheet({ title, name, sheet: { up, close }, full, covered, onBack, children }: {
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
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const drag = useSharedValue(0);
  const back = useRef(close);
  useEffect(() => { back.current = onBack ?? close; });
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back.current(); return true; });
    return () => sub.remove();
  }, []);
  const pull = usePanGesture({
    runOnJS: true,
    activeOffsetY: [-8, 8],
    onUpdate: (e) => drag.set(Math.max(0, e.translationY)),
    onDeactivate: (e) => {
      if (e.translationY > 90 || e.velocityY > 900) close();
      else drag.set(withTiming(0, { duration: 320, easing: OUT }));
    },
  });

  const scrim = useAnimatedStyle(() => ({ opacity: Math.min(1, up.get()) }));
  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: drag.get() }, { translateY: `${(1 - up.get()) * 104}%` }] }));
  return (
    <View style={styles.layer} accessibilityViewIsModal={!covered} aria-label={name}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: t.scrim }, scrim]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="ფანჯრის დახურვა" />
      </Animated.View>
      <KeyboardAvoidingView behavior="padding" style={[styles.fill, { paddingTop: Math.max(28, insets.top + 8) }]}>
        <Animated.View style={[styles.sheet, full && { flex: 1 }, { backgroundColor: t.bg, paddingBottom: Math.max(16, insets.bottom) }, rising]}>
          {/* ამოსვლისას ფანჯარა ოდნავ მაღლა ახტება: ქვეშ ღრიჭო არ უნდა გამოჩნდეს */}
          <View style={[styles.below, { backgroundColor: t.bg }]} />
          <GestureDetector gesture={pull}>
            <View collapsable={false}>
              <View style={[styles.grab, { backgroundColor: t.line }]} />
              <View style={styles.head}>
                {onBack && (
                  <Press onPress={onBack} accessibilityRole="button" accessibilityLabel="უკან" style={[styles.round, { backgroundColor: t.raise, boxShadow: t.shadow }]}>
                    <Icon name="chevron-left" />
                  </Press>
                )}
                {typeof title === 'string' ? <Txt size={20} weight="bold" accessibilityRole="header" style={{ flexShrink: 1 }}>{title}</Txt> : title}
                <View style={{ flex: 1 }} />
                <Press onPress={close} accessibilityRole="button" accessibilityLabel="დახურვა" style={[styles.round, { backgroundColor: t.raise, boxShadow: t.shadow }]}>
                  <Icon name="x" />
                </Press>
              </View>
            </View>
          </GestureDetector>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, zIndex: 10, overflow: 'hidden' },
  fill: { flex: 1, justifyContent: 'flex-end', pointerEvents: 'box-none' },
  sheet: { borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 20, flexShrink: 1 },
  below: { position: 'absolute', left: 0, right: 0, top: '100%', height: 100 },
  grab: { width: 38, height: 5, borderRadius: 3, alignSelf: 'center', marginTop: 8, marginBottom: 3 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
