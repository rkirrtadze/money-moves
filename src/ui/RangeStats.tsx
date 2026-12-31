import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { monthName } from '../dates';
import { rangeStats, topPlaces, type Topic } from '../stats';
import { compare, side } from '../summary';
import type { Expense } from '../types';
import { Big } from './Big';
import { Row, type RowParts } from './Row';
import { Arrows, Bars, Categories, More, Places } from './StatsParts';
import { C, CARD } from './theme';
import { Txt } from './Txt';

/** სტატისტიკა კვირით ან წლით. სვეტი დღეა ან თვე: დაჭერით გვერდი მხოლოდ მას აჩვენებს, დღეზე კი პირდაპირ ჩანაწერებს. */
export function RangeStats({ kind, entries, today, width, seen, onTopic, onMonth, onOpen }: {
  kind: 'week' | 'year'; entries: Expense[]; today: string; width: number; seen: number;
  /** კატეგორიის გვერდი თვეს აჩვენებს: რომელს */ onTopic: (topic: Topic, month: string) => void;
  onMonth: (month: string) => void; onOpen: (e: Expense, parts: RowParts) => void;
}) {
  const [back, setBack] = useState(0);
  const [on, setOn] = useState<string | null>(null);
  const s = useMemo(() => rangeStats(entries, kind, back, today), [entries, kind, back, today]);
  const bar = s.bars.find((b) => b.key === on);
  const items = bar ? bar.items : s.items;
  const faces = bar ? side(items, []).faces : s.faces;
  const places = topPlaces(items);
  const move = (n: number) => { setBack(back + n); setOn(null); };
  const week = kind === 'week';
  const change = compare(s, week ? 'წინა კვირაში' : 'წინა წელს', week ? 'წინა კვირაზე' : 'წინა წელზე');
  const last = s.bars[s.bars.length - 1].key.slice(0, 7);
  const month = bar ? bar.key.slice(0, 7) : last > today.slice(0, 7) ? today.slice(0, 7) : last;
  const topic = (x: Topic) => onTopic(x, month);
  return (
    <>
      <Arrows title={s.title} onBack={s.older ? () => move(1) : undefined} onNext={back ? () => move(-1) : undefined} />
      <View style={{ alignItems: 'center' }}>
        <Big amount={bar ? bar.total : s.total} />
        <Txt size={14} color={C.soft}>{bar ? bar.full : change?.text ?? (week ? 'სულ კვირაში' : 'სულ წელს')}</Txt>
      </View>
      <Bars key={s.title} items={s.bars} on={on} height={130} onPick={(key) => setOn(on === key ? null : key)} />
      {bar && !week && items.length > 0 && <More text={`გახსენი ${monthName(bar.key)}`} onPress={() => onMonth(bar.key)} />}
      {bar && week && items.length > 0 && (
        <View style={{ ...CARD, marginTop: 14, paddingHorizontal: 14, paddingVertical: 4 }}>
          {items.map((e) => <Row key={e.id} expense={e} onOpen={onOpen} />)}
        </View>
      )}
      {bar && week && items.length ? null : items.length ? (
        <View style={{ marginTop: 10 }}>
          <Categories
            faces={faces}
            before={!bar && s.prev ? (week ? 'წინა კვირაში' : 'წინა წელს') : undefined}
            note={week ? 'ნაცრისფერი ზოლი წინა კვირაა.' : 'ნაცრისფერი ზოლი წინა წელია.'}
            seen={seen}
            onTopic={topic}
          />
          <Places places={places} width={width} seen={seen} onTopic={topic} />
        </View>
      ) : <Txt color={C.soft} style={{ marginTop: 26, textAlign: 'center' }}>არაფერი დაგიხარჯავს.</Txt>}
    </>
  );
}
