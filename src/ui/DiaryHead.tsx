import { useState, type ReactNode, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { monthName, monthOf } from '../dates';
import type { Face } from '../faces';
import { formatAmount, money } from '../money';
import { comparison, type Kind, type Summary } from '../summary';
import { Columns, stripHeight, type Column, type ColumnsRef } from './Columns';
import { Fade } from './Fade';
import { Icon } from './Icon';
import { Bounce, Highlight, Press, useBoxes, type ViewRef } from './motion';
import { Sky } from './Sky';
import { useTheme } from './theme';
import { Total } from './Total';
import { Txt } from './Txt';

/** ზომები დიზაინიდან; სვეტების გარეშე თავი დაბალია */
export function headSize(top: number, screen: number, hasColumns: boolean) {
  const columns = Math.max(120, Math.min(230, screen * 0.265));
  const full = Math.round(top + (hasColumns ? 258 + columns : 234));
  const folded = top + (hasColumns ? 134 : 66);
  return { columns, full, folded, range: full - folded };
}

/** ცა ორივე გვერდზე ერთი სიმაღლისაა, ცარიელ თვეშიც */
export const skyHeight = (top: number, screen: number) => headSize(top, screen, true).full;

type Props = {
  summary: Summary;
  today: string;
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
  selected: Face | null;
  landed: { face: Face; id: number } | null;
  strip: Ref<ColumnsRef>;
  incomeBadge: Ref<ViewRef>;
  onKind: (k: Kind) => void;
  onSelect: (face: Face) => void;
  onStrip: (x: number) => void;
};

/** დღიურის თავი: ჯამი, შედარება, ხარჯი/შემოსავალი და სვეტები. სიის ჩამოწევისას ზედა ზოლში იკეცება. */
export function DiaryHead({ summary, today, kind, columns, size, top, width, pill, scroll, sky, opening, selected, landed, strip, incomeBadge, onKind, onSelect, onStrip }: Props) {
  const t = useTheme();
  const shown = kind ?? 'out';
  const income = shown === 'in';
  const { total } = summary[shown];
  const change = comparison(summary, shown, today);
  const [totalWidth, setTotalWidth] = useState(0);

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

  // ძალიან დიდი თანხა ეკრანზე რომ დაეტიოს: ციფრი დაახლოებით 0.68 em-ია, თეთრი და ₾ ნახევარი ზომით
  const [whole, cents] = formatAmount(total).split('.');
  const fontSize = Math.min(width < 374 ? 46 : 54, (width - 32) / ((whole.length + (income ? 1 : 0)) * 0.68 + (cents ? 1.6 : 0.6)));
  // შეკუმშული ჯამი თვის ღილაკსა და პარამეტრებს შორის ჯდება
  const room = { from: pill + 6, to: width - 116 };
  const small = Math.min(0.4, totalWidth ? (room.to - room.from) / totalWidth : 0.4);
  const shift = (room.from + room.to) / 2 - width / 2;
  const folding = useAnimatedStyle(() => ({
    transform: [{ translateX: shift * p.get() }, { translateY: -81 * p.get() }, { scale: 1 - p.get() * (1 - small) }],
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

      {columns.length > 0 && (
        <Animated.View style={[styles.strip, { height: stripHeight(size.columns) }, riding]}>
          <Columns ref={strip} columns={columns} height={size.columns} width={width} p={p} selected={selected} opening={opening} landed={landed} onSelect={onSelect} onScroll={onStrip} />
        </Animated.View>
      )}

      <Animated.View style={[styles.layer, { height: 222 + top, pointerEvents: 'box-none' }, pinned]}>
        <Animated.View style={[styles.centre, { top: top + 66, pointerEvents: 'none' }, fading]} aria-hidden>
          <Txt tight size={13} color={t.softOnSky}>{monthOf(summary.month)} {income ? 'შემოსავალი' : 'ხარჯი'}</Txt>
        </Animated.View>
        <Animated.View
          accessible
          accessibilityLabel={`${monthOf(summary.month)} ${income ? 'შემოსავალი' : 'ხარჯი'} ${money(total)}. ${change?.text ?? ''}`}
          style={[styles.centre, { top: top + 83, height: 60, justifyContent: 'center', pointerEvents: 'none' }, folding]}
        >
          <Total amount={total} income={income} opening={opening} size={fontSize} onWidth={setTotalWidth} />
        </Animated.View>
        <Animated.View style={[styles.centre, styles.compare, { top: top + 146 }, fading]} aria-hidden>
          {change && change.diff !== 0 && <Icon name={change.diff > 0 ? 'arrow-up-right' : 'arrow-down-right'} size={15} color={t.softOnSky} />}
          <Txt tight size={width < 374 ? 12 : 13} color={t.softOnSky} numberOfLines={1} adjustsFontSizeToFit style={{ flexShrink: 1 }}>{change?.text}</Txt>
        </Animated.View>
        <Animated.View style={[styles.centre, { top: top + 174, pointerEvents: 'box-none' }, fading]}>
          <Kinds summary={summary} kind={kind} incomeBadge={incomeBadge} landed={landed} onKind={onKind} />
        </Animated.View>
      </Animated.View>

      {columns.length > 2 && (
        <Animated.View style={[styles.legend, { top: top + 228 }, pinned]} aria-hidden>
          <Animated.View style={[styles.legendRow, fading]}>
            <View style={[styles.swatch, { borderColor: t.dash }]} />
            <Txt tight size={12} color={t.softOnSky}>{monthName(summary.prevMonth)}{summary.isCurrent ? `, 1–${Number(today.slice(8))}` : ''}</Txt>
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
}

function Kinds({ summary, kind, incomeBadge, landed, onKind }: Pick<Props, 'summary' | 'kind' | 'incomeBadge' | 'landed' | 'onKind'>) {
  const t = useTheme();
  const { boxes, measure } = useBoxes(2);
  const option = (k: Kind, i: number, badge: ReactNode) => (
    <Press
      onPress={() => onKind(k)}
      onLayout={measure(i)}
      accessibilityRole="button"
      accessibilityState={{ selected: kind === k }}
      accessibilityLabel={`${k === 'in' ? 'შემოსავალი +' : 'ხარჯი −'}${money(summary[k].total)}`}
      accessibilityHint={kind === k ? 'ყველა ჩანაწერის ჩვენება' : 'სიაში მხოლოდ ამის ჩვენება'}
      style={styles.kind}
    >
      {badge}
      <Txt tight weight="semibold">{money(summary[k].total)}</Txt>
    </Press>
  );
  return (
    <View style={[styles.kinds, { backgroundColor: t.raise, boxShadow: t.shadow }]}>
      <Highlight box={kind ? boxes[kind === 'out' ? 0 : 1] : null} color={t.pick} />
      {option('out', 0, <View style={[styles.badge, { backgroundColor: '#E2574C' }]}><Icon name="minus" size={10} width={3.4} color="#FFFFFF" /></View>)}
      {option('in', 1, (
        <Bounce beat={landed && (landed.face === 'income' || landed.face === 'salary') ? landed.id : 0} by={1.7}>
          <View ref={incomeBadge} style={[styles.badge, { backgroundColor: '#2C8A58' }]}><Icon name="plus" size={10} width={3.4} color="#FFFFFF" /></View>
        </Bounce>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0, top: 0 },
  sky: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  shade: { position: 'absolute', left: 0, right: 0, top: '100%', height: 16, pointerEvents: 'none' },
  strip: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  centre: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  compare: { left: 12, right: 12, height: 18, flexDirection: 'row', justifyContent: 'center', gap: 4, pointerEvents: 'none' },
  kinds: { flexDirection: 'row', borderRadius: 24, paddingHorizontal: 4, height: 48, alignItems: 'center' },
  kind: { height: 44, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 7 },
  badge: { width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  legend: { position: 'absolute', right: 16, pointerEvents: 'none' },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 12, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 4 },
});
