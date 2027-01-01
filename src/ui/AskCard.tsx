import { View } from 'react-native';
import { dayTitle } from '../dates';
import type { smsTrouble } from '../history';
import { fullMoney, money } from '../money';
import type { Twins } from '../twins';
import { Chip } from './Glyph';
import { Press } from './motion';
import { C, EDGE, themed } from './theme';
import { Txt } from './Txt';

/** კითხვა ორი პასუხით */
export function Ask({ title, note, no, yes, onNo, onYes }: { title: string; note: string; no: string; yes: string; onNo: () => void; onYes: () => void }) {
  return (
    <>
      <Txt size={16} weight="semibold">{title}</Txt>
      <Txt size={14} color={C.soft} style={{ marginTop: 2 }}>{note}</Txt>
      <View style={styles.answers}>
        <Press onPress={onNo} accessibilityRole="button" style={[styles.answer, { flex: 1, backgroundColor: C.inner, ...EDGE }]}><Txt tight weight="semibold" numberOfLines={1}>{no}</Txt></Press>
        <Press onPress={onYes} accessibilityRole="button" style={[styles.answer, { flex: 1.4, backgroundColor: C.purple, ...EDGE }]}><Txt tight weight="semibold" color={C.black} numberOfLines={1}>{yes}</Txt></Press>
      </View>
    </>
  );
}

/** ერთი თანხა ერთ დღეს ხელითაც წერია და SMS-ითაც მოვიდა */
export function TwinCard({ pair, today, onApart, onMerge }: { pair: Twins; today: string; onApart: () => void; onMerge: () => void }) {
  const { said, sms } = pair;
  return (
    <View style={[styles.card, styles.tall]}>
      <Ask
        title={`${fullMoney(sms)} ორჯერ წერია. ერთი და იგივეა?`}
        note={`${dayTitle(said.date, today)}: „${said.name}“ შენ ჩაწერე, „${sms.name}“ კი SMS-ით მოვიდა.`}
        no="არა, ორია"
        yes="კი, ერთია"
        onNo={onApart}
        onYes={onMerge}
      />
    </View>
  );
}

/** ჩანაწერები კატეგორიის გარეშე */
export function UnknownCard({ count, total, share, onSort }: { count: number; total: number; /** მთელი ხარჯის რა ნაწილია, % */ share: number; onSort: () => void }) {
  return (
    <Press onPress={onSort} to={0.98} accessibilityRole="button" style={[styles.card, styles.row]}>
      <Chip face="unknown" />
      <View style={{ flex: 1 }}>
        <Txt weight="semibold">{count} ჩანაწერს კატეგორია აკლია</Txt>
        <Txt size={13} color={C.soft}>{money(total)}, ხარჯის {share}%</Txt>
      </View>
      <Go>დალაგება</Go>
    </Press>
  );
}

/** SMS-ები აღარ მოდის: ან Shortcut გაჩერდა, ან ბანკს არაფერი მოუწერია */
export function SmsCard({ trouble, onOpen }: { trouble: NonNullable<ReturnType<typeof smsTrouble>>; onOpen: () => void }) {
  const missed = trouble.kind === 'missed';
  return (
    <Press onPress={onOpen} to={0.98} accessibilityRole="button" style={[styles.card, styles.row]}>
      <Chip mark="sms" color={C.cyan} />
      <View style={{ flex: 1 }}>
        <Txt weight="semibold">{missed ? 'SMS-ები თავისით აღარ მოდის' : `${trouble.days} დღეა, SMS არ მოსულა`}</Txt>
        <Txt size={13} color={C.soft}>{missed ? 'Shortcut თავიდან დააყენე' : 'ნახე, რამე ხომ არ აკლია'}</Txt>
      </View>
      <Go>ნახვა</Go>
    </Press>
  );
}

/** იისფერი ღილაკი ბარათის კიდეში; დაჭერას მთელი ბარათი იღებს */
export const Go = ({ children }: { children: string }) => <View style={styles.go}><Txt tight size={14} weight="semibold" color={C.black}>{children}</Txt></View>;

const styles = themed(() => ({
  card: { borderRadius: 18, backgroundColor: C.card, ...EDGE },
  tall: { padding: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66, padding: 10 },
  answers: { flexDirection: 'row', gap: 6, marginTop: 12 },
  answer: { height: 44, borderRadius: 14, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  go: { height: 44, borderRadius: 14, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: C.purple, ...EDGE },
}));
