import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';
import { monthIn, monthName } from '../dates';
import { faceOf } from '../faces';
import type { RecurringState } from '../hooks/useRecurring';
import { foreignMoney, formatAmount, money } from '../money';
import { onDate, perYear, rule, whenNext, type Recurring } from '../recurring';
import { Big } from './Big';
import { EntryChip } from './Face';
import { Glyph } from './Glyph';
import { Grow, Press, Rise } from './motion';
import { Sheet, SheetScroll, useSheet } from './Sheet';
import { PeriodSwitch } from './Switch';
import { C, CARD, EDGE, FACE, themed } from './theme';
import { Txt } from './Txt';

const inOwn = (r: Recurring, amount: number) => (r.last.foreign ? foreignMoney(r.last.foreign.currency, amount) : money(amount));

/** რეგულარული გადახდები: რა დარჩა ამ თვეში, რა უკვე გადახდილია, და თითოეულის გვერდი. */
export function RecurringSheet({ recurring, today, onStopLoan, onReview, onClose }: { recurring: RecurringState; today: string; onStopLoan: (r: Recurring) => void; onReview: () => void; onClose: () => void }) {
  const sheet = useSheet(onClose);
  const [key, setKey] = useState<string | null>(null);
  const [back, setBack] = useState(false);
  const item = recurring.list.find((r) => r.key === key);
  return (
    <Sheet full title={item ? '' : 'რეგულარული გადახდები'} name="რეგულარული გადახდები" sheet={sheet} onBack={item ? () => { setBack(true); setKey(null); } : undefined}>
      <SheetScroll key={item?.key ?? 'list'} style={styles.body} contentContainerStyle={styles.content}>
        <Rise delay={item || back ? 0 : null} x={item ? 44 : -44} ms={380}>
          {item
            ? <Detail item={item} today={today} onPeriod={(period) => recurring.decide({ key: item.key, on: true, period })} onStop={() => { setBack(true); if (item.loan) onStopLoan(item); else recurring.decide({ key: item.key, on: false, period: item.period }); }} />
            : <List recurring={recurring} today={today} onReview={onReview} onOpen={(r) => setKey(r.key)} />}
        </Rise>
      </SheetScroll>
    </Sheet>
  );
}

function List({ recurring, today, onReview, onOpen }: { recurring: RecurringState; today: string; onReview: () => void; onOpen: (r: Recurring) => void }) {
  const { suggestions, list, month, decide } = recurring;
  const total = month.paid + month.ahead;
  const sum = (items: Recurring[], of: (r: Recurring) => number) => money(items.reduce((n, r) => n + of(r), 0));
  const paidNow = (r: Recurring) => r.payments.reduce((n, e) => n + (e.date.startsWith(today.slice(0, 7)) ? e.amount : 0), 0);
  return (
    <>
      {suggestions.length > 0 && (
        <Press onPress={onReview} accessibilityRole="button" style={styles.found}>
          <Txt weight="semibold" style={{ flex: 1 }}>კიდევ {suggestions.length} გადახდა მეორდება</Txt>
          <Txt weight="semibold" color={C.lilac}>ნახვა</Txt>
        </Press>
      )}
      {list.length === 0 ? (
        <Txt color={C.soft} style={{ marginTop: 12 }}>აქ გამოჩნდება, რასაც ყოველთვიურად იხდი: ინტერნეტი, დარბაზი, გამოწერები, სესხი. თავად ვიპოვი, როცა გადახდა რამდენჯერმე გამეორდება.</Txt>
      ) : (
        <>
          <Txt size={14} color={C.soft} style={{ marginTop: 8 }}>{monthIn(today)} კიდევ ჩამოიჭრება</Txt>
          <Big amount={month.ahead} size={50} />
          {total > 0 && (
            <View accessible accessibilityLabel={`გადახდილია ${money(month.paid)}, თვეში სულ ${money(total)}`}>
              <View style={styles.bar}>
                {month.paid > 0 && <Grow axis="x" play delay={120} style={{ flex: month.paid, borderRadius: 6, backgroundColor: C.green }} />}
                {month.ahead > 0 && <View style={{ flex: month.ahead, borderRadius: 6, overflow: 'hidden' }}><Stripes /></View>}
              </View>
              <View style={styles.legend}>
                <Txt size={13} weight="medium" color={C.greenText}>გადახდილია {money(month.paid)}</Txt>
                <Txt size={13} weight="medium" color={C.soft}>თვეში სულ {money(total)}</Txt>
              </View>
            </View>
          )}
        </>
      )}

      {month.lost.map((r) => (
        <View key={r.key} style={styles.lost}>
          <View style={styles.lostHead}>
            <EntryChip entry={r.last} />
            <View style={{ flex: 1 }}>
              <Txt size={16} weight="semibold">{r.last.name}: აღარ იხდი?</Txt>
              <Txt size={13} color={C.soft}>ბოლოს {onDate(r.last.date)} გადაიხადე</Txt>
            </View>
          </View>
          <View style={styles.lostActions}>
            <Press onPress={() => decide({ key: r.key, on: true, period: r.period, keptAt: today })} accessibilityRole="button" style={[styles.small, { backgroundColor: C.inner }]}><Txt weight="semibold">ისევ ვიხდი</Txt></Press>
            <Press onPress={() => decide({ key: r.key, on: false, period: r.period })} accessibilityRole="button" style={[styles.small, { backgroundColor: C.ink }]}><Txt weight="semibold" color={C.onInk}>აღარ ვიხდი</Txt></Press>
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
        <Section title="შემდეგ თვეებში">
          {month.later.map((r) => <Line key={r.key} item={r} note={onDate(r.next)} amount={r.amount} onPress={() => onOpen(r)} />)}
        </Section>
      )}
      <Txt size={14} color={C.soft} style={{ marginTop: 22 }}>რამე გამომრჩა? გახსენი ის ჩანაწერი დღიურში და აირჩიე, რამდენ ხანში ერთხელ მეორდება.</Txt>
    </>
  );
}

function Section({ title, sum, children }: { title: string; sum?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.title}>
        <Txt size={17} weight="bold" accessibilityRole="header">{title}</Txt>
        {!!sum && <Txt size={14} weight="medium" color={C.soft}>{sum}</Txt>}
      </View>
      {children}
    </View>
  );
}

