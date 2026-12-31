import { useEffect, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import { buzzTick } from '../haptics';
import { dayTitle } from '../dates';
import { fullMoney } from '../money';
import { SPENDING, type CategoryId } from '../parser/categories';
import type { Expense } from '../types';
import { CategoryGrid } from './CategoryGrid';
import { Fade } from './Fade';
import { Icon } from './Icon';
import { Press, Rise } from './motion';
import { useTheme } from './theme';
import { Txt } from './Txt';

/** ქვემოთ სია ღილაკამდე რბილად ქრება: ჩანს, რომ კიდევ გრძელდება */
const FADE = 28;

/** კატეგორიის გარეშე დარჩენილები სათითაოდ: ფილაზე დაჭერა ინახავს და შემდეგზე გადადის. */
export function UnknownReview({ list, entries, today, top, bottom, onPick, onClose }: {
  list: Expense[]; /** რას ირჩევს ხშირად, ის კატეგორია თავშია */ entries: Expense[]; today: string; top: number; bottom: number;
  onPick: (e: Expense, category: CategoryId) => void; onClose: () => void;
}) {
  const t = useTheme();
  // დალაგებული სიიდან ქრება; აქ ისევ თავიდან ნანახი სია და რიგი უნდა დარჩეს
  const [all] = useState(list);
  const [order] = useState(() => {
    const used = new Map<string, number>();
    for (const e of entries) used.set(e.category, (used.get(e.category) ?? 0) + 1);
    return [...SPENDING].sort((a, b) => (used.get(b.id) ?? 0) - (used.get(a.id) ?? 0));
  });
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<Record<string, CategoryId>>({});
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => sub.remove();
  }, [onClose]);
  /** undefined — ყველა დალაგდა */
  const item: Expense | undefined = all[at];
  const count = Object.keys(picked).length;
  const next = (done = count) => (at === all.length - 1 && !done ? onClose() : setAt(at + 1));
  const pick = (category: CategoryId) => {
    if (!item) return;
    buzzTick();
    onPick(item, category);
    setPicked({ ...picked, [item.id]: category });
    next(count + 1);
  };
  const round = [styles.round, { backgroundColor: t.raise, boxShadow: t.shadow }];
  return (
    <View style={[styles.layer, { backgroundColor: t.bg }]} accessibilityViewIsModal aria-label="კატეგორიების დალაგება">
      <View style={[styles.head, { paddingTop: top + 10 }]}>
        {at > 0 && item
          ? <Press onPress={() => setAt(at - 1)} accessibilityRole="button" accessibilityLabel="წინა ჩანაწერი" style={round}><Icon name="chevron-left" /></Press>
          : <View style={styles.round} />}
        {item && <Txt weight="semibold">{at + 1} / {all.length}</Txt>}
        <Press onPress={onClose} accessibilityRole="button" accessibilityLabel="დახურვა" style={round}><Icon name="x" /></Press>
      </View>
      {item ? (
        <>
          <Rise key={item.id} delay={0} x={40} ms={360} style={styles.what}>
            <Txt size={34} weight="bold" numberOfLines={1} adjustsFontSizeToFit>{fullMoney(item)}</Txt>
            <Txt size={17} weight="medium" numberOfLines={1}>{item.name}</Txt>
            <Txt size={14} color={t.soft}>{dayTitle(item.date, today)}</Txt>
          </Rise>
          <View style={{ flex: 1 }}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: FADE }}>
              <CategoryGrid order={order} selected={picked[item.id]} onPick={pick} />
            </ScrollView>
            <Fade color={t.bg} from="bottom" solid={0} style={{ bottom: 0, height: FADE }} />
          </View>
          <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: Math.max(16, bottom) }}>
            <Press onPress={() => next()} accessibilityRole="button" style={[styles.action, { backgroundColor: t.fill }]}><Txt size={16} weight="semibold">არ მახსოვს, შემდეგი</Txt></Press>
          </View>
        </>
      ) : (
        <View style={styles.done}>
          <Rise delay={80} scale={0} ms={560} spring style={styles.ok}><Icon name="check" size={56} width={2.6} color="#FFFFFF" /></Rise>
          <Txt size={34} weight="bold" accessibilityRole="header" style={{ marginTop: 18 }}>მზადაა</Txt>
          <Txt size={17} weight="medium" style={{ textAlign: 'center' }}>კატეგორია მიეცა {count} ჩანაწერს.</Txt>
          <Press onPress={onClose} accessibilityRole="button" style={[styles.action, { marginTop: 26, paddingHorizontal: 30, backgroundColor: t.ink }]}><Txt size={16} weight="semibold" color={t.bg}>დღიურში დაბრუნება</Txt></Press>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, zIndex: 12, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  what: { alignItems: 'center', paddingHorizontal: 24, paddingTop: 10, paddingBottom: 16 },
  action: { height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, paddingBottom: 60 },
  ok: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2C8A58' },
});
