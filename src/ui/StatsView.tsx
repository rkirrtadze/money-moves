import { useEffect, useImperativeHandle, useMemo, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import Animated, { Easing, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { addMonths, monthFrom, monthName, monthTitle, WEEKDAYS } from '../dates';
import { money } from '../money';
import type { Face } from '../faces';
import type { Period } from '../recurring';
import { aboutEnd, FORECAST_FROM, monthStats, type Forecast, type Topic } from '../stats';
import { comparison, type Summary } from '../summary';
import type { Expense } from '../types';
import { Beams } from './Beams';
import { headSize } from './DiaryHead';
import { FaceIcon } from './Face';
import { Fade } from './Fade';
import { Icon } from './Icon';
import { COLUMN, columnLights, pageLights, REST } from './lights';
import { MonthLine } from './MonthLine';
import { Grow, Press, Rise } from './motion';
import { RangeStats } from './RangeStats';
import type { RowParts } from './Row';
import { Arrows, Big, Categories, Fact, facts, Places, round, Section } from './StatsParts';
import { useTheme } from './theme';
import { Tint } from './Tint';
import { Txt } from './Txt';

const MONDAY_FIRST = [...WEEKDAYS.slice(1), WEEKDAYS[0]];
export type StatsRef = { /** თავში ასვლა */ top: () => void };

/** რა გვერდი იხსნება სტატისტიკიდან */
export type StatsPage = { name: 'topic'; topic: Topic; month: string; /** დღიურის სვეტიდან გაიხსნა */ fromDiary?: boolean } | { name: 'forecast' } | { name: 'salary' } | { name: 'car' } | { name: 'changes' };

export function StatsView({ ref, active, span, entries, today, summary, forecast, top, bottom, height, width, onPage, onMonth, onMonths, onOpen }: {
  ref: Ref<StatsRef>; /** ეს ჩანართია გახსნილი */ active: boolean; span: Period; entries: Expense[]; today: string; summary: Summary; forecast: Forecast | 'early';
  top: number; bottom: number; height: number; width: number;
  onPage: (page: StatsPage) => void; /** თვეზე გადასვლა: ისრით ან წლის სვეტიდან */ onMonth: (month: string) => void; /** თვის არჩევის ფანჯარა */ onMonths: () => void;
  onOpen: (e: Expense, parts: RowParts) => void;
}) {
  const t = useTheme();
  const still = useReducedMotion();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  useImperativeHandle(ref, () => ({ top: () => list.current?.scrollTo({ y: 0, animated: !still }) }), [still]);
  // წინა პერიოდი კიდევ ერთი წამით რჩება, რომ ახალში გადავიდეს და არ მოწყდეს
  const [shown, setShown] = useState(span);
  const [leaving, setLeaving] = useState<Period | null>(null);
  const [first, setFirst] = useState(true);
  if (shown !== span) { setShown(span); setLeaving(shown); setFirst(false); }
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(null), still ? 0 : SWAP_MS);
    return () => clearTimeout(timer);
  }, [leaving, span, still]);
  const { month } = summary;
  useEffect(() => list.current?.scrollTo({ y: 0, animated: false }), [span, month]);

  // განყოფილების დიაგრამები მაშინ იზრდება, როცა ეკრანზე ჩნდება
  const [seen, setSeen] = useState(height);
  const reach = useRef(height);
  const show = (y: number) => {
    reach.current = Math.max(reach.current, y + height);
    if (reach.current - seen > 40) setSeen(reach.current);
  };

  const scroll = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scroll.set(e.contentOffset.y);
    scheduleOnRN(show, e.contentOffset.y);
  });
  // ასქროლილ შიგთავსს ზედა ღილაკების უკან ფონის ფერი ფარავს
  const veil = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, scroll.get() / GLOW_FADE)) }));
  // ფერები იმავე ადგილებზე დგას, სადაც დღიურის სვეტები: ჩანართის შეცვლისას ნათება ადგილზე რჩება
  const size = headSize(top, height, true);
  const faces = summary.out.faces.filter((f) => f.total > 0);
  const glow = (
    <Beams
      lights={faces.length ? columnLights(faces, size.columns) : pageLights(REST, width)}
      base={size.full - COLUMN.bottom}
      width={width}
      active={active}
      soft={0.5}
      scroll={scroll}
      range={GLOW_FADE}
    />
  );

  if (!entries.length) {
    return (
      <View style={[styles.empty, { paddingTop: top + 160 }]}>
        <FaceIcon face="other" size={56} />
        <Txt size={17} weight="semibold" style={{ marginTop: 10 }}>სტატისტიკა ჯერ არ არის</Txt>
        <Txt color={t.soft} style={{ textAlign: 'center' }}>დიაგრამები პირველივე ხარჯის ჩაწერისთანავე გამოჩნდება.</Txt>
      </View>
    );
  }
  const topic = (x: Topic, month: string) => onPage({ name: 'topic', topic: x, month });
  return (
    <View style={{ flex: 1 }}>
      {glow}
      <Animated.ScrollView
        ref={list}
        onScroll={onScroll}
        scrollsToTop={active}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: top + HEAD, paddingBottom: bottom + 130 }}
      >
        {(leaving ? [span, leaving] : [span]).map((s) => (
          <SpanPart key={s} on={s === span} still={first} top={top + HEAD}>
            {s === 'month'
              ? <MonthStats entries={entries} today={today} summary={summary} forecast={forecast} width={width} seen={seen} onPage={onPage} onMonth={onMonth} onMonths={onMonths} />
              : <RangeStats kind={s} entries={entries} today={today} width={width} seen={seen} onTopic={topic} onMonth={onMonth} onOpen={onOpen} />}
          </SpanPart>
        ))}
      </Animated.ScrollView>
      <Animated.View style={[styles.veil, { height: top + 62, backgroundColor: t.bg }, veil]}>
        <Fade color={t.bg} from="top" solid={0} style={{ top: '100%', height: 16 }} />
      </Animated.View>
    </View>
  );
}

