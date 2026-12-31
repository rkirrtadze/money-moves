import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { formatAmount } from '../money';
import { C } from './theme';
import { Txt } from './Txt';

const ROLL = Easing.bezier(0.2, 0.9, 0.25, 1);
/** ცარიელი უჯრა იმ თანრიგისთვის, რომელიც წინა რიცხვს არ ჰქონდა */
const STRIP = [' ', ...'0123456789'];

/** მსხვილი თანხა: როცა იცვლება, ციფრები ტრიალდება. ადგილს ყოველთვის ნამდვილი ტექსტი იკავებს. */
export function Total({ amount, opening = false, size, color = C.ink, width }: {
  amount: number; /** ნულიდან ითვლის */ opening?: boolean; size: number; color?: string;
  /** ამაზე განიერი არ უნდა იყოს: დიდი თანხა პატარავდება */ width?: number;
}) {
  const still = useReducedMotion();
  const [whole, cents] = formatAmount(amount).split('.');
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

  // ციფრი 0.7 em-ია, თეთრი და ₾ კი ნახევარი ზომის
  const fit = width ? Math.min(size, width / (whole.length * 0.69 + (cents ? 1.6 : 0.65))) : size;
  const line = Math.round(fit * 1.12);
  const style = { lineHeight: line, letterSpacing: -fit * 0.02 };
  const from = (roll ?? '').padStart(whole.length);
  const rolling = roll !== null && !still;
  const cell = { size: fit, weight: 'black' as const, color, allowFontScaling: false };
  return (
    <View style={styles.row}>
      <View>
        <Txt {...cell} style={style}><Text style={rolling && { color: 'transparent' }}>{whole}</Text></Txt>
        {rolling && (
          <View key={`${roll}-${whole}`} style={styles.digits} aria-hidden>
            {[...whole].map((c, i) => {
              if (!/\d/.test(c)) return <Txt key={i} {...cell} style={style}>{c}</Txt>;
              const before = from.at(i - whole.length) ?? '';
              return (
                <Digit key={i} from={/\d/.test(before) ? Number(before) : -1} to={Number(c)} ms={700 + i * 110} line={line}>
                  {STRIP.map((d) => <Txt key={d} {...cell} style={[style, { height: line }]}>{d}</Txt>)}
                </Digit>
              );
            })}
          </View>
        )}
      </View>
      <Txt size={fit / 2} weight="semibold" color={color} allowFontScaling={false} style={{ marginBottom: fit * 0.07 }}>{cents ? `.${cents}` : ''}{'\u00A0'}₾</Txt>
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
