import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { CarKind } from '../car';
import type { Face } from '../faces';
import { C, EDGE, FACE, KIND } from './theme';

// შავი სქელი ნახატები ფერად ბარათებზე, 100×100 ყუთში. „fill“ მთლიანად შავია, დანარჩენი ხაზია.

type Drawing = { line?: string; fill?: string; width?: number };
const dot = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const WHEELS = dot(28, 70, 12) + dot(72, 70, 12);
const LARI: Drawing = { line: 'M87 58C87 36 70 22 50 22C30 22 13 36 13 58C13 77 28 90 50 90H88M41 6V50M59 6V50' };
const CAR: Drawing = { line: 'M8 68V50L25 45L36 25H66L79 45L92 50V68Z', fill: WHEELS };
const FUEL: Drawing = { line: 'M18 92V14H56V92M8 92H66M18 42H56M56 56H70V76H86V36L72 22' };

const FACES: Record<Face, Drawing> = {
  market: { line: 'M10 42H90L79 86H21ZM30 42L44 12M70 42L56 12M41 56V72M59 56V72' },
  car: CAR,
  fuel: FUEL,
  travel: { line: 'M12 34H88V84H12ZM35 34V16H65V34M34 34V84M66 34V84' },
  cafe: { line: 'M14 36H68V84H14ZM68 46H88V68H68M30 26V10M52 26V10' },
  clothes: { line: 'M35 16L9 32L20 52L30 46V88H70V46L80 52L91 32L65 16Q50 34 35 16Z' },
  education: { line: 'M50 20L94 42L50 64L6 42ZM24 54V80H76V54' },
  utilities: { fill: 'M58 4L20 56H46L38 96L80 40H54Z' },
  beauty: { line: 'M28 46H72V90H28ZM50 46V24M32 24H66' },
  health: { fill: 'M37 12H63V37H88V63H63V88H37V63H12V37H37Z' },
  transport: { line: 'M14 16H86V76H14ZM14 50H86M50 16V50', fill: dot(31, 80, 11) + dot(69, 80, 11) },
  telecom: { line: 'M28 8H72V92H28ZM44 76H56' },
  home: { line: 'M12 48L50 14L88 48V88H12ZM40 88V62H60V88' },
  fun: { line: 'M8 28H92V43A9 9 0 0 0 92 59V74H8V59A9 9 0 0 0 8 43ZM60 30V72' },
  gifts: { line: 'M16 48H84V90H16ZM8 28H92V48H8ZM50 28V90M50 28C42 4 20 8 26 28M50 28C58 4 80 8 74 28' },
  transfer: { line: 'M10 34H84L64 14M90 66H16L36 86' },
  transferIn: { line: 'M50 8V60M27 39L50 62L73 39M12 64V90H88V64' },
  cash: { line: 'M8 24H92V76H8Z', fill: dot(50, 50, 13) + dot(23, 50, 5) + dot(77, 50, 5) },
  other: { fill: dot(20, 50, 11) + dot(50, 50, 11) + dot(80, 50, 11) },
  unknown: { line: 'M29 35A21 21 0 1 1 57 55Q50 59 50 68', fill: dot(50, 86, 7) },
  salary: LARI,
  income: LARI,
};
const KINDS: Record<CarKind, Drawing> = {
  fuel: FUEL,
  service: { fill: 'M64 12A25 25 0 0 0 41 46L13 74A10 10 0 0 0 27 88L55 60A25 25 0 0 0 88 36L73 51L56 45L50 28Z' },
  wash: { line: 'M50 10C66 32 77 46 77 62A27 27 0 0 1 23 62C23 46 34 32 50 10ZM38 62A12 12 0 0 0 50 74' },
  parking: { line: 'M34 92V14H54A23 23 0 0 1 54 60H34', width: 13 },
  insurance: { line: 'M50 9L85 21V48C85 70 70 84 50 92C30 84 15 70 15 48V21ZM33 50L46 62L68 38' },
  other: CAR,
};
const X = 'M24 24L76 76M76 24L24 76';
const MARKS = {
  ok: { line: 'M20 52L42 74L82 30', width: 14 },
  warn: { line: 'M50 16V56', fill: dot(50, 80, 8), width: 15 },
  none: { line: X, width: 14 },
  plus: { line: 'M50 18V82M18 50H82', width: 14 },
  repeat: { line: 'M16 44A34 34 0 0 1 78 30M82 12V34H60M84 56A34 34 0 0 1 22 70M18 88V66H40' },
  // ღილაკები
  close: { line: X, width: 14 },
  back: { line: 'M64 16L30 50L64 84', width: 15 },
  next: { line: 'M36 16L70 50L36 84', width: 15 },
  down: { line: 'M16 36L50 70L84 36', width: 15 },
  settings: { fill: 'M42 18L43 6L57 6L58 18L67 22L76 14L86 24L78 33L82 42L94 43L94 57L82 58L78 67L86 76L76 86L67 78L58 82L57 94L43 94L42 82L33 78L24 86L14 76L22 67L18 58L6 57L6 43L18 42L22 33L14 24L24 14L33 22Z' + dot(50, 50, 13) },
  mic: { line: 'M50 7A14 14 0 0 1 64 21V49A14 14 0 0 1 36 49V21A14 14 0 0 1 50 7ZM20 41V50A30 30 0 0 0 80 50V41M50 80V96' },
  person: { line: 'M50 12A19 19 0 0 1 50 50A19 19 0 0 1 50 12ZM14 92V84A22 22 0 0 1 36 62H64A22 22 0 0 1 86 84V92' },
  sms: { line: 'M10 14H90V70H46L26 88V70H10ZM30 42H70' },
  trash: { line: 'M8 26H92M34 26V10H66V26M20 26L26 91H74L80 26M42 43V74M58 43V74', width: 9 },
  list: { line: 'M36 20H92M36 50H92M36 80H92', fill: 'M8 12H24V28H8ZM8 42H24V58H8ZM8 72H24V88H8Z', width: 12 },
  bars: { fill: 'M8 52H30V90H8ZM39 30H61V90H39ZM70 10H92V90H70Z' },
} satisfies Record<string, Drawing>;
export type Mark = keyof typeof MARKS;

