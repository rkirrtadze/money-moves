import type { ReactNode, Ref } from 'react';
import { Text, View } from 'react-native';
import { monthIn, monthOf } from '../dates';
import { faceLabel, type Face } from '../faces';
import { shortLabel } from '../labels';
import { money } from '../money';
import type { Smile as SmileData } from '../smile';
import { comparison, type Kind, type Side, type Summary } from '../summary';
import { Glyph } from './Glyph';
import { Press, type ViewRef } from './motion';
import { Eyes, Smile, spans, type Slice } from './Smile';
import { depthOf, pointAt, type Frame } from './smileShape';
import { Strip, STRIP_HEIGHT, type StripRef } from './Strip';
import { C, EDGE, FACE, themed } from './theme';
import { Total } from './Total';
import { Txt } from './Txt';
import type { Point } from './where';

const FACE_HEIGHT = 336;
/** თვალები ზედა ღილაკებს 39 წერტილით შორდება */
const faceTop = (inset: number) => inset - 12;
export const headHeight = (inset: number, cards: boolean) => faceTop(inset) + FACE_HEIGHT + 44 + (cards ? STRIP_HEIGHT : 8);
const frameOf = (width: number): Frame => ({ x0: 36, x1: width - 36, y: 206 });

/** სად უნდა დაეშვას ამ კატეგორიის ახალი ხარჯი: თავის ფერზე ან, თუ ჯერ არ არის, დახარჯულის ბოლოში */
export function landing(face: Face, slices: Slice[], smile: SmileData, width: number, inset: number): Point {
  const parts = spans(slices, smile.whole);
  const mine = parts.find((p) => p.face === face);
  const { x, y } = pointAt(frameOf(width), depthOf(smile.share), mine ? (mine.from + mine.to) / 2 : parts.at(-1)?.to ?? 0);
  return { x, y: y + faceTop(inset) };
}