function Line({ item, paid, note, amount, onPress }: { item: Recurring; paid?: boolean; note: string; amount: number; onPress: () => void }) {
  const tag = item.state === 'late' ? { text: 'იგვიანებს', color: C.black, bg: C.yellow }
    : item.risen ? { text: `${inOwn(item, item.risen)}-ით გაძვირდა`, color: C.black, bg: C.orange }
    : item.varies ? { text: 'თანხა იცვლება', color: C.soft, bg: C.inner } : null;
  return (
    <Press onPress={onPress} to={0.98} accessibilityRole="button" style={styles.line}>
      <View>
        <EntryChip entry={item.last} />
        {paid && <View style={styles.mark} aria-label="გადახდილია"><Glyph mark="ok" size={14} color={C.black} /></View>}
      </View>
      <View style={{ flex: 1 }}>
        <Txt size={16} weight="semibold" numberOfLines={1}>{item.last.name}</Txt>
        <View style={styles.notes}>
          <Txt size={13} color={C.soft}>{note}</Txt>
          {tag && <View style={[styles.tag, { backgroundColor: tag.bg }]}><Txt tight size={12} weight="semibold" color={tag.color}>{tag.text}</Txt></View>}
        </View>
      </View>
      <Txt size={16} weight="semibold">{money(amount)}</Txt>
    </Press>
  );
}

