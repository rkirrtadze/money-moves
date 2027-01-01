import { useEffect, useImperativeHandle, useMemo, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { View, type ScrollView } from 'react-native';
import Animated, { Easing, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { addMonths, monthFrom, monthName, monthTitle, WEEKDAYS } from '../dates';
import { money } from '../money';
import type { Period } from '../recurring';
import type { Salary } from '../salary';
import { aboutEnd, FORECAST_FROM, monthStats, type Forecast, type Topic } from '../stats';
import { comparison, type Summary } from '../summary';
import type { Expense } from '../types';
import { Big } from './Big';
import { Fade } from './Fade';
import { Chip, Glyph, type Drawn } from './Glyph';
import { MonthLine } from './MonthLine';
import { Grow, Press, Rise, type ViewRef } from './motion';
import { RangeStats } from './RangeStats';
import type { RowParts } from './Row';
import { Arrows, Categories, Fact, facts, Places, round, Section } from './StatsParts';
import { C, EDGE, themed } from './theme';
import { Txt } from './Txt';

const MONDAY_FIRST = [...WEEKDAYS.slice(1), WEEKDAYS[0]];
export type StatsRef = { /** თავში ასვლა */ top: () => void };

/** რა გვერდი იხსნება სტატისტიკიდან */
export type StatsPage = { name: 'topic'; topic: Topic; month: string; /** მთავარი გვერდიდან გაიხსნა */ fromDiary?: boolean } | { name: 'forecast' } | { name: 'changes' };

export function StatsView({ ref, active, span, entries, today, summary, forecast, salary, top, bottom, height, width, onPage, onSalary, onMonth, onMonths, onOpen }: {
  ref: Ref<StatsRef>; /** ეს ჩანართია გახსნილი */ active: boolean; span: Period; entries: Expense[]; today: string; summary: Summary; forecast: Forecast | 'early'; salary: Salary | null;
  top: number; bottom: number; height: number; width: number;
  onPage: (page: StatsPage) => void; /** ხელფასის გვერდი: ჯიბე ამ ნახატიდან მოფრინავს */ onSalary: (icon: ViewRef | null) => void; /** თვეზე გადასვლა: ისრით ან წლის სვეტიდან */ onMonth: (month: string) => void; /** თვის არჩევის ფანჯარა */ onMonths: () => void;
  onOpen: (e: Expense, parts: RowParts) => void;
}) {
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
  const veil = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, scroll.get() / VEIL)) }));

  if (!entries.length) {
    return (
      <View style={[styles.empty, { paddingTop: top + 160 }]}>
        <Chip face="other" size={64} />
        <Txt size={17} weight="semibold" style={{ marginTop: 10 }}>ჯერ საჩვენებელი არაფერია</Txt>
        <Txt color={C.soft} style={{ textAlign: 'center' }}>ჩაწერე პირველი ხარჯი და აქ დაინახავ, სად მიდის ფული.</Txt>
      </View>
    );
  }
  const topic = (x: Topic, month: string) => onPage({ name: 'topic', topic: x, month });
  return (
    <View style={{ flex: 1 }}>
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
              ? <MonthStats entries={entries} today={today} summary={summary} forecast={forecast} salary={salary} width={width} seen={seen} onPage={onPage} onSalary={onSalary} onMonth={onMonth} onMonths={onMonths} />
              : <RangeStats kind={s} entries={entries} today={today} width={width} seen={seen} onTopic={topic} onMonth={onMonth} onOpen={onOpen} />}
          </SpanPart>
        ))}
      </Animated.ScrollView>
      <Animated.View style={[styles.veil, { height: top + 62 }, veil]}>
        <Fade color={C.bg} from="top" solid={0} style={{ top: '100%', height: 16 }} />
      </Animated.View>
    </View>
  );
}

/** ზედა ღილაკების ადგილი */
const HEAD = 66;
const SWAP_MS = 300;
/** რამდენ წერტილ სქროლზე ჩნდება ფონი ზედა ღილაკების უკან */
const VEIL = 40;
/** ერთი პერიოდის გვერდი: ახალი რბილად ჩნდება, ძველი კი მის ქვეშ იმავე ადგილზე ქრება */
function SpanPart({ on, still, top, children }: { on: boolean; /** პირველად გახსნილი მოძრაობის გარეშე დგას */ still: boolean; top: number; children: ReactNode }) {
  const p = useSharedValue(still ? 1 : 0);
  useEffect(() => { p.set(withTiming(on ? 1 : 0, { duration: SWAP_MS, easing: Easing.out(Easing.quad) })); }, [p, on]);
  const fading = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ translateY: 10 * (1 - p.get()) }] }));
  return <Animated.View aria-hidden={!on} style={[!on && [styles.leaving, { top }], fading]}>{children}</Animated.View>;
}

