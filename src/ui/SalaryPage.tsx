import type { Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import { money } from '../money';
import { salaryWords, type Salary } from '../salary';
import { Rise } from './motion';
import { Pocket } from './Pocket';
import { SidePage, type SidePageRef, type Stage } from './SidePage';
import { useTheme } from './theme';
import { Total } from './Total';
import { Txt } from './Txt';

/** ხელფასი: რამდენი დარჩა, რამდენ დღეში მოვა შემდეგი და ეყოფა თუ არა. ამას ჯიბე ამბობს. */
export function SalaryPage({ ref, salary, today, live, stage, covered, onClose, onLeave }: {
  ref?: Ref<SidePageRef>; salary: Salary; today: string; live: boolean; stage: Stage; covered: boolean; onClose: () => void; onLeave: () => void;
}) {
  const t = useTheme();
  const { left, amount, since, mood, cash } = salary;
  const words = salaryWords(salary, today);
  const worried = mood === 'short' || mood === 'empty';
  // დაბალ ეკრანზე ჯიბე პატარავდება, რომ მისი სიტყვებიც ჩანდეს
  const width = Math.min(300, stage.width - 72, (stage.height - stage.top - stage.bottom - 435) / 1.1);
  return (
    <SidePage ref={ref} title="ხელფასი" face={null} tone={worried ? 'fuel' : null} stage={stage} covered={covered} onClose={onClose} onLeave={onLeave}>
      <View style={styles.center}>
        <View accessible accessibilityLabel={`ხელფასიდან დარჩა ${money(left)}. ${words.days}`} style={styles.center}>
          <Txt color={t.softOnSky}>ხელფასიდან დარჩა</Txt>
          <Total amount={left} opening size={60} />
          <Txt color={t.softOnSky}>{words.days}</Txt>
        </View>
        <View style={{ marginTop: 18 }}>
          <Pocket width={Math.max(150, width)} left={left} amount={amount} since={since} mood={mood} live={live && !covered} opening />
        </View>
        <Rise delay={420} y={16} scale={0.94} spring style={styles.wide}>
          <View style={[styles.tail, { backgroundColor: t.raise }]} />
          <View accessible style={[styles.bubble, { backgroundColor: t.raise, boxShadow: t.shadow }]}>
            <Rise key={words.title} delay={0} y={6} ms={300} style={styles.center}>
              <Txt size={18} weight="bold" style={styles.text}>{words.title}</Txt>
              <Txt size={16} style={styles.text}>{words.note}</Txt>
            </Rise>
          </View>
        </Rise>
        {cash > 0 && <Txt size={13} color={t.soft} style={[styles.text, { marginTop: 12 }]}>ბანკომატში გატანილი {money(cash)} უკვე გამოკლებულია.</Txt>}
      </View>
    </SidePage>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  wide: { alignSelf: 'stretch', marginTop: 14 },
  bubble: { borderRadius: 26, paddingVertical: 16, paddingHorizontal: 14 },
  tail: { position: 'absolute', top: -7, alignSelf: 'center', width: 22, height: 22, borderRadius: 5, transform: [{ rotate: '45deg' }] },
  text: { textAlign: 'center' },
});
