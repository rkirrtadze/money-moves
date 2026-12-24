import { useId } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/** ფონის ფერში გადასული კიდე: ქვეშ შესული სია რბილად ქრება. solid — რა ნაწილი რჩება სრულ ფერში. */
export function Fade({ color, from, solid, style }: { color: string; from: 'top' | 'bottom'; solid: number; style: StyleProp<ViewStyle> }) {
  const id = `fade${useId().replace(/\W/g, '')}`;
  const [y1, y2] = from === 'top' ? ['0', '1'] : ['1', '0'];
  return (
    <View style={[{ position: 'absolute', left: 0, right: 0, pointerEvents: 'none' }, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1={y1} x2="0" y2={y2}>
            <Stop offset={solid} stopColor={color} stopOpacity={1} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
