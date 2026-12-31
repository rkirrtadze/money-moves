import { StyleSheet, View } from 'react-native';
import { money } from '../money';
import { salaryWords, type Salary } from '../salary';
import { Press } from './motion';
import { Pocket } from './Pocket';
import { Tile } from './Tile';
import { Tint } from './Tint';
import { Total } from './Total';
import { Txt } from './Txt';

/** ბარათი დღიურში: რამდენი დარჩა ხელფასიდან და ეყოფა თუ არა შემდეგამდე. მანამდე არ ჩანს, სანამ აპი ხელფასს ვერ იცნობს. */
export function SalaryCard({ salary, today, opening, live, half, onOpen }: { salary: Salary; today: string; opening: boolean; live: boolean; /** გვერდით მანქანის ფილა დგას */ half: boolean; onOpen: () => void }) {
  const { left, amount, since, mood } = salary;
  const { brief, short } = salaryWords(salary, today);
  const label = `ხელფასიდან დარჩა ${money(left)}. ${brief}`;
  const tint = <Tint tone={mood === 'short' || mood === 'empty' ? 'short' : 'ok'} radius={28} />;
  const pocket = { small: true, left, amount, since, mood, live, opening };
  if (half) return <Tile title="ხელფასიდან დარჩა" amount={left} note={short} label={label} opening={opening} tint={tint} art={<View style={styles.pocket}><Pocket width={62} {...pocket} /></View>} onPress={onOpen} />;
  return (
    <Press onPress={onOpen} to={0.98} accessibilityRole="button" accessibilityLabel={label} style={styles.card}>
      {tint}
      <View style={{ flex: 1 }}>
        <Txt size={13}>ხელფასიდან დარჩა</Txt>
        <Total amount={left} opening={opening} size={32} />
        <Txt size={13} style={{ marginTop: 2 }}>{brief}</Txt>
      </View>
      <Pocket width={96} {...pocket} />
    </Press>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingLeft: 18, paddingRight: 14, borderRadius: 28 },
  pocket: { position: 'absolute', right: 9, bottom: 5 },
});
