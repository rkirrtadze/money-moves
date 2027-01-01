import { useEffect, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import { brandOf } from '../brands';
import { faceOf } from '../faces';
import { foreignMoney, money } from '../money';
import { reason, rule, shortDate, type Decision, type Recurring } from '../recurring';
import type { Expense } from '../types';
import { EntryChip } from './Face';
import { Chip, Glyph } from './Glyph';
import { Press, Rise } from './motion';
import { Square } from './Square';
import { C, EDGE, FACE, themed } from './theme';
import { Txt } from './Txt';

const paid = ({ amount, foreign }: Expense) => (foreign ? foreignMoney(foreign.currency, foreign.amount) : money(amount));

/** რაც აპმა შეამჩნია: თითო გადახდაზე ერთი კითხვა, მთელ ფერად ბარათზე. */
export function RecurringReview({ list, top, bottom, onDecide, onList, onClose }: {
  list: Recurring[]; top: number; bottom: number; onDecide: (d: Decision) => void; onList: () => void; onClose: () => void;
}) {
  // პასუხის მერე რჩევა სიიდან ქრება; აქ ისევ თავიდან ნანახი სია უნდა დარჩეს
  const [all] = useState(list);
  const [at, setAt] = useState(0);
  const [yes, setYes] = useState(0);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => sub.remove();
  }, [onClose]);
  /** undefined — ყველას უპასუხა */
  const item: Recurring | undefined = all[at];
  const answer = (on: boolean) => {
    if (!item) return;
    onDecide({ key: item.key, on, period: item.period });
    if (on) setYes(yes + 1);
    // ბოლოზეც „არა“ თუ უთხრა ყველაფერს, სანახავი არაფერია
    if (at === all.length - 1 && !on && !yes) onClose();
    else setAt(at + 1);
  };
  const face = item && faceOf(item.last);
  return (
    <View style={styles.layer} accessibilityViewIsModal aria-label="რეგულარული გადახდების შემოწმება">
      <View style={[styles.head, { paddingTop: top + 10 }]}>
        <View style={{ width: 44 }} />
        {item && <Txt weight="semibold">{at + 1} / {all.length}</Txt>}
        <Square mark="close" label="დახურვა" onPress={onClose} />
      </View>
      {item && face ? (
        <>
          <Rise key={at} delay={0} x={at ? 60 : 0} y={at ? 0 : 60} ms={420} style={[styles.card, { backgroundColor: FACE[face], ...EDGE }]}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
              <View style={styles.middle}>
                <Rise delay={90} scale={0.5} turn={-20} ms={620} spring>{brandOf(item.last.name) ? <EntryChip entry={item.last} size={112} /> : <Glyph face={face} size={112} />}</Rise>
                <Txt size={30} weight="bold" color={C.black} accessibilityRole="header" numberOfLines={2} style={styles.title}>{item.last.name}</Txt>
                <Txt size={17} weight="medium" color={C.black} style={styles.centre}>{rule(item)}, {item.varies ? 'დაახლოებით ' : ''}{item.varies ? money(item.amount) : paid(item.last)}</Txt>
              </View>
              <View style={styles.why}>
                <Txt size={13} weight="medium" color={C.soft}>რატომ მგონია ასე</Txt>
                <View style={styles.proofs}>
                  {item.payments.slice(-3).map((e) => (
                    <View key={e.id} accessible style={styles.proof}>
                      <Txt tight size={13} color={C.soft}>{shortDate(e.date)}</Txt>
                      <Txt tight size={17} weight="bold" numberOfLines={1} adjustsFontSizeToFit>{paid(e)}</Txt>
                    </View>
                  ))}
                </View>
                <Txt size={14} weight="medium" style={{ marginTop: 12 }}>{reason(item)}</Txt>
              </View>
            </ScrollView>
          </Rise>
          <View style={{ paddingHorizontal: 16, paddingBottom: Math.max(20, bottom + 8) }}>
            <Txt size={20} weight="bold" style={[styles.centre, { marginTop: 18, marginBottom: 12 }]}>ეს რეგულარული გადახდაა?</Txt>
            <View style={styles.actions}>
              <Press onPress={() => answer(false)} accessibilityRole="button" style={[styles.action, { flex: 1, backgroundColor: C.inner }]}><Txt size={16} weight="semibold">არა</Txt></Press>
              <Press onPress={() => answer(true)} accessibilityRole="button" style={[styles.action, { flex: 2, backgroundColor: C.purple }]}><Txt size={16} weight="semibold" color={C.black}>კი, რეგულარულია</Txt></Press>
            </View>
          </View>
        </>
      ) : (
        <View style={styles.done}>
          <Rise delay={80} scale={0} ms={560} spring><Chip mark="ok" size={104} color={C.green} /></Rise>
          <Txt size={34} weight="bold" accessibilityRole="header" style={{ marginTop: 18 }}>მზადაა</Txt>
          <Txt size={17} weight="medium" style={styles.centre}>სიას დაემატა {yes} გადახდა. როცა გადაიხდი, თავად მოვნიშნავ.</Txt>
          <Press onPress={onList} accessibilityRole="button" style={[styles.action, { marginTop: 26, paddingHorizontal: 30, backgroundColor: C.purple }]}><Txt size={16} weight="semibold" color={C.black}>სიის ნახვა</Txt></Press>
        </View>
      )}
    </View>
  );
}

const styles = themed(() => ({
  layer: { ...StyleSheet.absoluteFill, zIndex: 12, overflow: 'hidden', backgroundColor: C.bg },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  card: { flex: 1, marginHorizontal: 16, marginTop: 12, borderRadius: 28, padding: 6 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 24, paddingHorizontal: 12 },
  title: { textAlign: 'center', marginTop: 16 },
  centre: { textAlign: 'center' },
  why: { borderRadius: 22, padding: 14, backgroundColor: C.card, ...EDGE },
  proofs: { flexDirection: 'row', gap: 4, marginTop: 10 },
  proof: { flex: 1, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 6, alignItems: 'center', backgroundColor: C.inner },
  actions: { flexDirection: 'row', gap: 4 },
  action: { ...EDGE, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, paddingBottom: 60 },
}));
