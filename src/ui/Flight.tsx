import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { AIR, type Flying } from '../hooks/useFlight';
import { FaceCircle } from './Face';
import { useTheme } from './theme';

const SIZE = 56;
const PEAK = 0.45;

/** ხატულა რკალით მიფრინავს თავის სვეტამდე, დაშვებისას კი რგოლი იშლება. */
export function Flight({ flying: { face, start, end } }: { flying: Flying }) {
  const t = useTheme();
  const p = useSharedValue(0);
  const ring = useSharedValue(0);
  useEffect(() => {
    p.set(withTiming(1, { duration: AIR, easing: Easing.linear }));
    ring.set(withDelay(AIR, withTiming(1, { duration: 460, easing: Easing.out(Easing.quad) })));
  }, [p, ring]);
  const across = Easing.bezierFn(0.4, 0, 0.6, 1);
  const peak = Math.max(20, Math.min(start.y, end.y) - 100);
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
        { scale: up ? 1.1 + 0.15 * s : 1.25 - 0.65 * s },
        { rotate: `${up ? -12 * s : -12 + 22 * s}deg` },
      ],
    };
  });
  const spreading = useAnimatedStyle(() => ({
    opacity: ring.get() > 0 ? 0.7 * (1 - ring.get()) : 0,
    transform: [{ scale: 0.4 + 1.5 * ring.get() }],
  }));
  return (
    <View style={styles.air} aria-hidden>
      <Animated.View style={[styles.icon, flying]}><FaceCircle face={face} size={SIZE} icon={32} style={{ boxShadow: t.shadow }} /></Animated.View>
      <Animated.View style={[styles.ring, { borderColor: t.accent, left: end.x - 24, top: end.y - 24 }, spreading]} />
    </View>
  );
}

const styles = StyleSheet.create({
  air: { ...StyleSheet.absoluteFill, zIndex: 20, pointerEvents: 'none' },
  icon: { position: 'absolute', left: 0, top: 0 },
  ring: { position: 'absolute', width: 48, height: 48, borderRadius: 24, borderWidth: 3 },
});
