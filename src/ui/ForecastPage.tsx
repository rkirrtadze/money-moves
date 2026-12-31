import type { ReactNode, Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import { monthIn, monthTo } from '../dates';
import { money } from '../money';
import { daysBetween, reason, rule, whenNext, type Recurring } from '../recurring';
import { aboutEnd, type Forecast } from '../stats';
import type { Summary } from '../summary';
import { Ask } from './AskCard';
import { Icon } from './Icon';
import { MonthLine } from './MonthLine';
import { Press } from './motion';
import { SidePage, type SidePageRef, type Stage } from './SidePage';
import { Big, round } from './StatsParts';
import { useTheme } from './theme';
import { Txt } from './Txt';

/** რამდენით დამთავრდება თვე და რისგან შედგება ეს რიცხვი. */
export function ForecastPage({ ref, forecast: f, summary, today, asking, stage, covered, onAnswer, onRecurring, onClose }: {
  ref?: Ref<SidePageRef>; forecast: Forecast; summary: Summary; today: string;
  /** გადახდა, რომელიც წინა თვეებში მეორდებოდა და ამ თვეში ჯერ არ ჩანს; end — თვის ბოლო მასთან ერთად */ asking: { item: Recurring; end: number } | null; onAnswer: (item: Recurring, on: boolean) => void;
  stage: Stage; covered: boolean; /** undefined — რეგულარული ჯერ არ არის */ onRecurring?: () => void; onClose: () => void;
}) {
  const t = useTheme();
  const { prevMonth } = summary;
  const tip = f.prev === 0 ? null
    : f.spent > f.prev ? <>უკვე <Txt weight="bold">{round(f.spent - f.prev)}-ით</Txt> მეტი დახარჯე, ვიდრე მთელ {monthIn(prevMonth)}.</>
    : f.perDay === null ? null
    : f.perDay > 0 ? <>{monthTo(prevMonth)} რომ არ გადააჭარბო, დღეში <Txt weight="bold">{round(f.perDay)}</Txt> გრჩება.</>
    : <>რეგულარულ გადახდებთან ერთად {monthTo(prevMonth)} გადააჭარბებ.</>;
  return (
    <SidePage ref={ref} title="თვის ბოლოს" glow={summary.out.faces.filter((f) => f.total > 0).map((f) => f.face)} stage={stage} covered={covered} onClose={onClose}>
      <Big amount={aboutEnd(f)} sign="≈ " />
      <Txt size={14} color={t.softOnGlow}>{f.prev ? `${monthIn(prevMonth)} სულ ${money(f.prev)}` : 'ამდენით დამთავრდება თვე, თუ ასე გააგრძელე'}</Txt>
      <MonthLine summary={summary} end={aboutEnd(f)} />
      {asking ? (
        <View key={asking.item.key} style={[styles.tip, { backgroundColor: t.accentBg }]}>
          <Ask
            title={daysBetween(today, asking.item.next) < 0 ? `„${asking.item.last.name}“ ამ თვეში კიდევ ჩამოიჭრება?` : `„${asking.item.last.name}“ ${whenNext(asking.item.next, today)} ჩამოიჭრება?`}
            note={`${rule(asking.item)}, ${asking.item.varies ? 'დაახლოებით ' : ''}${money(asking.item.amount)}: ${reason(asking.item)} მასთან ერთად თვე ≈ ${money(asking.end)} გამოვა.`}
            no="არა"
            yes="კი, ჩათვალე"
            onNo={() => onAnswer(asking.item, false)}
            onYes={() => onAnswer(asking.item, true)}
          />
        </View>
      ) : tip && <View style={[styles.tip, { backgroundColor: t.accentBg }]}><Txt size={16}>{tip}</Txt></View>}
      <View style={{ marginTop: 14 }}>
        <Line label="უკვე დახარჯული" amount={money(f.spent)} first />
        <Line label="რეგულარული, კიდევ ჩამოიჭრება" amount={money(f.ahead)} onPress={onRecurring} />
        {f.days > 0 && <Line label="ჩვეული ტემპით" note={`კიდევ ${f.days} დღე, დღეში დაახლოებით ${round(f.pace)}`} amount={round(f.pace * f.days)} />}
      </View>
      <Txt size={13} color={t.soft} style={{ marginTop: 14 }}>
        ტემპი ბოლო დღეების საშუალოა, არაუმეტეს 30 დღის, რეგულარული გადახდების გარეშე.{f.odd ? ` დიდი ერთჯერადი ხარჯი, ${f.odd.name} ${money(f.odd.amount)}, მასში არ ითვლება.` : ''}
      </Txt>
    </SidePage>
  );
}

function Line({ label, note, amount, first, onPress }: { label: ReactNode; note?: string; amount: string; first?: boolean; onPress?: () => void }) {
  const t = useTheme();
  const inside = (
    <>
      <View style={{ flex: 1 }}>
        <Txt weight="semibold">{label}</Txt>
        {!!note && <Txt size={13} color={t.soft}>{note}</Txt>}
      </View>
      <Txt size={17} weight="bold">{amount}</Txt>
      {onPress && <Icon name="chevron-right" size={18} color={t.soft} />}
    </>
  );
  const style = [styles.line, !first && { borderTopWidth: 1, borderTopColor: t.line }];
  return onPress ? <Press onPress={onPress} to={0.98} accessibilityRole="button" style={style}>{inside}</Press> : <View accessible style={style}>{inside}</View>;
}

const styles = StyleSheet.create({
  tip: { borderRadius: 24, paddingVertical: 14, paddingHorizontal: 18, marginTop: 18 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 64, paddingVertical: 8 },
});
