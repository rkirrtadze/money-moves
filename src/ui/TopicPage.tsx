import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { dayTitle, monthName, monthTitle, WEEKDAYS } from '../dates';
import { faceLabel } from '../faces';
import { formatAmount, money } from '../money';
import { topicMonths, type Topic } from '../stats';
import type { Expense } from '../types';
import { skyHeight } from './DiaryHead';
import { FaceCircle } from './Face';
import { Fade } from './Fade';
import { Icon } from './Icon';
import { Grow, OUT, Press } from './motion';
import { Row, type RowParts } from './Row';
import { Backdrop, Sky } from './Sky';
import { useTheme } from './theme';
import { Txt } from './Txt';

const SLIDE_MS = 320;
const CHART = 104;
/** ამდენი ჩანაწერი ჩანს, სანამ „ყველას“ დააჭერენ */
const FEW = 3;
/** ვიწრო რიგში რიცხვი საკმარისია */
const WEEKDAY = new RegExp(`^(${WEEKDAYS.join('|')}), `);

export type TopicRef = { /** გვერდი მარჯვნივ გადის და იხურება */ back: () => void };

/** ერთი კატეგორია ან სახელი: ექვსი თვე და არჩეული თვის ჩანაწერები. */
export function TopicPage({ ref, topic, entries, month, today, stage, onOpen, onClose }: {
  ref: Ref<TopicRef>; topic: Topic; entries: Expense[]; /** რომელი თვიდან გაიხსნა */ month: string; today: string;
  stage: { width: number; height: number; top: number; bottom: number };
  onOpen: (e: Expense, parts: RowParts) => void; onClose: () => void;
}) {
  const t = useTheme();
  const { width, top, bottom } = stage;
  const months = useMemo(() => topicMonths(entries, topic, month, today), [entries, topic, month, today]);
  const [picked, setPicked] = useState(month);
  const [all, setAll] = useState(false);
  const { items, total, prev } = months.find((m) => m.month === picked) ?? months[months.length - 1];
  const max = Math.max(1, ...months.map((m) => m.total));
  const title = topic.name ?? faceLabel(topic.face);

  const x = useSharedValue(width);
  const still = useReducedMotion();
  const closing = useRef(false);
  useEffect(() => { x.set(withTiming(0, { duration: 380, easing: OUT })); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- მხოლოდ გახსნისას
  const back = () => {
    if (closing.current) return;
    closing.current = true;
    x.set(withTiming(width, { duration: SLIDE_MS, easing: OUT }));
    setTimeout(onClose, still ? 0 : SLIDE_MS - 60);
  };
  const latest = useRef(back);
  useEffect(() => { latest.current = back; });
  useImperativeHandle(ref, () => ({ back: () => latest.current() }), []);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { latest.current(); return true; });
    return () => sub.remove();
  }, []);
  // ეკრანის მარცხენა კიდიდან გასმა, როგორც iPhone-ის სხვა აპებში
  const swipe = usePanGesture({
    runOnJS: true,
    activeOffsetX: 8,
    onUpdate: (e) => { if (!closing.current) x.set(Math.max(0, e.translationX)); },
    onDeactivate: (e) => {
      if (e.translationX > width * 0.3 || e.velocityX > 700) back();
      else x.set(withTiming(0, { duration: 260, easing: OUT }));
    },
  });
  const sliding = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  const hide = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => { hide.set(Math.max(0, Math.min(1, e.contentOffset.y / 60))); });
  const veil = useAnimatedStyle(() => ({ opacity: hide.get() }));

  const isCurrent = today.startsWith(picked);
  const day = Number(today.slice(8));
  const name = picked.slice(0, 4) === today.slice(0, 4) ? monthName(picked) : monthTitle(picked);
  const period = isCurrent ? `${day > 1 ? '1–' : ''}${day} ${name}` : name;
  const diff = total - prev;
  const note = !prev ? period : `${period}, ${diff ? `წინა თვეზე ${money(Math.abs(diff))}-ით ${diff > 0 ? 'მეტი' : 'ნაკლები'}` : 'იმდენივე, რამდენიც წინა თვეში'}`;
  const [whole, cents] = formatAmount(total).split('.');
  const shown = all || items.length <= FEW + 1 ? items : items.slice(0, FEW);
  return (
    <Animated.View style={[styles.layer, { backgroundColor: t.bg, boxShadow: t.shadow }, sliding]} aria-label={title}>
      <Backdrop hide={hide} width={width} height={skyHeight(top, stage.height)} face={topic.face} opening={false} />
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: top + 68, paddingBottom: bottom + 130 }}
      >
        <Txt size={40} weight="bold" accessibilityLabel={money(total)} style={{ letterSpacing: -0.8, lineHeight: 46 }}>
          {whole}<Txt size={22} color={t.softOnSky} style={{ letterSpacing: 0 }}>{cents ? `.${cents}` : ''} ₾</Txt>
        </Txt>
        <Txt size={14} color={t.softOnSky}>{note}</Txt>

        <View style={styles.months}>
          {months.map((m, i) => {
            const on = m.month === picked;
            return (
              <Press
                key={m.month}
                onPress={() => { setPicked(m.month); setAll(false); }}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${monthTitle(m.month)}, ${money(m.total)}`}
                style={styles.month}
              >
                <Grow axis="y" play delay={120 + i * 50} style={[styles.column, { height: Math.max(4, (m.total / max) * CHART), backgroundColor: t.bg }]}>
                  <View style={{ flex: 1, backgroundColor: m.total || on ? t.accent : t.dash, opacity: on ? 1 : 0.3 }} />
                </Grow>
                <Txt tight size={13} weight={on ? 'bold' : undefined} color={on ? t.ink : t.soft}>{monthName(m.month).slice(0, 3)}</Txt>
              </Press>
            );
          })}
        </View>

        {items.length ? (
          <>
            <View style={styles.tiles}>
              <Tile value={String(items.length)} label="ჩანაწერი" />
              <Tile value={money(Math.round(total / items.length / 100) * 100)} label="საშუალოდ ერთი" />
            </View>
            <Txt size={20} weight="bold" accessibilityRole="header" style={{ marginTop: 26, marginBottom: 4 }}>ჩანაწერები</Txt>
            {shown.map((e) => <Row key={e.id} expense={e} note={dayTitle(e.date, today).replace(WEEKDAY, '')} onOpen={onOpen} />)}
            {shown.length < items.length && (
              <Press onPress={() => setAll(true)} accessibilityRole="button" style={[styles.more, { backgroundColor: t.accentBg }]}>
                <Txt weight="semibold" color={t.accentInk}>ყველას ჩვენება, კიდევ {items.length - shown.length}</Txt>
              </Press>
            )}
          </>
        ) : <Txt color={t.soft} style={{ marginTop: 26, textAlign: 'center' }}>ამ თვეში არ არის.</Txt>}
      </Animated.ScrollView>

      <Animated.View style={[styles.veil, { height: top + 62, backgroundColor: t.bg }, veil]}>
        <View style={styles.veilSky}><Sky width={width} height={skyHeight(top, stage.height)} face={topic.face} opening={false} /></View>
        <Fade color={t.bg} from="bottom" solid={0} style={{ bottom: 0, height: '60%' }} />
        <Fade color={t.bg} from="top" solid={0} style={{ top: '100%', height: 16 }} />
      </Animated.View>
      <Fade color={t.bg} from="bottom" solid={0.22} style={{ bottom: 0, height: bottom + 120 }} />
      <View style={[styles.head, { top: top + 10 }]}>
        <Press onPress={back} accessibilityRole="button" accessibilityLabel="უკან" style={[styles.round, { backgroundColor: t.raise, boxShadow: t.shadow }]}><Icon name="chevron-left" /></Press>
        <FaceCircle face={topic.face} size={44} icon={24} />
        <Txt size={18} weight="bold" accessibilityRole="header" numberOfLines={1} style={{ flex: 1 }}>{title}</Txt>
      </View>
      <GestureDetector gesture={swipe}><View collapsable={false} style={styles.edge} /></GestureDetector>
    </Animated.View>
  );
}

function Tile({ value, label }: { value: string; label: string }) {
  const t = useTheme();
  return (
    <View accessible style={[styles.tile, { backgroundColor: t.fill }]}>
      <Txt size={20} weight="bold" numberOfLines={1} adjustsFontSizeToFit>{value}</Txt>
      <Txt size={13} color={t.soft}>{label}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  // ქვედა ზოლი ამ გვერდის თავზე რჩება
  layer: { ...StyleSheet.absoluteFill, zIndex: 6, overflow: 'hidden' },
  head: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  veil: { position: 'absolute', left: 0, right: 0, top: 0, pointerEvents: 'none' },
  veilSky: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  edge: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 14 },
  months: { flexDirection: 'row', marginTop: 18, height: CHART + 26 },
  month: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  column: { width: 24, borderTopLeftRadius: 6, borderTopRightRadius: 6, overflow: 'hidden' },
  tiles: { flexDirection: 'row', gap: 10, marginTop: 14 },
  tile: { flex: 1, borderRadius: 22, paddingVertical: 12, paddingHorizontal: 16 },
  more: { height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
});
