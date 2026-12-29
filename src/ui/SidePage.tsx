import { useEffect, useImperativeHandle, useRef, type ReactNode, type Ref } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import type { Face } from '../faces';
import type { Expense } from '../types';
import { skyHeight } from './DiaryHead';
import { EntryCircle, FaceCircle } from './Face';
import { Fade } from './Fade';
import { Icon } from './Icon';
import { OUT, Press } from './motion';
import { Backdrop, Sky } from './Sky';
import { useTheme } from './theme';
import { Txt } from './Txt';

const SLIDE_MS = 320;

export type Stage = { width: number; height: number; top: number; bottom: number };
export type SidePageRef = { /** გვერდი მარჯვნივ გადის და იხურება */ back: () => void };

/** სტატისტიკის შიდა გვერდი: მარჯვნიდან შემოდის. უკან — ღილაკით, მარცხენა კიდიდან გასმით ან „სტატისტიკაზე“ დაჭერით. */
export function SidePage({ ref, title, face, entry, stage, covered, onClose, onLeave, children }: {
  ref?: Ref<SidePageRef>; title: string; /** კატეგორია ცას თავის ფერს აძლევს */ face: Face | null; /** ერთი სახელის გვერდზე: ლოგოც ჩანს */ entry?: Pick<Expense, 'name' | 'category'>; stage: Stage;
  /** ზემოდან სხვა გვერდი ადევს */ covered: boolean; onClose: () => void;
  /** დღიურიდან გახსნილი გვერდი „უკან“ დღიურს აბრუნებს და არა სტატისტიკას */ onLeave?: () => void; children: ReactNode;
}) {
  const t = useTheme();
  const { width, top, bottom } = stage;
  const x = useSharedValue(width);
  const still = useReducedMotion();
  const closing = useRef(false);
  useEffect(() => { x.set(withTiming(0, { duration: 380, easing: OUT })); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- მხოლოდ გახსნისას
  const back = () => {
    if (closing.current) return;
    closing.current = true;
    x.set(withTiming(width, { duration: SLIDE_MS, easing: OUT }));
    setTimeout(onClose, still ? 0 : SLIDE_MS - 60);
  };
  const leave = () => {
    if (!onLeave) return back();
    if (closing.current) return;
    closing.current = true;
    onLeave();
  };
  const latest = useRef({ back, leave });
  useEffect(() => { latest.current = { back, leave }; });
  useImperativeHandle(ref, () => ({ back: () => latest.current.back() }), []);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { latest.current.leave(); return true; });
    return () => sub.remove();
  }, []);
  // ეკრანის მარცხენა კიდიდან გასმა, როგორც iPhone-ის სხვა აპებში
  const swipe = usePanGesture({
    runOnJS: true,
    activeOffsetX: 8,
    onUpdate: (e) => { if (!closing.current) x.set(Math.max(0, e.translationX)); },
    onDeactivate: (e) => {
      if (e.translationX > width * 0.3 || e.velocityX > 700) leave();
      else x.set(withTiming(0, { duration: 260, easing: OUT }));
    },
  });
  const sliding = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  const hide = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => { hide.set(Math.max(0, Math.min(1, e.contentOffset.y / 60))); });
  const veil = useAnimatedStyle(() => ({ opacity: hide.get() }));
  const sky = { width, height: skyHeight(top, stage.height), face, opening: false, steady: true };
  return (
    <Animated.View style={[styles.layer, { backgroundColor: t.bg, boxShadow: t.shadow }, sliding]} aria-label={title} aria-hidden={covered}>
      <Backdrop hide={hide} {...sky} />
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: top + 68, paddingBottom: bottom + 130 }}
      >
        {children}
      </Animated.ScrollView>
      <Animated.View style={[styles.veil, { height: top + 62, backgroundColor: t.bg }, veil]}>
        <View style={styles.veilSky}><Sky {...sky} /></View>
        <Fade color={t.bg} from="bottom" solid={0} style={{ bottom: 0, height: '60%' }} />
        <Fade color={t.bg} from="top" solid={0} style={{ top: '100%', height: 16 }} />
      </Animated.View>
      <Fade color={t.bg} from="bottom" solid={0.22} style={{ bottom: 0, height: bottom + 120 }} />
      <View style={[styles.head, { top: top + 10 }]}>
        <Press onPress={leave} accessibilityRole="button" accessibilityLabel="უკან" style={[styles.round, { backgroundColor: t.raise, boxShadow: t.shadow }]}><Icon name="chevron-left" /></Press>
        {entry ? <EntryCircle entry={entry} size={44} icon={24} /> : face && <FaceCircle face={face} size={44} icon={24} />}
        <Txt size={18} weight="bold" accessibilityRole="header" numberOfLines={1} style={{ flex: 1 }}>{title}</Txt>
      </View>
      <GestureDetector gesture={swipe}><View collapsable={false} style={styles.edge} /></GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // ქვედა ზოლი ამ გვერდის თავზე რჩება
  layer: { ...StyleSheet.absoluteFill, zIndex: 6, overflow: 'hidden' },
  head: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  veil: { position: 'absolute', left: 0, right: 0, top: 0, pointerEvents: 'none' },
  veilSky: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  edge: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 14 },
});
