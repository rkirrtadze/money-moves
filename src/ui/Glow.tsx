import { useEffect, useId } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

/** რბილი ფერადი ლაქა: შუაში ფერი, კიდეებზე ქრება */
export function Glow({ color, size }: { color: string; size: number }) {
  const id = `glow${useId().replace(/\W/g, '')}`;
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={1} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
    </Svg>
  );
}

/** ლაქა, რომელიც ნელა დაცურავს. to: [x, y, მასშტაბი], ზომის წილებში */
export function Drift({ color, size, left, top, to, ms, moving = true, style }: {
  color: string; size: number; left: number; top: number; to: [number, number, number]; ms: number;
  /** false — ადგილზე ჩერდება: ეკრანს სხვა რამ ფარავს */ moving?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const p = useSharedValue(0);
  useEffect(() => {
    if (!moving) return;
    p.set(withRepeat(withTiming(1, { duration: ms, easing: Easing.inOut(Easing.ease) }), -1, true));
    return () => cancelAnimation(p);
  }, [p, ms, moving]);
  const [x, y, scale] = to;
  const drifting = useAnimatedStyle(() => ({
    transform: [{ translateX: x * size * p.get() }, { translateY: y * size * p.get() }, { scale: 1 + (scale - 1) * p.get() }],
  }));
  return <Animated.View style={[{ position: 'absolute', left, top, width: size, height: size }, style, drifting]}><Glow color={color} size={size} /></Animated.View>;
}