/** ზედა ღილაკების ადგილი */
const HEAD = 66;
const SWAP_MS = 300;
/** რამდენ წერტილ სქროლზე ქრება ნათება */
const GLOW_FADE = 90;
/** ერთი პერიოდის გვერდი: ახალი რბილად ჩნდება, ძველი კი მის ქვეშ იმავე ადგილზე ქრება */
function SpanPart({ on, still, top, children }: { on: boolean; /** პირველად გახსნილი მოძრაობის გარეშე დგას */ still: boolean; top: number; children: ReactNode }) {
  const p = useSharedValue(still ? 1 : 0);
  useEffect(() => { p.set(withTiming(on ? 1 : 0, { duration: SWAP_MS, easing: Easing.out(Easing.quad) })); }, [p, on]);
  const fading = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ translateY: 10 * (1 - p.get()) }] }));
  return <Animated.View aria-hidden={!on} style={[!on && [styles.leaving, { top }], fading]}>{children}</Animated.View>;
}

function MonthStats({ entries, today, summary, forecast, width, seen, onPage, onMonth, onMonths }: {
  entries: Expense[]; today: string; summary: Summary; forecast: Forecast | 'early'; width: number; seen: number;
  onPage: (page: StatsPage) => void; onMonth: (month: string) => void; onMonths: () => void;
}) {
  const t = useTheme();
  const { month, prevMonth, isCurrent, perDay, out } = summary;
  const s = useMemo(() => monthStats(out.items, month, today), [out.items, month, today]);
  const topic = (x: Topic) => onPage({ name: 'topic', topic: x, month });
  const diff = out.total - out.prev;
  const ahead = forecast === 'early' ? null : forecast;
  const older = entries.some((e) => e.date < month);
  return (
    <>
      <Arrows
        title={month.slice(0, 4) === today.slice(0, 4) ? monthName(month) : monthTitle(month)}
        onTitle={onMonths}
        onBack={older ? () => onMonth(prevMonth) : undefined}
        onNext={isCurrent ? undefined : () => onMonth(addMonths(month, 1))}
      />
      <Hero key={month} summary={summary} end={isCurrent && ahead ? aboutEnd(ahead) : undefined} />
      {out.items.length > 0 && (isCurrent || out.prev > 0) && (
        <View style={[facts, { marginTop: 18 }]}>
          {isCurrent && (ahead
            ? <Door face="telecom" order={0} label="თვის ბოლოს" value={`≈ ${money(aboutEnd(ahead))}`} onPress={() => onPage({ name: 'forecast' })} />
            : <Door face="telecom" order={0} label="თვის ბოლოს" value={Number(today.slice(8)) < FORECAST_FROM ? `${FORECAST_FROM} ${monthFrom(month)}` : 'ჯერ ცოტა ჩანაწერია'} />)}
          {out.prev > 0 && (
            <Door
              face="clothes"
              order={1}
              label={isCurrent && diff < 0 ? 'წინა თვის ჯამამდე' : 'წინა თვესთან'}
              value={`${diff > 0 ? '+' : diff < 0 && !isCurrent ? '−' : ''}${round(Math.abs(diff))}`}
              onPress={() => onPage({ name: 'changes' })}
            />
          )}
        </View>
      )}
      {out.items.length ? (
        <>
          <Categories
            faces={out.faces}
            before={out.prev ? 'წინა თვეში' : undefined}
            note={`ნაცრისფერი ზოლი ${monthName(prevMonth)}ა.`}
            seen={seen}
            onTopic={topic}
          />
          <Places places={s.places} width={width} seen={seen} onTopic={topic} />
          <Weekdays key={`${month}-days`} values={s.weekdays} seen={seen} />
          <Section title="თვე მოკლედ" seen={seen}>
            {() => (
              <View style={facts}>
                <Fact value={round(perDay)} label="დღეში საშუალოდ" />
                <Fact value={round(s.biggest!.amount)} label={`ყველაზე დიდი: ${s.biggest!.name}`} />
                <Fact value={String(out.items.length)} label="ხარჯის ჩანაწერი" />
                <Fact value={String(s.freeDays)} label="დღე ხარჯის გარეშე" />
              </View>
            )}
          </Section>
        </>
      ) : <Txt color={t.soft} style={{ marginTop: 26, textAlign: 'center' }}>ამ თვეში ხარჯი არ არის.</Txt>}
    </>
  );
}

