import { StyleSheet, View } from 'react-native';
import { Highlight, Press, useBoxes } from './motion';
import { useTheme } from './theme';
import { Txt } from './Txt';

/** ხარჯი თუ შემოსავალი. */
export function KindSwitch({ income, onChange }: { income: boolean; onChange: (income: boolean) => void }) {
  const t = useTheme();
  const { boxes, measure } = useBoxes(2);
  return (
    <View accessibilityRole="radiogroup" style={[styles.box, { backgroundColor: t.fill }]}>
      <Highlight box={boxes[income ? 1 : 0]} color={t.dark ? t.pick : t.raise} radius={18} shadow={t.shadow} />
      {['ხარჯი', 'შემოსავალი'].map((label, i) => {
        const on = income === (i === 1);
        return (
          <Press
            key={label}
            onPress={() => { if (!on) onChange(i === 1); }}
            onLayout={measure(i)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={styles.option}
          >
            <Txt tight size={14} weight="semibold" color={on ? t.ink : t.soft}>{label}</Txt>
          </Press>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', height: 44, borderRadius: 22, paddingHorizontal: 4 },
  option: { height: 44, paddingHorizontal: 14, justifyContent: 'center' },
});
