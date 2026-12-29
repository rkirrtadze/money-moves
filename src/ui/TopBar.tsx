import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { monthName } from '../dates';
import { Icon } from './Icon';
import { Press } from './motion';
import { useTheme } from './theme';
import { Txt } from './Txt';

/** ზედა ღილაკები ორივე ჩანართზე. სია მათ ქვეშ სრიალებს. */
export function TopBar({ month, today, top, onMonths, onSettings, onAdd, onPill, covered, children }: {
  month: string; today: string; top: number; onMonths: () => void; onSettings: () => void; onAdd: () => void;
  /** თვის ღილაკის მარჯვენა კიდე: შეკუმშული ჯამი მის გვერდით ჯდება */
  onPill: (right: number) => void;
  /** ზემოდან სხვა გვერდი ადევს */
  covered: boolean;
  /** სტატისტიკაზე თვის ღილაკის ადგილას პერიოდის გადამრთველია */
  children?: ReactNode;
}) {
  const t = useTheme();
  const raised = { backgroundColor: t.raise, boxShadow: t.shadow };
  const year = month.slice(0, 4);
  return (
    <View style={[styles.bar, { top: top + 10 }]} aria-hidden={covered}>
      {children || <Press
        onPress={onMonths}
        onLayout={(e) => onPill(14 + e.nativeEvent.layout.width)}
        accessibilityRole="button"
        accessibilityLabel={`${monthName(month)} ${year}, თვის არჩევა`}
        style={[styles.pill, styles.month, raised]}
      >
        <Txt tight weight="semibold" numberOfLines={1}>{monthName(month)}{year === today.slice(0, 4) ? '' : ` ${year}`}</Txt>
        <Icon name="chevron-down" size={18} />
      </Press>}
      <View style={styles.right}>
        <Press onPress={onSettings} accessibilityRole="button" accessibilityLabel="პარამეტრები" style={[styles.pill, styles.round, raised]}>
          <Icon name="settings" />
        </Press>
        <Press onPress={onAdd} to={0.9} accessibilityRole="button" accessibilityLabel="დამატება" style={[styles.pill, styles.round, { backgroundColor: t.accent, boxShadow: t.shadow }]}>
          <Icon name="plus" size={24} color={t.onAccent} />
        </Press>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 14, right: 14, zIndex: 6, flexDirection: 'row', justifyContent: 'space-between', pointerEvents: 'box-none' },
  right: { flexDirection: 'row', gap: 8, pointerEvents: 'box-none' },
  pill: { height: 44, borderRadius: 22, flexDirection: 'row', alignItems: 'center' },
  month: { gap: 4, paddingLeft: 16, paddingRight: 12 },
  round: { width: 44, justifyContent: 'center' },
});
