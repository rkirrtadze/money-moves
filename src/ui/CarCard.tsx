import { StyleSheet, View } from 'react-native';
import type { CarMonth } from '../car';
import { monthName } from '../dates';
import { money } from '../money';
import { Press } from './motion';
import { Road } from './Road';
import { Tint } from './Tint';
import { Total } from './Total';
import { Txt } from './Txt';

/** ბარათი დღიურში: რა დაჯდა მანქანა ამ თვეში და რა იყო ბოლო ხარჯი. თუ მანქანაზე არაფერი დახარჯულა, არ ჩანს. */
export function CarCard({ car, opening, live, onOpen }: { car: CarMonth; opening: boolean; live: boolean; onOpen: () => void }) {
  const { month, stops, total } = car;
  const { name, amount } = stops[stops.length - 1].expense;
  const last = `ბოლოს: ${name}, ${money(amount)}`;
  return (
    <Press onPress={onOpen} to={0.98} accessibilityRole="button" accessibilityLabel={`მანქანა, ${monthName(month)}, ${money(total)}. ${last}`} style={styles.card}>
      <Tint face="car" radius={28} />
      <View style={{ flex: 1 }}>
        <Txt size={13}>მანქანა, {monthName(month)}</Txt>
        <Total amount={total} opening={opening} size={32} />
        <Txt size={13} numberOfLines={2} style={{ marginTop: 2 }}>{last}</Txt>
      </View>
      <Road key={month} small width={146} stops={stops} at={stops.length - 1} live={live} opening={opening} />
    </Press>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, marginBottom: 4, marginHorizontal: 16, paddingVertical: 12, paddingLeft: 18, paddingRight: 12, borderRadius: 28 },
});
