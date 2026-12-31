import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';
import { monthIn, monthName } from '../dates';
import { faceOf } from '../faces';
import type { RecurringState } from '../hooks/useRecurring';
import { foreignMoney, formatAmount, money } from '../money';
import { onDate, perYear, rule, whenNext, type Recurring } from '../recurring';
import { FaceCircle } from './Face';
import { Icon } from './Icon';
import { Grow, Press, Rise } from './motion';
import { PeriodSwitch } from './PeriodSwitch';
import { Sheet, useSheet } from './Sheet';
import { barColor, useTheme } from './theme';
import { Tint } from './Tint';
import { Txt } from './Txt';

const inOwn = (r: Recurring, amount: number) => (r.last.foreign ? foreignMoney(r.last.foreign.currency, amount) : money(amount));

/** რეგულარული გადახდები: რა დარჩა ამ თვეში, რა უკვე გადახდილია, და თითოეულის გვერდი. */
export function RecurringSheet({ recurring, today, onReview, onClose }: { recurring: RecurringState; today: string; onReview: () => void; onClose: () => void }) {
  const sheet = useSheet(onClose);
  const [key, setKey] = useState<string | null>(null);
  const [back, setBack] = useState(false);
  const item = recurring.list.find((r) => r.key === key);
  return (
    <Sheet full title={item ? '' : 'რეგულარული'} name="რეგულარული გადახდები" sheet={sheet} onBack={item ? () => { setBack(true); setKey(null); } : undefined}>
      <ScrollView key={item?.key ?? 'list'} showsVerticalScrollIndicator={false} style={styles.body} contentContainerStyle={styles.content}>
        <Rise delay={item || back ? 0 : null} x={item ? 44 : -44} ms={380}>
          {item
            ? <Detail item={item} today={today} onPeriod={(period) => recurring.decide({ key: item.key, on: true, period })} onStop={() => { setBack(true); recurring.decide({ key: item.key, on: false, period: item.period }); }} />
            : <List recurring={recurring} today={today} onReview={onReview} onOpen={(r) => setKey(r.key)} />}
        </Rise>
      </ScrollView>
    </Sheet>
  );
}

function List({ recurring, today, onReview, onOpen }: { recurring: RecurringState; today: string; onReview: () => void; onOpen: (r: Recurring) => void }) {
  const t = useTheme();
  const { suggestions, list, month, decide } = recurring;
  const total = month.paid + month.ahead;
  const [whole, cents] = formatAmount(month.ahead).split('.');
  const sum = (items: Recurring[], of: (r: Recurring) => number) => money(items.reduce((n, r) => n + of(r), 0));
  const paidNow = (r: Recurring) => r.payments.reduce((n, e) => n + (e.date.startsWith(today.slice(0, 7)) ? e.amount : 0), 0);
  return (
    <>
      {suggestions.length > 0 && (
        <Press onPress={onReview} accessibilityRole="button" style={[styles.found, { backgroundColor: t.accentBg }]}>
          <Txt weight="semibold" style={{ flex: 1 }}>კიდევ {suggestions.length} გადახდა მეორდება</Txt>
          <Txt weight="semibold" color={t.accentInk}>ნახვა</Txt>
        </Press>
      )}
      {list.length === 0 ? (
        <Txt color={t.soft} style={{ marginTop: 12 }}>აქ გამოჩნდება, რასაც ყოველ თვე იხდი: ინტერნეტი, დარბაზი, გამოწერები. აპი მათ თავად პოულობს, როცა გადახდა რამდენჯერმე გამეორდება.</Txt>
      ) : (
        <>
          <Txt size={14} color={t.soft} style={{ marginTop: 8 }}>{monthIn(today)} კიდევ ჩამოიჭრება</Txt>
          <Txt size={50} weight="bold" accessibilityLabel={money(month.ahead)} style={{ letterSpacing: -1.2, lineHeight: 58 }}>
            {whole}<Txt size={26} color={t.soft} style={{ letterSpacing: 0 }}>{cents ? `.${cents}` : ''} ₾</Txt>
          </Txt>
          {total > 0 && (
            <View accessible accessibilityLabel={`გადახდილია ${money(month.paid)}, თვეში სულ ${money(total)}`}>
              <View style={styles.bar}>
                {month.paid > 0 && <Grow axis="x" play delay={120} style={{ flex: month.paid, borderRadius: 6, backgroundColor: '#2C8A58' }} />}
                {month.ahead > 0 && <View style={{ flex: month.ahead, borderRadius: 6, overflow: 'hidden' }}><Stripes /></View>}
              </View>
              <View style={styles.legend}>
                <Txt size={13} weight="medium" color={t.income}>გადახდილია {money(month.paid)}</Txt>
                <Txt size={13} weight="medium" color={t.soft}>თვეში სულ {money(total)}</Txt>
              </View>
            </View>
          )}
        </>
      )}

      {month.lost.map((r) => (
        <View key={r.key} style={[styles.lost, { backgroundColor: t.fill }]}>
          <View style={styles.lostHead}>
            <FaceCircle face={faceOf(r.last)} size={44} icon={24} />
            <View style={{ flex: 1 }}>
              <Txt size={16} weight="semibold">{r.last.name}: აღარ იხდი?</Txt>
              <Txt size={13} color={t.soft}>ბოლოს {onDate(r.last.date)} გადაიხადე</Txt>
            </View>
          </View>
          <View style={styles.lostActions}>
            <Press onPress={() => decide({ key: r.key, on: true, period: r.period, keptAt: today })} accessibilityRole="button" style={[styles.small, { backgroundColor: t.bg }]}><Txt weight="semibold">ვიხდი</Txt></Press>
            <Press onPress={() => decide({ key: r.key, on: false, period: r.period })} accessibilityRole="button" style={[styles.small, { backgroundColor: t.ink }]}><Txt weight="semibold" color={t.bg}>აღარ</Txt></Press>
          </View>
        </View>
      ))}

      {month.soon.length > 0 && (
        <Section title="მალე" sum={money(month.ahead)}>
          {month.soon.map((r) => <Line key={r.key} item={r} note={r.state === 'late' || r.next < today ? whenNext(r.next, today) : `${whenNext(r.next, today)}, ${onDate(r.next)}`} amount={r.amount} onPress={() => onOpen(r)} />)}
        </Section>
      )}
      {month.done.length > 0 && (
        <Section title="უკვე გადახდილი" sum={sum(month.done, paidNow)}>
          {month.done.map((r) => <Line key={r.key} item={r} paid note={onDate(r.last.date)} amount={paidNow(r)} onPress={() => onOpen(r)} />)}
        </Section>
      )}
      {month.later.length > 0 && (
        <Section title="უფრო გვიან">
          {month.later.map((r) => <Line key={r.key} item={r} note={onDate(r.next)} amount={r.amount} onPress={() => onOpen(r)} />)}
        </Section>
      )}
      <Txt size={14} color={t.soft} style={{ marginTop: 22 }}>აპმა რამე ვერ იპოვა? გახსენი ეს ჩანაწერი დღიურში და აირჩიე, რამდენ ხანში ერთხელ მეორდება.</Txt>
    </>
  );
}

