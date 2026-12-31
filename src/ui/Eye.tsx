import { useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Ellipse } from 'react-native-svg';
import { spring } from './motion';

export type Eyes = { lid: SharedValue<number>; x: SharedValue<number>; y: SharedValue<number> };

/** ცოცხალი თვალები: თავისით ახამხამებს და აქეთ-იქით იყურება, look კი მზერას მიუთითებს */
export function useEyes(moving: boolean) {
  const lid = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(1);
  const look = useCallback((toX: number, toY: number) => {
    x.set(withSpring(toX, spring(200, 13)));
    y.set(withSpring(toY, spring(200, 13)));
  }, [x, y]);
  useEffect(() => {
    if (!moving) return;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(() => {
        lid.set(withSequence(withTiming(0.08, { duration: 80 }), withTiming(1, { duration: 90 })));
        if (Math.random() < 0.6) look(Math.random() * 12 - 6, Math.random() * 6 - 2);
        next();
      }, 2000 + Math.random() * 2600);
    };
    next();
    return () => clearTimeout(timer);
  }, [moving, lid, look]);
  return { look, eyes: useMemo<Eyes>(() => ({ lid, x, y }), [lid, x, y]) };
}

/** x, y — შუა წერტილი; k — რამდენი წერტილია ეკრანზე ნახატის ერთი ერთეული */
export function Eye({ x, y, rx, ry, pupil, k, eyes }: { x: number; y: number; rx: number; ry: number; pupil: number; k: number; eyes: Eyes }) {
  const blinking = useAnimatedStyle(() => ({ transform: [{ scaleY: eyes.lid.get() }] }));
  const looking = useAnimatedStyle(() => ({ transform: [{ translateX: (eyes.x.get() * k * pupil) / 11 }, { translateY: (eyes.y.get() * k * pupil) / 11 }] }));
  const size = { width: 2 * rx * k, height: 2 * ry * k };
  const r = pupil * k;
  return (
    <Animated.View style={[styles.eye, { left: (x - rx) * k, top: (y - ry) * k, ...size }, blinking]}>
      <Svg style={StyleSheet.absoluteFill} {...size} viewBox={`0 0 ${2 * rx} ${2 * ry}`}><Ellipse cx={rx} cy={ry} rx={rx} ry={ry} fill="#FFFFFF" /></Svg>
      <Animated.View style={[{ width: 2 * r, height: 2 * r, borderRadius: r, backgroundColor: '#17171A' }, looking]}>
        <View style={[styles.glint, { left: r, top: r * 0.27, width: r * 0.73, height: r * 0.73, borderRadius: r }]} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  eye: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  glint: { position: 'absolute', backgroundColor: '#FFFFFF' },
});