function Detail({ item, today, onPeriod, onStop }: { item: Recurring; today: string; onPeriod: (p: Recurring['period']) => void; onStop: () => void }) {
  const face = faceOf(item.last);
  const shown = item.payments.slice(-5);
  const size = (e: Recurring['last']) => e.foreign?.amount ?? e.amount;
  const max = Math.max(...shown.map(size));
  const title = item.risen ? `${inOwn(item, item.risen)}-ით გაძვირდა` : item.varies ? 'თანხა ყოველ ჯერზე იცვლება' : shown.length > 1 ? 'თანხა არ შეცვლილა' : 'ჯერ ერთხელ გადაიხადე';
  return (
    <>
      <View style={styles.hero}>
        <EntryChip entry={item.last} size={88} />
        <Txt size={26} weight="bold" accessibilityRole="header" numberOfLines={2} style={{ textAlign: 'center', marginTop: 10 }}>{item.last.name}</Txt>
        <Txt color={C.soft}>{rule(item)}</Txt>
      </View>
      <View style={styles.tiles}>
        <View accessible style={[styles.tile, { backgroundColor: FACE[face] }]}>
          <Txt size={21} weight="bold" color={C.black} numberOfLines={1} adjustsFontSizeToFit>{money(item.amount)}</Txt>
          <Txt size={13} weight="medium" color={C.black}>{item.next < today ? 'ველოდი' : 'ჩამოიჭრება'} {onDate(item.next).replace(' ', '\u00A0')}</Txt>
        </View>
        <View accessible style={[styles.tile, { backgroundColor: C.field }]}>
          <Txt size={21} weight="bold" numberOfLines={1} adjustsFontSizeToFit>{item.varies ? '≈ ' : ''}{money(Math.round(perYear(item) / 100) * 100)}</Txt>
          <Txt size={13} color={C.soft}>წელიწადში</Txt>
        </View>
      </View>

      {/* სესხზე, რომელიც აქ ჯერ არ ჩამოჭრილა, მხოლოდ შეხსენება გვაქვს */}
      {shown.length > 0 && <Txt size={20} weight="bold" accessibilityRole="header" style={{ marginTop: 26 }}>{title}</Txt>}
      {shown.length > 0 && <View style={styles.history}>
        {shown.map((e, i) => (
          <View key={e.id} accessible style={styles.column}>
            <Grow axis="y" play delay={80 + i * 60} style={[styles.pillar, { height: 52 + (size(e) / max) * 100, backgroundColor: i === shown.length - 1 ? FACE[face] : C.inner }]}>
              <Txt tight size={14} weight="bold" numberOfLines={1} adjustsFontSizeToFit color={i === shown.length - 1 ? C.black : C.ink}>{item.last.foreign ? inOwn(item, size(e)) : formatAmount(size(e))}</Txt>
            </Grow>
            <Txt tight size={12} color={C.soft}>{Number(e.date.slice(8))} {monthName(e.date.slice(0, 7)).slice(0, 3)}</Txt>
          </View>
        ))}
      </View>}

      {item.loan ? (
        <View style={styles.bank}>
          <Txt weight="semibold">ბანკის SMS-იდან ვიცი</Txt>
          <Txt size={14} color={C.soft}>თუ მომავალ თვეს არც შეხსენება მოვა და არც თანხა ჩამოიჭრება, სიიდან თავად ამოვიღებ.</Txt>
        </View>
      ) : (
        <>
          <Txt size={17} weight="bold" accessibilityRole="header" style={{ marginTop: 26, marginBottom: 10 }}>რამდენ ხანში ერთხელ იხდი</Txt>
          <PeriodSwitch value={item.period} onChange={onPeriod} />
        </>
      )}
      <Press onPress={onStop} accessibilityRole="button" style={styles.stop}><Txt size={16} weight="semibold" color={C.redText}>აღარ ვიხდი</Txt></Press>
      <Txt size={13} color={C.soft} style={{ marginTop: 8, textAlign: 'center' }}>{item.loan ? 'სიიდან გაქრება. ბანკი თუ ისევ შეგახსენებს, დავაბრუნებ.' : 'სიიდან გაქრება, ჩანაწერები კი დღიურში დარჩება.'}</Txt>
    </>
  );
}

/** ჯერ არ ჩამოჭრილი: დახრილი ზოლები */
const Stripes = () => (
  <Svg width="100%" height="100%">
    <Defs>
      <Pattern id="ahead" width="8" height="8" patternUnits="userSpaceOnUse">
        <Path d="M-2 2 2-2M0 8 8 0M6 10l4-4" stroke={C.purple} strokeWidth={2.4} />
      </Pattern>
    </Defs>
    <Rect width="100%" height="100%" fill={C.plum} />
    <Rect width="100%" height="100%" fill="url(#ahead)" />
  </Svg>
);

const styles = themed(() => ({
  body: { marginHorizontal: -20 },
  content: { paddingHorizontal: 20 },
  found: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderRadius: 18, paddingHorizontal: 16, marginTop: 6, marginBottom: 8, backgroundColor: C.plum, ...EDGE },
  bar: { flexDirection: 'row', gap: 4, height: 22, marginTop: 10 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, marginTop: 8, marginBottom: 14 },
  section: { ...CARD, backgroundColor: C.field, marginTop: 4, padding: 14, paddingBottom: 8 },
  title: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 8 },
  notes: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 2 },
  tag: { borderRadius: 7, paddingHorizontal: 8, paddingVertical: 1 },
  mark: { position: 'absolute', right: -5, bottom: -4, width: 22, height: 22, borderRadius: 8, borderWidth: 2, borderColor: C.field, alignItems: 'center', justifyContent: 'center', backgroundColor: C.green },
  lost: { ...CARD, backgroundColor: C.field, padding: 14, marginTop: 4 },
  lostHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lostActions: { flexDirection: 'row', gap: 4, marginTop: 10 },
  small: { ...EDGE, flex: 1, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  hero: { alignItems: 'center' },
  tiles: { flexDirection: 'row', gap: 4, marginTop: 18 },
  tile: { ...EDGE, flex: 1, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16 },
  history: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, marginTop: 14 },
  column: { flex: 1, maxWidth: 90, alignItems: 'center', gap: 6 },
  pillar: { ...EDGE, alignSelf: 'stretch', borderRadius: 14, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 10, paddingHorizontal: 4 },
  bank: { ...CARD, backgroundColor: C.field, padding: 14, gap: 4, marginTop: 20 },
  stop: { ...EDGE, height: 56, borderRadius: 18, marginTop: 24, backgroundColor: C.field, alignItems: 'center', justifyContent: 'center' },
}));
