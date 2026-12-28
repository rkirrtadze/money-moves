import { useEffect, useState, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Drift } from './Glow';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';
import { Highlight, OUT, Press, type ViewRef } from './motion';
import { MIC_GLOW, useTheme } from './theme';
import { Txt } from './Txt';

export type TabId = 'list' | 'stats';
const TABS: { id: TabId; icon: IconName; label: string }[] = [
  { id: 'list', icon: 'list', label: 'დღიური' },
  { id: 'stats', icon: 'chart-column', label: 'სტატისტიკა' },
];
const MIC = 72;
/** ხატულა ველებით; არჩეულს გვერდით წარწერაც ემატება */
const SLIM = 50;

/** ქვედა ღილაკები: ჩანართები და მიკროფონი. */
export function Dock({ mic, tab, bottom, live, onTab, onMic }: {
  mic: Ref<ViewRef>; tab: TabId; bottom: number;
  /** false — სხვა რამ ფარავს და მიკროფონი აღარ მოძრაობს */ live: boolean;
  onTab: (t: TabId) => void; onMic: () => void;
}) {
  const t = useTheme();
  const [labels, setLabels] = useState([0, 0]);
  const active = TABS.findIndex((x) => x.id === tab);
  return (
    <View style={[styles.dock, { bottom: Math.max(14, bottom) }]}>
      <View accessibilityRole="tablist" style={[styles.tabs, { backgroundColor: t.raise, boxShadow: t.shadow }]}>
        <Highlight box={labels[active] ? { x: 4 + active * SLIM, width: SLIM + 8 + labels[active] } : null} color={t.pick} radius={24} />
        {TABS.map((x, i) => (
          <Press key={x.id} onPress={() => onTab(x.id)} accessibilityRole="tab" accessibilityState={{ selected: i === active }} accessibilityLabel={x.label} style={styles.tab}>
            <Icon name={x.icon} color={i === active ? t.ink : t.soft} />
            <Label text={x.label} on={i === active} width={labels[i]} onWidth={(w) => setLabels((l) => (l[i] === w ? l : l.map((old, j) => (j === i ? w : old))))} />
          </Press>
        ))}
      </View>
      <View>
        <Halo live={live} />
        <Press ref={mic} onPress={onMic} to={0.9} accessibilityRole="button" accessibilityLabel="ხმით ჩაწერა" style={styles.mic}>
          <View style={styles.glow}>
            <Drift color={MIC_GLOW.peach} size={MIC * 1.2} left={-0.55 * MIC} top={-0.5 * MIC} to={[0.38, 0.18, 1.15]} ms={6000} moving={live} />
            <Drift color={MIC_GLOW.violet} size={MIC * 1.2} left={0.25 * MIC} top={-0.35 * MIC} to={[-0.36, 0.42, 0.85]} ms={7000} moving={live} />
            <Drift color={MIC_GLOW.sky} size={MIC * 1.2} left={-0.2 * MIC} top={0.35 * MIC} to={[0.4, -0.3, 1.15]} ms={5000} moving={live} />
          </View>
          <Icon name="mic" size={30} color={t.onAccent} />
        </Press>
      </View>
    </View>
  );
}

/** მიკროფონის ირგვლივ ნელა იშლება რგოლი */
function Halo({ live }: { live: boolean }) {
  const t = useTheme();
  const still = useReducedMotion();
  const p = useSharedValue(0);
  const on = live && !still;
  useEffect(() => {
    p.set(0);
    if (!on) return;
    p.set(withRepeat(withTiming(1, { duration: 3400, easing: Easing.linear }), -1));
    return () => cancelAnimation(p);
  }, [p, on]);
  const spreading = useAnimatedStyle(() => {
    const q = Math.min(1, p.get() / 0.6);
    return { opacity: p.get() > 0 ? 0.3 * (1 - q) : 0, transform: [{ scale: 1 + 0.42 * (1 - (1 - q) * (1 - q)) }] };
  });
  return <Animated.View style={[styles.halo, { backgroundColor: t.accent }, spreading]} />;
}

function Label({ text, on, width, onWidth }: { text: string; on: boolean; width: number; onWidth: (w: number) => void }) {
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => { p.set(withTiming(on ? 1 : 0, { duration: 400, easing: OUT })); }, [p, on]);
  const opening = useAnimatedStyle(() => ({ width: (width + 8) * p.get(), opacity: p.get() }));
  return (
    <Animated.View style={[styles.label, opening]}>
      <View style={styles.free}>
        <Txt tight size={14} weight="semibold" numberOfLines={1} onLayout={(e) => onWidth(Math.ceil(e.nativeEvent.layout.width))}>{text}</Txt>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 14, right: 14, zIndex: 6, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', pointerEvents: 'box-none' },
  tabs: { height: 56, borderRadius: 28, padding: 4, flexDirection: 'row' },
  tab: { height: 48, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center' },
  label: { height: 22, overflow: 'hidden' },
  // ტექსტი ბუნებრივი სიგანით იზომება. ამ სივრცის გარეშე iPhone მას ღია ნაწილის სიგანეზე ჭრის
  free: { position: 'absolute', left: 8, top: 2, width: 300, alignItems: 'flex-start' },
  halo: { ...StyleSheet.absoluteFill, borderRadius: MIC / 2, pointerEvents: 'none' },
  glow: { ...StyleSheet.absoluteFill, borderRadius: MIC / 2, overflow: 'hidden', backgroundColor: MIC_GLOW.base, pointerEvents: 'none' },
  mic: { width: MIC, height: MIC, borderRadius: MIC / 2, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 8px 24px rgba(47,111,228,0.42)' },
});
