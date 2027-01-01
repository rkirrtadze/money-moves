import { useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactElement, type Ref } from 'react';
import { FlatList, View } from 'react-native';
import Animated, { useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { dayTitle } from '../dates';
import { faceOf, type Face } from '../faces';
import { money } from '../money';
import { smileOf } from '../smile';
import type { Salary } from '../salary';
import { groupByDay, isIncome, kindOf, newestFirst, type Kind, type Summary } from '../summary';
import type { Expense } from '../types';
import { Fade } from './Fade';
import { Chip, Glyph } from './Glyph';
import { HomeHead, landing } from './HomeHead';
import { Press, Rise, type ViewRef } from './motion';
import { Row, type RowParts } from './Row';
import { RowIn, RowOut } from './RowMotion';
import type { Stage } from './Space';
import type { StripRef } from './Strip';
import { C, EDGE, themed } from './theme';
import { Txt } from './Txt';
import { where, type Point } from './where';

export type DiaryRef = {
  /** ახალი ჩანაწერი უნდა ჩანდეს: ფილტრი იხსნება და სია თავში ბრუნდება. აბრუნებს, რამდენი მწ უნდა დაველოდოთ */
  prepare: (kind: Kind) => number;
  /** სად უნდა დაეშვას ნიშანი, სცენის კოორდინატებში */
  aim: (e: Expense) => Promise<Point>;
  /** კატეგორიების ბარათები თავში ბრუნდება */
  home: () => void;
  /** სია თავში ადის */
  top: () => void;
};

type Entry = { key: string; gone: boolean } & ({ day: string; total: number } | { expense: Expense } | { card: ReactElement });
/** group — რომელ ბარათს ეკუთვნის: ერთი დღე ერთ ბარათად ამოდის */
type Item = Entry & { group: number; last: boolean };

/** ამაზე მეტი ჩანაწერი ერთად (ბევრი SMS, აღდგენა) მოძრაობის გარეშე ჩნდება */
const FEW = 3;

/** დღიური: ღიმილი, კატეგორიები, ხელფასისა და მანქანის ბარათები და დღეები. */
export function Home({ ref, today, summary, salary, landed, active, stage, opening, onOpen, cards, onTopic, onSmsSetup }: {
  ref: Ref<DiaryRef>; today: string; summary: Summary; salary: Salary | null;
  landed: { face: Face; id: number } | null;
  /** ეს ჩანართია გახსნილი: სტატუსის ზოლზე დაჭერა სიას თავში აბრუნებს */ active: boolean;
  stage: Stage; /** აპის გახსნა: ღიმილი იღუნება, ბარათები მიყოლებით ამოდის */ opening: boolean;
  onOpen: (e: Expense, parts: RowParts) => void;
  /** ბარათები სიის თავში: ხელფასი, მანქანა, კითხვები და რეგულარული გადახდები */ cards?: ReactElement | null;
  /** კატეგორიის გვერდი სტატისტიკაში */ onTopic: (face: Face) => void;
  /** სანამ დღიური ცარიელია და SMS ჯერ არ მოსულა: დაყენების გვერდი */ onSmsSetup?: () => void;
}) {
  const still = useReducedMotion();
  const { list, month } = summary;
  const [pickedKind, setKind] = useState<Kind | null>(null);
  // სხვა თვეში ან წაშლის შემდეგ ასეთი ჩანაწერი შეიძლება აღარ იყოს: ფილტრი თავისით იხსნება
  const kind = pickedKind && summary[pickedKind].total > 0 ? pickedKind : null;
  const [face, setFace] = useState<Face | null>(null);
  const picked = summary[kind ?? 'out'].faces.find((f) => f.face === face && f.total > 0) ?? null;
  const smile = smileOf(summary, salary);

  // გახსნისას, სხვა თვეში და ფილტრის შეცვლისას დღეები მიყოლებით ამოდის; მერე გადასქროლილი უძრავია
  const [rise, setRise] = useState({ first: true, on: opening });
  useEffect(() => {
    if (!rise.on) return;
    const timer = setTimeout(() => setRise((r) => ({ ...r, on: false })), 1300);
    return () => clearTimeout(timer);
  }, [rise]);
  const delay = (group: number) => (!rise.on || group > 7 ? null : (rise.first ? 640 : 0) + group * 60);
  const filter = (nextKind: Kind | null, nextFace: Face | null) => {
    setKind(nextKind);
    setFace(nextFace);
    setRise({ first: false, on: true });
  };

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
    if (seen.month !== month) { setFace(null); setRise({ first: false, on: true }); }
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
    const shown = [...list, ...gone].sort(newestFirst).filter((e) => (picked ? faceOf(e) === picked.face : !kind || kindOf(e) === kind));
    const card: Item[] = cards && !picked && kind !== 'in' && shown.length ? [{ key: 'cards', gone: false, card: cards, group: 0, last: false }] : [];
    return [...card, ...groupByDay(shown).flatMap(({ date, items: all }, i): Item[] => {
      const stays = all.filter((e) => !removed.has(e.id));
      const end = (stays.length ? stays : all).at(-1);
      return [
        { key: date, day: date, gone: !stays.length, total: stays.reduce((n, e) => n + (isIncome(e) ? 0 : e.amount), 0), group: i + 1, last: false },
        ...all.map((e): Item => ({ key: e.id, expense: e, gone: removed.has(e.id), group: i + 1, last: e === end })),
      ];
    })];
  }, [list, gone, picked, kind, cards]);

  const scroll = useSharedValue(0);
  const flat = useAnimatedRef<FlatList<Item>>();
  const strip = useRef<StripRef>(null);
  const income = useRef<ViewRef>(null);
  const onScroll = useAnimatedScrollHandler((e) => { scroll.set(e.contentOffset.y); });
  const toTop = () => flat.current?.scrollToOffset({ offset: 0, animated: !still });
  useEffect(() => { strip.current?.home(); }, [month]);
  useEffect(() => { if (landed) strip.current?.show(landed.face); }, [landed]);

  useImperativeHandle(ref, () => ({
    prepare: () => {
      setFace(null);
      setKind(null);
      if (scroll.get() < 4) return 0;
      toTop();
      return 420;
    },
    aim: async (e) => (isIncome(e)
      ? await where(income, stage.left) ?? { x: stage.width / 2, y: stage.top + 346 }
      : landing(faceOf(e), summary.out.faces.filter((f) => f.total > 0), smile, stage.width, stage.top)),
    home: () => strip.current?.home(),
    top: toTop,
  }));

  /** თავი ზემოთ რომ გავა, ღილაკების ქვეშ ფონი და პატარა ჯამი რჩება */
  const covering = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, (scroll.get() - 40) / 110)) }));
  const total = picked ? picked.total : summary[kind ?? 'out'].total;
  return (
    <View style={{ flex: 1 }}>
      <Animated.FlatList
        ref={flat}
        data={items}
        keyExtractor={(item) => item.key}
        onScroll={onScroll}
        scrollsToTop={active}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        removeClippedSubviews={false}
        initialNumToRender={14}
        ListHeaderComponent={(
          <HomeHead
            summary={summary}
            smile={smile}
            kind={kind}
            picked={picked}
            width={stage.width}
            inset={stage.top}
            opening={opening}
            live={active && !still}
            landed={landed}
            strip={strip}
            income={income}
            onAll={() => filter(null, null)}
            onIncome={() => filter('in', null)}
            onPick={(f) => filter(kind, picked?.face === f ? null : f)}
            onTopic={onTopic}
          />
        )}
        ListEmptyComponent={(
          <>
            {/* ახალი თვის პირველ დღეს ჩანაწერი ჯერ არ არის, ჩამოსაჭრელი კი უკვე ჩანს */}
            {cards && <View style={styles.cards}>{cards}</View>}
            <View style={styles.empty}>
              <Txt size={17} weight="semibold">ამ თვეში არაფერი გაქვს ჩაწერილი</Txt>
              <Txt color={C.soft} style={{ textAlign: 'center' }}>{'დააჭირე მიკროფონს და თქვი, მაგალითად:\n„გუშინ ბენზინი სამოცი ლარი“.\nან დააჭირე „+“-ს და დაწერე.'}</Txt>
              {onSmsSetup && (
                <Press onPress={onSmsSetup} accessibilityRole="button" style={styles.setup}>
                  <Chip face="telecom" />
                  <View style={{ flex: 1 }}>
                    <Txt size={16} weight="semibold">ბანკის SMS-ები თავისით ჩაიწერება</Txt>
                    <Txt size={14} color={C.soft}>საკმარისია, ერთხელ დააყენო</Txt>
                  </View>
                  <Glyph mark="next" size={14} color={C.soft} />
                </Press>
              )}
            </View>
          </>
        )}
        renderItem={({ item }) => {
          const content = 'card' in item ? <View style={styles.cards}>{item.card}</View> : 'day' in item ? (
            <View style={[styles.day, { marginTop: item.group === 1 && cards && !picked && kind !== 'in' ? 16 : 4 }]}>
              <Txt size={13} weight="medium" color={C.soft}>{dayTitle(item.day, today)}</Txt>
              {item.total > 0 && <Txt size={13} weight="medium" color={C.soft}>−{money(item.total)}</Txt>}
            </View>
          ) : <View style={[styles.row, item.last && styles.last]}><Row expense={item.expense} onOpen={onOpen} /></View>;
          if (item.gone) return <RowOut>{content}</RowOut>;
          if ('expense' in item && fresh.some((e) => e.id === item.key)) return <RowIn key="new">{content}</RowIn>;
          return <Rise delay={delay(item.group)} y={rise.first ? 30 : 14} ms={rise.first ? 560 : 380}>{content}</Rise>;
        }}
        contentContainerStyle={{ paddingBottom: stage.bottom + 130 }}
      />
      <Animated.View style={[styles.bar, { height: stage.top + 62 }, covering]} aria-hidden>
        <Fade color={C.bg} from="top" solid={0} style={{ top: '100%', height: 20 }} />
        <Txt tight size={16} weight="bold" numberOfLines={1} adjustsFontSizeToFit style={[styles.mini, { top: stage.top + 10 }]}>{money(total)}</Txt>
      </Animated.View>
    </View>
  );
}

const styles = themed(() => ({
  cards: { paddingHorizontal: 16, gap: 4 },
  day: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginHorizontal: 16, paddingHorizontal: 14, paddingTop: 13, paddingBottom: 5, borderTopLeftRadius: 18, borderTopRightRadius: 18, backgroundColor: C.card, ...EDGE, borderBottomWidth: 0 },
  row: { marginHorizontal: 16, paddingHorizontal: 14, backgroundColor: C.card, ...EDGE, borderTopWidth: 0, borderBottomWidth: 0 },
  last: { paddingBottom: 6, borderBottomWidth: C.edge, borderBottomLeftRadius: 18, borderBottomRightRadius: 18 },
  setup: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', gap: 12, marginTop: 26, marginHorizontal: -16, padding: 12, borderRadius: 18, backgroundColor: C.card, ...EDGE },
  empty: { alignItems: 'center', gap: 4, paddingHorizontal: 32, paddingTop: 28 },
  bar: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: C.bg, pointerEvents: 'none' },
  /** პარამეტრებისა და „+“-ის მარცხნივ */
  mini: { position: 'absolute', left: 168, right: 118, textAlign: 'right', lineHeight: 44 },
}));
