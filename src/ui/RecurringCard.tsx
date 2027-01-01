import { useWindowDimensions, View } from 'react-native';
import type { RecurringState } from '../hooks/useRecurring';
import { money } from '../money';
import { monthIn } from '../dates';
import { Go } from './AskCard';
import { EntryChip } from './Face';
import { Glyph } from './Glyph';
import { Press } from './motion';
import { C, EDGE, themed } from './theme';
import { Txt } from './Txt';

/** ბარათი დღიურში: ჯერ უპასუხო რჩევები, მათ გარეშე კი რამდენი ჩამოიჭრება თვის ბოლომდე. სიასთან ერთადერთი გზაა, ამიტომ თუ სია უკვე არის, ყოველთვის მას ხსნის. */
export function RecurringCard({ recurring, today, onReview, onOpen }: { recurring: RecurringState; today: string; onReview: () => void; onOpen: () => void }) {
  const narrow = useWindowDimensions().width < 375;
  const { suggestions, list, month } = recurring;
  const asking = suggestions.length > 0;
  const shown = asking ? suggestions : [...month.lost, ...month.soon, ...month.done, ...month.later];
  if (!shown.length) return null;
  return (
    <Press onPress={asking && !list.length ? onReview : onOpen} to={0.98} accessibilityRole="button" style={styles.card}>
      <View style={styles.faces} aria-hidden>
        {shown.slice(0, narrow ? 2 : 3).map((r, i) => (
          <View key={r.key} style={[styles.face, { marginLeft: i ? -20 : 0 }]}><EntryChip entry={r.last} size={40} /></View>
        ))}
      </View>
      <View style={{ flex: 1 }}>
        <Txt weight="semibold">{asking ? `${suggestions.length} გადახდა მეორდება` : month.lost.length ? `${month.lost[0].last.name}: აღარ იხდი?` : month.ahead ? `კიდევ ჩამოიჭრება ${money(month.ahead)}` : `${monthIn(today)} ყველაფერი გადახდილია`}</Txt>
        <Txt size={13} color={C.soft} numberOfLines={1}>{asking ? 'რეგულარულია?' : `${list.length} რეგულარული გადახდა`}</Txt>
      </View>
      {asking ? <Go>ნახვა</Go> : <Glyph mark="next" size={14} color={C.soft} />}
    </Press>
  );
}

const styles = themed(() => ({
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 66, padding: 10, borderRadius: 18, backgroundColor: C.card, ...EDGE },
  faces: { flexDirection: 'row' },
  // ბარათის ფერის კიდე ერთმანეთზე გადასულ ნიშნებს აშორებს
  face: { padding: 2, borderRadius: 15, backgroundColor: C.card },
}));
