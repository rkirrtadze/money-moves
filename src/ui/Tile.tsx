import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Press } from './motion';
import { Total } from './Total';
import { Txt } from './Txt';

/** პატარა ფილა დღიურში: სათაური, თანხა და კუთხეში ცოცხალი ნახატი. ორი ერთმანეთის გვერდით ეტევა. */
export function Tile({ title, amount, note, label, opening, tint, art, onPress }: {
  title: string; amount: number; note?: string; /** ეკრანის წამკითხველისთვის */ label: string; opening: boolean;
  tint: ReactNode; art: ReactNode; onPress: () => void;
}) {
  return (
    <Press onPress={onPress} to={0.97} accessibilityRole="button" accessibilityLabel={label} style={styles.tile}>
      {tint}
      {art}
      <Txt tight size={13} numberOfLines={1} adjustsFontSizeToFit>{title}</Txt>
      <Total amount={amount} opening={opening} size={26} />
      {note && <Txt tight size={13} numberOfLines={3} style={styles.note}>{note}</Txt>}
    </Press>
  );
}

export const TILE = { height: 132, gap: 10 };

/** ფილები ერთ რიგში; ერთი თუ არის, მთელ სიგანეს იკავებს */
export const Tiles = ({ children }: { children: ReactNode }) => <View style={styles.row}>{children}</View>;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: TILE.gap, marginTop: 10, marginBottom: 4, marginHorizontal: 16 },
  tile: { flex: 1, height: TILE.height, paddingTop: 13, paddingLeft: 16, paddingRight: 10, borderRadius: 28, overflow: 'hidden' },
  /** მარჯვნივ ჯიბე დგას */
  note: { marginTop: 1, marginRight: 56 },
});
