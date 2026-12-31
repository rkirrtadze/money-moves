import { useMemo, useState, type Ref } from 'react';
import { View } from 'react-native';
import { dayTitle, monthName, monthTitle, WEEKDAYS } from '../dates';
import { faceLabel } from '../faces';
import { topicMonths, type Topic } from '../stats';
import { comparison } from '../summary';
import type { Expense } from '../types';
import { Big } from './Big';
import { Row, type RowParts } from './Row';
import { SidePage, type SidePageRef, type Stage } from './SidePage';
import { Bars, Fact, facts, More, round } from './StatsParts';
import { C, CARD, FACE } from './theme';
import { Txt } from './Txt';

/** ამდენი ჩანაწერი ჩანს, სანამ „ყველას“ დააჭერენ */
const FEW = 3;
/** ვიწრო რიგში რიცხვი საკმარისია */
const WEEKDAY = new RegExp(`^(${WEEKDAYS.join('|')}), `);

/** ერთი კატეგორია ან სახელი: ექვსი თვე და არჩეული თვის ჩანაწერები. */
export function TopicPage({ ref, topic, entries, month, today, stage, covered, onOpen, onClose, onLeave }: {
  ref?: Ref<SidePageRef>; topic: Topic; entries: Expense[]; /** რომელი თვიდან გაიხსნა */ month: string; today: string; stage: Stage; covered: boolean;
  onOpen: (e: Expense, parts: RowParts) => void; onClose: () => void; onLeave?: () => void;
}) {
  const months = useMemo(() => topicMonths(entries, topic, month, today), [entries, topic, month, today]);
  const [picked, setPicked] = useState(month);
  const [all, setAll] = useState(false);
  const now = months.find((m) => m.month === picked) ?? months[months.length - 1];
  const { items, total } = now;

  const day = Number(today.slice(8));
  const name = picked.slice(0, 4) === today.slice(0, 4) ? monthName(picked) : monthTitle(picked);
  const period = now.isCurrent ? `${day > 1 ? '1–' : ''}${day} ${name}` : name;
  const change = comparison(now);
  const shown = all || items.length <= FEW + 1 ? items : items.slice(0, FEW);
  return (
    <SidePage ref={ref} title={topic.name ?? faceLabel(topic.face)} face={topic.face} stage={stage} covered={covered} onClose={onClose} onLeave={onLeave}>
      <Big amount={total} />
      <Txt size={14} color={C.soft}>{change ? `${period}, ${change.text}` : period}</Txt>
      <Bars
        items={months.map((m) => ({ key: m.month, label: monthName(m.month).slice(0, 3), full: monthTitle(m.month), total: m.total }))}
        on={picked}
        height={104}
        color={FACE[topic.face]}
        onPick={(m) => { setPicked(m); setAll(false); }}
      />
      {items.length ? (
        <>
          <View style={[facts, { marginTop: 14 }]}>
            <Fact on={C.card} value={String(items.length)} label="ჩანაწერი" />
            <Fact on={C.card} value={round(total / items.length)} label="საშუალო თანხა" />
          </View>
          <View style={{ ...CARD, marginTop: 4, padding: 14, paddingBottom: 8 }}>
          <Txt size={17} weight="bold" accessibilityRole="header" style={{ marginBottom: 4 }}>ჩანაწერები</Txt>
          {shown.map((e) => <Row key={e.id} expense={e} note={dayTitle(e.date, today).replace(WEEKDAY, '')} onOpen={onOpen} />)}
          {shown.length < items.length && <More text={`კიდევ ${items.length - shown.length} ჩანაწერის ჩვენება`} onPress={() => setAll(true)} />}
          </View>
        </>
      ) : <Txt color={C.soft} style={{ marginTop: 26, textAlign: 'center' }}>ამ თვეში ჩანაწერი არ არის.</Txt>}
    </SidePage>
  );
}
