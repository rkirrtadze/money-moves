import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Flag, FLAG } from './Flag';
import { OUT } from './motion';

/** ღიმილის ხაზი, ოღონდ გაშლილი: დროშა აჩვენებს, სად ვართ. at — სიგანის ნაწილი. */
export function FlagLine({ at, width, children }: { at: number; width: number; children: ReactNode }) {
  const x = useSharedValue(at);
  useEffect(() => { x.set(withTiming(at, { duration: 700, easing: OUT })); }, [x, at]);
  const standing = useAnimatedStyle(() => ({ transform: [{ translateX: Math.max(0, Math.min(1, x.get())) * (width - FLAG + 8) - 4 }] }));
  return (
    <View style={styles.line} aria-hidden>
      {children}
      <Animated.View style={[styles.flag, standing]}><Flag /></Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { height: 22, flexDirection: 'row' },
  flag: { position: 'absolute', left: 0, top: (22 - FLAG) / 2 },
});
