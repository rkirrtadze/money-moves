import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { monthName } from '../dates';
import { Glyph } from './Glyph';
import { Press } from './motion';
import { Square } from './Square';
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
          <View>
            <Txt tight weight="bold" color={C.black} numberOfLines={1} style={{ lineHeight: 19 }}>{monthName(month)}</Txt>
            {year !== today.slice(0, 4) && <Txt tight size={12} weight="medium" color={C.black} style={{ lineHeight: 14 }}>{year}</Txt>}
          </View>
          <Glyph mark="down" size={14} color={C.black} />
        </Press>
      </TabPart>
      <TabPart of="stats" tab={tab} turn={turn} late={0.45} small>{children}</TabPart>
      <View style={styles.right}>
        <Square mark="settings" label="პარამეტრები" onPress={onSettings} />
        <Square mark="plus" main label="დამატება" onPress={onAdd} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 16, right: 16, zIndex: 6, flexDirection: 'row', justifyContent: 'flex-end', pointerEvents: 'box-none' },
  right: { flexDirection: 'row', gap: 4, pointerEvents: 'box-none' },
  month: { height: 44, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, backgroundColor: C.ink },
});