export type Drawn = { face: Face; kind?: undefined; mark?: undefined } | { kind: CarKind; face?: undefined; mark?: undefined } | { mark: Mark; face?: undefined; kind?: undefined };
const drawingOf = (d: Drawn): Drawing => (d.face ? FACES[d.face] : d.kind ? KINDS[d.kind] : MARKS[d.mark]);
export const colorOf = (d: Drawn) => (d.face ? FACE[d.face] : d.kind ? KIND[d.kind] : C.purple);

/** მხოლოდ ნახატი. სახელი გვერდით ყოველთვის წერია, ამიტომ ეკრანის წამკითხველი მას ტოვებს. */
export function Glyph({ size = 26, color = C.black, style, ...what }: Drawn & { size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  const { line, fill, width = 10 } = drawingOf(what as Drawn);
  return (
    <View style={[{ width: size, height: size, transform: [{ rotate: '-4deg' }] }, style]} aria-hidden>
      {/* ხაზის სისქე ყუთს ოდნავ სცდება: iPhone SVG-ს თავის ჩარჩოში ჭრის */}
      <Svg width={size * 1.12} height={size * 1.12} viewBox="-6 -6 112 112" style={{ margin: -size * 0.06 }}>
        {line && <Path d={line} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" strokeLinecap={width > 12 ? 'round' : 'butt'} />}
        {fill && <Path d={fill} fill={color} />}
      </Svg>
    </View>
  );
}

/** ნახატი თავის ფერად, მომრგვალებულ კვადრატში */
export function Chip({ size = 44, glyph = size * 0.58, color, style, ...what }: Drawn & { size?: number; glyph?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.chip, { width: size, height: size, borderRadius: size * 0.32, backgroundColor: color ?? colorOf(what as Drawn), ...EDGE }, style]} aria-hidden>
      <Glyph {...(what as Drawn)} size={glyph} />
    </View>
  );
}

const styles = StyleSheet.create({ chip: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' } });
