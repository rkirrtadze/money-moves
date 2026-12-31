import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

type Part = { shape: 'star' | 'bubble' | 'smoke'; x: number; y: number; dx: number; dy: number; size: number; grow: number; color: string; wait: number; ms: number };
type Burst = { id: number; parts: Part[] };
const any = (from: number, to: number) => from + Math.random() * (to - from);

const MAKE = {
  stars: (x: number, y: number): Part[] => Array.from({ length: 12 }, (_, i) => ({
    shape: 'star', x: x + any(-105, 105), y: y + any(-60, 40), dx: any(-20, 20), dy: any(-60, -25), size: any(16, 24), grow: 0.4, color: ['#FFC64F', '#FFFFFF', '#9CC9FF'][i % 3], wait: any(0, 160), ms: any(600, 1200),
  })),
  foam: (x: number, y: number): Part[] => Array.from({ length: 28 }, (_, i) => ({
    shape: 'bubble', x: x + any(-85, 85), y: y + any(-45, 45), dx: 0, dy: -14, size: any(14, 32), grow: 1.25, color: '#FFFFFF', wait: i * 24, ms: any(900, 1400),
  })),
  smoke: (x: number, y: number): Part[] => [0, 1, 2].map((i) => ({
    shape: 'smoke', x, y, dx: any(-60, -40), dy: any(-18, -8), size: 9, grow: 3, color: '#FFFFFF', wait: i * 190, ms: 800,
  })),
};

/** ვარსკვლავები, ქაფი და ბოლი. ყოველი ნაწილაკი ერთხელ გაივლის და ქრება. */
export function useBursts() {
  const [list, setList] = useState<Burst[]>([]);
  const next = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => { const all = timers.current; return () => all.forEach(clearTimeout); }, []);
  const burst = useCallback((what: keyof typeof MAKE, x: number, y: number) => {
    const id = ++next.current;
    setList((all) => [...all, { id, parts: MAKE[what](x, y) }]);
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      setList((all) => all.filter((b) => b.id !== id));
    }, 2200);
    timers.current.add(timer);
  }, []);
  return { list, burst };
}

/** k — მასშტაბი, top — ველის ზედა კიდე ნახატში */
export const Bursts = ({ list, k, top }: { list: Burst[]; k: number; top: number }) => list.map((b) => b.parts.map((p, i) => <One key={`${b.id}-${i}`} p={p} k={k} top={top} />));

function One({ p, k, top }: { p: Part; k: number; top: number }) {
  const at = useSharedValue(0);
  useEffect(() => { at.set(withDelay(p.wait, withTiming(1, { duration: p.ms, easing: Easing.out(Easing.quad) }))); }, [at, p]);
  const going = useAnimatedStyle(() => {
    const n = at.get();
    return {
      opacity: n === 0 ? 0 : Math.min(p.shape === 'star' ? 1 : 0.8, (1 - n) * 2),
      transform: [{ translateX: p.dx * n * k }, { translateY: p.dy * n * k }, { scale: 1 + (p.grow - 1) * n }, { rotate: `${p.dx * n * 2}deg` }],
    };
  });
  const size = p.size * k;
  const place = { left: p.x * k - size / 2, top: (p.y - top) * k - size / 2, width: size, height: size };
  return (
    <Animated.View style={[styles.part, place, going]}>
      {p.shape === 'star'
        ? <Svg width={size} height={size} viewBox="-9 -9 18 18"><Path d="M0 -9L2.4 -2.4L9 0L2.4 2.4L0 9L-2.4 2.4L-9 0L-2.4 -2.4Z" fill={p.color} /></Svg>
        : <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: p.color }, p.shape === 'bubble' && styles.bubble]} />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  part: { position: 'absolute' },
  bubble: { borderWidth: 1.5, borderColor: '#9CC9FF' },
});
