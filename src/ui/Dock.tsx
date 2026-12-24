import { useEffect, useState, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';
import { Highlight, OUT, Press, type ViewRef } from './motion';
import { useTheme } from './theme';
import { Txt } from './Txt';

export type TabId = 'list' | 'stats';
const TABS: { id: TabId; icon: IconName; label: string }[] = [
  { id: 'list', icon: 'list', label: 'დღიური' },
  { id: 'stats', icon: 'chart-column', label: 'სტატისტიკა' },
];
/** ხატულა ველებით; არჩეულს გვერდით წარწერაც ემატება */
const SLIM = 50;

/** ქვედა ღილაკები: ჩანართები და მიკროფონი. */
export function Dock({ mic, tab, bottom, onTab, onMic }: { mic: Ref<ViewRef>; tab: TabId; bottom: number; onTab: (t: TabId) => void; onMic: () => void }) {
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
      <Press ref={mic} onPress={onMic} to={0.9} accessibilityRole="button" accessibilityLabel="ხმით ჩაწერა" style={[styles.mic, { backgroundColor: t.accent }]}>
        <Icon name="mic" size={30} color={t.onAccent} />
      </Press>
    </View>
  );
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
  mic: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 8px 24px rgba(47,111,228,0.42)' },
});
