import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type DerivedValue } from 'react-native-reanimated';

// ჩანართებს შორის გადასვლა. ორივე გვერდი გახსნილი რჩება და ერთ რიცხვს მიჰყვება: 0 დღიურია, 1 სტატისტიკა.

export type TabId = 'list' | 'stats';
export type Turn = DerivedValue<number>;
export const TURN_MS = 420;

export function useTurn(tab: TabId): Turn {
  const turn = useSharedValue(tab === 'stats' ? 1 : 0);
  useEffect(() => {
    turn.set(withTiming(tab === 'stats' ? 1 : 0, { duration: TURN_MS, easing: Easing.bezier(0.45, 0, 0.15, 1) }));
  }, [turn, tab]);
  return turn;
}

/** ერთი ჩანართის ნაწილი: მეორეზე გადასვლისას ადგილზე ქრება და shift-ით ოდნავ იწევა; დამალული თავის ადგილას დგას. late — სტატისტიკისა როდის იწყებს გამოჩენას. */
export function TabPart({ of, tab, turn, shift = 0, late = 0.3, small, style, children }: {
  of: TabId; tab: TabId; turn: Turn; shift?: number; late?: number; /** შიგთავსის ზომისაა და არა მთელი გვერდი */ small?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode;
}) {
  const stats = of === 'stats';
  const turning = useAnimatedStyle(() => {
    const p = turn.get();
    return {
      opacity: stats ? Math.max(0, (p - late) / (1 - late)) : Math.max(0, 1 - 1.9 * p),
      transform: [{ translateX: stats ? (p > 0 ? shift * (1 - p) : 0) : p < 1 ? -shift * p : 0 }],
    };
  });
  const on = of === tab;
  return (
    <View aria-hidden={!on} style={[styles.part, on ? styles.on : styles.off, style]}>
      <Animated.View style={[!small && styles.whole, turning]}>{children}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  part: { ...StyleSheet.absoluteFill, flexDirection: 'row' },
  whole: { flex: 1 },
  on: { pointerEvents: 'box-none' },
  off: { pointerEvents: 'none' },
});
