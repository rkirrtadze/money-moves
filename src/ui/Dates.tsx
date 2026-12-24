import { useRef, type ComponentRef } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { addDays, dayTitle, monthName } from '../dates';
import { Press } from './motion';
import { useTheme } from './theme';
import { Txt } from './Txt';

const DAYS = 31;

/** ბოლო დღეები, დღევანდელიდან უკან. ძველი ჩანაწერი თავის დღეებს შორის ჩანს. */
export function Dates({ value, today, onChange }: { value: string; today: string; onChange: (date: string) => void }) {
  const t = useTheme();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const start = useRef(value);
  const placed = useRef(false);
  const last = value < addDays(today, -DAYS + 4) ? addDays(value, 7) : today;
  const days = Array.from({ length: DAYS }, (_, i) => addDays(last, -i));
  const label = (d: string) => (d === today ? 'დღეს' : d === addDays(today, -1) ? 'გუშინ' : `${Number(d.slice(8))} ${monthName(d).slice(0, 3)}`);
  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      accessibilityRole="radiogroup"
      accessibilityLabel="თარიღი"
      style={styles.row}
      contentContainerStyle={styles.content}
    >
      {days.map((d, i) => {
        const on = d === value;
        return (
          <Press
            key={d}
            onPress={() => onChange(d)}
            onLayout={(e) => {
              if (placed.current || i < 3 || d !== start.current) return;
              placed.current = true;
              scroll.current?.scrollTo({ x: e.nativeEvent.layout.x - 100, animated: false });
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={dayTitle(d, today)}
            style={[styles.day, { backgroundColor: on ? t.ink : t.fill }]}
          >
            <Txt size={14} weight="medium" color={on ? t.bg : t.ink}>{label(d)}</Txt>
          </Press>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexGrow: 0, marginTop: 14, marginHorizontal: -20 },
  content: { gap: 8, paddingHorizontal: 20 },
  day: { height: 44, borderRadius: 22, paddingHorizontal: 14, justifyContent: 'center' },
});
