import { useImperativeHandle, useMemo, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { monthName, monthOf, WEEKDAYS } from '../dates';
import { faceLabel, type Face } from '../faces';
import { formatAmount, money } from '../money';
import { monthStats, type Topic } from '../stats';
import type { Summary } from '../summary';
import { skyHeight } from './DiaryHead';
import { FaceCircle, FaceIcon } from './Face';
import { Fade } from './Fade';
import { Icon } from './Icon';
import { MonthLine } from './MonthLine';
import { Grow, Press, Rise } from './motion';
import { Sky } from './Sky';
import { barColor, useTheme } from './theme';
import { Tint } from './Tint';
import { Txt } from './Txt';

const MONDAY_FIRST = [...WEEKDAYS.slice(1), WEEKDAYS[0]];
export type StatsRef = { /** თავში ასვლა */ top: () => void };

const round = (tetri: number) => money(Math.round(tetri / 100) * 100);

export function StatsView({ ref, today, summary, top, bottom, height, width, skyHide, onTopic }: {
  ref: Ref<StatsRef>; today: string; summary: Summary; top: number; bottom: number; height: number; width: number; skyHide: SharedValue<number>;
  /** კატეგორიის ან სახელის გვერდი */
  onTopic: (topic: Topic) => void;
}) {
  const t = useTheme();
  const still = useReducedMotion();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  useImperativeHandle(ref, () => ({ top: () => list.current?.scrollTo({ y: 0, animated: !still }) }), [still]);
  const { month, prevMonth, isCurrent, perDay, out } = summary;
  const s = useMemo(() => monthStats(out.items, month, today), [out.items, month, today]);

  // განყოფილების დიაგრამები მაშინ იზრდება, როცა ეკრანზე ჩნდება
  const [seen, setSeen] = useState(height);
  const reach = useRef(height);
  const show = (y: number) => {
    reach.current = Math.max(reach.current, y + height);
    if (reach.current - seen > 40) setSeen(reach.current);
  };

  const onScroll = useAnimatedScrollHandler((e) => {
    skyHide.set(Math.max(0, Math.min(1, e.contentOffset.y / 60)));
    scheduleOnRN(show, e.contentOffset.y);
  });
  // ზედა ღილაკების უკან შავი ზოლი არ არის: ასქროლილ შიგთავსს იგივე ცა ფარავს
  const veil = useAnimatedStyle(() => ({ opacity: skyHide.get() }));

  if (!out.items.length) {
    return (
      <View style={[styles.empty, { paddingTop: top + 160 }]}>
        <FaceIcon face="other" size={56} />
        <Txt size={17} weight="semibold" style={{ marginTop: 10 }}>სტატისტიკა ჯერ არ არის</Txt>
        <Txt color={t.soft} style={{ textAlign: 'center' }}>დიაგრამები პირველივე ხარჯის ჩაწერისთანავე გამოჩნდება.</Txt>
      </View>
    );
  }

  const max = Math.max(...out.faces.map((f) => Math.max(f.total, f.prev)));
  const compared = out.prev > 0;
  return (
    <View style={{ flex: 1 }}>
      <Animated.ScrollView
        ref={list}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingTop: top + 70, paddingBottom: bottom + 130 }]}
      >
        <Hero key={month} summary={summary} />

        <Section title="თვე მოკლედ" seen={seen}>
          {() => (
            <View style={styles.tiles}>
              <Tile face="telecom" order={0} value={round(perDay)} label="დღეში საშუალოდ" />
              <Tile face="clothes" order={1} value={round(s.biggest!.amount)} label={`ყველაზე დიდი: ${s.biggest!.name}`} />
              <Tile face="market" order={2} value={String(out.items.length)} label="ხარჯის ჩანაწერი" />
              <Tile face="fun" order={3} value={String(s.freeDays)} label="დღე ხარჯის გარეშე" />
            </View>
          )}
        </Section>

        <Section
          title={compared ? 'წინა თვესთან შედარებით' : 'კატეგორიები'}
          note={compared ? `ფერადი ზოლი ${monthName(month)}ა, ნაცრისფერი ${monthName(prevMonth)}${isCurrent ? `, 1–${Number(today.slice(8))} რიცხვი` : ''}.` : undefined}
          seen={seen}
        >
          {(play) => out.faces.map((f, i) => (
            <Press key={f.face} onPress={() => onTopic({ face: f.face })} to={0.98} accessibilityRole="button" accessibilityLabel={`${faceLabel(f.face)}, ${money(f.total)}${compared ? `, წინა თვეში ${money(f.prev)}` : ''}`} style={styles.line}>
              <FaceCircle face={f.face} />
              <View style={{ flex: 1 }}>
                <View style={styles.names}>
                  <Txt weight="semibold" numberOfLines={1} style={{ flex: 1 }}>{faceLabel(f.face)}</Txt>
                  <Txt weight="semibold">{money(f.total)}</Txt>
                </View>
                <Grow axis="x" play={play} delay={i * 50} style={[styles.bar, { width: `${Math.max(3, (f.total / max) * 100)}%`, backgroundColor: barColor(f.face) }]} />
                {f.prev > 0 && <Grow axis="x" play={play} delay={60 + i * 50} style={[styles.prev, { width: `${(f.prev / max) * 100}%`, backgroundColor: t.dash }]} />}
              </View>
              <Icon name="chevron-right" size={18} color={t.soft} />
            </Press>
          ))}
        </Section>

        <Weekdays key={`${month}-days`} values={s.weekdays} seen={seen} />

        <Section title="სად იხარჯება ყველაზე მეტი" seen={seen}>
          {() => s.places.map((p) => (
            <Press key={p.name} onPress={() => onTopic({ face: p.face, name: p.name })} to={0.98} accessibilityRole="button" style={styles.place}>
              <FaceCircle face={p.face} />
              <View style={{ flex: 1 }}>
                <Txt size={13} color={t.soft}>{p.count === 1 ? 'ერთხელ' : `${p.count}-ჯერ, საშუალოდ ${round(p.total / p.count)}`}</Txt>
                <Txt size={17} weight="semibold" numberOfLines={1}>{p.name}</Txt>
              </View>
              <View style={[styles.amount, { backgroundColor: t.fill }]}><Txt size={16} weight="semibold">{money(p.total)}</Txt></View>
              {width >= 375 && <Icon name="chevron-right" size={18} color={t.soft} />}
            </Press>
          ))}
        </Section>
      </Animated.ScrollView>
      <Animated.View style={[styles.veil, { height: top + 62, backgroundColor: t.bg }, veil]}>
        <View style={styles.veilSky}><Sky width={width} height={skyHeight(top, height)} face={null} opening={false} /></View>
        <Fade color={t.bg} from="bottom" solid={0} style={{ bottom: 0, height: '60%' }} />
        <Fade color={t.bg} from="top" solid={0} style={{ top: '100%', height: 16 }} />
      </Animated.View>
    </View>
  );
}

