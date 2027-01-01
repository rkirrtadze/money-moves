import { StyleSheet } from 'react-native';
import type { CarKind } from '../car';
import type { Face } from '../faces';

// „ღიმილი“: ბრტყელი სუფთა ფერები და მათზე შავი სქელი ნახატი. თემა ორია და iPhone-ის პარამეტრს მიჰყვება:
// მუქში ბარათი ნაცრისფერია, თეთრში თეთრი და შავი კონტურით.
const both = {
  /** ნახატი და წარწერა ფერადზე */ black: '#000000',
  purple: '#A575FF', green: '#0EEC7D', yellow: '#FFE345', orange: '#FFB62E', cyan: '#20D1D1', pink: '#FF86CC', red: '#FF5470',
};
const night = {
  ...both,
  light: false, /** კონტურის სისქე */ edge: 0,
  bg: '#0C0C0C',
  /** ბარათი გვერდზე */ card: '#1F1F1F',
  /** ქვემოდან ამოსული ფანჯარა და ველი ან ფილა მასზე */ sheet: '#171717', field: '#262626',
  /** ცარიელი ლიანდაგი */ inner: '#2F2F2F', track: '#1A1A1A',
  /** ტექსტი და არჩეულის ფონი */ ink: '#F5F5F5', /** წარწერა არჩეულზე */ onInk: '#000000', soft: '#A3A3A3',
  /** წინა პერიოდი: ჯერ არ არსებული ან უკვე გასული */ dim: '#6B6B70',
  /** თვალი და შეტყობინება, ორივე თემაში თეთრი */ white: '#F5F5F5',
  /** იისფერი ტექსტი */ lilac: '#D9C8FF', /** მკრთალი იისფერი შევსება */ plum: '#2B2140',
  /** იგივე ფერები ტექსტისთვის */ greenText: '#0EEC7D', purpleText: '#A575FF', redText: '#FF5470',
  /** მანქანის გვერდი */ road: '#2F2F2F', leg: '#3A3A3A', hillFar: '#151515', hillNear: '#1E1E1E', foam: '#F5F5F5',
  /** ლოგოს კიდე */ logo: 'rgba(255,255,255,0.16)', scrim: 'rgba(0,0,0,0.62)',
};
const day: typeof night = {
  ...both,
  light: true, edge: 2.5,
  bg: '#FFFFFF', card: '#FFFFFF', sheet: '#FFFFFF', field: '#FFFFFF', inner: '#E9E9EE', track: '#FFFFFF',
  ink: '#0C0C0C', onInk: '#FFFFFF', soft: '#55555C', dim: '#9A9AA3', white: '#FFFFFF',
  lilac: '#5A22C9', plum: '#EADFFF', greenText: '#067A41', purpleText: '#6A32DC', redText: '#D01A3E',
  road: '#0C0C0C', leg: '#0C0C0C', hillFar: '#F6F6F8', hillNear: '#EDEDF1', foam: '#A9EDED',
  logo: '#0C0C0C', scrim: 'rgba(0,0,0,0.45)',
};

/** ახლანდელი თემა. paint მას ადგილზე ცვლის, ამიტომ მოდულის დონეზე მისი ფერი არ შეინახო (გარდა both-ის ფერებისა): სტილი themed-ით იქმნება. */
export const C = { ...night };
/** ბარათის, ფილისა და ღილაკის კონტური: მუქ თემაში არ ჩანს */
export const EDGE = { borderWidth: 0, borderColor: '#0C0C0C' };
/** ბარათი გვერდზე: ბრტყელი, ერთმანეთისგან 4 წერტილით დაშორებული */
export const CARD = { ...EDGE, borderRadius: 18, backgroundColor: C.card };

export const FACE: Record<Face, string> = {
  market: '#0EEC7D', car: '#FF5470', fuel: '#FFB62E', travel: '#20D1D1', cafe: '#A575FF', clothes: '#FF86CC', education: '#C5F23A',
  utilities: '#FFE345', beauty: '#D5B8FF', health: '#FF7D4F', transport: '#4FA3FF', telecom: '#8EDCFF', home: '#FFCB9A', fun: '#EE5BFF',
  gifts: '#FFA3A3', transfer: '#B6C2D9', transferIn: '#8BF5C0', cash: '#D8A36A', other: '#C9C9CF', unknown: '#F5F5F5', salary: '#0EEC7D', income: '#0EEC7D',
};

export const KIND: Record<CarKind, string> = {
  fuel: '#FFB62E', service: '#A575FF', wash: '#20D1D1', parking: '#4FA3FF', insurance: '#FF86CC', other: '#FF5470',
};

/** a-დან b-მდე გზის ნაწილი */
export const mix = (a: string, b: string, part: number) => `#${[1, 3, 5].map((i) => {
  const [x, y] = [a, b].map((c) => parseInt(c.slice(i, i + 2), 16));
  return Math.round(x + (y - x) * part).toString(16).padStart(2, '0');
}).join('')}`;

export const font = {
  regular: 'AFChunky-Regular',
  medium: 'AFChunky-Medium',
  semibold: 'AFChunky-SemiBold',
  bold: 'AFChunky-Bold',
  /** მხოლოდ ციფრები */ black: 'AFChunky-Black',
};

type Styles = Parameters<typeof StyleSheet.create>[0];
const sheets: (() => void)[] = [];
/** StyleSheet.create, რომელიც თემის შეცვლისას თავიდან იწყობა */
export function themed<T extends Styles>(make: () => T & Styles): T {
  const styles = {} as T;
  const fill = () => { Object.assign(styles, StyleSheet.create(make())); };
  fill();
  sheets.push(fill);
  return styles;
}

/** თემის შეცვლა. ნახატი თავიდან უნდა გაკეთდეს: იხილე App.tsx */
export function paint(light: boolean) {
  if (C.light === light) return;
  Object.assign(C, light ? day : night);
  EDGE.borderWidth = C.edge;
  Object.assign(CARD, EDGE, { backgroundColor: C.card });
  FACE.unknown = light ? '#DCDCE2' : '#F5F5F5';
  for (const fill of sheets) fill();
}