function Section({ title, sum, children }: { title: string; sum?: string; children: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ marginTop: 24 }}>
      <View style={styles.title}>
        <Txt size={17} weight="bold" accessibilityRole="header">{title}</Txt>
        {!!sum && <Txt size={14} weight="medium" color={t.soft}>{sum}</Txt>}
      </View>
      {children}
    </View>
  );
}

function Line({ item, paid, note, amount, onPress }: { item: Recurring; paid?: boolean; note: string; amount: number; onPress: () => void }) {
  const t = useTheme();
  const tag = item.state === 'late' ? { text: 'არ ჩანს', color: t.late, bg: t.lateBg }
    : item.risen ? { text: `${inOwn(item, item.risen)}-ით გაძვირდა`, color: t.up, bg: t.upBg }
    : item.varies ? { text: 'თანხა იცვლება', color: t.soft, bg: t.fill } : null;
  return (
    <Press onPress={onPress} to={0.98} accessibilityRole="button" style={styles.line}>
      <View>
        <FaceCircle face={faceOf(item.last)} />
        {paid && <View style={[styles.mark, { borderColor: t.bg }]} aria-label="გადახდილია"><Icon name="check" size={11} width={3.4} color="#FFFFFF" /></View>}
      </View>
      <View style={{ flex: 1 }}>
        <Txt size={17} weight="semibold" numberOfLines={1}>{item.last.name}</Txt>
        <View style={styles.notes}>
          <Txt size={13} color={t.soft}>{note}</Txt>
          {tag && <View style={[styles.tag, { backgroundColor: tag.bg }]}><Txt tight size={12} weight="semibold" color={tag.color}>{tag.text}</Txt></View>}
        </View>
      </View>
      <View style={[styles.amount, { backgroundColor: t.fill }]}><Txt size={16} weight="semibold">{money(amount)}</Txt></View>
    </Press>
  );
}

