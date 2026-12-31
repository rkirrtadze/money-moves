import { Text, type TextProps } from 'react-native';
import { C, font } from './theme';

type Props = TextProps & {
  size?: number; weight?: keyof typeof font; color?: string;
  /** ფიქსირებულ სიმაღლეში ზის: ტელეფონის დიდი შრიფტი მხოლოდ ოდნავ ზრდის */
  tight?: boolean;
};

export const TIGHT = 1.12;

export function Txt({ size = 15, weight = 'regular', color = C.ink, tight, style, ...rest }: Props) {
  return (
    <Text
      maxFontSizeMultiplier={tight ? TIGHT : 1.4}
      {...rest}
      style={[{ fontFamily: font[weight], fontSize: size, lineHeight: Math.round(size * 1.3), color, fontVariant: ['tabular-nums'] }, style]}
    />
  );
}
