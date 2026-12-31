import { StyleSheet, View } from 'react-native';
import type { CarMonth } from '../car';
import { monthName } from '../dates';
import { money } from '../money';
import { Press } from './motion';
import { Road } from './Road';
import { Tile } from './Tile';
import { Tint } from './Tint';
import { Total } from './Total';
import { Txt } from './Txt';

/** ბარათი დღიურში: რა დაჯდა მანქანა ამ თვეში და რა იყო ბოლო ხარჯი. თუ მანქანაზე არაფერი დახარჯულა, არ ჩანს. */
export function CarCard({ car, opening, live, half, onOpen }: { car: CarMonth; opening: boolean; live: boolean; /** ფილის სიგანე, როცა გვერდით ხელფასი დგას */ half?: number; onOpen: () => void }) {
  const { month, stops, total } = car;
  const { name, amount } = stops[stops.length - 1].expense;
  const last = `ბოლოს: ${name}, ${money(amount)}`;
  const label = `მანქანა, ${monthName(month)}, ${money(total)}. ${last}`;
  const road = { stops, at: stops.length - 1, live, opening };
  if (half) {
    return (
      <Tile
        title="მანქანა"
        amount={total}
        label={label}
        opening={opening}
        tint={<Tint face="car" radius={28} />}
        art={<View style={styles.road}><Road key={month} view="tile" width={half} {...road} /></View>}
        onPress={onOpen}
      />
    );
  }
  return (
    <Press onPress={onOpen} to={0.98} accessibilityRole="button" accessibilityLabel={label} style={styles.card}>
      <Tint face="car" radius={28} />
      <View style={{ flex: 1 }}>
        <Txt size={13}>მანქანა, {monthName(month)}</Txt>
        <Total amount={total} opening={opening} size={32} />
        <Txt size={13} numberOfLines={2} style={{ marginTop: 2 }}>{last}</Txt>
      </View>
      <Road key={month} view="card" width={146} {...road} />
    </Press>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingLeft: 18, paddingRight: 12, borderRadius: 28 },
  road: { position: 'absolute', left: 0, bottom: 0 },
});
