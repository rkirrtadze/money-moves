import { Image, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import type { Face } from '../faces';
import { pastel, useTheme } from './theme';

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
  const t = useTheme();
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: pastel(t, face) }, style]}>
      <FaceIcon face={face} size={icon} />
    </View>
  );
}
