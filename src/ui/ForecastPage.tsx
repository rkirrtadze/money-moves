import type { ReactNode, Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import { monthIn, monthOn } from '../dates';
import { money } from '../money';
import { daysBetween, reason, rule, whenNext, type Recurring } from '../recurring';
import { aboutEnd, type Forecast } from '../stats';
import type { Summary } from '../summary';
import { Ask } from './AskCard';
import { Big } from './Big';
import { Icon } from './Icon';
import { MonthLine } from './MonthLine';
import { Press } from './motion';
import { SidePage, type SidePageRef, type Stage } from './SidePage';
import { round } from './StatsParts';
import { C, CARD } from './theme';
import { Txt } from './Txt';

/** რამდენით დამთავრდება თვე და რისგან შედგება ეს რიცხვი. */
export function ForecastPage({ ref, forecast: f, summary, today, asking, stage, covered, onAnswer, onRecurring, onClose }: {
  ref?: Ref<SidePageRef>; forecast: Forecast; summary: Summary; today: string;
  /** გადახდა, რომელიც წინა თვეებში მეორდებოდა და ამ თვეში ჯერ არ ჩანს; end — თვის ბოლო მასთან ერთად */ asking: { item: Recurring; end: number } | null; onAnswer: (item: Recurring, on: boolean) => void;
  stage: Stage; covered: boolean; /** undefined — რეგულარული ჯერ არ არის */ onRecurring?: () => void; onClose: () => void;
}) {
  const { prevMonth } = summary;
  const tip = f.prev === 0 ? null
    : f.spent > f.prev ? <>უკვე <Txt size={16} weight="bold" color={C.black}>{round(f.spent - f.prev)}-ით</Txt> მეტი დახარჯე, ვიდრე მთელ {monthIn(prevMonth)}.</>
    : f.perDay === null ? null
    : f.perDay > 0 ? <>{monthOn(prevMonth)} მეტი რომ არ დახარჯო, დღეში <Txt size={16} weight="bold" color={C.black}>{round(f.perDay)}</Txt> გრჩება.</>
    : <>რეგულარულ გადახდებსაც თუ ჩავთვლით, {monthOn(prevMonth)} მეტი გამოვა.</>;
  return (
    <SidePage ref={ref} title="თვის ბოლოს" stage={stage} covered={covered} onClose={onClose}>
      <Big amount={aboutEnd(f)} sign="≈ " />
      <Txt size={14} color={C.soft}>{f.prev ? `${monthIn(prevMonth)} სულ ${money(f.prev)}` : 'ამდენი გამოვა, თუ ასე გააგრძელებ'}</Txt>
      <MonthLine summary={summary} end={aboutEnd(f)} />
      {asking ? (
        <View key={asking.item.key} style={styles.tip}>
          <Ask
            title={daysBetween(today, asking.item.next) < 0 ? `„${asking.item.last.name}“ ამ თვეში კიდევ ჩამოიჭრება?` : `„${asking.item.last.name}“ ${whenNext(asking.item.next, today)} ჩამოიჭრება?`}
            note={`${rule(asking.item)}, ${asking.item.varies ? 'დაახლოებით ' : ''}${money(asking.item.amount)}. ${reason(asking.item)} თუ ჩავთვლით, თვის ბოლოს დაახლოებით ${money(asking.end)} გამოვა.`}
            no="არა"
            yes="კი, ჩამოიჭრება"
            onNo={() => onAnswer(asking.item, false)}
            onYes={() => onAnswer(asking.item, true)}
          />
        </View>
      ) : tip && <View style={[styles.tip, { backgroundColor: C.cyan }]}><Txt size={16} color={C.black}>{tip}</Txt></View>}
      <View style={styles.lines}>
        <Line label="უკვე დახარჯე" amount={money(f.spent)} first />
        <Line label="კიდევ ჩამოიჭრება" note="რეგულარული გადახდები" amount={money(f.ahead)} onPress={onRecurring} />
        {f.days > 0 && <Line label="დარჩენილ დღეებში" note={`${f.days} დღე, დღეში დაახლოებით ${round(f.pace)}`} amount={round(f.pace * f.days)} />}
      </View>
      <Txt size={13} color={C.soft} style={{ marginTop: 14, marginHorizontal: 14 }}>
        დღიური ხარჯი ბოლო დღეების საშუალოა (მაქსიმუმ 30 დღის), რეგულარული გადახდების გარეშე.{f.odd ? ` ${f.odd.name} ${money(f.odd.amount)} ერთჯერად ხარჯად ჩავთვალე და საშუალოში არ შედის.` : ''}
      </Txt>
    </SidePage>
  );
}

function Line({ label, note, amount, first, onPress }: { label: ReactNode; note?: string; amount: string; first?: boolean; onPress?: () => void }) {
  const inside = (
    <>
      <View style={{ flex: 1 }}>
        <Txt weight="semibold">{label}</Txt>
        {!!note && <Txt size={13} color={C.soft}>{note}</Txt>}
      </View>
      <Txt size={17} weight="bold">{amount}</Txt>
      {onPress && <Icon name="chevron-right" size={18} color={C.soft} />}
    </>
  );
  const style = [styles.line, !first && { borderTopWidth: 1, borderTopColor: C.inner }];
  return onPress ? <Press onPress={onPress} to={0.98} accessibilityRole="button" style={style}>{inside}</Press> : <View accessible style={style}>{inside}</View>;
}

const styles = StyleSheet.create({
  tip: { ...CARD, padding: 14, marginTop: 16 },
  lines: { ...CARD, paddingHorizontal: 14, marginTop: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 64, paddingVertical: 8 },
});
