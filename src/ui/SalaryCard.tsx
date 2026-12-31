import { StyleSheet, View } from 'react-native';
import { money } from '../money';
import { salaryWords, type Salary } from '../salary';
import { Press } from './motion';
import { Pocket } from './Pocket';
import { Tint } from './Tint';
import { Total } from './Total';
import { Txt } from './Txt';

/** ბარათი დღიურში: რამდენი დარჩა ხელფასიდან და ეყოფა თუ არა შემდეგამდე. მანამდე არ ჩანს, სანამ აპი ხელფასს ვერ იცნობს. */
export function SalaryCard({ salary, today, opening, live, onOpen }: { salary: Salary; today: string; opening: boolean; live: boolean; onOpen: () => void }) {
  const { left, amount, since, mood } = salary;
  const { brief } = salaryWords(salary, today);
  return (
    <Press onPress={onOpen} to={0.98} accessibilityRole="button" accessibilityLabel={`ხელფასიდან დარჩა ${money(left)}. ${brief}`} style={styles.card}>
      <Tint tone={mood === 'short' || mood === 'empty' ? 'short' : 'ok'} radius={28} />
      <View style={{ flex: 1 }}>
        <Txt size={13}>ხელფასიდან დარჩა</Txt>
        <Total amount={left} opening={opening} size={32} />
        <Txt size={13} style={{ marginTop: 2 }}>{brief}</Txt>
      </View>
      <Pocket small width={96} left={left} amount={amount} since={since} mood={mood} live={live} opening={opening} />
    </Press>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, marginBottom: 4, marginHorizontal: 16, paddingVertical: 12, paddingLeft: 18, paddingRight: 14, borderRadius: 28 },
});
