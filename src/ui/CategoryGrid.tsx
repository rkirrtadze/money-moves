import { StyleSheet, View } from 'react-native';
import { SPENDING, type CategoryId } from '../parser/categories';
import { Glyph } from './Glyph';
import { Press, Rise } from './motion';
import { C, FACE } from './theme';
import { Txt } from './Txt';

/** ხარჯის კატეგორიები დიდ ფერად ფილებად */
export function CategoryGrid({ order = SPENDING, selected, still, onPick }: {
  order?: typeof SPENDING; selected?: CategoryId; /** ფილები მოძრაობის გარეშე ჩნდება */ still?: boolean; onPick: (id: CategoryId) => void;
}) {
  return (
    <View accessibilityRole="radiogroup" style={styles.grid}>
      {order.map(({ id, label }, i) => (
        <Rise key={id} delay={still ? null : 60 + i * 24} scale={0.8} ms={380} spring style={styles.cell}>
          <Press
            onPress={() => onPick(id)}
            accessibilityRole="radio"
            accessibilityState={{ checked: id === selected }}
            style={[styles.tile, { backgroundColor: FACE[id], borderColor: id === selected || C.light ? C.ink : FACE[id], borderWidth: C.light ? id === selected ? 6 : C.edge : 3 }]}
          >
            <Glyph face={id} size={36} />
            <Txt size={13} weight="semibold" color={C.black} style={{ textAlign: 'center' }}>{label}</Txt>
          </Press>
        </Rise>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -2, marginTop: 4 },
  cell: { width: '33.333%', padding: 2 },
  // არჩეულს სქელი ჩარჩო აქვს; მუქ თემაში სხვასაც აქვს, თავის ფერად, რომ ზომა არ იცვლებოდეს
  tile: { flexGrow: 1, minHeight: 98, borderRadius: 18, paddingHorizontal: 3, paddingTop: 12, paddingBottom: 8, alignItems: 'center', justifyContent: 'space-between', gap: 6 },
});
