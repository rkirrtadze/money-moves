import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { categoryOf, faceLabel } from '../faces';
import { formatAmount, money } from '../money';
import type { Topic, topPlaces } from '../stats';
import type { Side } from '../summary';
import { EntryCircle, FaceCircle } from './Face';
import { Icon } from './Icon';
import { Grow, Press } from './motion';
import { barColor, useTheme } from './theme';
import { Txt } from './Txt';

// სტატისტიკის გვერდების საერთო ნაწილები

export const round = (tetri: number) => money(Math.round(tetri / 100) * 100);

/** დიდი თანხა, თეთრი პატარა ასოებით */
export function Big({ amount, sign = '' }: { amount: number; sign?: string }) {
  const t = useTheme();
  const [whole, cents] = formatAmount(amount).split('.');
  return (
    <Txt size={40} weight="bold" accessibilityLabel={`${sign}${money(amount)}`} style={{ letterSpacing: -0.8, lineHeight: 46 }}>
      {sign}{whole}<Txt size={22} color={t.softOnSky} style={{ letterSpacing: 0 }}>{cents ? `.${cents}` : ''} ₾</Txt>
    </Txt>
  );
}

/** პერიოდის სათაური და ისრები მის გვერდებზე */
export function Arrows({ title, onTitle, onBack, onNext }: {
  title: string; /** სათაურზე დაჭერა: თვის არჩევა */ onTitle?: () => void; /** undefined — ამ მხარეს აღარაფერია */ onBack?: () => void; onNext?: () => void;
}) {
  const t = useTheme();
  const arrow = (icon: 'chevron-left' | 'chevron-right', label: string, go?: () => void) => (
    <Press onPress={go} disabled={!go} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !go }} style={[styles.arrow, { backgroundColor: t.raise, boxShadow: t.shadow, opacity: go ? 1 : 0 }]}>
      <Icon name={icon} size={20} />
    </Press>
  );
  const text = <Txt size={17} weight="bold" accessibilityRole={onTitle ? undefined : 'header'} numberOfLines={1}>{title}</Txt>;
  return (
    <View style={styles.arrows}>
      {arrow('chevron-left', 'წინა', onBack)}
      {onTitle
        ? <Press onPress={onTitle} accessibilityRole="button" accessibilityLabel={`${title}, თვის არჩევა`} style={styles.title}>{text}<Icon name="chevron-down" size={18} /></Press>
        : <View style={styles.title}>{text}</View>}
      {arrow('chevron-right', 'შემდეგი', onNext)}
    </View>
  );
}

export type BarItem = { key: string; label: string; /** ეკრანის წამკითხველისთვის */ full: string; total: number };

/** სვეტები, რომლებსაც აჭერენ. on={null} — არჩეული არაფერია და ყველა ერთნაირად ჩანს. */
export function Bars({ items, on, height, onPick }: { items: BarItem[]; on: string | null; height: number; onPick: (key: string) => void }) {
  const t = useTheme();
  const max = Math.max(1, ...items.map((i) => i.total));
  const many = items.length > 7;
  return (
    <View style={[styles.bars, { height: height + 26 }]}>
      {items.map((item, i) => {
        const picked = item.key === on;
        return (
          <Press
            key={item.key}
            onPress={() => onPick(item.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: picked }}
            accessibilityLabel={`${item.full}, ${money(item.total)}`}
            style={styles.barBox}
          >
            <Grow axis="y" play delay={many ? 20 + i * 16 : 60 + i * 40} style={[styles.bar, { width: many ? 16 : 24, height: Math.max(4, (item.total / max) * height), backgroundColor: t.bg }]}>
              <View style={{ flex: 1, backgroundColor: item.total || picked ? t.accent : t.dash, opacity: picked || (on === null && item.total) ? 1 : 0.3 }} />
            </Grow>
            <Txt tight size={many ? 12 : 13} weight={picked ? 'bold' : undefined} color={picked ? t.ink : t.soft}>{item.label}</Txt>
          </Press>
        );
      })}
    </View>
  );
}

