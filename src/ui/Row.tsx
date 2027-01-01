import { memo, use, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { faceOf } from '../faces';
import { isSmsId } from '../id';
import { foreignMoney, money } from '../money';
import { categoryLabel } from '../parser/categories';
import { isIncome } from '../summary';
import type { Expense } from '../types';
import { EntryChip, Subscribed } from './Face';
import { Chip } from './Glyph';
import { Press, type ViewRef } from './motion';
import { C } from './theme';
import { Txt } from './Txt';

/** რიგის ნაწილები: გასწორების ფანჯარა მათგან იშლება */
export type RowParts = Record<'row' | 'face' | 'name' | 'amount', ViewRef | null>;

/** ერთი ჩანაწერი სიაში. */
export const Row = memo(function Row({ expense: e, note, onOpen }: { expense: Expense; /** კატეგორიის ნაცვლად, სადაც ის ისედაც ჩანს */ note?: string; onOpen: (e: Expense, parts: RowParts) => void }) {
  const parts = useRef<RowParts>({ row: null, face: null, name: null, amount: null });
  const part = (name: keyof RowParts) => (node: ViewRef | null) => { parts.current[name] = node; };
  const income = isIncome(e);
  const face = faceOf(e);
  const nameless = face === 'unknown' && !note;
  const subscribed = use(Subscribed).has(e.id);
  return (
    <Press ref={part('row')} onPress={() => onOpen(e, parts.current)} to={0.98} accessibilityRole="button" accessibilityHint="გასწორება ან წაშლა" style={styles.row}>
      <View ref={part('face')} collapsable={false}>{subscribed ? <EntryChip entry={e} /> : <Chip face={face} />}</View>
      <View style={{ flex: 1 }}>
        <View style={styles.note}>
          <Txt size={13} weight={nameless ? 'medium' : undefined} color={nameless ? C.purpleText : C.soft} numberOfLines={1} style={{ flexShrink: 1 }}>
            {note ?? (nameless ? 'აირჩიე კატეგორია' : e.named ? `${money(e.named)} უკვე ჩაწერილია` : e.category === 'cash' ? 'ბანკომატი' : categoryLabel(e.category))}
          </Txt>
          {/* გრძელი სახელი მოიჭრება, ნიშანი კი მთლიანად ჩანს */}
          {isSmsId(e.id) && !e.named && <Txt size={13} color={C.soft} style={{ flexShrink: 0 }}>{'\u00A0·\u00A0SMS'}</Txt>}
        </View>
        <View ref={part('name')} collapsable={false}><Txt size={16} weight="semibold" numberOfLines={1}>{e.name}</Txt></View>
      </View>
      <View ref={part('amount')} collapsable={false} style={styles.amount}>
        <Txt size={16} weight="semibold" color={income ? C.greenText : undefined}>{income ? '+' : '−'}{money(e.amount)}</Txt>
        {e.foreign && <Txt size={12} color={C.soft}>{foreignMoney(e.foreign.currency, e.foreign.amount)}</Txt>}
      </View>
    </Press>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 7 },
  note: { flexDirection: 'row' },
  amount: { alignItems: 'flex-end' },
});
