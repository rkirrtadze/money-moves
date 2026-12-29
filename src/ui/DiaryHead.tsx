import { useEffect, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { monthName, monthOf } from '../dates';
import type { Face } from '../faces';
import { formatAmount, money } from '../money';
import type { Kind, Summary } from '../summary';
import { Columns, stripHeight, type Column, type ColumnsRef } from './Columns';
import { Fade } from './Fade';
import { Icon } from './Icon';
import { Bounce, Press, type ViewRef } from './motion';
import { Silk } from './Silk';
import { Sky } from './Sky';
import { SILK_HEIGHT } from './strands';
import { useTheme } from './theme';
import { Total } from './Total';
import { Txt } from './Txt';

/** ზომები დიზაინიდან; სვეტების გარეშე თავი დაბალია */
export function headSize(top: number, screen: number, hasColumns: boolean, hasSilk: boolean) {
  const columns = Math.max(120, Math.min(230, screen * 0.265));
  const full = Math.round(top + (hasColumns ? 192 + columns : hasSilk ? 124 + SILK_HEIGHT : 140));
  const folded = top + (hasColumns ? 134 : 66);
  return { columns, full, folded, range: full - folded };
}

/** სად უნდა დადგეს თავი, თუ სია შუა გზაზე გაჩერდა; null — უკვე ბოლომდეა გაშლილი ან დაკეცილი */
export function snapHead(y: number, range: number): number | null {
  'worklet';
  return y < 1 || y > range - 1 ? null : y < range / 2 ? 0 : range;
}

/** ცა ყველა გვერდზე ერთი სიმაღლისაა, ცარიელ თვეშიც */
export const skyHeight = (top: number, screen: number) => Math.round(top + 258 + headSize(top, screen, true, true).columns);

const KINDS = ['out', 'in'] as const;

type Props = {
  summary: Summary;
  kind: Kind | null;
  columns: Column[];
  size: ReturnType<typeof headSize>;
  top: number;
  /** სცენის სიგანე */
  width: number;
  /** თვის ღილაკის მარჯვენა კიდე */
  pill: number;
  /** სიის სქროლი */
  scroll: SharedValue<number>;
  /** ცის სიმაღლე */
  sky: number;
  opening: boolean;
  /** გვერდი ჩანს */
  active: boolean;
  selected: Face | null;
  landed: { face: Face; id: number } | null;
  strip: Ref<ColumnsRef>;
  incomeBadge: Ref<ViewRef>;
  onKind: (k: Kind) => void;
  onSelect: (face: Face) => void;
  onStrip: (x: number) => void;
};

/** დღიურის თავი: გასავალი, შემოსავალი, აბრეშუმი და სვეტები. სიის ჩამოწევისას ზედა ზოლში იკეცება. */
export function DiaryHead({ summary, kind, columns, size, top, width, pill, scroll, sky, opening, active, selected, landed, strip, incomeBadge, onKind, onSelect, onStrip }: Props) {
  const t = useTheme();
  const p = useDerivedValue(() => Math.max(0, Math.min(1, scroll.get() / size.range)));
  const pinned = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, scroll.get()) }] }));
  // რიგებს მხოლოდ ასქროლილზე ფარავს. ზედა კიდეზე და ჩამოწევისას უკან ერთი მთლიანი ცა ჩანს.
  const cover = useAnimatedStyle(() => ({ opacity: scroll.get() > 0 ? 1 : 0 }));
  const backdrop = useAnimatedStyle(() => ({ opacity: p.get() }));
  // ჩრდილი მხოლოდ მაშინ სჭირდება, როცა რიგები თავს უახლოვდება
  const edge = useAnimatedStyle(() => ({ opacity: Math.max(0, (p.get() - 0.6) / 0.4) }));
  const riding = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, scroll.get() - size.range) }] }));
  // გამქრალი ღილაკები ეკრანიდანაც გადის, თორემ სიაზე დაჭერას დაიჭერდა
  const fading = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - p.get() * 2.4), transform: [{ translateY: p.get() > 0.42 ? -1000 : 0 }] }));

  // ჩაკეცილი თანხები თვის ღილაკსა და პარამეტრებს შორის ჩნდება
  const mini = useAnimatedStyle(() => {
    const shown = Math.max(0, Math.min(1, (p.get() - 0.5) / 0.35));
    return { opacity: shown, transform: [{ translateY: 8 * (1 - shown) }] };
  });

  // ორივე თანხა ერთი ზომისაა და ძალიან დიდიც ეტევა: ციფრი დაახლოებით 0.68 em-ია, თეთრი და ₾ ნახევარი ზომით
  const fontSize = Math.min(30, ...KINDS.map((k) => {
    const [whole, cents] = formatAmount(summary[k].total).split('.');
    return (width / 2 - 24) / (whole.length * 0.68 + (cents ? 1.6 : 0.6));
  }));

  return (
    <View style={{ height: size.full, pointerEvents: 'box-none' }}>
      <Animated.View style={[styles.layer, { height: size.folded, backgroundColor: t.bg }, pinned, cover]}>
        {/* იგივე ცა, რაც სიის უკანაა: აქ ის რიგებს ფარავს, რომლებიც თავის ქვეშ სრიალებს */}
        <View style={styles.sky}><Sky width={width} height={sky} face={selected} opening={false} /></View>
        {/* ქვედა კიდეზე ზუსტად იმდენადვე ქრება, რამდენადაც სიის უკან, ამიტომ ნაკერი არ ჩანს */}
        <Animated.View style={[styles.sky, backdrop]}><Fade color={t.bg} from="bottom" solid={0} style={{ bottom: 0, height: '70%' }} /></Animated.View>
        <Animated.View style={[styles.shade, edge]}><Fade color={t.bg} from="top" solid={0} style={{ height: 16 }} /></Animated.View>
      </Animated.View>

      {summary.list.length > 0 && (
        <Silk out={summary.out.total} income={summary.in.total} width={width} bottom={size.full - top - 124 - SILK_HEIGHT} p={p} kind={kind} quiet={selected !== null} active={active} />
      )}
      {columns.length > 0 && (
        <Animated.View style={[styles.strip, { height: stripHeight(size.columns) }, riding]}>
          <Columns ref={strip} columns={columns} height={size.columns} width={width} p={p} selected={selected} opening={opening} landed={landed} onSelect={onSelect} onScroll={onStrip} />
        </Animated.View>
      )}

      <Animated.View style={[styles.layer, { height: 124 + top, pointerEvents: 'box-none' }, pinned]}>
        <Animated.View style={[styles.sums, { top: top + 62 }, fading]}>
          {KINDS.map((k) => (
            <Sum key={k} kind={k} amount={summary[k].total} month={summary.month} size={fontSize} picked={kind} opening={opening} landed={landed} badge={k === 'in' ? incomeBadge : undefined} onPress={() => onKind(k)} />
          ))}
        </Animated.View>
        <Animated.View style={[styles.mini, { top: top + 10, left: pill + 6 }, mini]} aria-hidden>
          <View style={{ gap: 2 }}>
            {KINDS.map((k) => (
              <View key={k} style={styles.miniRow}>
                <Sign kind={k} size={14} />
                <Txt tight size={13} weight="bold" numberOfLines={1} adjustsFontSizeToFit style={{ flexShrink: 1 }}>{money(summary[k].total)}</Txt>
              </View>
            ))}
          </View>
        </Animated.View>
      </Animated.View>

      {columns.some((c) => c.prev > 0) && (
        <Animated.View style={[styles.legend, { top: top + 124 }, pinned]} aria-hidden>
          <Animated.View style={[styles.legendRow, fading]}>
            <View style={[styles.swatch, { borderColor: t.dash }]} />
            <Txt tight size={12} color={t.softOnSky}>{monthName(summary.prevMonth)}</Txt>
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
}

function Sign({ kind, size }: { kind: Kind; size: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: kind === 'in' ? '#2C8A58' : '#E2574C' }}>
      <Icon name={kind === 'in' ? 'plus' : 'minus'} size={size * 0.62} width={3.4} color="#FFFFFF" />
    </View>
  );
}

