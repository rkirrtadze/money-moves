import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KIND_LABEL, spentBy, type CarKind, type CarMonth } from '../car';
import { monthName } from '../dates';
import { buzzTick } from '../haptics';
import { money } from '../money';
import { Chip } from './Glyph';
import { FlagLine } from './Line';
import { Rise } from './motion';
import { Road } from './Road';
import { Round } from './Round';
import { Part, Space, type Stage } from './Space';
import { Strip } from './Strip';
import { C, KIND } from './theme';
import { Total } from './Total';
import { Txt } from './Txt';
import type { Rect } from './where';

/** მანქანის ხარჯები: მთელი თვე ერთი გზაა, ყოველი ხარჯი კი გზისპირა აბრა. */
export function CarPage({ car, today, from, stage, onClose }: { car: CarMonth; today: string; from: Rect | null; stage: Stage; onClose: () => void }) {
  const { stops, kinds, month } = car;
  /** რომელ ხარჯთან დააყენა მომხმარებელმა; null — ბოლოსთან, რომ ახალ ხარჯთან თავისით მივიდეს */
  const [picked, setPicked] = useState<string | null>(null);
  const last = stops.length - 1;
  const found = picked === null ? -1 : stops.findIndex((s) => s.expense.id === picked);
  const at = found < 0 ? last : found;
  const { expense, kind, total } = stops[at];
  const go = (to: number) => {
    if (to === at || !stops[to]) return;
    buzzTick();
    setPicked(to === last ? null : stops[to].expense.id);
  };
  /** ამ სახეობის ბოლო ხარჯი; მეორე დაჭერა წინაზე გადადის */
  const find = (wanted: CarKind) => {
    const all = stops.flatMap((s, i) => (s.kind === wanted ? [i] : []));
    go((kind === wanted ? all.findLast((i) => i < at) : undefined) ?? all[all.length - 1]);
  };
  // ახალი ხარჯი მოვიდა: უკან დაბრუნებული მანქანაც მასთან მიდის
  const [count, setCount] = useState(stops.length);
  if (count !== stops.length) {
    setCount(stops.length);
    if (stops.length > count) setPicked(null);
  }
  const day = expense.date === today ? 'დღეს' : `${Number(expense.date.slice(8))} ${monthName(month)}`;
  const title = spentBy(car, at);
  return (
    <Space title="მანქანა" from={from} stage={stage} onClose={onClose}>
      <Part order={0}>
        <View accessible accessibilityLabel={`${title} ${money(total)}`} style={styles.center}>
          <Txt weight="semibold" color={C.soft}>{title}</Txt>
          <Total amount={total} opening size={58} width={stage.width - 40} />
        </View>
      </Part>
      <View style={styles.road}>
        <Road stops={stops} at={at} width={stage.width} label={`${day}, ${expense.name}, ${money(expense.amount)}`} onAt={go} />
      </View>
      <Part order={1} style={styles.nav}>
        <View style={styles.row}>
          {last > 0 && <Round icon="chevron-left" label="წინა ხარჯი" off={at === 0} onPress={() => go(at - 1)} />}
          <View accessible style={styles.now}>
            <Rise key={expense.id} delay={0} scale={0.8} ms={300} spring><Chip kind={kind} /></Rise>
            <View style={{ flex: 1 }}>
              <Txt size={13} color={C.soft} numberOfLines={1}>{day}</Txt>
              <Txt size={16} weight="semibold" numberOfLines={1}>{expense.name}</Txt>
            </View>
            <Txt size={18} weight="bold">{money(expense.amount)}</Txt>
          </View>
          {last > 0 && <Round icon="chevron-right" label="შემდეგი ხარჯი" off={at === last} onPress={() => go(at + 1)} />}
        </View>
      </Part>
      {last > 0 && (
        <Part order={2} style={{ marginTop: 22 }}>
          <FlagLine at={total / car.total} width={stage.width - 32}>
            <View style={styles.line}>
              {stops.map((s, i) => <View key={s.expense.id} style={{ flex: s.expense.amount, minWidth: 2, borderRadius: 2, backgroundColor: i <= at ? KIND[s.kind] : C.inner }} />)}
            </View>
          </FlagLine>
        </Part>
      )}
      <Part order={3} style={styles.kinds}>
        <Strip items={kinds.map((x) => ({ key: x.kind, what: { kind: x.kind }, name: KIND_LABEL[x.kind], total: x.total }))} picked={kind} opening={false} onPick={(key) => find(key as CarKind)} />
      </Part>
    </Space>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  road: { marginHorizontal: -16, marginTop: 8, zIndex: 2 },
  nav: { marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  now: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 64, paddingVertical: 10, paddingLeft: 10, paddingRight: 14, borderRadius: 18, backgroundColor: C.card },
  line: { flex: 1, flexDirection: 'row', gap: 3, borderRadius: 11, overflow: 'hidden' },
  kinds: { marginTop: 10, marginHorizontal: -16 },
});
