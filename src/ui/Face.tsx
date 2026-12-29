import { Image, StyleSheet, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import { markOf } from '../brands';
import { faceOf, type Face } from '../faces';
import type { Expense } from '../types';
import { LOGOS } from './logos';
import { useTheme } from './theme';
import { Tint } from './Tint';
import { Txt } from './Txt';

const IMAGES: Record<Face, ImageSourcePropType> = {
  fuel: require('../../assets/faces/fuel.webp'),
  market: require('../../assets/faces/market.webp'),
  cafe: require('../../assets/faces/cafe.webp'),
  transport: require('../../assets/faces/transport.webp'),
  utilities: require('../../assets/faces/utilities.webp'),
  telecom: require('../../assets/faces/telecom.webp'),
  health: require('../../assets/faces/health.webp'),
  home: require('../../assets/faces/home.webp'),
  car: require('../../assets/faces/car.webp'),
  clothes: require('../../assets/faces/clothes.webp'),
  beauty: require('../../assets/faces/beauty.webp'),
  education: require('../../assets/faces/education.webp'),
  travel: require('../../assets/faces/travel.webp'),
  fun: require('../../assets/faces/fun.webp'),
  gifts: require('../../assets/faces/gifts.webp'),
  other: require('../../assets/faces/other.webp'),
  unknown: require('../../assets/faces/unknown.webp'),
  salary: require('../../assets/faces/salary.webp'),
  income: require('../../assets/faces/income.webp'),
};

/** კატეგორიის 3D ხატულა. სახელი გვერდით ყოველთვის წერია, ამიტომ ეკრანის წამკითხველი მას ტოვებს. */
export const FaceIcon = ({ face, size = 26 }: { face: Face; size?: number }) => (
  <Image source={IMAGES[face]} style={{ width: size, height: size }} fadeDuration={0} aria-hidden />
);

/** ხატულა თავისი ფერის წრეში */
export function FaceCircle({ face, size = 48, icon = 26, style }: { face: Face; size?: number; icon?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Tint face={face} radius={size / 2} />
      <FaceIcon face={face} size={icon} />
    </View>
  );
}

/** ჩანაწერის ნიშანი: ნაცნობი კომპანიის ლოგო, ადამიანის ინიციალები ან კატეგორიის ხატულა */
export function EntryCircle({ entry, size = 48, icon }: { entry: Pick<Expense, 'name' | 'category'>; size?: number; icon?: number }) {
  const t = useTheme();
  const round = { width: size, height: size, borderRadius: size / 2 };
  const mark = markOf(entry);
  if (mark && 'brand' in mark) {
    return (
      <View style={[round, { overflow: 'hidden' }]} aria-hidden>
        <Image source={LOGOS[mark.brand]} style={round} fadeDuration={0} />
        {/* თეთრი ლოგო ღია ფონზე და შავი მუქზე კიდის გარეშე იკარგება */}
        <View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, borderWidth: 1, borderColor: t.dark ? 'rgba(255,255,255,0.16)' : 'rgba(20,20,40,0.1)' }]} />
      </View>
    );
  }
  const face = faceOf(entry);
  if (!mark) return <FaceCircle face={face} size={size} icon={icon} />;
  return (
    <View style={[round, { alignItems: 'center', justifyContent: 'center' }]} aria-hidden>
      <Tint face={face} radius={size / 2} />
      <Txt tight size={Math.round(size * 0.35)} weight="semibold">{mark.initials}</Txt>
    </View>
  );
}
