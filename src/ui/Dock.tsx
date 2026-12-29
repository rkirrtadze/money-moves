import { useEffect, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Drift } from './Glow';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';
import { Bounce, Highlight, Press, useBoxes, type ViewRef } from './motion';
import { MIC_GLOW, useTheme } from './theme';
import { Txt } from './Txt';

export type TabId = 'list' | 'stats';
const TABS: { id: TabId; icon: IconName; label: string }[] = [
  { id: 'list', icon: 'list', label: 'დღიური' },
  { id: 'stats', icon: 'chart-column', label: 'სტატისტიკა' },
];
const MIC = 72;
/** მიკროფონის ადგილი ზოლში, ღრიჭოიანად */
const GAP = 92;

/** ქვედა ზოლი: ჩანართები და მათ შუაში მიკროფონი. */
export function Dock({ mic, tab, bottom, live, onTab, onMic }: {
  mic: Ref<ViewRef>; tab: TabId; bottom: number;
  /** false — სხვა რამ ფარავს და მიკროფონი აღარ მოძრაობს */ live: boolean;
  onTab: (t: TabId) => void; onMic: () => void;
}) {
  const t = useTheme();
  const { boxes, measure } = useBoxes(TABS.length);
  const active = TABS.findIndex((x) => x.id === tab);
  return (
    <View style={[styles.dock, { bottom: Math.max(12, bottom - 6) }]}>
      <View accessibilityRole="tablist" style={[styles.tabs, { backgroundColor: t.raise, boxShadow: t.shadow }]}>
        <Highlight box={boxes[active]} color={t.accentBg} radius={28} inset={5} />
        {TABS.map((x, i) => {
          const color = i === active ? t.accentInk : t.soft;
          return (
            <Press key={x.id} onPress={() => onTab(x.id)} onLayout={measure(i)} accessibilityRole="tab" accessibilityState={{ selected: i === active }} accessibilityLabel={x.label} style={[styles.tab, i > 0 && { marginLeft: GAP - 10 }]}>
              <Bounce beat={i === active && tab} by={1.25}><Icon name={x.icon} size={23} color={color} /></Bounce>
              <Txt tight size={12} weight="semibold" color={color} numberOfLines={1}>{x.label}</Txt>
            </Press>
          );
        })}
      </View>
      <View style={[styles.middle, { backgroundColor: t.raise }]}>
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

const RING = 5;
const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 12, right: 12, zIndex: 6, pointerEvents: 'box-none' },
  tabs: { height: 66, borderRadius: 33, padding: 5, flexDirection: 'row' },
  tab: { flex: 1, borderRadius: 28, alignItems: 'center', justifyContent: 'center', gap: 2 },
  // მიკროფონი ზოლს ზემოდან სცდება; თეთრი რგოლი ზოლის გაგრძელებაა
  middle: { position: 'absolute', alignSelf: 'center', bottom: 5, width: MIC + 2 * RING, height: MIC + 2 * RING, padding: RING, borderRadius: MIC / 2 + RING },
  halo: { position: 'absolute', left: RING, top: RING, width: MIC, height: MIC, borderRadius: MIC / 2, pointerEvents: 'none' },
  glow: { ...StyleSheet.absoluteFill, borderRadius: MIC / 2, overflow: 'hidden', backgroundColor: MIC_GLOW.base, pointerEvents: 'none' },
  mic: { width: MIC, height: MIC, borderRadius: MIC / 2, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 8px 24px rgba(47,111,228,0.42)' },
});