/** დიდი თანხა და ხაზი: თითის გასმისას თანხა არჩეულ დღემდე ითვლის. */
function Hero({ summary, end }: { summary: Summary; end?: number }) {
  const t = useTheme();
  const [picked, setDay] = useState<number | null>(null);
  const { month, line, out } = summary;
  const day = picked === null ? null : Math.min(picked, line.length);
  const note = day === null ? comparison({ ...summary, ...out })?.text ?? 'სულ დაიხარჯა' : `${day > 1 ? '1–' : ''}${day} ${monthName(month)}`;
  return (
    <>
      <View style={{ alignItems: 'center' }}>
        <Big amount={day === null ? out.total : line[day - 1]} />
        <Txt size={14} color={t.softOnGlow}>{note}</Txt>
      </View>
      {out.items.length > 0 && <MonthLine summary={summary} end={end} onDay={setDay} />}
    </>
  );
}

/** ფერადი ფილა, რომელიც თავის გვერდს ხსნის */
function Door({ face, order, label, value, onPress }: { face: Face; order: number; label: string; value: string; /** undefined — გვერდი ჯერ არ არის */ onPress?: () => void }) {
  return (
    <Rise delay={200 + order * 60} scale={0.8} ms={480} spring style={styles.door}>
      <Press onPress={onPress} disabled={!onPress} accessibilityRole="button" accessibilityLabel={`${label}, ${value}`} style={styles.doorIn}>
        <Tint face={face} radius={24} />
        <View style={styles.doorHead}>
          <Txt size={13} numberOfLines={2} style={{ flex: 1, opacity: 0.8 }}>{label}</Txt>
          {onPress && <Icon name="chevron-right" size={16} />}
        </View>
        {onPress
          ? <Txt size={20} weight="bold" numberOfLines={1} adjustsFontSizeToFit>{value}</Txt>
          : <Txt size={15} weight="bold" numberOfLines={2}>{value}</Txt>}
      </Press>
    </Rise>
  );
}

function Weekdays({ values, seen }: { values: number[]; seen: number }) {
  const t = useTheme();
  const max = Math.max(1, ...values);
  const [on, setOn] = useState(values.indexOf(Math.max(...values)));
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

const styles = StyleSheet.create({
  leaving: { position: 'absolute', left: 16, right: 16, pointerEvents: 'none' },
  veil: { position: 'absolute', left: 0, right: 0, top: 0, pointerEvents: 'none' },
  empty: { alignItems: 'center', gap: 4, paddingHorizontal: 32 },
  door: { flexGrow: 1, flexBasis: '45%' },
  doorIn: { flexGrow: 1, borderRadius: 24, paddingVertical: 12, paddingHorizontal: 16, minHeight: 74, justifyContent: 'center' },
  doorHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  week: { flexDirection: 'row', gap: 7, height: 190 },
  weekday: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  dayBar: { alignSelf: 'stretch', borderRadius: 16, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 8 },
});
