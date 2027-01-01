import { useRef, type ReactNode, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CarMonth } from '../car';
import { monthName } from '../dates';
import { money } from '../money';
import { salaryWords, type Salary } from '../salary';
import { FlatCar } from './FlatCar';
import { Bounce, Press, type ViewRef } from './motion';
import { Pocket } from './Pocket';
import { C, EDGE, KIND, themed } from './theme';
import { Txt } from './Txt';
import { rectOf, type Rect } from './where';

/** ორი ბარათი ერთ რიგში; ერთი თუ არის, მთელ სიგანეს იკავებს */
export const Tiles = ({ children }: { children: ReactNode }) => <View style={styles.row}>{children}</View>;

function Tile({ title, value, note, label, art, onOpen }: {
  title: string; value: string; note: string; /** ეკრანის წამკითხველისთვის */ label: string; art: ReactNode; onOpen: () => void;
}) {
  return (
    <Press onPress={onOpen} to={0.97} accessibilityRole="button" accessibilityLabel={label} style={styles.tile}>
      {art}
      <Txt tight size={13} color={C.soft} numberOfLines={1}>{title}</Txt>
      <Txt tight size={25} weight="bold" color={C.ink} numberOfLines={1} adjustsFontSizeToFit style={{ lineHeight: 30 }}>{value}</Txt>
      <Txt tight size={13} color={C.soft} numberOfLines={1} style={styles.note}>{note}</Txt>
    </Press>
  );
}

type Props = { /** გვერდით მეორე ბარათი დგას */ half: boolean; /** ნახატი ახლა თავის გვერდზეა */ away: boolean; left: number; onOpen: (from: Rect | null) => void };

/** რამდენ დღეშია ხელფასი და ეყოფა თუ არა. მანამდე არ ჩანს, სანამ აპი ხელფასს ვერ იცნობს. */
export function SalaryTile({ salary, today, half, away, left, onOpen }: { salary: Salary; today: string } & Props) {
  const art = useRef<ViewRef>(null);
  const words = salaryWords(salary, today);
  return (
    <Tile
      title={words.title} value={words.value} note={words.note}
      label={`ხელფასიდან დარჩა ${money(salary.left)}. ${words.brief}`}
      art={<Art ref={art} away={away} style={half ? styles.pocket : styles.bigPocket}><Pocket small width={half ? 92 : 112} left={salary.left} amount={salary.amount} /></Art>}
      onOpen={() => onOpen(rectOf(art.current, left))}
    />
  );
}

/** რა დაჯდა მანქანა ამ თვეში და რა იყო ბოლო ხარჯი. თუ მანქანაზე არაფერი დახარჯულა, არ ჩანს. */
export function CarTile({ car, half, away, left, onOpen }: { car: CarMonth } & Props) {
  const art = useRef<ViewRef>(null);
  const { month, stops, total } = car;
  const { name, amount } = stops[stops.length - 1].expense;
  return (
    <Tile
      title="მანქანა" value={money(total)} note={`${name}, ${money(amount)}`}
      label={`მანქანა, ${monthName(month)}, ${money(total)}. ბოლოს: ${name}, ${money(amount)}`}
      art={(
        <>
          <View style={styles.road} aria-hidden>
            {stops.slice(-3).map((s) => <View key={s.expense.id} style={{ flex: 1, backgroundColor: KIND[s.kind] }} />)}
            <View style={{ flex: stops.length > 2 ? 1 : 2, backgroundColor: C.road }} />
            <View style={styles.dashes}>{Array.from({ length: half ? 8 : 15 }, (_, i) => <View key={i} style={styles.dash} />)}</View>
          </View>
          <Art ref={art} away={away} style={styles.car}><Bounce beat={stops.length} by={1.12}><FlatCar width={98} under={C.card} /></Bounce></Art>
        </>
      )}
      onOpen={() => onOpen(rectOf(art.current, left))}
    />
  );
}

/** სანამ გვერდი ღიაა, ნახატი ბარათზე აღარ ჩანს: ის იქ გადავიდა */
const Art = ({ ref, away, style, children }: { ref: Ref<ViewRef>; away: boolean; style: object; children: ReactNode }) => (
  <View ref={ref} collapsable={false} style={[style, { opacity: away ? 0 : 1 }]} aria-hidden>{children}</View>
);

const styles = themed(() => ({
  row: { flexDirection: 'row', gap: 4 },
  tile: { flex: 1, height: 150, padding: 14, borderRadius: 18, backgroundColor: C.card, overflow: 'hidden', ...EDGE },
  note: { marginTop: 4 },
  pocket: { position: 'absolute', right: 6, top: 84 },
  bigPocket: { position: 'absolute', right: 16, top: 46 },
  car: { position: 'absolute', right: 10, bottom: 17 },
  road: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 20, flexDirection: 'row', gap: 3 },
  dashes: { ...StyleSheet.absoluteFill, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 8 },
  dash: { width: 14, height: 3, backgroundColor: C.bg },
}));
