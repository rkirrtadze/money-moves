import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { OUT, SPRING } from './motion';

/** ახალი რიგი: ადგილი იშლება და რიგი პატარადან ამოდის. */
export function RowIn({ children }: { children: ReactNode }) {
  const started = useRef(false);
  const height = useSharedValue(0);
  const grown = useSharedValue(0);
  const popped = useSharedValue(0);
  const start = () => {
    if (started.current) return;
    started.current = true;
    grown.set(withTiming(1, { duration: 420, easing: OUT }));
    popped.set(withTiming(1, { duration: 520, easing: SPRING }));
  };
  // სიმაღლე თუ ვერ გაიზომა, რიგი მაინც უნდა გამოჩნდეს
  useEffect(() => {
    const timer = setTimeout(start, 200);
    return () => clearTimeout(timer);
  });
  const growing = useAnimatedStyle(() => ({ height: grown.get() < 1 ? height.get() * grown.get() : undefined, opacity: grown.get() }));
  const popping = useAnimatedStyle(() => ({ transform: [{ scale: 0.86 + 0.14 * popped.get() }] }));
  return (
    <Animated.View style={growing}>
      <Animated.View onLayout={(e) => { height.set(e.nativeEvent.layout.height); start(); }} style={popping}>{children}</Animated.View>
    </Animated.View>
  );
}

/** წაშლილი რიგი: იკეცება. */
export function RowOut({ children }: { children: ReactNode }) {
  const height = useSharedValue(-1);
  const left = useSharedValue(1);
  const folding = useAnimatedStyle(() => ({ height: height.get() < 0 ? undefined : height.get() * left.get(), opacity: left.get() }));
  return (
    <Animated.View style={[styles.clip, folding]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View
        onLayout={(e) => {
          if (height.get() >= 0) return;
          height.set(e.nativeEvent.layout.height);
          left.set(withTiming(0, { duration: 320, easing: OUT }));
        }}
      >
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ clip: { overflow: 'hidden', pointerEvents: 'none' } });
