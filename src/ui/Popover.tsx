import { StyleSheet, View } from 'react-native';
import { monthIn } from '../dates';
import { faceLabel } from '../faces';
import { money } from '../money';
import type { Side } from '../summary';
import { COLUMN } from './Columns';
import { Icon } from './Icon';
import { Press, Rise } from './motion';
import { useTheme } from './theme';
import { Txt } from './Txt';

const WIDTH = 210;
const GAP = 10;

/** არჩეული სვეტის დეტალები, სვეტის გვერდით. x — სვეტის მარცხენა კიდე ეკრანზე. */
export function Popover({ item, total, prevMonth, x, top, width, onTopic }: {
  item: Side['faces'][number]; total: number; prevMonth: string; x: number; top: number; width: number; /** კატეგორიის გვერდი */ onTopic: () => void;
}) {
  const t = useTheme();
  // გვერდი მხოლოდ ხარჯს აჩვენებს
  const income = item.face === 'income' || item.face === 'salary';
  const right = x + COLUMN.width + GAP;
  // მეორე სვეტს მარცხნივ ადგილი თითქმის არ აქვს, ამიტომ ბარათი იქ ჩნდება, სადაც მეტი ეტევა
  const space = width - right - 8;
  const fits = space >= Math.min(WIDTH, x - GAP - 8);
  return (
    <Rise
      delay={0}
      scale={0.7}
      ms={320}
      spring
      style={[styles.card, { top, maxWidth: Math.min(WIDTH, fits ? space : x - GAP - 8), backgroundColor: t.raise, boxShadow: t.shadow, transformOrigin: fits ? 'left' : 'right' }, fits ? { left: right } : { right: width - x + GAP }]}
    >
      <View style={styles.text}>
        <Txt tight size={13} color={t.soft}>{faceLabel(item.face)}</Txt>
        <Txt tight size={17} weight="bold">{money(item.total)}</Txt>
        <Txt tight size={13} color={t.soft}>{item.count} ჩანაწერი, {Math.round((item.total / total) * 100)}%</Txt>
        {item.prev > 0 && <Txt tight size={13} color={t.soft}>{monthIn(prevMonth)} {money(item.prev)}</Txt>}
      </View>
      {!income && (
        <Press onPress={onTopic} accessibilityRole="button" accessibilityLabel={`${faceLabel(item.face)}, 6 თვე და ჩანაწერები`} style={[styles.go, { borderTopColor: t.line }]}>
          <Txt tight size={14} weight="semibold" color={t.accentInk} style={{ flexShrink: 1 }}>6 თვე და ჩანაწერები</Txt>
          <Icon name="chevron-right" size={16} color={t.accentInk} />
        </Press>
      )}
    </Rise>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute', zIndex: 5, borderRadius: 20, overflow: 'hidden' },
  text: { paddingVertical: 12, paddingHorizontal: 16 },
  go: { minHeight: 44, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, paddingHorizontal: 16, borderTopWidth: 1 },
});
