import { StyleSheet, View } from 'react-native';
import { SPENDING, type CategoryId } from '../parser/categories';
import { FaceIcon } from './Face';
import { Press, Rise } from './motion';
import { useTheme } from './theme';
import { Tint } from './Tint';
import { Txt } from './Txt';

/** ხარჯის კატეგორიები დიდ ფილებად */
export function CategoryGrid({ order = SPENDING, selected, still, onPick }: {
  order?: typeof SPENDING; selected?: CategoryId; /** ხატულები მოძრაობის გარეშე ჩნდება */ still?: boolean; onPick: (id: CategoryId) => void;
}) {
  const t = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={styles.grid}>
      {order.map(({ id, label }, i) => (
        <View key={id} style={styles.cell}>
          <Press
            onPress={() => onPick(id)}
            accessibilityRole="radio"
            accessibilityState={{ checked: id === selected }}
            style={styles.tile}
          >
            <Tint face={id} radius={24} />
            {id === selected && <View style={[styles.ring, { borderColor: t.ink }]} />}
            <Rise delay={still ? null : 120 + i * 28} scale={0} spring><FaceIcon face={id} size={42} /></Rise>
            <Txt size={13} weight="medium" style={{ textAlign: 'center' }}>{label}</Txt>
          </Press>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -5, marginTop: 3 },
  cell: { width: '33.333%', padding: 5 },
  ring: { ...StyleSheet.absoluteFill, borderRadius: 24, borderWidth: 2.5, pointerEvents: 'none' },
  tile: { flexGrow: 1, minHeight: 104, borderRadius: 24, paddingHorizontal: 6, paddingTop: 14, paddingBottom: 10, alignItems: 'center', gap: 6 },
});
