import { useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactElement, type Ref } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import Animated, { scrollTo, useAnimatedRef, useAnimatedScrollHandler, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { dayTitle } from '../dates';
import { faceOf, isIncomeFace, type Face } from '../faces';
import { money } from '../money';
import { groupByDay, isIncome, kindOf, newestFirst, type Kind, type Summary } from '../summary';
import type { Expense } from '../types';
import { Beams } from './Beams';
import type { Column, ColumnsRef } from './Columns';
import { DiaryHead, headSize, snapHead } from './DiaryHead';
import { FaceIcon } from './Face';
import { Icon } from './Icon';
import { COLUMN, columnLights, pageLights, REST } from './lights';
import { Press, Rise, type ViewRef } from './motion';
import { Popover } from './Popover';
import { Row, type RowParts } from './Row';
import { RowIn, RowOut } from './RowMotion';
import { useTheme } from './theme';
import { Tint } from './Tint';
import { Txt } from './Txt';
import { where, type Point } from './where';

export type DiaryRef = {
  /** ახალი ჩანაწერი უნდა ჩანდეს: ფილტრი იხსნება და სია თავში ბრუნდება. აბრუნებს, რამდენი მწ უნდა დაველოდოთ */
  prepare: (kind: Kind) => number;
  /** სად უნდა დაეშვას ხატულა, სცენის კოორდინატებში */
  aim: (e: Expense) => Promise<Point>;
  /** სვეტები თავში ბრუნდება */
  home: () => void;
  /** სია თავში ადის */
  top: () => void;
};

type Props = {
  ref: Ref<DiaryRef>;
  today: string;
  summary: Summary;
  /** ახალი კატეგორიები, რომელთა ხატულები ჯერ მოფრინავს: მათი სვეტი უკვე ელოდება */
  expected: Face[];
  landed: { face: Face; id: number } | null;
  /** ეს ჩანართია გახსნილი: სტატუსის ზოლზე დაჭერა სიას თავში აბრუნებს */ active: boolean;
  stage: { width: number; height: number; left: number; top: number; bottom: number };
  pill: number;
  /** აპის გახსნა: სვეტები იზრდება, რიგები მიყოლებით ამოდის */
  opening: boolean;
  onOpen: (e: Expense, parts: RowParts) => void;
  /** ბარათები სიის თავში: კითხვები და რეგულარული გადახდები */
  cards?: ReactElement | null;
  /** კატეგორიის გვერდი სტატისტიკაში */
  onTopic: (face: Face) => void;
  /** სანამ დღიური ცარიელია და SMS ჯერ არ მოსულა: დაყენების გვერდი */
  onSmsSetup?: () => void;
};

type Entry = { key: string; gone: boolean } & ({ day: string; total: number } | { expense: Expense } | { card: ReactElement });
type Item = Entry & { order: number };

/** ამაზე მეტი ჩანაწერი ერთად (ბევრი SMS, აღდგენა) მოძრაობის გარეშე ჩნდება */
const FEW = 3;

export function MonthView({ ref, today, summary, expected, landed, active, stage, pill, opening, onOpen, cards, onTopic, onSmsSetup }: Props) {
  const t = useTheme();
  const still = useReducedMotion();
  const { list, month } = summary;
  const [pickedKind, setKind] = useState<Kind | null>(null);
  // სხვა თვეში ან წაშლის შემდეგ ასეთი ჩანაწერი შეიძლება აღარ იყოს: ფილტრი თავისით იხსნება
  const kind = pickedKind && summary[pickedKind].total > 0 ? pickedKind : null;
  const side = summary[kind ?? 'out'];
  const [picked, setPicked] = useState<Face | null>(null);
  const filter = side.faces.find((f) => f.face === picked && f.total > 0) ?? null;
  const [pop, setPop] = useState(false);

  const columns: Column[] = side.faces.filter((f) => f.total > 0 || expected.includes(f.face));
  for (const face of new Set(expected)) {
    const mine = isIncomeFace(face) === (kind === 'in');
    if (mine && !columns.some((c) => c.face === face)) columns.push({ face, total: 0, prev: 0 });
  }
  const size = headSize(stage.top, stage.height, columns.length > 0);

  // გახსნისას, სხვა თვეში და ფილტრის შეცვლისას რიგები მიყოლებით ამოდის; მერე გადასქროლილი უძრავია
  const [rise, setRise] = useState({ first: true, filter: false, on: opening });
  // დარჩენილი რიგები ადგილზეა: მხოლოდ ახლად გამოჩენილი ამოდის
  const reshuffle = (filter: boolean) => setRise({ first: false, filter, on: true });
  useEffect(() => {
    if (!rise.on) return;
    const timer = setTimeout(() => setRise((r) => ({ ...r, on: false })), 1100);
    return () => clearTimeout(timer);
  }, [rise]);
  const { first } = rise;
  const delay = (order: number) => (!rise.on || order > 12 ? null : rise.filter ? 0 : (first ? 300 : 40) + order * 40);

  // რა დაემატა და რა წაიშალა იმავე თვეში: ახალი რიგი იშლება, წაშლილი იკეცება
  const [seen, setSeen] = useState({ month, list });
  const [fresh, setFresh] = useState<Expense[]>([]);
  const [gone, setGone] = useState<Expense[]>([]);
  if (seen.month !== month || seen.list !== list) {
    setSeen({ month, list });
    const few = (a: Expense[], b: Expense[]) => {
      if (seen.month !== month) return [];
      const ids = new Set(b.map((e) => e.id));
      const extra = a.filter((e) => !ids.has(e.id));
      return extra.length <= FEW ? extra : [];
    };
    setFresh(few(list, seen.list));
    setGone(few(seen.list, list));
    if (seen.month !== month) { setPicked(null); setPop(false); reshuffle(false); }
  }
  useEffect(() => {
    if (!fresh.length) return;
    const timer = setTimeout(() => setFresh([]), 1200);
    return () => clearTimeout(timer);
  }, [fresh]);
  useEffect(() => {
    if (!gone.length) return;
    const timer = setTimeout(() => setGone([]), 360);
    return () => clearTimeout(timer);
  }, [gone]);

  const items = useMemo(() => {
    const removed = new Set(gone.map((e) => e.id));
    const shown = [...list, ...gone].sort(newestFirst).filter((e) => (filter ? faceOf(e) === filter.face : !kind || kindOf(e) === kind));
    const card = cards && !filter && kind !== 'in' && shown.length ? [{ key: 'cards', gone: false, card: cards }] : [];
    return [...card, ...groupByDay(shown).flatMap(({ date, items: all }): Entry[] => [
      {
        key: date, day: date, gone: all.every((e) => removed.has(e.id)),
        total: all.reduce((n, e) => n + (isIncome(e) || removed.has(e.id) ? 0 : e.amount), 0),
      },
      ...all.map((e) => ({ key: e.id, expense: e, gone: removed.has(e.id) })),
    ])].map((item, order): Item => ({ ...item, order }));
  }, [list, gone, filter, kind, cards]);

  const scroll = useSharedValue(0);
  const slide = useSharedValue(0);
  const flat = useAnimatedRef<FlatList<Item>>();
  const strip = useRef<ColumnsRef>(null);
  const incomeBadge = useRef<ViewRef>(null);
  const [stripX, setStripX] = useState(0);
  // ნახევრად დაკეცილი თავი არ რჩება: თითის აშვების მერე იქით მიდის, საითაც ახლოა
  const settle = (y: number) => {
    'worklet';
    const to = snapHead(y, size.range);
    if (to !== null) scrollTo(flat, 0, to, !still);
  };
  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => { scroll.set(e.contentOffset.y); },
    // სწრაფი გასმის მერე სია ჯერ კიდევ მოძრაობს: მაშინ გაჩერებას ველოდებით
    onEndDrag: (e) => { if (Math.abs(e.velocity?.y ?? 0) < 0.05) settle(e.contentOffset.y); },
    onMomentumEnd: (e) => settle(e.contentOffset.y),
  });
  const face = filter?.face ?? null;

  useEffect(() => { strip.current?.home(); }, [month]);

  useImperativeHandle(ref, () => ({
    prepare: (added) => {
      setPicked(null);
      setPop(false);
      if (kind && kind !== added) setKind(null);
      if (scroll.get() < 4) return 0;
      flat.current?.scrollToOffset({ offset: 0, animated: !still });
      return 420;
    },
    aim: async (e) => (isIncome(e) === (kind === 'in')
      ? { x: strip.current?.aim(faceOf(e)) ?? stage.width / 2, y: size.full - COLUMN.bottom - 52 }
      : await where(incomeBadge, stage.left) ?? { x: stage.width - 100, y: stage.top + 75 }),
    home: () => strip.current?.home(),
    top: () => {
      setPop(false);
      flat.current?.scrollToOffset({ offset: 0, animated: !still });
    },
  }));

  const select = (face: Face) => {
    const next = filter?.face === face ? null : face;
    setPicked(next);
    setPop(next !== null && scroll.get() < 4);
    reshuffle(true);
  };

  return (
    <View style={{ flex: 1 }}>
      <Beams
        lights={columns.length ? columnLights(columns, size.columns) : pageLights(REST, stage.width)}
        base={headSize(stage.top, stage.height, true).full - COLUMN.bottom}
        width={stage.width}
        picked={face}
        landed={landed}
        opening={opening}
        active={active}
        soft={columns.length ? 1 : 0.5}
        scroll={scroll}
        range={size.range}
        slide={slide}
        ceiling={stage.top + 146}
      />
      <Animated.FlatList
        ref={flat}
        data={items}
        keyExtractor={(item) => item.key}
        onScroll={onScroll}
        scrollsToTop={active}
        onScrollBeginDrag={() => setPop(false)}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        removeClippedSubviews={false}
        initialNumToRender={14}
        ListHeaderComponentStyle={styles.head}
        ListHeaderComponent={(
          <DiaryHead
            summary={summary}
            kind={kind}
            columns={columns}
            size={size}
            top={stage.top}
            width={stage.width}
            pill={pill}
            scroll={scroll}
            slide={slide}
            opening={opening}
            selected={face}
            landed={landed}
            strip={strip}
            incomeBadge={incomeBadge}
            onKind={(k) => { setKind(kind === k ? null : k); setPicked(null); setPop(false); strip.current?.home(); reshuffle(true); }}
            onSelect={select}
            onStrip={(x) => { setStripX(x); if (Math.abs(x - stripX) > 2) setPop(false); }}
          />
        )}
        ListEmptyComponent={(
          <>
            {/* ახალი თვის პირველ დღეს ჩანაწერი ჯერ არ არის, ჩამოსაჭრელი კი უკვე ჩანს */}
            {cards}
            <View style={styles.empty}>
              <FaceIcon face="other" size={56} />
              <Txt size={17} weight="semibold" style={{ marginTop: 10 }}>ამ თვეში ჩანაწერი არ არის</Txt>
              <Txt color={t.soft} style={{ textAlign: 'center' }}>{'დააჭირე მიკროფონს და თქვი, მაგალითად:\n„გუშინ ბენზინი სამოცი ლარი“.\nან „+“-ით დაწერე.'}</Txt>
              {onSmsSetup && (
                <Press onPress={onSmsSetup} accessibilityRole="button" style={[styles.setup, { backgroundColor: t.fill }]}>
                  <View style={styles.circle}><Tint face="utilities" radius={24} /><Icon name="clipboard-paste" /></View>
                  <View style={{ flex: 1 }}>
                    <Txt size={16} weight="semibold">SMS-ები თავად ჩაიწეროს</Txt>
                    <Txt size={14} color={t.soft}>ერთხელ დააყენე Shortcut</Txt>
                  </View>
                  <Icon name="chevron-right" size={18} color={t.soft} />
                </Press>
              )}
            </View>
          </>
        )}
        renderItem={({ item }) => {
          const content = 'card' in item ? item.card : 'day' in item ? (
            <View style={styles.day}>
              <View style={[styles.tag, { backgroundColor: t.fill }]}><Txt size={13} weight="medium" color={t.soft}>{dayTitle(item.day, today)}</Txt></View>
              {item.total > 0 && <View style={[styles.tag, { backgroundColor: t.fill }]}><Txt size={13} weight="medium" color={t.soft}>−{money(item.total)}</Txt></View>}
            </View>
          ) : <View style={styles.row}><Row expense={item.expense} onOpen={onOpen} /></View>;
          if (item.gone) return <RowOut>{content}</RowOut>;
          if ('expense' in item && fresh.some((e) => e.id === item.key)) return <RowIn key="new">{content}</RowIn>;
          return <Rise delay={delay(item.order)} y={first ? 34 : rise.filter ? 10 : 18} ms={rise.filter ? 300 : undefined}>{content}</Rise>;
        }}
        // მოკლე სიაც ბოლომდე უნდა იწეოდეს, რომ თავი ნახევრად დაკეცილი არ დარჩეს
        contentContainerStyle={{ minHeight: stage.height + size.range, paddingBottom: stage.bottom + 130 }}
      />
      {pop && filter && (
        <Popover
          key={filter.face}
          item={filter}
          total={side.total}
          prevMonth={summary.prevMonth}
          x={COLUMN.left + columns.findIndex((c) => c.face === filter.face) * COLUMN.pitch - stripX}
          top={size.full - COLUMN.bottom - size.columns + 6}
          width={stage.width}
          onTopic={() => { setPop(false); onTopic(filter.face); }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { zIndex: 3, marginBottom: 8, pointerEvents: 'box-none' },
  day: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  tag: { minHeight: 28, borderRadius: 14, paddingHorizontal: 11, justifyContent: 'center' },
  row: { paddingHorizontal: 16 },
  setup: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', gap: 14, marginTop: 26, marginHorizontal: -16, padding: 14, borderRadius: 24 },
  circle: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', gap: 4, paddingHorizontal: 32, paddingTop: 36 },
});
