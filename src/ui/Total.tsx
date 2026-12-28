import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { formatAmount } from '../money';
import { useTheme } from './theme';
import { Txt } from './Txt';

const ROLL = Easing.bezier(0.2, 0.9, 0.25, 1);
/** ცარიელი უჯრა იმ თანრიგისთვის, რომელიც წინა რიცხვს არ ჰქონდა */
const STRIP = [' ', ...'0123456789'];

/** თვის ჯამი: როცა იცვლება, ციფრები ტრიალდება. ადგილს ყოველთვის ნამდვილი ტექსტი იკავებს, მბრუნავი ციფრები მის ზემოთაა. */
export function Total({ amount, income, opening, size, onWidth }: {
  amount: number; income: boolean;
  /** აპის გახსნა: ნულიდან ითვლის */
  opening: boolean;
  size: number; onWidth: (w: number) => void;
}) {
  const t = useTheme();
  const still = useReducedMotion();
  const text = (income && amount > 0 ? '+' : '') + formatAmount(amount);
  const [whole, cents] = text.split('.');
  const [last, setLast] = useState({ whole, amount });
  const [roll, setRoll] = useState(opening && amount > 0 ? '' : null);
  if (last.amount !== amount || last.whole !== whole) {
    setLast({ whole, amount });
    setRoll(last.whole);
  }
  useEffect(() => {
    if (roll === null) return;
    const timer = setTimeout(() => setRoll(null), 760 + whole.length * 110);
    return () => clearTimeout(timer);
  }, [roll, whole]);

  const color = income ? t.income : t.ink;
  const line = Math.round(size * 1.12);
  const style = { lineHeight: line, letterSpacing: -size * 0.025 };
  const from = (roll ?? '').padStart(whole.length);
  return (
    <View style={styles.row} onLayout={(e: LayoutChangeEvent) => onWidth(e.nativeEvent.layout.width)}>
      <View>
        <Txt size={size} weight="bold" color={color} allowFontScaling={false} style={style}>
          <Text style={roll !== null && !still && { color: 'transparent' }}>{whole}</Text>
        </Txt>
        {roll !== null && !still && (
          <View key={`${roll}-${whole}`} style={styles.digits} aria-hidden>
            {[...whole].map((c, i) => {
              const cell = { size, weight: 'bold' as const, color, allowFontScaling: false };
              if (!/\d/.test(c)) return <Txt key={i} {...cell} style={style}>{c}</Txt>;
              return (
                <Digit key={i} from={/\d/.test(from.at(i - whole.length) ?? '') ? Number(from.at(i - whole.length)) : -1} to={Number(c)} ms={700 + i * 110} line={line}>
                  {STRIP.map((d) => <Txt key={d} {...cell} style={[style, { height: line }]}>{d}</Txt>)}
                </Digit>
              );
            })}
          </View>
        )}
      </View>
      <Txt size={size / 2} color={t.softOnSky} allowFontScaling={false} style={{ marginBottom: size * 0.07 }}>{cents ? `.${cents}` : ''}{'\u00A0'}₾</Txt>
    </View>
  );
}

function Digit({ from, to, ms, line, children }: { from: number; to: number; ms: number; line: number; children: ReactNode }) {
  const p = useSharedValue(from);
  useEffect(() => { p.set(withTiming(to, { duration: ms, easing: ROLL })); }, [p, to, ms]);
  const rolling = useAnimatedStyle(() => ({ transform: [{ translateY: -(p.get() + 1) * line }] }));
  return (
    <View style={{ height: line, overflow: 'hidden' }}>
      <Animated.View style={rolling}>{children}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  digits: { position: 'absolute', left: 0, top: 0, flexDirection: 'row' },
});
