import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { faceLabel } from '../faces';
import { money } from '../money';
import type { Topic, topPlaces } from '../stats';
import type { Side } from '../summary';
import { Chip, Glyph } from './Glyph';
import { Grow, Press } from './motion';
import { Square } from './Square';
import { C, CARD, EDGE, FACE, themed } from './theme';
import { Txt } from './Txt';

// სტატისტიკის გვერდების საერთო ნაწილები

export const round = (tetri: number) => money(Math.round(tetri / 100) * 100);

/** პერიოდის სათაური და ისრები მის გვერდებზე */
export function Arrows({ title, onTitle, onBack, onNext }: {
  title: string; /** სათაურზე დაჭერა: თვის არჩევა */ onTitle?: () => void; /** undefined — ამ მხარეს აღარაფერია */ onBack?: () => void; onNext?: () => void;
}) {
  const text = <Txt size={17} weight="bold" accessibilityRole={onTitle ? undefined : 'header'} numberOfLines={1}>{title}</Txt>;
  return (
    <View style={styles.arrows}>
      {onBack ? <Square mark="back" label="წინა" onPress={onBack} /> : <View style={styles.none} />}
      {onTitle
        ? <Press onPress={onTitle} accessibilityRole="button" accessibilityLabel={`${title}, თვის არჩევა`} style={styles.title}>{text}<Glyph mark="down" size={14} color={C.ink} /></Press>
        : <View style={styles.title}>{text}</View>}
      {onNext ? <Square mark="next" label="შემდეგი" onPress={onNext} /> : <View style={styles.none} />}
    </View>
  );
}

export type BarItem = { key: string; label: string; /** ეკრანის წამკითხველისთვის */ full: string; total: number };

/** სვეტები, რომლებსაც აჭერენ. on={null} — არჩეული არაფერია და ყველა ერთნაირად ჩანს. */
export function Bars({ items, on, height, color = C.purple, onPick }: { items: BarItem[]; on: string | null; height: number; color?: string; onPick: (key: string) => void }) {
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
            <Grow axis="y" play delay={many ? 20 + i * 16 : 60 + i * 40} style={[styles.bar, { height: Math.max(6, (item.total / max) * height), backgroundColor: item.total && (picked || on === null) ? color : C.inner, ...EDGE }]} />
            <Txt tight size={many ? 12 : 13} weight={picked ? 'bold' : undefined} color={picked ? C.ink : C.soft}>{item.label}</Txt>
          </Press>
        );
      })}
    </View>
  );
}

/** განყოფილების ბარათი. მისი დიაგრამები მაშინ იზრდება, როცა ეკრანზე ჩნდება. */
export function Section({ title, note, seen, children }: { title: string; note?: string; /** ეკრანის ქვედა კიდე გვერდზე */ seen: number; children: (play: boolean) => ReactNode }) {
  const [y, setY] = useState(Infinity);
  return (
    <View onLayout={(e) => setY(e.nativeEvent.layout.y)} style={styles.section}>
      <Txt size={17} weight="bold" accessibilityRole="header">{title}</Txt>
      {!!note && <Txt size={13} color={C.soft} style={{ marginTop: 2 }}>{note}</Txt>}
      <View style={{ marginTop: 8 }}>{children(seen > y + 160)}</View>
    </View>
  );
}