/** დიდი თანხა და ხაზი: თითის გასმისას თანხა არჩეულ დღემდე ითვლის. */
function Hero({ summary }: { summary: Summary }) {
  const t = useTheme();
  const [picked, setDay] = useState<number | null>(null);
  const { month, line, prevLine, out } = summary;
  const day = picked === null ? null : Math.min(picked, line.length);
  const value = day === null ? out.total : line[day - 1];
  const before = day === null ? 0 : prevLine[Math.min(day, prevLine.length) - 1] ?? 0;
  const diff = value - before;
  const label = day === null ? `${monthOf(month)} ხარჯი`
    : `${day > 1 ? '1–' : ''}${day} ${monthName(month)}${before ? `, ${diff > 0 ? '+' : '−'}${money(Math.abs(diff))}` : ''}`;
  const [whole, cents] = formatAmount(value).split('.');
  return (
    <View>
      <Txt color={t.softOnSky}>{label}</Txt>
      <Txt size={40} weight="bold" style={{ letterSpacing: -0.8, lineHeight: 46 }}>
        {whole}<Txt size={22} color={t.softOnSky} style={{ letterSpacing: 0 }}>{cents ? `.${cents}` : ''} ₾</Txt>
      </Txt>
      <MonthLine summary={summary} onDay={setDay} />
    </View>
  );
}