function Detail({ item, today, onPeriod, onStop }: { item: Recurring; today: string; onPeriod: (p: Recurring['period']) => void; onStop: () => void }) {
  const t = useTheme();
  const face = faceOf(item.last);
  const shown = item.payments.slice(-5);
  const size = (e: Recurring['last']) => e.foreign?.amount ?? e.amount;
  const max = Math.max(...shown.map(size));
  const title = item.risen ? `${inOwn(item, item.risen)}-ით გაძვირდა` : item.varies ? 'თანხა ყოველ ჯერზე სხვაა' : shown.length > 1 ? 'თანხა არ შეცვლილა' : 'ჯერ ერთხელ გადაიხადე';
  return (
    <>
      <View style={styles.hero}>
        <FaceCircle face={face} size={88} icon={50} />
        <Txt size={26} weight="bold" accessibilityRole="header" numberOfLines={2} style={{ textAlign: 'center', marginTop: 10 }}>{item.last.name}</Txt>
        <Txt color={t.soft}>{rule(item)}</Txt>
      </View>
      <View style={styles.tiles}>
        <View accessible style={styles.tile}>
          <Tint face={face} radius={24} />
          <Txt size={21} weight="bold" numberOfLines={1} adjustsFontSizeToFit>{money(item.amount)}</Txt>
          <Txt size={13} style={{ opacity: 0.76 }}>{item.next < today ? 'ველოდი' : 'შემდეგი'}: {onDate(item.next)}</Txt>
        </View>
        <View accessible style={[styles.tile, { backgroundColor: t.fill }]}>
          <Txt size={21} weight="bold" numberOfLines={1} adjustsFontSizeToFit>{item.varies ? '≈ ' : ''}{money(Math.round(perYear(item) / 100) * 100)}</Txt>
          <Txt size={13} color={t.soft}>წელიწადში</Txt>
        </View>
      </View>

      <Txt size={20} weight="bold" accessibilityRole="header" style={{ marginTop: 26 }}>{title}</Txt>
      <View style={styles.history}>
        {shown.map((e, i) => (
          <View key={e.id} accessible style={styles.column}>
            <Grow axis="y" play delay={80 + i * 60} style={[styles.pillar, { height: 52 + (size(e) / max) * 100, backgroundColor: i === shown.length - 1 ? barColor(face) : t.fill }]}>
              <Txt tight size={14} weight="bold" numberOfLines={1} adjustsFontSizeToFit color={i === shown.length - 1 ? '#17171A' : t.ink}>{inOwn(item, size(e))}</Txt>
            </Grow>
            <Txt tight size={12} color={t.soft}>{Number(e.date.slice(8))} {monthName(e.date.slice(0, 7)).slice(0, 3)}</Txt>
          </View>
        ))}
      </View>

      <Txt size={17} weight="bold" accessibilityRole="header" style={{ marginTop: 26, marginBottom: 10 }}>რამდენ ხანში ერთხელ</Txt>
      <PeriodSwitch value={item.period} onChange={onPeriod} />
      <Press onPress={onStop} accessibilityRole="button" style={[styles.stop, { backgroundColor: t.fill }]}><Txt size={16} weight="semibold" color={t.danger}>აღარ ვიხდი</Txt></Press>
      <Txt size={13} color={t.soft} style={{ marginTop: 8, textAlign: 'center' }}>სიიდან გაქრება, ჩანაწერები კი დღიურში დარჩება.</Txt>
    </>
  );
}

/** ჯერ არ ჩამოჭრილი: დახრილი ზოლები */
function Stripes() {
  const t = useTheme();
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <Pattern id="ahead" width="8" height="8" patternUnits="userSpaceOnUse">
          <Path d="M-2 2 2-2M0 8 8 0M6 10l4-4" stroke={t.dark ? '#5D86D0' : '#8FB4F5'} strokeWidth={2.8} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={t.accentBg} />
      <Rect width="100%" height="100%" fill="url(#ahead)" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  body: { marginHorizontal: -20 },
  content: { paddingHorizontal: 20, paddingBottom: 20 },
  found: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderRadius: 24, paddingHorizontal: 18, marginTop: 6, marginBottom: 8 },
  bar: { flexDirection: 'row', gap: 3, height: 22, marginTop: 10 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, marginTop: 8 },
  title: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 8 },
  notes: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 2 },
  tag: { borderRadius: 9, paddingHorizontal: 8, paddingVertical: 1 },
  mark: { position: 'absolute', right: -5, bottom: -4, width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2C8A58' },
  amount: { minHeight: 34, borderRadius: 17, paddingHorizontal: 12, justifyContent: 'center' },
  lost: { borderRadius: 26, padding: 12, marginTop: 18 },
  lostHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lostActions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  small: { flex: 1, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  hero: { alignItems: 'center' },
  tiles: { flexDirection: 'row', gap: 10, marginTop: 18 },
  tile: { flex: 1, borderRadius: 24, paddingVertical: 14, paddingHorizontal: 16 },
  history: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 14 },
  column: { flex: 1, maxWidth: 90, alignItems: 'center', gap: 6 },
  pillar: { alignSelf: 'stretch', borderRadius: 20, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 10, paddingHorizontal: 4 },
  stop: { height: 56, borderRadius: 28, marginTop: 24, alignItems: 'center', justifyContent: 'center' },
});
