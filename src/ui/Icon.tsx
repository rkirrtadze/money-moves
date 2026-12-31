import Svg, { Path } from 'react-native-svg';
import { ICONS, type IconName } from './iconPaths';
import { C } from './theme';

export function Icon({ name, size = 22, color = C.ink, width = 2 }: { name: IconName; size?: number; color?: string; width?: number }) {
  return (
    // position: ბრაუზერში მის გარეშე ხატულა ფერადი ფონის ქვეშ იმალება
    <Svg style={{ position: 'relative' }} width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={ICONS[name]} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