function Weekdays({ values, seen }: { values: number[]; seen: number }) {
  const t = useTheme();
  const max = Math.max(...values);
  const [on, setOn] = useState(values.indexOf(max));
  return (
    <Section title="კვირის დღეები" note={`${MONDAY_FIRST[on]}, საშუალოდ ${round(values[on])}`} seen={seen}>
      {(play) => (
        <View style={styles.week}>
          {values.map((v, i) => (
            <Press
              key={i}
              onPress={() => setOn(i)}
              accessibilityRole="button"
              accessibilityState={{ selected: i === on }}
              accessibilityLabel={`${MONDAY_FIRST[i]}, საშუალოდ ${round(v)}`}
              style={styles.weekday}
            >
              <Grow axis="y" play={play} delay={i * 50} style={[styles.dayBar, { height: Math.max(34, (v / max) * 160), backgroundColor: i === on ? t.accent : t.fill }]}>
                <Txt tight size={13} weight="semibold" numberOfLines={1} color={i === on ? t.onAccent : t.ink}>{Math.round(v / 100)}</Txt>
              </Grow>
              <Txt tight size={13} color={t.soft}>{MONDAY_FIRST[i].slice(0, 3)}</Txt>
            </Press>
          ))}
        </View>
      )}
    </Section>
  );
}

function Section({ title, note, seen, children }: { title: string; note?: string; /** ეკრანის ქვედა კიდე გვერდზე */ seen: number; children: (play: boolean) => ReactNode }) {
  const t = useTheme();
  const [y, setY] = useState(Infinity);
  return (
    <View onLayout={(e) => setY(e.nativeEvent.layout.y)} style={{ marginTop: 30 }}>
      <Txt size={20} weight="bold" accessibilityRole="header">{title}</Txt>
      {!!note && <Txt size={14} color={t.soft} style={{ marginTop: 2 }}>{note}</Txt>}
      <View style={{ marginTop: 10 }}>{children(seen > y + 160)}</View>
    </View>
  );
}

function Tile({ face, order, value, label }: { face: Face; order: number; value: string; label: string }) {
  return (
    <Rise delay={200 + order * 60} scale={0.8} ms={480} spring style={styles.tile}>
      <Tint face={face} radius={26} />
      <View accessible>
        <Txt size={20} weight="bold" numberOfLines={1} adjustsFontSizeToFit>{value}</Txt>
        <Txt size={13} numberOfLines={2} style={{ opacity: 0.76 }}>{label}</Txt>
      </View>
    </Rise>
  );
}

const styles = StyleSheet.create({
  veil: { position: 'absolute', left: 0, right: 0, top: 0, pointerEvents: 'none' },
  veilSky: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  content: { paddingHorizontal: 16 },
  empty: { alignItems: 'center', gap: 4, paddingHorizontal: 32 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexGrow: 1, flexBasis: '45%', borderRadius: 26, paddingVertical: 14, paddingHorizontal: 16 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66 },
  names: { flexDirection: 'row', gap: 8 },
  bar: { height: 10, borderRadius: 5, marginTop: 5 },
  prev: { height: 5, borderRadius: 3, marginTop: 3, opacity: 0.55 },
  week: { flexDirection: 'row', gap: 7, height: 190 },
  weekday: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  dayBar: { alignSelf: 'stretch', borderRadius: 16, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 8 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66 },
  amount: { minHeight: 34, borderRadius: 17, paddingHorizontal: 12, justifyContent: 'center' },
});
