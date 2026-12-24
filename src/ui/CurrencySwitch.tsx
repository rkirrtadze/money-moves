import { StyleSheet, View } from 'react-native';
import type { Currency } from '../types';
import { Highlight, Press, useBoxes } from './motion';
import { useTheme } from './theme';
import { Txt } from './Txt';

const OPTIONS: { currency: Currency | null; sign: string; name: string }[] = [
  { currency: null, sign: '₾', name: 'ლარი' },
  { currency: 'USD', sign: '$', name: 'დოლარი' },
  { currency: 'EUR', sign: '€', name: 'ევრო' },
];

/** null — ლარი. */
export function CurrencySwitch({ value, onChange }: { value: Currency | null; onChange: (currency: Currency | null) => void }) {
  const t = useTheme();
  const { boxes, measure } = useBoxes(OPTIONS.length);
  const at = OPTIONS.findIndex((o) => o.currency === value);
  return (
    <View accessibilityRole="radiogroup" style={[styles.box, { backgroundColor: t.fill }]}>
      <Highlight box={boxes[at]} color={t.ink} radius={20} />
      {OPTIONS.map(({ currency, sign, name }, i) => (
        <Press
          key={sign}
          onPress={() => onChange(currency)}
          onLayout={measure(i)}
          accessibilityRole="radio"
          accessibilityLabel={name}
          accessibilityState={{ checked: i === at }}
          style={styles.option}
        >
          <Txt tight size={18} weight="semibold" maxFontSizeMultiplier={1.2} color={i === at ? t.bg : t.soft}>{sign}</Txt>
        </Press>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', height: 44, borderRadius: 22, paddingHorizontal: 2 },
  option: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
