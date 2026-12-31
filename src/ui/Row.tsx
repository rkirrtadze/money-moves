import { memo, use, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { faceOf } from '../faces';
import { isSmsId } from '../id';
import { foreignMoney, money } from '../money';
import { categoryLabel } from '../parser/categories';
import { isIncome } from '../summary';
import type { Expense } from '../types';
import { EntryCircle, FaceCircle, Subscribed } from './Face';
import { Press, type ViewRef } from './motion';
import { useTheme } from './theme';
import { Txt } from './Txt';

/** რიგის ნაწილები: გასწორების ფანჯარა მათგან იშლება */
export type RowParts = Record<'row' | 'face' | 'name' | 'amount', ViewRef | null>;

/** ერთი ჩანაწერი სიაში. */
export const Row = memo(function Row({ expense: e, note, onOpen }: { expense: Expense; /** კატეგორიის ნაცვლად, სადაც ის ისედაც ჩანს */ note?: string; onOpen: (e: Expense, parts: RowParts) => void }) {
  const t = useTheme();
  const parts = useRef<RowParts>({ row: null, face: null, name: null, amount: null });
  const part = (name: keyof RowParts) => (node: ViewRef | null) => { parts.current[name] = node; };
  const income = isIncome(e);
  const face = faceOf(e);
  const subscribed = use(Subscribed).has(e.id);
  return (
    <Press ref={part('row')} onPress={() => onOpen(e, parts.current)} to={0.98} accessibilityRole="button" accessibilityHint="გასწორება ან წაშლა" style={styles.row}>
      <View ref={part('face')} collapsable={false}>{subscribed ? <EntryCircle entry={e} /> : <FaceCircle face={face} />}</View>
      <View style={{ flex: 1 }}>
        <View style={styles.note}>
          <Txt size={13} weight={face === 'unknown' && !note ? 'medium' : undefined} color={face === 'unknown' && !note ? t.accentInk : t.soft} numberOfLines={1} style={{ flexShrink: 1 }}>
            {note ?? (face === 'unknown' ? 'აირჩიე კატეგორია' : categoryLabel(e.category))}
          </Txt>
          {/* გრძელი სახელი მოიჭრება, ნიშანი კი მთლიანად ჩანს */}
          {isSmsId(e.id) && <Txt size={13} color={t.soft} style={{ flexShrink: 0 }}>{'\u00A0·\u00A0SMS'}</Txt>}
        </View>
        <View ref={part('name')} collapsable={false}><Txt size={17} weight="semibold" numberOfLines={1}>{e.name}</Txt></View>
      </View>
      <View ref={part('amount')} collapsable={false} style={[styles.amount, { backgroundColor: income ? t.incomeBg : t.fill }, e.foreign && styles.two]}>
        <Txt size={16} weight="semibold" color={income ? t.income : undefined}>{income ? '+' : '−'}{money(e.amount)}</Txt>
        {e.foreign && <Txt size={12} color={t.soft} style={styles.foreign}>{foreignMoney(e.foreign.currency, e.foreign.amount)}</Txt>}
      </View>
    </Press>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66, paddingVertical: 8 },
  note: { flexDirection: 'row' },
  amount: { minHeight: 34, borderRadius: 17, paddingHorizontal: 12, justifyContent: 'center' },
  foreign: { textAlign: 'right', lineHeight: 14 },
  two: { paddingVertical: 5 },
});