/** ერთი მხარის თანხა. დაჭერა ქვემოთ მხოლოდ მას ტოვებს, მეორე დაჭერა ყველაფერს აბრუნებს. */
function Sum({ kind, amount, month, size, picked, opening, landed, badge, onPress }: {
  kind: Kind; amount: number; month: string; size: number; picked: Kind | null; opening: boolean;
  landed: Props['landed']; badge?: Ref<ViewRef>; onPress: () => void;
}) {
  const t = useTheme();
  const income = kind === 'in';
  const name = income ? 'შემოსავალი' : 'გასავალი';
  const light = useSharedValue(1);
  const dim = picked !== null && picked !== kind;
  useEffect(() => { light.set(withTiming(dim ? 0.42 : 1, { duration: 300 })); }, [light, dim]);
  const lit = useAnimatedStyle(() => ({ opacity: light.get() }));
  return (
    <Animated.View style={lit}>
      <Press
        onPress={onPress}
        disabled={amount === 0}
        accessibilityRole="button"
        accessibilityState={{ selected: picked === kind, disabled: amount === 0 }}
        accessibilityLabel={`${monthOf(month)} ${name} ${money(amount)}`}
        accessibilityHint={picked === kind ? 'ყველა ჩანაწერის ჩვენება' : 'სიაში მხოლოდ ამის ჩვენება'}
        style={[styles.sum, income && { alignItems: 'flex-end' }]}
      >
        <View style={styles.name}>
          <Bounce beat={landed && income && (landed.face === 'income' || landed.face === 'salary') ? landed.id : 0} by={1.7}>
            <View ref={badge} collapsable={false}><Sign kind={kind} size={14} /></View>
          </Bounce>
          <Txt tight size={13} color={t.softOnSky}>{name}</Txt>
        </View>
        <Total amount={amount} opening={opening} size={size} />
      </Press>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0, top: 0 },
  sky: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  shade: { position: 'absolute', left: 0, right: 0, top: '100%', height: 16, pointerEvents: 'none' },
  strip: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sums: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', pointerEvents: 'box-none' },
  sum: { minHeight: 62, paddingHorizontal: 16, paddingTop: 4, justifyContent: 'center' },
  name: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  mini: { position: 'absolute', right: 116, height: 44, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
  miniRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legend: { position: 'absolute', right: 16, pointerEvents: 'none' },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 12, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 4 },
});
