import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { monthName } from '../dates';
import { Icon } from './Icon';
import { Press } from './motion';
import { Round } from './Round';
import { TabPart, type TabId, type Turn } from './tabs';
import { C } from './theme';
import { Txt } from './Txt';

/** ზედა ღილაკები ორივე ჩანართზე. სია მათ ქვეშ სრიალებს. */
export function TopBar({ month, today, top, onMonths, onSettings, onAdd, covered, tab, turn, children }: {
  month: string; today: string; top: number; onMonths: () => void; onSettings: () => void; onAdd: () => void;
  /** ზემოდან სხვა გვერდი ადევს */
  covered: boolean;
  tab: TabId; turn: Turn;
  /** სტატისტიკაზე თვის ღილაკის ადგილას პერიოდის გადამრთველია */
  children: ReactNode;
}) {
  const year = month.slice(0, 4);
  return (
    <View style={[styles.bar, { top: top + 10 }]} aria-hidden={covered}>
      <TabPart of="list" tab={tab} turn={turn} small>
        <Press onPress={onMonths} accessibilityRole="button" accessibilityLabel={`${monthName(month)} ${year}, თვის არჩევა`} style={styles.month}>
          <Txt tight weight="semibold" numberOfLines={1}>{monthName(month)}{year === today.slice(0, 4) ? '' : ` ${year}`}</Txt>
          <Icon name="chevron-down" size={18} />
        </Press>
      </TabPart>
      <TabPart of="stats" tab={tab} turn={turn} late={0.45} small>{children}</TabPart>
      <View style={styles.right}>
        <Round icon="settings" label="პარამეტრები" onPress={onSettings} />
        <Round icon="plus" size={24} label="დამატება" onPress={onAdd} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 14, right: 14, zIndex: 6, flexDirection: 'row', justifyContent: 'flex-end', pointerEvents: 'box-none' },
  right: { flexDirection: 'row', gap: 8, pointerEvents: 'box-none' },
  month: { height: 44, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 5, paddingLeft: 17, paddingRight: 12, backgroundColor: C.card },
});
