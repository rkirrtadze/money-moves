import type { Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import { monthIn, monthName, monthOf } from '../dates';
import { faceLabel } from '../faces';
import { money } from '../money';
import { changes, type Topic } from '../stats';
import type { Summary } from '../summary';
import { Big } from './Big';
import { Chip } from './Glyph';
import { Icon } from './Icon';
import { Grow, Press } from './motion';
import { SidePage, type SidePageRef, type Stage } from './SidePage';
import { C, CARD, FACE } from './theme';
import { Txt } from './Txt';

type Change = ReturnType<typeof changes>['more'][number];
const times = (n: number) => (n === 0 ? 'არცერთხელ' : n === 1 ? 'ერთხელ' : `${n}-ჯერ`);

/** რომელი კატეგორია გაიზარდა ან შემცირდა მთლიან წინა თვესთან და რატომ. */
export function ChangesPage({ ref, summary, stage, covered, onTopic, onClose }: {
  ref?: Ref<SidePageRef>; summary: Summary; stage: Stage; covered: boolean; onTopic: (topic: Topic) => void; onClose: () => void;
}) {
  const { out, month, prevMonth, isCurrent } = summary;
  const { more, less } = changes(out.faces);
  const diff = out.total - out.prev;
  const max = Math.max(1, ...more.map((c) => c.diff), ...less.map((c) => -c.diff));
  const before = monthIn(prevMonth);
  const why = (c: Change) => {
    if (!c.prev) return `${before} არ დაგიხარჯავს`;
    if (c.count !== c.prevCount) return `${times(c.count)}, ${before} ${times(c.prevCount)}`;
    return c.diff > 0 ? 'იმდენჯერვე, ოღონდ უფრო ძვირად' : 'იმდენჯერვე, ოღონდ უფრო იაფად';
  };
  const note = !isCurrent ? `${monthName(month)}, წინა თვესთან შედარებით`
    : diff > 0 ? `უკვე მეტია, ვიდრე მთელ ${before}` : diff < 0 ? `დარჩა ${monthOf(prevMonth)} ჯამამდე` : `ზუსტად იმდენია, რამდენიც ${before}`;
  const line = (c: Change, i: number) => {
    // თვე ჯერ გრძელდება: „ნაკლები“ განაჩენი არ არის, ამიტომ ჩანს, რამდენია შევსებული
    const filling = isCurrent && c.diff < 0;
    const part = filling ? c.total / c.prev : Math.abs(c.diff) / max;
    return (
      <Press key={c.face} onPress={() => onTopic({ face: c.face })} to={0.98} accessibilityRole="button" style={styles.line}>
        <Chip face={c.face} />
        <View style={{ flex: 1 }}>
          <View style={styles.names}>
            <Txt weight="semibold" numberOfLines={1} style={{ flex: 1 }}>{faceLabel(c.face)}</Txt>
            <Txt weight="semibold">{filling ? 'კიდევ ' : c.diff > 0 ? '+' : '−'}{money(Math.abs(c.diff))}</Txt>
          </View>
          <View style={[styles.track, filling && { backgroundColor: C.inner }]}>
            <Grow axis="x" play delay={200 + i * 50} style={[styles.bar, { width: `${filling && !c.total ? 0 : Math.max(3, part * 100)}%`, backgroundColor: FACE[c.face] }]} />
          </View>
          <Txt size={13} color={C.soft}>{filling ? `${money(c.total)}, ${before} სულ ${money(c.prev)}` : why(c)}</Txt>
        </View>
        <Icon name="chevron-right" size={18} color={C.soft} />
      </Press>
    );
  };
  return (
    <SidePage ref={ref} title="რა შეიცვალა" stage={stage} covered={covered} onClose={onClose}>
      <Big amount={Math.abs(diff)} sign={isCurrent && diff < 0 ? '' : diff > 0 ? '+' : diff < 0 ? '−' : ''} />
      <Txt size={14} color={C.soft}>{note}</Txt>
      <View style={{ marginTop: 14 }}>
        {more.length > 0 && <View style={styles.card}><Head text={isCurrent ? 'უკვე მეტია' : 'მეტი დახარჯე'} />{more.map(line)}</View>}
        {less.length > 0 && <View style={styles.card}><Head text={isCurrent ? 'ჯერ ნაკლებია' : 'ნაკლები დახარჯე'} />{less.map(line)}</View>}
      </View>
      {!more.length && !less.length && <Txt color={C.soft} style={{ marginTop: 26, textAlign: 'center' }}>ყველა კატეგორიაში თითქმის იმდენივე დახარჯე.</Txt>}
    </SidePage>
  );
}

const Head = ({ text }: { text: string }) => <Txt size={17} weight="bold" accessibilityRole="header" style={{ marginBottom: 2 }}>{text}</Txt>;

const styles = StyleSheet.create({
  card: { ...CARD, marginTop: 4, padding: 14, paddingBottom: 8 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 76, paddingVertical: 4 },
  names: { flexDirection: 'row', gap: 8 },
  track: { height: 10, borderRadius: 3, marginVertical: 4 },
  bar: { height: 10, borderRadius: 3 },
});
