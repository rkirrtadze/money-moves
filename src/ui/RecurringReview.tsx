import { useEffect, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import { brandOf } from '../brands';
import { faceOf, type Face } from '../faces';
import { foreignMoney, money } from '../money';
import { reason, rule, shortDate, type Decision, type Recurring } from '../recurring';
import type { Expense } from '../types';
import { EntryCircle, FaceIcon } from './Face';
import { Icon } from './Icon';
import { Press, Rise } from './motion';
import { useTheme } from './theme';
import { Tint } from './Tint';
import { Txt } from './Txt';

const paid = ({ amount, foreign }: Expense) => (foreign ? foreignMoney(foreign.currency, foreign.amount) : money(amount));

/** რაც აპმა შეამჩნია: თითო გადახდაზე ერთი კითხვა. */
export function RecurringReview({ list, top, bottom, onDecide, onList, onClose }: {
  list: Recurring[]; top: number; bottom: number; onDecide: (d: Decision) => void; onList: () => void; onClose: () => void;
}) {
  const t = useTheme();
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
  const face: Face = item ? faceOf(item.last) : 'income';
  const glass = { backgroundColor: t.dark ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.72)' };
  return (
    <View style={[styles.layer, { backgroundColor: t.bg }]} accessibilityViewIsModal aria-label="რეგულარული გადახდების შემოწმება">
      <Rise key={at} delay={0} x={at ? 60 : 0} y={at ? 0 : 60} ms={420} style={styles.page}>
        <Tint face={face} radius={0} />
        <View style={[styles.head, { paddingTop: top + 10 }]}>
          <View style={styles.round} />
          {item && <Txt weight="semibold">{at + 1} / {all.length}</Txt>}
          <Press onPress={onClose} accessibilityRole="button" accessibilityLabel="დახურვა" style={[styles.round, { backgroundColor: t.raise, boxShadow: t.shadow }]}><Icon name="x" /></Press>
        </View>
        {item ? (
          <>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
              <View style={styles.middle}>
                <Rise delay={90} scale={0.5} turn={-20} ms={620} spring>{brandOf(item.last.name) ? <EntryCircle entry={item.last} size={112} /> : <FaceIcon face={face} size={124} />}</Rise>
                <Txt size={30} weight="bold" accessibilityRole="header" numberOfLines={2} style={styles.title}>{item.last.name}</Txt>
                <Txt size={17} weight="medium" style={styles.centre}>{rule(item)}, {item.varies ? 'დაახლოებით ' : ''}{item.varies ? money(item.amount) : paid(item.last)}</Txt>
              </View>
              <View style={[styles.why, glass]}>
                <Txt size={13} weight="medium" style={{ opacity: 0.76 }}>რატომ მგონია ასე</Txt>
                <View style={styles.proofs}>
                  {item.payments.slice(-3).map((e) => (
                    <View key={e.id} accessible style={[styles.proof, { backgroundColor: t.raise }]}>
                      <Txt tight size={13} color={t.soft}>{shortDate(e.date)}</Txt>
                      <Txt tight size={17} weight="bold" numberOfLines={1} adjustsFontSizeToFit>{paid(e)}</Txt>
                    </View>
                  ))}
                </View>
                <Txt size={14} weight="medium" style={{ marginTop: 12 }}>{reason(item)}</Txt>
              </View>
            </ScrollView>
            <View style={{ paddingHorizontal: 16, paddingBottom: Math.max(20, bottom + 8) }}>
              <Txt size={20} weight="bold" style={[styles.centre, { marginTop: 18, marginBottom: 12 }]}>ეს რეგულარული გადახდაა?</Txt>
              <View style={styles.actions}>
                <Press onPress={() => answer(false)} accessibilityRole="button" style={[styles.action, { flex: 1, backgroundColor: t.raise }]}><Txt size={16} weight="semibold">არა</Txt></Press>
                <Press onPress={() => answer(true)} accessibilityRole="button" style={[styles.action, { flex: 2, backgroundColor: t.ink }]}><Txt size={16} weight="semibold" color={t.bg}>კი, რეგულარულია</Txt></Press>
              </View>
            </View>
          </>
        ) : (
          <View style={styles.done}>
            <Rise delay={80} scale={0} ms={560} spring style={styles.ok}><Icon name="check" size={56} width={2.6} color="#FFFFFF" /></Rise>
            <Txt size={34} weight="bold" accessibilityRole="header" style={{ marginTop: 18 }}>მზადაა</Txt>
            <Txt size={17} weight="medium" style={styles.centre}>რეგულარულია {yes} გადახდა. შემდეგ ჯერზე აპი თავად მონიშნავს, რომ გადაიხადე.</Txt>
            <Press onPress={onList} accessibilityRole="button" style={[styles.action, { marginTop: 26, paddingHorizontal: 30, backgroundColor: t.ink }]}><Txt size={16} weight="semibold" color={t.bg}>სიის ნახვა</Txt></Press>
          </View>
        )}
      </Rise>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, zIndex: 12, overflow: 'hidden' },
  page: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  body: { flexGrow: 1, paddingHorizontal: 16 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 24 },
  title: { textAlign: 'center', marginTop: 14 },
  centre: { textAlign: 'center' },
  why: { borderRadius: 28, padding: 16 },
  proofs: { flexDirection: 'row', gap: 8, marginTop: 10 },
  proof: { flex: 1, borderRadius: 18, paddingVertical: 10, paddingHorizontal: 6, alignItems: 'center' },
  actions: { flexDirection: 'row', gap: 10 },
  action: { height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, paddingBottom: 60 },
  ok: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2C8A58' },
});
