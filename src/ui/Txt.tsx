import { Text, type TextProps } from 'react-native';
import { font, useTheme } from './theme';

type Props = TextProps & {
  size?: number; weight?: keyof typeof font; color?: string;
  /** ფიქსირებულ სიმაღლეში ზის: ტელეფონის დიდი შრიფტი მხოლოდ ოდნავ ზრდის */
  tight?: boolean;
};

export const TIGHT = 1.12;

export function Txt({ size = 15, weight = 'regular', color, tight, style, ...rest }: Props) {
  const t = useTheme();
  return (
    <Text
      maxFontSizeMultiplier={tight ? TIGHT : 1.4}
      {...rest}
      style={[
        { fontFamily: font[weight], fontSize: size, lineHeight: Math.round(size * 1.3), color: color ?? t.ink, fontVariant: ['tabular-nums'] },
        style,
      ]}
    />
  );
}
