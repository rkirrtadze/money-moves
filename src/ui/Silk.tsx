import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useFrameCallback, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { Kind } from '../summary';
import { OUT } from './motion';
import { GROUPS, knotAt, SILK_HEIGHT, strands } from './strands';
import { SILK } from './theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);
/** ნელ ტალღას წამში 30 კადრი ჰყოფნის და ბატარეაც ნაკლებად იხარჯება */
const FRAME_MS = 32;

/** აბრეშუმი სვეტებს უკან. ხარჯისა და შემოსავლის ფერები იქ იკვანძება, სადაც ორი თანხა იყოფა. სიის ჩამოწევისას (p: 0 → 1) ქრება. */
export function Silk({ out, income, width, bottom, p, kind, quiet, active }: {
  out: number; income: number; width: number; bottom: number;
  p: SharedValue<number>;
  /** მხოლოდ ეს მხარე ჩანს კაშკაშად */ kind: Kind | null;
  /** არჩეულია კატეგორია: მისი სვეტი უნდა ჩანდეს და არა აბრეშუმი */ quiet: boolean;
  /** დამალულ გვერდზე ტალღა ჩერდება */ active: boolean;
}) {
  const still = useReducedMotion();
  const time = useSharedValue(9);
  const knot = useSharedValue(width / 2);
  const target = knotAt(out, income, width);
  useEffect(() => { knot.set(withTiming(target, { duration: 1000, easing: OUT })); }, [knot, target]);

  const waited = useSharedValue(0);
  const flow = useFrameCallback(({ timeSincePreviousFrame }) => {
    if (p.get() > 0.4) return;
    // დიდი შესვენების მერე ტალღა არ ხტება
    waited.set(waited.get() + Math.min(100, timeSincePreviousFrame ?? 0));
    if (waited.get() < FRAME_MS) return;
    time.set(time.get() + waited.get() / 1000);
    waited.set(0);
  }, false);
  const moving = active && !still;
  useEffect(() => {
    flow.setActive(moving);
    return () => flow.setActive(false);
  }, [flow, moving]);

  const fading = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - p.get() * 2.8) }));
  return (
    <Animated.View style={[styles.box, { bottom }, fading]} aria-hidden>
      <Svg width={width} height={SILK_HEIGHT}>
        {(['out', 'in'] as const).map((side) => GROUPS.map((group) => (
          <Strands key={side + group} side={side} group={group} width={width} knot={knot} time={time} dim={quiet || (kind !== null && kind !== side)} />
        )))}
      </Svg>
    </Animated.View>
  );
}

function Strands({ side, group, width, knot, time, dim }: { side: Kind; group: number; width: number; knot: SharedValue<number>; time: SharedValue<number>; dim: boolean }) {
  const light = useSharedValue(1);
  useEffect(() => { light.set(withTiming(dim ? 0.16 : 1, { duration: 300 })); }, [light, dim]);
  const opacity = 0.95 - group * 0.24;
  const waving = useAnimatedProps(() => {
    const at = knot.get();
    const d = side === 'out' ? strands(group, 0, Math.min(width, at), at, time.get()) : strands(group, Math.max(0, at), width, at, time.get());
    return { d: d || 'M0 0', strokeOpacity: d ? opacity * light.get() : 0 };
  });
  return <AnimatedPath animatedProps={waving} fill="none" stroke={SILK[side]} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />;
}

const styles = StyleSheet.create({ box: { position: 'absolute', left: 0, right: 0, height: SILK_HEIGHT, pointerEvents: 'none' } });
