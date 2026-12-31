import { ScrollView, StyleSheet, View } from 'react-native';
import { SPENDING, type CategoryId } from '../parser/categories';
import { FaceIcon } from './Face';
import { Press, Rise } from './motion';
import { Sheet, useSheet } from './Sheet';
import { useTheme } from './theme';
import { Tint } from './Tint';
import { Txt } from './Txt';

/** ხარჯის კატეგორიის არჩევა დიდი ფილებით. */
export function CategoryPicker({ selected, onPick, onClose }: { selected: CategoryId; onPick: (id: CategoryId) => void; onClose: () => void }) {
  const t = useTheme();
  const sheet = useSheet(onClose);
  return (
    <Sheet title="კატეგორია" name="კატეგორიის არჩევა" sheet={sheet} full>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View accessibilityRole="radiogroup" style={styles.grid}>
          {SPENDING.map(({ id, label }, i) => (
            <View key={id} style={styles.cell}>
              <Press
                onPress={() => { onPick(id); sheet.close(); }}
                accessibilityRole="radio"
                accessibilityState={{ checked: id === selected }}
                style={[styles.tile, { borderColor: id === selected ? t.ink : 'transparent' }]}
              >
                <Tint face={id} radius={24} style={styles.tint} />
                <Rise delay={120 + i * 28} scale={0} spring><FaceIcon face={id} size={42} /></Rise>
                <Txt size={13} weight="medium" style={{ textAlign: 'center' }}>{label}</Txt>
              </Press>
            </View>
          ))}
        </View>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -5, marginTop: 3, paddingBottom: 12 },
  cell: { width: '33.333%', padding: 5 },
  // ფერი ჩარჩოს ქვეშაც გადის
  tint: { top: -2.5, left: -2.5, right: -2.5, bottom: -2.5 },
  tile: { flexGrow: 1, minHeight: 104, borderRadius: 24, borderWidth: 2.5, paddingHorizontal: 4, paddingTop: 12, paddingBottom: 8, alignItems: 'center', gap: 6 },
});
