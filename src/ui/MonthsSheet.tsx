import { useRef, type ComponentRef } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { monthName, monthTitle } from '../dates';
import { money } from '../money';
import { Press, Rise } from './motion';
import { Sheet, useSheet } from './Sheet';
import { useTheme } from './theme';
import { Txt } from './Txt';

/** თვის არჩევა: სვეტის სიმაღლე თვის ხარჯია. ოთხზე მეტი თვე გვერდზე სქროლავს, ბოლო თვეებიდან. */
export function MonthsSheet({ months, month, onPick, onClose }: { months: { month: string; total: number }[]; month: string; onPick: (m: string) => void; onClose: () => void }) {
  const t = useTheme();
  const sheet = useSheet(onClose);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const max = Math.max(1, ...months.map((m) => m.total));
  const few = months.length <= 3;
  const year = months[months.length - 1].month.slice(0, 4);
  return (
    <Sheet title="თვე" name="თვის არჩევა" sheet={sheet}>
      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
        style={styles.row}
        contentContainerStyle={[styles.content, few && { flexGrow: 1 }]}
      >
        {months.map(({ month: m, total }, i) => {
          const on = m === month;
          return (
            <Rise key={m} delay={120 + Math.max(0, i - Math.max(0, months.length - 5)) * 70} y={60} ms={560} spring style={few ? { flex: 1 } : { width: 104 }}>
              <Press
                onPress={() => { if (!on) onPick(m); sheet.close(); }}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${monthTitle(m)}, ${money(total)}`}
                style={[styles.month, { height: 90 + (total / max) * 130, backgroundColor: on ? t.accent : t.fill }]}
              >
                <Txt tight size={18} weight="bold" color={on ? t.onAccent : t.ink} numberOfLines={1} adjustsFontSizeToFit>{money(Math.round(total / 100) * 100)}</Txt>
                <Txt tight size={14} weight="medium" color={on ? t.onAccent : t.soft} numberOfLines={1} adjustsFontSizeToFit>{monthName(m)}</Txt>
                {m.slice(0, 4) !== year && <Txt tight size={12} color={on ? t.onAccent : t.soft}>{m.slice(0, 4)}</Txt>}
              </Press>
            </Rise>
          );
        })}
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexGrow: 0, marginHorizontal: -20 },
  content: { gap: 12, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 8, alignItems: 'flex-end' },
  month: { borderRadius: 26, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 6, paddingBottom: 14 },
});
