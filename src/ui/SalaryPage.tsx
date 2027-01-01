import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import * as db from '../db';
import { money } from '../money';
import { daysBetween, shortDate as short } from '../recurring';
import { salaryWords, type Salary } from '../salary';
import { Chip } from './Glyph';
import { FlagLine } from './Line';
import { OUT, Rise } from './motion';
import { Pocket } from './Pocket';
import { Label } from './Smile';
import { Hero, Part, Space, type Stage } from './Space';
import { C, EDGE, themed } from './theme';
import { Total } from './Total';
import { Txt } from './Txt';
import type { Rect } from './where';

/** რამდენ ხანს ჩანს ძველი თანხა, სანამ ფული ჯიბიდან გავა */
const REPLAY_MS = 950;
const TONE = { ok: C.green, warn: C.yellow, none: C.red };

/** ხელფასი: რამდენი დარჩა, რამდენ დღეში მოვა შემდეგი და ეყოფა თუ არა. ბოლო ნახვის მერე დახარჯული ჯიბიდან თვალწინ გადის. */
export function SalaryPage({ salary, today, from, stage, onClose }: { salary: Salary; today: string; from: Rect | null; stage: Stage; onClose: () => void }) {
  const { left, amount, since, next, until, perDay, mood, cash } = salary;
  const [shown, setShown] = useState(() => {
    const seen = db.loadPocket();
    return seen?.since === since && seen.left > left ? seen.left : left;
  });
  const [fresh, setFresh] = useState(true);
  useEffect(() => {
    db.savePocket({ since, left });
    const timer = setTimeout(() => { setShown(left); setFresh(false); }, fresh ? REPLAY_MS : 0);
    return () => clearTimeout(timer);
  }, [since, left]); // eslint-disable-line react-hooks/exhaustive-deps -- მხოლოდ თანხის შეცვლისას

  const words = salaryWords(salary, today);
  const whole = Math.max(1, daysBetween(since, next));
  const part = (date: string) => Math.max(0, Math.min(1, daysBetween(since, date) / whole));
  // დაბალ ეკრანზე ჯიბე პატარავდება, რომ პასუხიც ჩანდეს
  const width = Math.max(150, Math.min(288, stage.width - 90, (stage.height - stage.top - stage.bottom - 400) / 1.05));
  return (
    <Space title="ხელფასი" from={from} stage={stage} onClose={onClose}>
      <Part order={0}>
        <View accessible accessibilityLabel={`ხელფასიდან დარჩა ${money(left)}. ${words.line}`} style={styles.center}>
          <Txt weight="semibold" color={C.soft}>ხელფასიდან დარჩა</Txt>
          <Total amount={shown} opening size={58} width={stage.width - 40} />
        </View>
      </Part>
      <Hero style={{ marginTop: 40, width, alignSelf: 'center' }}><Pocket left={shown} amount={amount} perDay={perDay} width={width} opening /></Hero>
      <Part order={1} style={{ marginTop: 26 }}>
        <View accessible style={styles.answer}>
          <Rise key={words.tone} delay={0} scale={0.5} turn={-30} spring><Chip mark={words.tone} color={TONE[words.tone]} /></Rise>
          <View style={{ flex: 1 }}>
            <Txt size={13} color={C.soft}>{words.line}</Txt>
            <Txt size={18} weight="bold">{words.status}</Txt>
          </View>
        </View>
      </Part>
      <Part order={2} style={{ marginTop: 22 }}>
        <View style={styles.ends} aria-hidden>
          <Label>{short(since)}</Label>
          <Label on={mood === 'ok' ? C.green : undefined}>{short(next)}</Label>
          {words.tone === 'warn' && mood === 'short' && part(until) > 0.18 && part(until) < 0.82 && (
            <View style={[styles.until, { left: `${part(until) * 100}%` }]}><Rise delay={700} scale={0.6} spring><Label on={C.yellow}>{short(until)}</Label></Rise></View>
          )}
        </View>
        <FlagLine at={part(today)} width={stage.width - 32}>
          <View style={styles.track}>
            <Hatch width={stage.width - 32} />
            <Fill to={mood === 'empty' ? 0 : part(until)} width={stage.width - 32} color={C.green} />
            <Fill to={part(today)} width={stage.width - 32} color={C.purple} />
          </View>
        </FlagLine>
      </Part>
      {cash > 0 && <Part order={3}><Txt size={13} color={C.soft} style={styles.cash}>ბანკომატიდან გამოტანილი {money(cash)} უკვე გამოვაკელი.</Txt></Part>}
    </Space>
  );
}

function Fill({ to, width, color }: { to: number; width: number; color: string }) {
  const p = useSharedValue(0);
  useEffect(() => { p.set(withDelay(250, withTiming(to, { duration: 900, easing: OUT }))); }, [p, to]);
  const filling = useAnimatedStyle(() => ({ width: p.get() * width }));
  return <Animated.View style={[styles.fill, { backgroundColor: color }, filling]} />;
}

/** დაშტრიხული: ამ დღეებს ფული არ ეყოფა */
function Hatch({ width }: { width: number }) {
  const lines = Array.from({ length: Math.ceil(width / 17) + 2 }, (_, i) => `M${i * 17 - 22} 24L${i * 17 + 2} -2`).join('');
  return <Svg width={width} height={22} style={StyleSheet.absoluteFill}><Path d={lines} stroke={C.inner} strokeWidth={8} /></Svg>;
}

const styles = themed(() => ({
  center: { alignItems: 'center' },
  answer: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 64, paddingVertical: 10, paddingLeft: 10, paddingRight: 14, borderRadius: 18, backgroundColor: C.card, ...EDGE },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  until: { position: 'absolute', top: 0, width: 80, marginLeft: -40, alignItems: 'center' },
  track: { flex: 1, borderRadius: 11, overflow: 'hidden', backgroundColor: C.track, ...EDGE },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderTopRightRadius: 2, borderBottomRightRadius: 2 },
  cash: { textAlign: 'center', marginTop: 18 },
}));
