import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Rect } from 'react-native-svg';
import type { Note } from '../cash';
import { dayTitle } from '../dates';
import { faceOf, type Face } from '../faces';
import { money } from '../money';
import { categoryLabel } from '../parser/categories';
import type { Cash } from '../types';
import { Chip, Glyph } from './Glyph';
import { Press, SOFT } from './motion';
import { Part, Space, type Stage } from './Space';
import { Square } from './Square';
import { C, CARD, EDGE, FACE, themed } from './theme';
import { Total } from './Total';
import { Txt } from './Txt';

const HEIGHT = 128;

/** ბანკომატიდან გატანილი ნაღდი: კუპიურა, რომელსაც ჩაწერილი ყიდვები ფერად ნაჭრებად ჭრის. */
export function CashPage({ notes, today, stage, onSay, onDrop, onClose }: {
  notes: Note[]; today: string; stage: Stage; onSay: () => void; onDrop: (c: Cash) => void; onClose: () => void;
}) {
  const left = notes.reduce((n, x) => n + x.left, 0);
  const width = stage.width - 32;
  const parts = notes.flatMap((n) => n.parts).sort((a, b) => b.expense.date.localeCompare(a.expense.date) || b.expense.createdAt - a.expense.createdAt);
  return (
    <Space title="ნაღდი" from={null} stage={stage} onClose={onClose}>
      <Part order={0}>
        <View accessible style={styles.center}>
          <Txt weight="semibold" color={C.soft}>{left ? 'არ ვიცი, რაში დახარჯე' : 'ყველაფერი ჩაწერილია'}</Txt>
          <Total amount={left} opening size={58} width={width} />
        </View>
      </Part>
      {notes.map((n, i) => (
        <Part key={n.cash.id} order={1 + i} style={{ marginTop: i ? 22 : 30 }}>
          <View style={styles.head}>
            <View style={{ flex: 1 }}>
              <Txt size={16} weight="semibold">{money(n.cash.amount)} ბანკომატიდან</Txt>
              <Txt size={13} color={C.soft}>{dayTitle(n.cash.date, today)}{n.back > 0 && `. ${money(n.back)} დააბრუნე`}</Txt>
            </View>
            <Square mark="trash" label="ხარჯიდან ამოღება" onPress={() => onDrop(n.cash)} />
          </View>
          <Bill note={n} width={width} />
        </Part>
      ))}
      <Part order={2 + notes.length} style={{ marginTop: 4 }}>
        {left > 0 && (
          <Press onPress={onSay} to={0.97} accessibilityRole="button" style={styles.say}>
            <Glyph mark="mic" size={22} />
            <Txt tight size={16} weight="bold" color={C.black}>თქვი, რაში დახარჯე</Txt>
          </Press>
        )}
        {parts.length > 0 ? (
          <View style={styles.list}>
            {parts.map(({ expense: e, amount }, i) => (
              <View key={`${e.id}-${i}`} style={styles.row}>
                <Chip face={faceOf(e)} />
                <View style={{ flex: 1 }}>
                  <Txt size={13} color={C.soft} numberOfLines={1}>{categoryLabel(e.category)}</Txt>
                  <Txt size={16} weight="semibold" numberOfLines={1}>{e.name}</Txt>
                </View>
                <Txt size={16} weight="semibold">{money(amount)}</Txt>
              </View>
            ))}
          </View>
        ) : <Txt size={14} color={C.soft} style={styles.hint}>{'მაგალითად: „ბაზარი 45“.\nთანხა ნაღდს მოაკლდება, თვის ხარჯი კი იგივე დარჩება.'}</Txt>}
      </Part>
    </Space>
  );
}

/** კუპიურა: ნაჭრები მარცხნიდან კატეგორიების ფერისაა, დანარჩენი ჯერ კუპიურად რჩება */
function Bill({ note, width }: { note: Note; width: number }) {
  const faces = new Map<Face, number>();
  for (const { expense, amount } of note.parts) faces.set(faceOf(expense), (faces.get(faceOf(expense)) ?? 0) + amount);
  const pieces = [...faces].sort((a, b) => b[1] - a[1]);
  const inner = width - 2 * EDGE.borderWidth;
  const whole = note.cash.amount - note.back;
  const wide = (n: number) => (inner * n) / whole;
  const cut = wide(whole - note.left);
  const before = (i: number) => wide(pieces.slice(0, i).reduce((n, p) => n + p[1], 0));
  return (
    <View style={[styles.bill, { height: HEIGHT }]}>
      <Svg width={inner} height={HEIGHT} style={{ position: 'absolute' }}>
        <Rect x={11} y={11} width={inner - 22} height={HEIGHT - 22 - 2 * EDGE.borderWidth} rx={9} fill="none" stroke={C.black} strokeWidth={5} />
        <Circle cx={inner / 2} cy={HEIGHT / 2 - EDGE.borderWidth} r={33} fill={C.black} />
        {[40, inner - 40].map((x) => <Circle key={x} cx={x} cy={HEIGHT / 2 - EDGE.borderWidth} r={7} fill={C.black} />)}
      </Svg>
      <View style={styles.lari}><Glyph face="salary" size={34} color={FACE.cash} /></View>
      {pieces.map(([face, amount], i) => <Piece key={face} face={face} x={before(i)} width={wide(amount)} order={i} last={cut >= inner - 1 && i === pieces.length - 1} />)}
    </View>
  );
}

function Piece({ face, x, width, order, last }: { face: Face; x: number; width: number; order: number; last: boolean }) {
  const p = useSharedValue(0);
  const [first] = useState(order);
  useEffect(() => { p.set(withDelay(420 + first * 130, withTiming(1, { duration: 620, easing: SOFT }))); }, [p, first]);
  const growing = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.get()) * -(HEIGHT + 8) }] }));
  return (
    <Animated.View style={[styles.piece, { left: x, width, backgroundColor: FACE[face], borderRightWidth: last ? 0 : 4, borderRightColor: C.light ? C.ink : C.bg }, growing]}>
      {width > 30 && <Glyph face={face} size={Math.min(32, width - 14)} />}
    </Animated.View>
  );
}

const styles = themed(() => ({
  center: { alignItems: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  bill: { borderRadius: 18, overflow: 'hidden', backgroundColor: FACE.cash, ...EDGE },
  lari: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  piece: { position: 'absolute', top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  say: { height: 54, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: C.purple, ...EDGE },
  list: { ...CARD, marginTop: 4, paddingHorizontal: 14, paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 7 },
  hint: { textAlign: 'center', marginTop: 18, lineHeight: 20 },
}));