function MonthStats({ entries, today, summary, forecast, salary, width, seen, onPage, onSalary, onMonth, onMonths }: {
  entries: Expense[]; today: string; summary: Summary; forecast: Forecast | 'early'; salary: Salary | null; width: number; seen: number;
  onPage: (page: StatsPage) => void; onSalary: (icon: ViewRef | null) => void; onMonth: (month: string) => void; onMonths: () => void;
}) {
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
      {(out.items.length ? isCurrent || out.prev > 0 : isCurrent && salary) && (
        <View style={[facts, { marginTop: 16 }]}>
          {isCurrent && out.items.length > 0 && (ahead
            ? <Door art={{ mark: 'ok' }} color={C.cyan} order={0} label="თვის ბოლოს" value={`≈ ${money(aboutEnd(ahead))}`} onPress={() => onPage({ name: 'forecast' })} />
            : <Door art={{ mark: 'ok' }} color={C.cyan} order={0} label="თვის ბოლოს" value={Number(today.slice(8)) < FORECAST_FROM ? `გამოჩნდება ${FORECAST_FROM} ${monthFrom(month)}` : 'ჯერ ცოტა ჩანაწერია'} />)}
          {isCurrent && salary && <Door art={{ face: 'salary' }} color={C.green} order={1} label={salary.days > 0 ? 'ხელფასამდე დარჩა' : 'ხელფასიდან დარჩა'} value={money(salary.left)} onPress={onSalary} />}
          {/* ვიდრე თვე გრძელდება, შედარება ნაადრევია */}
          {!isCurrent && <Door art={{ mark: 'repeat' }} color={C.pink} order={0} label={diff > 0 ? 'წინა თვეზე მეტი' : diff < 0 ? 'წინა თვეზე ნაკლები' : 'წინა თვესთან სხვაობა'} value={round(Math.abs(diff))} onPress={() => onPage({ name: 'changes' })} />}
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
                {s.biggest && <Fact value={round(s.biggest.amount)} label={`ყველაზე დიდი: ${s.biggest.name}`} />}
                <Fact value={String(out.items.length)} label="ჩაწერილი ხარჯი" />
                <Fact value={String(s.freeDays)} label="დღე ხარჯის გარეშე" />
              </View>
            )}
          </Section>
        </>
      ) : <Txt color={C.soft} style={{ marginTop: 26, textAlign: 'center' }}>ამ თვეში არაფერი დაგიხარჯავს.</Txt>}
    </>
  );
}

/** დიდი თანხა და ხაზი: თითის გასმისას თანხა არჩეულ დღემდე ითვლის. */
function Hero({ summary, end }: { summary: Summary; end?: number }) {
  const [picked, setDay] = useState<number | null>(null);
  const { month, line, out } = summary;
  const day = picked === null ? null : Math.min(picked, line.length);
  const note = day === null ? comparison({ ...summary, ...out })?.text ?? 'სულ დახარჯე' : `${day > 1 ? '1–' : ''}${day} ${monthName(month)}`;
  return (
    <>
      <View style={{ alignItems: 'center' }}>
        <Big amount={day === null ? out.total : line[day - 1]} />
        <Txt size={14} color={C.soft}>{note}</Txt>
      </View>
      {out.items.length > 0 && <MonthLine summary={summary} end={end} onDay={setDay} />}
    </>
  );
}

/** ფერადი ფილა, რომელიც თავის გვერდს ხსნის */
function Door({ art, color, order, label, value, onPress }: { art: Drawn; color: string; order: number; label: string; value: string; /** undefined — გვერდი ჯერ არ არის */ onPress?: (icon: ViewRef | null) => void }) {
  const icon = useRef<ViewRef>(null);
  return (
    <Rise delay={200 + order * 60} scale={0.8} ms={480} spring style={styles.door}>
      <Press onPress={onPress && (() => onPress(icon.current))} disabled={!onPress} accessibilityRole="button" accessibilityLabel={`${label}, ${value}`} style={[styles.doorIn, { backgroundColor: onPress ? color : C.card, ...EDGE }]}>
        <View style={styles.doorHead}>
          <Txt size={13} weight="medium" color={onPress ? C.black : C.soft} numberOfLines={2} style={{ flex: 1 }}>{label}</Txt>
          {onPress && <View ref={icon} collapsable={false}><Glyph {...art} size={20} /></View>}
        </View>
        {onPress
          ? <Txt size={20} weight="bold" color={C.black} numberOfLines={1} adjustsFontSizeToFit>{value}</Txt>
          : <Txt size={15} weight="bold" numberOfLines={2}>{value}</Txt>}
      </Press>
    </Rise>
  );
}

function Weekdays({ values, seen }: { values: number[]; seen: number }) {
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
              <Grow axis="y" play={play} delay={i * 50} style={[styles.dayBar, { height: Math.max(34, (v / max) * 150), backgroundColor: i === on ? C.purple : C.inner, ...EDGE }]}>
                <Txt tight size={13} weight="semibold" numberOfLines={1} color={i === on ? C.black : C.ink}>{Math.round(v / 100)}</Txt>
              </Grow>
              <Txt tight size={13} color={C.soft}>{MONDAY_FIRST[i].slice(0, 3)}</Txt>
            </Press>
          ))}
        </View>
      )}
    </Section>
  );
}

const styles = themed(() => ({
  leaving: { position: 'absolute', left: 16, right: 16, pointerEvents: 'none' },
  veil: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: C.bg, pointerEvents: 'none' },
  empty: { alignItems: 'center', gap: 4, paddingHorizontal: 32 },
  door: { flexGrow: 1, flexBasis: '45%' },
  doorIn: { flexGrow: 1, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14, minHeight: 76, justifyContent: 'space-between', gap: 2 },
  doorHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  week: { flexDirection: 'row', gap: 5, height: 180 },
  weekday: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  dayBar: { alignSelf: 'stretch', borderRadius: 10, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 8 },
}));
