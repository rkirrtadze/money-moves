import { createContext } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { brandOf } from '../brands';
import { faceOf } from '../faces';
import type { Expense } from '../types';
import { Chip } from './Glyph';
import { LOGOS } from './logos';
import { C } from './theme';

/** გამოწერების ჩანაწერები (id): სიაში ლოგო მხოლოდ მათ აქვთ, რომ დღიური ზედმეტად ჭრელი არ იყოს */
export const Subscribed = createContext<ReadonlySet<string>>(new Set());

/** რეგულარული გადახდის ნიშანი: ნაცნობი კომპანიის ლოგო ან კატეგორიის ნახატი */
export function EntryChip({ entry, size = 44 }: { entry: Pick<Expense, 'name' | 'category'>; size?: number }) {
  const brand = brandOf(entry.name);
  if (!brand) return <Chip face={faceOf(entry)} size={size} />;
  const shape = { width: size, height: size, borderRadius: size * 0.32 };
  return (
    <View style={[shape, { overflow: 'hidden' }]} aria-hidden>
      <Image source={LOGOS[brand]} style={shape} fadeDuration={0} />
      {/* ლოგო ფონს კიდის გარეშე ერევა: შავი მუქს, თეთრი თეთრს */}
      <View style={[StyleSheet.absoluteFill, { borderRadius: size * 0.32, borderWidth: C.edge || 1, borderColor: C.logo }]} />
    </View>
  );
}
