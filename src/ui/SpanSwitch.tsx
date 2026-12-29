import { StyleSheet, View } from 'react-native';
import type { Period } from '../recurring';
import { Highlight, Press, useBoxes } from './motion';
import { useTheme } from './theme';
import { Txt } from './Txt';

const SPANS: [Period, string][] = [['week', 'კვირა'], ['month', 'თვე'], ['year', 'წელი']];

/** რა პერიოდს აჩვენებს სტატისტიკა. */
export function SpanSwitch({ span, onChange }: { span: Period; onChange: (span: Period) => void }) {
  const t = useTheme();
  const { boxes, measure } = useBoxes(SPANS.length);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="პერიოდი" style={[styles.box, { backgroundColor: t.raise, boxShadow: t.shadow }]}>
      <Highlight box={boxes[SPANS.findIndex(([s]) => s === span)]} color={t.accentBg} radius={18} />
      {SPANS.map(([s, label], i) => (
        <Press key={s} onPress={() => onChange(s)} onLayout={measure(i)} accessibilityRole="radio" accessibilityState={{ checked: s === span }} style={styles.option}>
          <Txt tight size={15} weight="semibold" color={s === span ? t.accentInk : t.soft}>{label}</Txt>
        </Press>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', height: 44, borderRadius: 22, paddingHorizontal: 4 },
  option: { height: 44, paddingHorizontal: 14, justifyContent: 'center' },
});
