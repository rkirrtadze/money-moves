import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { faceOf } from '../faces';
import { isSmsId } from '../id';
import { foreignMoney, money } from '../money';
import { categoryLabel } from '../parser/categories';
import { isIncome } from '../summary';
import type { Expense } from '../types';
import { FaceCircle } from './Face';
import { Press } from './motion';
import { useTheme } from './theme';
import { Txt } from './Txt';

/** ერთი ჩანაწერი სიაში. */
export const Row = memo(function Row({ expense: e, onOpen }: { expense: Expense; onOpen: (e: Expense) => void }) {
  const t = useTheme();
  const income = isIncome(e);
  const face = faceOf(e);
  return (
    <Press onPress={() => onOpen(e)} to={0.98} accessibilityRole="button" accessibilityHint="გასწორება ან წაშლა" style={styles.row}>
      <FaceCircle face={face} />
      <View style={{ flex: 1 }}>
        <Txt size={13} color={t.soft} numberOfLines={1}>
          {face === 'unknown' ? <Txt size={13} weight="medium" color={t.accentInk}>აირჩიე კატეგორია</Txt> : categoryLabel(e.category)}
          {isSmsId(e.id) ? ' · SMS' : ''}
        </Txt>
        <Txt size={17} weight="semibold" numberOfLines={1}>{e.name}</Txt>
      </View>
      <View style={[styles.amount, { backgroundColor: income ? t.incomeBg : t.fill }, e.foreign && styles.two]}>
        <Txt size={16} weight="semibold" color={income ? t.income : undefined}>{income ? '+' : '−'}{money(e.amount)}</Txt>
        {e.foreign && <Txt size={12} color={t.soft} style={styles.foreign}>{foreignMoney(e.foreign.currency, e.foreign.amount)}</Txt>}
      </View>
    </Press>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66, paddingVertical: 8 },
  amount: { minHeight: 34, borderRadius: 17, paddingHorizontal: 12, justifyContent: 'center' },
  foreign: { textAlign: 'right', lineHeight: 14 },
  two: { paddingVertical: 5 },
});