/** განყოფილება, რომლის დიაგრამები მაშინ იზრდება, როცა ეკრანზე ჩნდება */
export function Section({ title, note, seen, children }: { title: string; note?: string; /** ეკრანის ქვედა კიდე გვერდზე */ seen: number; children: (play: boolean) => ReactNode }) {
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

export function Categories({ faces, note, before, seen, onTopic }: {
  faces: Side['faces']; note?: string; /** „წინა თვეში“; მის გარეშე ნაცრისფერი ზოლი არ ჩანს */ before?: string; seen: number; onTopic: (topic: Topic) => void;
}) {
  const t = useTheme();
  // რაზეც ამ პერიოდში არაფერი დახარჯულა, „რა შეიცვალა“ გვერდზე ჩანს
  const list = faces.filter((f) => f.total > 0);
  const max = Math.max(1, ...list.map((f) => Math.max(f.total, before ? f.prev : 0)));
  return (
    <Section title="კატეგორიები" note={before && note} seen={seen}>
      {(play) => list.map((f, i) => (
        <Press key={f.face} onPress={() => onTopic({ face: f.face })} to={0.98} accessibilityRole="button" accessibilityLabel={`${faceLabel(f.face)}, ${money(f.total)}${before ? `, ${before} ${money(f.prev)}` : ''}`} style={styles.line}>
          <FaceCircle face={f.face} />
          <View style={{ flex: 1 }}>
            <View style={styles.names}>
              <Txt weight="semibold" numberOfLines={1} style={{ flex: 1 }}>{faceLabel(f.face)}</Txt>
              <Txt weight="semibold">{money(f.total)}</Txt>
            </View>
            <Grow axis="x" play={play} delay={i * 50} style={[styles.now, { width: `${Math.max(3, (f.total / max) * 100)}%`, backgroundColor: barColor(f.face) }]} />
            {!!before && f.prev > 0 && <Grow axis="x" play={play} delay={60 + i * 50} style={[styles.prev, { width: `${(f.prev / max) * 100}%`, backgroundColor: t.dash }]} />}
          </View>
          <Icon name="chevron-right" size={18} color={t.soft} />
        </Press>
      ))}
    </Section>
  );
}

export function Places({ places, width, seen, onTopic }: { places: ReturnType<typeof topPlaces>; width: number; seen: number; onTopic: (topic: Topic) => void }) {
  const t = useTheme();
  return (
    <Section title="სად იხარჯება ყველაზე მეტი" seen={seen}>
      {() => places.map((p) => (
        <Press key={p.name} onPress={() => onTopic({ face: p.face, name: p.name })} to={0.98} accessibilityRole="button" style={styles.line}>
          <EntryCircle entry={{ name: p.name, category: categoryOf(p.face) }} />
          <View style={{ flex: 1 }}>
            <Txt size={13} color={t.soft}>{p.count === 1 ? 'ერთხელ' : `${p.count}-ჯერ, საშუალოდ ${round(p.total / p.count)}`}</Txt>
            <Txt size={17} weight="semibold" numberOfLines={1}>{p.name}</Txt>
          </View>
          <View style={[styles.amount, { backgroundColor: t.fill }]}><Txt size={16} weight="semibold">{money(p.total)}</Txt></View>
          {width >= 375 && <Icon name="chevron-right" size={18} color={t.soft} />}
        </Press>
      ))}
    </Section>
  );
}

/** ნაცრისფერი ფილა: მხოლოდ რიცხვი, არსად გადადის. ფერადი ფილები გვერდებს ხსნის. */
export function Fact({ value, label }: { value: string; label: string }) {
  const t = useTheme();
  return (
    <View accessible style={[styles.fact, { backgroundColor: t.fill }]}>
      <Txt size={20} weight="bold" numberOfLines={1} adjustsFontSizeToFit>{value}</Txt>
      <Txt size={13} color={t.soft} numberOfLines={2}>{label}</Txt>
    </View>
  );
}
export const facts = { flexDirection: 'row', flexWrap: 'wrap', gap: 10 } as const;

/** ღია ლურჯი ღილაკი სიის ან დიაგრამის ქვეშ */
export function More({ text, onPress }: { text: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Press onPress={onPress} accessibilityRole="button" style={[styles.more, { backgroundColor: t.accentBg }]}>
      <Txt weight="semibold" color={t.accentInk}>{text}</Txt>
    </Press>
  );
}

const styles = StyleSheet.create({
  arrows: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, height: 44, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center' },
  bars: { flexDirection: 'row', marginTop: 18 },
  barBox: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  bar: { borderTopLeftRadius: 6, borderTopRightRadius: 6, overflow: 'hidden' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66 },
  names: { flexDirection: 'row', gap: 8 },
  now: { height: 10, borderRadius: 5, marginTop: 5 },
  prev: { height: 5, borderRadius: 3, marginTop: 3, opacity: 0.55 },
  amount: { minHeight: 34, borderRadius: 17, paddingHorizontal: 12, justifyContent: 'center' },
  fact: { flexGrow: 1, flexBasis: '45%', borderRadius: 22, paddingVertical: 12, paddingHorizontal: 16 },
  more: { height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
});
