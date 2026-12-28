import { StyleSheet, View } from 'react-native';
import { SPENDING, type CategoryId } from '../parser/categories';
import { FaceIcon } from './Face';
import { Press, Rise } from './motion';
import { Sheet, SheetScroll, useSheet } from './Sheet';
import { useTheme } from './theme';
import { Tint } from './Tint';
import { Txt } from './Txt';

/** ხარჯის კატეგორიის არჩევა დიდი ფილებით. */
export function CategoryPicker({ selected, onPick, onClose }: { selected: CategoryId; onPick: (id: CategoryId) => void; onClose: () => void }) {
  const t = useTheme();
  const sheet = useSheet(onClose);
  return (
    <Sheet title="კატეგორია" name="კატეგორიის არჩევა" sheet={sheet} full>
      <SheetScroll>
        <View accessibilityRole="radiogroup" style={styles.grid}>
          {SPENDING.map(({ id, label }, i) => (
            <View key={id} style={styles.cell}>
              <Press
                onPress={() => { onPick(id); sheet.close(); }}
                accessibilityRole="radio"
                accessibilityState={{ checked: id === selected }}
                style={styles.tile}
              >
                <Tint face={id} radius={24} />
                {id === selected && <View style={[styles.ring, { borderColor: t.ink }]} />}
                <Rise delay={120 + i * 28} scale={0} spring><FaceIcon face={id} size={42} /></Rise>
                <Txt size={13} weight="medium" style={{ textAlign: 'center' }}>{label}</Txt>
              </Press>
            </View>
          ))}
        </View>
      </SheetScroll>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -5, marginTop: 3 },
  cell: { width: '33.333%', padding: 5 },
  ring: { ...StyleSheet.absoluteFill, borderRadius: 24, borderWidth: 2.5, pointerEvents: 'none' },
  tile: { flexGrow: 1, minHeight: 104, borderRadius: 24, paddingHorizontal: 6, paddingTop: 14, paddingBottom: 10, alignItems: 'center', gap: 6 },
});
