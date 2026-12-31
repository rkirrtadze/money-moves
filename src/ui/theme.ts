import type { CarKind } from '../car';
import type { Face } from '../faces';

// „ღიმილი“: შავი ფონი, ბრტყელი სუფთა ფერები და მათზე შავი სქელი ნახატი. თემა ერთია, მუქი.
export const C = {
  bg: '#0C0C0C',
  /** ბარათი გვერდზე */ card: '#1F1F1F',
  /** ქვემოდან ამოსული ფანჯარა და ველი ან ფილა მასზე */ sheet: '#171717', field: '#262626',
  /** ცარიელი ლიანდაგი, არჩეულის ფონი */ inner: '#2F2F2F',
  ink: '#F5F5F5', soft: '#A3A3A3',
  /** წინა პერიოდი: ჯერ არ არსებული ან უკვე გასული */ dim: '#6B6B70',
  /** ნახატი და წარწერა ფერადზე */ black: '#000000',
  purple: '#A575FF', /** იისფერი ტექსტი მუქზე */ lilac: '#D9C8FF', /** ღია იისფერი შევსება */ plum: '#2B2140',
  green: '#0EEC7D', yellow: '#FFE345', orange: '#FFB62E', cyan: '#20D1D1', pink: '#FF86CC', red: '#FF5470',
  scrim: 'rgba(0,0,0,0.62)',
};

export const FACE: Record<Face, string> = {
  market: '#0EEC7D', car: '#FF5470', fuel: '#FFB62E', travel: '#20D1D1', cafe: '#A575FF', clothes: '#FF86CC', education: '#C5F23A',
  utilities: '#FFE345', beauty: '#D5B8FF', health: '#FF7D4F', transport: '#4FA3FF', telecom: '#8EDCFF', home: '#FFCB9A', fun: '#EE5BFF',
  gifts: '#FFA3A3', transfer: '#B6C2D9', transferIn: '#8BF5C0', other: '#C9C9CF', unknown: '#F5F5F5', salary: '#0EEC7D', income: '#0EEC7D',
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

/** ბარათი გვერდზე: ბრტყელი, ერთმანეთისგან 4 წერტილით დაშორებული */
export const CARD = { borderRadius: 18, backgroundColor: C.card } as const;
