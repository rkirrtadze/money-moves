import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import type { Face } from '../faces';
import { actLength, ACTS, poseAt, type Bit } from './acts';
import { FaceIcon } from './Face';
import { Glow } from './Glow';

const SIZE = 26;

/** ხატულა თავისი ხასიათით: მოძრაობს, როცა `beat` ახალ მნიშვნელობას იღებს (0 — არაფერი). */
export function LiveFace({ face, beat }: { face: Face; beat: number }) {
  const act = ACTS[face];
  const still = useReducedMotion();
  const length = actLength(act);
  /** წამიერი დრო მოძრაობის დაწყებიდან, მწ */
  const clock = useSharedValue(length);
  const [first] = useState(beat);
  const [playing, setPlaying] = useState(0);
  if (beat && beat !== first && beat !== playing && !still) setPlaying(beat);
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (!playing) return;
    clock.set(0);
    clock.set(withTiming(length, { duration: length, easing: Easing.linear }));
    const timer = setTimeout(() => setDone(playing), length + 60);
    return () => clearTimeout(timer);
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps -- სახე იგივე რჩება

  const { poses, ms } = act;
  const moving = useAnimatedStyle(() => {
    const at = poseAt(poses, Math.min(1, clock.get() / ms));
    return { opacity: at.fade, transform: [{ translateX: at.x }, { translateY: at.y }, { rotate: `${at.turn}deg` }, { scaleX: at.wide }, { scaleY: at.tall }] };
  });
  return (
    <View>
      {playing !== done && act.bits && (
        <View style={styles.bits}>{act.bits.map((bit, i) => <BitView key={`${playing}-${i}`} bit={bit} clock={clock} />)}</View>
      )}
      <Animated.View style={[act.hang && { transformOrigin: 'top' }, moving]}><FaceIcon face={face} size={SIZE} /></Animated.View>
    </View>
  );
}

function BitView({ bit, clock }: { bit: Bit; clock: SharedValue<number> }) {
  const { color, size, shape = 'dot', x, y, dx = 0, dy = 0, from = 1, to = 1, delay, ms, swell = false } = bit;
  const flying = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, (clock.get() - delay) / ms));
    const out = 1 - (1 - p) * (1 - p);
    const seen = p <= 0 || p >= 1 ? 0 : swell ? Math.sin(p * Math.PI) : 1 - p;
    return { opacity: seen, transform: [{ translateX: x + dx * out }, { translateY: y + dy * out }, { scale: from + (to - from) * out }] };
  });
  const box = { position: 'absolute' as const, width: size, height: size, left: (SIZE - size) / 2, top: (SIZE - size) / 2, borderRadius: size / 2 };
  return (
    <Animated.View style={[box, shape === 'dot' && { backgroundColor: color }, shape === 'ring' && { borderWidth: 2, borderColor: color }, flying]}>
      {shape === 'soft' && <Glow color={color} size={size} />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ bits: { position: 'absolute', left: 0, top: 0, width: SIZE, height: SIZE, pointerEvents: 'none' } });
