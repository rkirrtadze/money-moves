import { useState, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import { KIND_LABEL, spentBy, type CarMonth } from '../car';
import { monthName } from '../dates';
import { buzzTick } from '../haptics';
import { money } from '../money';
import { KIND_FACE, KindIcon, StopCircle } from './CarStops';
import { Rise } from './motion';
import { Road } from './Road';
import { SidePage, type SidePageRef, type Stage } from './SidePage';
import { barColor, useTheme } from './theme';
import { Total } from './Total';
import { Txt } from './Txt';

/** მანქანის ხარჯები: მთელი თვე ერთი გზაა, ყოველი ხარჯი კი გაჩერება. */
export function CarPage({ ref, car, today, live, stage, covered, onClose, onLeave }: {
  ref?: Ref<SidePageRef>; car: CarMonth; today: string; live: boolean; stage: Stage; covered: boolean; onClose: () => void; onLeave: () => void;
}) {
  const t = useTheme();
  const { stops, kinds, month } = car;
  /** რომელ ხარჯთან დააყენა მომხმარებელმა; null — ბოლოსთან, რომ ახალ ხარჯთან თავისით მივიდეს */
  const [picked, setPicked] = useState<string | null>(null);
  const last = stops.length - 1;
  const found = picked === null ? -1 : stops.findIndex((s) => s.expense.id === picked);
  const at = found < 0 ? last : found;
  const { expense, total } = stops[at];
  const go = (to: number) => {
    if (to === at) return;
    buzzTick();
    setPicked(to === last ? null : stops[to].expense.id);
  };
  const day = expense.date === today ? 'დღეს' : `${Number(expense.date.slice(8))} ${monthName(month)}`;
  const title = spentBy(car, at);
  // ახალი ხარჯი მოვიდა: უკან დაბრუნებული მანქანაც მასთან მიდის
  const [count, setCount] = useState(stops.length);
  if (count !== stops.length) {
    setCount(stops.length);
    if (stops.length > count) setPicked(null);
  }
  return (
    <SidePage ref={ref} title="ჩემი მანქანა" glow={car.kinds.map((k) => KIND_FACE[k.kind])} stage={stage} covered={covered} onClose={onClose} onLeave={onLeave}>
      <View accessible accessibilityLabel={`${title} ${money(total)}`} style={styles.center}>
        <Txt color={t.softOnGlow}>{title}</Txt>
        <Total amount={total} opening size={60} />
      </View>
      <View style={styles.road}>
        <Road stops={stops} at={at} width={stage.width} live={live && !covered} opening label={`${day}, ${expense.name}, ${money(expense.amount)}`} onAt={go} />
      </View>
      <Rise key={expense.id} delay={0} y={10} scale={0.97} ms={320}>
        <View accessible style={[styles.now, { backgroundColor: t.raise, boxShadow: t.shadow }]}>
          <StopCircle stop={stops[at]} size={48} />
          <View style={{ flex: 1 }}>
            <Txt size={13} color={t.soft}>{day}</Txt>
            <Txt size={16} weight="semibold" numberOfLines={1}>{expense.name}</Txt>
          </View>
          <Txt size={18} weight="bold">{money(expense.amount)}</Txt>
        </View>
      </Rise>
      {last > 0 && (
        <View style={styles.dots} aria-hidden>
          {stops.map((s, i) => <View key={s.expense.id} style={[styles.dot, i === at ? { width: 24, backgroundColor: t.ink } : { width: 8, flexShrink: 1, backgroundColor: barColor(KIND_FACE[s.kind]) }]} />)}
        </View>
      )}
      <View style={styles.kinds}>
        {kinds.map(({ kind, total }) => (
          <View key={kind} accessible style={[styles.kind, { backgroundColor: t.raise, boxShadow: t.shadow }]}>
            <KindIcon kind={kind} size={20} />
            <Txt size={14}>{KIND_LABEL[kind]}</Txt>
            <Txt size={14} weight="bold">{money(total)}</Txt>
          </View>
        ))}
      </View>
    </SidePage>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  road: { marginHorizontal: -16, marginTop: 14 },
  now: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, padding: 14, borderRadius: 26 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 4, marginTop: 16 },
  dot: { height: 8, borderRadius: 4 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 18 },
  kind: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: 20 },
});
