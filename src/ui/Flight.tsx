import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { AIR, type Flying } from '../hooks/useFlight';
import { Chip } from './Glyph';

const SIZE = 48;
const PEAK = 0.45;

/** ახალი ჩანაწერის ნიშანი რკალით მიფრინავს ღიმილზე, თავის ფერთან */
export function Flight({ flying: { face, start, end } }: { flying: Flying }) {
  const p = useSharedValue(0);
  useEffect(() => { p.set(withTiming(1, { duration: AIR, easing: Easing.linear })); }, [p]);
  const across = Easing.bezierFn(0.4, 0, 0.6, 1);
  const peak = Math.max(20, Math.min(start.y, end.y) - 60);
  const flying = useAnimatedStyle(() => {
    const v = p.get();
    const up = v < PEAK;
    const s = up ? v / PEAK : (v - PEAK) / (1 - PEAK);
    const rise = 1 - (1 - s) * (1 - s);
    return {
      opacity: v >= 1 ? 0 : 1,
      transform: [
        { translateX: start.x + (end.x - start.x) * across(v) - SIZE / 2 },
        { translateY: (up ? start.y + (peak - start.y) * rise : peak + (end.y - peak) * s * s) - SIZE / 2 },
        { scale: up ? 1 + 0.3 * s : 1.3 - 0.95 * s },
        { rotate: `${up ? -10 * s : -10 + 20 * s}deg` },
      ],
    };
  });
  return <View style={styles.air} aria-hidden><Animated.View style={[styles.chip, flying]}><Chip face={face} size={SIZE} /></Animated.View></View>;
}

const styles = StyleSheet.create({
  air: { ...StyleSheet.absoluteFill, zIndex: 20, pointerEvents: 'none' },
  chip: { position: 'absolute', left: 0, top: 0 },
});
