import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { RecurringState } from '../hooks/useRecurring';
import { faceOf } from '../faces';
import { money } from '../money';
import { monthIn } from '../dates';
import { FaceCircle } from './Face';
import { Icon } from './Icon';
import { Press } from './motion';
import { useTheme } from './theme';
import { Txt } from './Txt';

/** ბარათი დღიურში: ჯერ უპასუხო რჩევები, მათ გარეშე კი რამდენი ჩამოიჭრება თვის ბოლომდე. სიასთან ერთადერთი გზაა, ამიტომ თუ სია უკვე არის, ყოველთვის მას ხსნის. */
export function RecurringCard({ recurring, today, onReview, onOpen }: { recurring: RecurringState; today: string; onReview: () => void; onOpen: () => void }) {
  const t = useTheme();
  const narrow = useWindowDimensions().width < 375;
  const { suggestions, list, month } = recurring;
  const asking = suggestions.length > 0;
  const shown = asking ? suggestions : [...month.lost, ...month.soon, ...month.done, ...month.later];
  if (!shown.length) return null;
  return (
    <Press onPress={asking && !list.length ? onReview : onOpen} to={0.98} accessibilityRole="button" style={[styles.card, { backgroundColor: t.accentBg }]}>
      <View style={styles.faces} aria-hidden>
        {shown.slice(0, narrow ? 2 : 3).map((r, i) => (
          <View key={r.key} style={[styles.face, { backgroundColor: t.accentBg, marginLeft: i ? -16 : 0 }]}><FaceCircle face={faceOf(r.last)} size={40} icon={23} /></View>
        ))}
      </View>
      <View style={{ flex: 1 }}>
        <Txt weight="semibold">{asking ? `${suggestions.length} გადახდა მეორდება` : month.lost.length ? `${month.lost[0].last.name}: აღარ იხდი?` : month.ahead ? `კიდევ ჩამოიჭრება ${money(month.ahead)}` : `${monthIn(today)} ყველაფერი გადახდილია`}</Txt>
        <Txt size={13} color={t.soft} numberOfLines={1}>{asking ? 'რეგულარულია?' : `რეგულარული: ${list.length}`}</Txt>
      </View>
      {asking
        ? <View style={[styles.go, { backgroundColor: t.accent }]}><Txt tight weight="semibold" color={t.onAccent}>ნახვა</Txt></View>
        : <Icon name="chevron-right" size={18} color={t.soft} />}
    </Press>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, marginTop: 10, marginBottom: 4, marginHorizontal: 16, paddingVertical: 10, paddingLeft: 12, paddingRight: 14, borderRadius: 28 },
  faces: { flexDirection: 'row' },
  face: { width: 45, height: 45, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  go: { height: 44, borderRadius: 22, paddingHorizontal: 18, justifyContent: 'center' },
});