/** მთავარი გვერდის თავი: თვალები, დიდი თანხა, ღიმილი და კატეგორიები. */
export function HomeHead({ summary, smile, kind, picked, width, inset, opening, live, landed, strip, income, onAll, onIncome, onPick, onTopic }: {
  summary: Summary; smile: SmileData; /** null — ხარჯიც და შემოსავალიც */ kind: Kind | null; picked: Side['faces'][number] | null;
  width: number; inset: number; opening: boolean; live: boolean; landed: { face: Face; id: number } | null;
  strip: Ref<StripRef>; income: Ref<ViewRef>;
  onAll: () => void; onIncome: () => void; onPick: (face: Face) => void; onTopic: (face: Face) => void;
}) {
  const { month, isCurrent, prevMonth, out } = summary;
  const incoming = kind === 'in';
  const side = incoming ? summary.in : out;
  const slices = out.faces.filter((f) => f.total > 0);
  const cards = side.faces.filter((f) => f.total > 0);
  const frame = frameOf(width);

  const amount = picked ? picked.total : side.total;
  const name = picked ? shortLabel(picked.face) : incoming ? 'შემოსავალი' : 'ხარჯი';
  const color = picked ? C.light ? C.ink : FACE[picked.face] : incoming ? C.greenText : C.ink;
  const over = !isCurrent && smile.left === 0 ? out.total - summary.in.total : 0;

  const mine = !incoming && picked ? spans(slices, smile.whole).find((s) => s.face === picked.face) : undefined;
  const look = mine ? { x: Math.max(-6, Math.min(6, (pointAt(frame, depthOf(smile.share), (mine.from + mine.to) / 2).x - width / 2) / 22)), y: 6 } : { x: 0, y: incoming ? 7 : 0 };
  const filtered = picked !== null || incoming;
  return (
    <View style={{ height: headHeight(inset, cards.length > 0) }}>
      <View style={[styles.face, { top: faceTop(inset) }]}>
        <Smile smile={smile} slices={slices} frame={frame} width={width} height={FACE_HEIGHT + 24} picked={picked?.face ?? null} dim={incoming} opening={opening} />
        <View style={styles.eyes}><Eyes {...look} tired={isCurrent && smile.left !== null && smile.share < 0.15} beat={landed?.id ?? 0} live={live} gap={120} /></View>
        <Press
          onPress={onAll}
          disabled={!filtered}
          to={0.97}
          accessibilityRole={filtered ? 'button' : 'text'}
          accessibilityLabel={picked ? `${faceLabel(picked.face)}, ${money(amount)}` : `${monthOf(month)} ${name} ${money(amount)}`}
          accessibilityHint={filtered ? 'ყველა ჩანაწერის ჩვენება' : undefined}
          style={styles.big}
        >
          <Txt size={name.length > 10 ? 13 : 15} weight="semibold" color={C.soft} numberOfLines={1} allowFontScaling={false} style={styles.name}>{name}</Txt>
          <Total amount={amount} opening={opening} size={56} color={color} width={width - 132} />
        </Press>
        <Pill>
          {picked ? <>{picked.count} ჩანაწერი, <Text style={{ color }}>{Math.round((picked.total / side.total) * 100)}%</Text></>
            : incoming ? `${monthIn(month)} მოვიდა`
              : over > 0 ? <>შემოსავალზე <Text style={{ color: C.redText }}>{money(over)}-ით</Text> მეტი</>
                : smile.left !== null && <>დარჩა <Text style={{ color: C.purpleText }}>{money(smile.left)}</Text></>}
        </Pill>
      </View>

      <View style={[styles.under, { top: faceTop(inset) + FACE_HEIGHT }]}>
        {picked ? (
          <Press onPress={() => onTopic(picked.face)} accessibilityRole="button" accessibilityLabel={`${faceLabel(picked.face)}, 6 თვე და ჩანაწერები`} style={styles.link}>
            <Txt size={14} weight="medium" color={C.soft} numberOfLines={1}>{comparison({ total: picked.total, prev: picked.prev, isCurrent, prevMonth })?.text ?? `${monthIn(prevMonth)} არ დაგიხარჯავს`}</Txt>
            <Glyph mark="next" size={13} color={C.soft} />
          </Press>
        ) : incoming ? (
          <Press onPress={onAll} accessibilityRole="button" style={styles.link}><Sum name="ხარჯი" amount={out.total} color={C.ink} /></Press>
        ) : summary.in.total > 0 && (
          <Press ref={income} onPress={onIncome} accessibilityRole="button" accessibilityLabel={`${monthOf(month)} შემოსავალი ${money(summary.in.total)}`} accessibilityHint="სიაში მხოლოდ ამის ჩვენება" style={styles.link}>
            <Sum name="შემოსავალი" amount={summary.in.total} color={C.greenText} />
          </Press>
        )}
      </View>

      {cards.length > 0 && (
        <View style={styles.strip}>
          <Strip
            key={incoming ? 'in' : 'out'}
            ref={strip}
            items={cards.map((f) => ({ key: f.face, what: { face: f.face }, name: shortLabel(f.face), label: faceLabel(f.face), total: f.total }))}
            picked={picked?.face ?? null}
            dim
            opening={opening}
            onPick={(key) => onPick(key as Face)}
          />
        </View>
      )}
    </View>
  );
}

const Pill = ({ children }: { children: ReactNode }) => children !== false && (
  <View style={styles.pillRow}><View style={styles.pill}><Txt size={14} weight="semibold" color={C.ink} numberOfLines={1} allowFontScaling={false}>{children}</Txt></View></View>
);

const Sum = ({ name, amount, color }: { name: string; amount: number; color: string }) => (
  <Txt size={14} weight="medium" color={C.soft} numberOfLines={1}>{name} <Text style={{ color, fontSize: 15 }}>{money(amount)}</Text></Txt>
);

const styles = themed(() => ({
  face: { position: 'absolute', left: 0, right: 0, height: FACE_HEIGHT, pointerEvents: 'box-none' },
  eyes: { position: 'absolute', left: 0, right: 0, top: 105, pointerEvents: 'none' },
  big: { position: 'absolute', alignSelf: 'center', top: 112, height: 100, minWidth: 120, alignItems: 'center' },
  name: { maxWidth: 114, lineHeight: 27, marginBottom: 14 },
  pillRow: { position: 'absolute', left: 60, right: 60, top: 219, alignItems: 'center', pointerEvents: 'none' },
  pill: { height: 34, borderRadius: 12, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: C.card, ...EDGE },
  under: { position: 'absolute', left: 0, right: 0, height: 44, alignItems: 'center' },
  link: { height: 44, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 4 },
  strip: { position: 'absolute', left: 0, right: 0, bottom: 0 },
}));