export function Categories({ faces, note, before, seen, onTopic }: {
  faces: Side['faces']; note?: string; /** „წინა თვეში“; მის გარეშე ნაცრისფერი ზოლი არ ჩანს */ before?: string; seen: number; onTopic: (topic: Topic) => void;
}) {
  // რაზეც ამ პერიოდში არაფერი დახარჯულა, „რა შეიცვალა“ გვერდზე ჩანს
  const list = faces.filter((f) => f.total > 0);
  const max = Math.max(1, ...list.map((f) => Math.max(f.total, before ? f.prev : 0)));
  return (
    <Section title="კატეგორიები" note={before && note} seen={seen}>
      {(play) => list.map((f, i) => (
        <Press key={f.face} onPress={() => onTopic({ face: f.face })} to={0.98} accessibilityRole="button" accessibilityLabel={`${faceLabel(f.face)}, ${money(f.total)}${before ? `, ${before} ${money(f.prev)}` : ''}`} style={styles.line}>
          <Chip face={f.face} />
          <View style={{ flex: 1 }}>
            <View style={styles.names}>
              <Txt weight="semibold" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={{ flex: 1 }}>{faceLabel(f.face)}</Txt>
              <Txt weight="semibold">{money(f.total)}</Txt>
            </View>
            <Grow axis="x" play={play} delay={i * 50} style={[styles.now, { width: `${Math.max(3, (f.total / max) * 100)}%`, backgroundColor: FACE[f.face] }]} />
            {!!before && f.prev > 0 && <Grow axis="x" play={play} delay={60 + i * 50} style={[styles.prev, { width: `${(f.prev / max) * 100}%` }]} />}
          </View>
          <Glyph mark="next" size={14} color={C.soft} />
        </Press>
      ))}
    </Section>
  );
}

export function Places({ places, width, seen, onTopic }: { places: ReturnType<typeof topPlaces>; width: number; seen: number; onTopic: (topic: Topic) => void }) {
  // თვეში მხოლოდ ნაღდი თუა, ადგილი ჯერ არცერთი ვიცით
  if (!places.length) return null;
  return (
    <Section title="სად ხარჯავ ყველაზე მეტს" seen={seen}>
      {() => places.map((p) => (
        <Press key={p.name} onPress={() => onTopic({ face: p.face, name: p.name })} to={0.98} accessibilityRole="button" style={styles.line}>
          <Chip face={p.face} />
          <View style={{ flex: 1 }}>
            <Txt size={13} color={C.soft}>{p.count === 1 ? 'ერთხელ' : `${p.count}-ჯერ, საშუალოდ ${round(p.total / p.count)}`}</Txt>
            <Txt size={16} weight="semibold" numberOfLines={1}>{p.name}</Txt>
          </View>
          <Txt size={16} weight="semibold">{money(p.total)}</Txt>
          {width >= 375 && <Glyph mark="next" size={14} color={C.soft} />}
        </Press>
      ))}
    </Section>
  );
}

/** მუქი ფილა: მხოლოდ რიცხვი, არსად გადადის. ფერადი ფილები გვერდებს ხსნის. */
export function Fact({ value, label, on = C.field }: { value: string; label: string; on?: string }) {
  return (
    <View accessible style={[styles.fact, { backgroundColor: on }]}>
      <Txt size={20} weight="bold" numberOfLines={1} adjustsFontSizeToFit>{value}</Txt>
      <Txt size={13} color={C.soft} numberOfLines={2}>{label}</Txt>
    </View>
  );
}
export const facts = { flexDirection: 'row', flexWrap: 'wrap', gap: 4 } as const;

/** ღილაკი სიის ან დიაგრამის ქვეშ */
export function More({ text, onPress }: { text: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} accessibilityRole="button" style={styles.more}>
      <Txt weight="semibold" color={C.lilac}>{text}</Txt>
    </Press>
  );
}

const styles = themed(() => ({
  arrows: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  none: { width: 44 },
  title: { flex: 1, height: 44, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center' },
  bars: { flexDirection: 'row', gap: 5, marginTop: 18 },
  barBox: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  bar: { alignSelf: 'stretch', borderRadius: 8 },
  section: { ...CARD, marginTop: 4, padding: 14 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62 },
  names: { flexDirection: 'row', gap: 8 },
  now: { height: 10, borderRadius: 3, marginTop: 5 },
  prev: { height: 4, borderRadius: 2, marginTop: 3, backgroundColor: C.dim },
  fact: { ...EDGE, flexGrow: 1, flexBasis: '45%', borderRadius: 14, paddingVertical: 11, paddingHorizontal: 14 },
  more: { height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 8, backgroundColor: C.plum, ...EDGE },
}));
