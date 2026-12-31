import { useId } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { Face } from '../faces';
import { pastel, SALARY, useTheme } from './theme';

/** კატეგორიის ან ხელფასის ფერი მთელ მშობელ ელემენტზე: ზემოდან ღია, ქვემოთ უფრო გაჯერებული. */
export function Tint({ face, tone, radius, style }: ({ face: Face; tone?: undefined } | { face?: undefined; tone: keyof typeof SALARY }) & { radius: number; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const [top, bottom] = tone ? SALARY[tone][t.dark ? 1 : 0] : pastel(t, face);
  const id = `tint${useId().replace(/\W/g, '')}`;
  return (
    <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }, style]} aria-hidden>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={top} />
            <Stop offset="1" stopColor={bottom} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" rx={radius} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
