import { StyleSheet, View } from 'react-native';
import { dayTitle } from '../dates';
import { faceOf } from '../faces';
import { fullMoney, money } from '../money';
import type { Twins } from '../twins';
import { FaceCircle } from './Face';
import { Press } from './motion';
import { useTheme } from './theme';
import { Txt } from './Txt';

/** კითხვა ორი პასუხით, ღია ლურჯ ბარათზე */
export function Ask({ title, note, no, yes, onNo, onYes }: { title: string; note: string; no: string; yes: string; onNo: () => void; onYes: () => void }) {
  const t = useTheme();
  return (
    <>
      <Txt size={16} weight="semibold">{title}</Txt>
      <Txt size={14} color={t.soft} style={{ marginTop: 2 }}>{note}</Txt>
      <View style={styles.answers}>
        <Press onPress={onNo} accessibilityRole="button" style={[styles.answer, { flex: 1, backgroundColor: t.raise }]}><Txt tight weight="semibold" numberOfLines={1}>{no}</Txt></Press>
        <Press onPress={onYes} accessibilityRole="button" style={[styles.answer, { flex: 1.4, backgroundColor: t.accent }]}><Txt tight weight="semibold" color={t.onAccent} numberOfLines={1}>{yes}</Txt></Press>
      </View>
    </>
  );
}

/** ერთი თანხა ერთ დღეს ხელითაც წერია და SMS-ითაც მოვიდა */
export function TwinCard({ pair, today, onApart, onMerge }: { pair: Twins; today: string; onApart: () => void; onMerge: () => void }) {
  const t = useTheme();
  const { said, sms } = pair;
  return (
    <View style={[styles.card, styles.tall, { backgroundColor: t.accentBg }]}>
      <Ask
        title={`${fullMoney(sms)} ორჯერ წერია. ერთი ყიდვაა?`}
        note={`„${said.name}“ შენ ჩაწერე, „${sms.name}“ SMS-ით მოვიდა, ${dayTitle(said.date, today)}.`}
        no="ორი იყო"
        yes="კი, ერთია"
        onNo={onApart}
        onYes={onMerge}
      />
    </View>
  );
}

/** ჩანაწერები კატეგორიის გარეშე */
export function UnknownCard({ count, total, share, onSort }: { count: number; total: number; /** მთელი ხარჯის რა ნაწილია, % */ share: number; onSort: () => void }) {
  const t = useTheme();
  return (
    <Press onPress={onSort} to={0.98} accessibilityRole="button" style={[styles.card, styles.row, { backgroundColor: t.accentBg }]}>
      <View aria-hidden><FaceCircle face={faceOf({ category: 'unknown', name: '' })} size={40} icon={23} /></View>
      <View style={{ flex: 1 }}>
        <Txt weight="semibold">{count} ჩანაწერს კატეგორია აკლია</Txt>
        <Txt size={13} color={t.soft}>{money(total)}, ხარჯის {share}%</Txt>
      </View>
      <View style={[styles.go, { backgroundColor: t.accent }]}><Txt tight weight="semibold" color={t.onAccent}>დალაგება</Txt></View>
    </Press>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 10, marginBottom: 4, marginHorizontal: 16, borderRadius: 28 },
  tall: { paddingVertical: 16, paddingHorizontal: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 68, paddingVertical: 10, paddingHorizontal: 12 },
  answers: { flexDirection: 'row', gap: 8, marginTop: 12 },
  answer: { height: 44, borderRadius: 22, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  go: { height: 44, borderRadius: 22, paddingHorizontal: 14, justifyContent: 'center' },
});
