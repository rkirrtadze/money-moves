import { StyleSheet } from 'react-native';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';
import { Press } from './motion';
import { C } from './theme';

/** მრგვალი ღილაკი ხატულით */
export function Round({ icon, label, onPress, size = 22, on = C.card, main, off }: { icon: IconName; label: string; onPress: () => void; size?: number; /** ფონი, თუ ბარათზე ან ფანჯარაში დგას */ on?: string; /** მთავარი მოქმედება */ main?: boolean; off?: boolean }) {
  return (
    <Press onPress={onPress} disabled={off} to={0.92} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!off }} style={[styles.round, { backgroundColor: main ? C.purple : on }, off && { opacity: 0.35 }]}>
      <Icon name={icon} size={size} color={main ? C.black : C.ink} />
    </Press>
  );
}

const styles = StyleSheet.create({ round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' } });
