import { StyleSheet, View } from 'react-native';
import type { Period } from '../recurring';
import { Highlight, Press, useBoxes } from './motion';
import { useTheme } from './theme';
import { Txt } from './Txt';

const LABELS: Record<Period | 'never', string> = { never: 'არა', week: 'კვირა', month: 'თვე', year: 'წელი' };

/** რამდენ ხანში ერთხელ მეორდება; null — არ მეორდება. */
export function PeriodSwitch<T extends Period | null>({ value, never, onChange }: { value: T; /** „არა“ ვარიანტიც იყოს */ never?: boolean; onChange: (period: T) => void }) {
  const t = useTheme();
  const options = [...(never ? [null] : []), 'week', 'month', 'year'] as T[];
  const { boxes, measure } = useBoxes(options.length);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="რამდენ ხანში ერთხელ მეორდება" style={[styles.box, { backgroundColor: t.fill }]}>
      <Highlight box={boxes[options.indexOf(value)]} color={t.accent} radius={20} />
      {options.map((option, i) => {
        const on = option === value;
        return (
          <Press key={option ?? 'never'} onPress={() => onChange(option)} onLayout={measure(i)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={styles.option}>
            <Txt tight size={14} weight="semibold" color={on ? t.onAccent : t.soft}>{LABELS[option ?? 'never']}</Txt>
          </Press>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', height: 48, borderRadius: 24, paddingHorizontal: 4 },
  option: { flex: 1, height: 48, alignItems: 'center', justifyContent: 'center' },
});
