import { StyleSheet } from 'react-native';
import { Glyph, type Mark } from './Glyph';
import { Press } from './motion';
import { C, EDGE } from './theme';

/** ღილაკი ნახატით: ისეთივე ბრტყელი ფილა, როგორიც კატეგორიის ნიშანი */
export function Square({ mark, label, onPress, on = C.card, main, off }: { mark: Mark; label: string; onPress: () => void; /** ფონი, თუ ფანჯარაში დგას */ on?: string; /** მთავარი მოქმედება */ main?: boolean; off?: boolean }) {
  return (
    <Press onPress={onPress} disabled={off} to={0.9} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!off }} style={[styles.square, { backgroundColor: main ? C.purple : on, ...EDGE }, off && { opacity: 0.35 }]}>
      <Glyph mark={mark} size={24} color={main ? C.black : C.ink} />
    </Press>
  );
}

const styles = StyleSheet.create({ square: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' } });
