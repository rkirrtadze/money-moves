import { useColorScheme } from 'react-native';
import type { Face } from '../faces';

const light = {
  dark: false,
  bg: '#FDFDFD', ink: '#17171A', soft: '#6B6B74', line: '#ECECEF', danger: '#B3403A',
  /** მშვიდი შევსება: დღის წარწერა, თანხა, ველი */ fill: '#F2F2F4',
  /** არჩეულის მონიშვნა გადამრთველში */ pick: '#F2F2F4',
  /** ეკრანის ზემოთ აწეული ღილაკი ან ბარათი */ raise: '#FFFFFF',
  shadow: '0px 1px 2px rgba(20,20,30,0.05), 0px 6px 20px rgba(20,20,30,0.08)',
  accent: '#2F6FE4', onAccent: '#FFFFFF',
  /** აქცენტი ტექსტში */ accentInk: '#2563D6',
  income: '#23784C', incomeBg: '#DDF3E4',
  /** წინა თვე: წყვეტილი ჩარჩო და ხაზი */ dash: 'rgba(23,23,26,0.34)',
  scrim: 'rgba(10,10,14,0.36)',
};
const dark: typeof light = {
  dark: true,
  bg: '#0F0F11', ink: '#F5F5F6', soft: '#A2A2AB', line: '#2A2A2F', danger: '#F0A19B',
  fill: '#1D1D21', pick: '#2F2F35', raise: '#1C1C20', shadow: '0px 0px 0px 1px rgba(255,255,255,0.06), 0px 8px 24px rgba(0,0,0,0.5)',
  accent: '#2F6FE4', onAccent: '#FFFFFF', accentInk: '#8AB4FF',
  income: '#7FD3A2', incomeBg: '#1C3728', dash: 'rgba(255,255,255,0.4)', scrim: 'rgba(10,10,14,0.36)',
};

export type Theme = typeof light;
export const useTheme = (): Theme => (useColorScheme() === 'dark' ? dark : light);

/** კატეგორიის ფერი: ღია ფონი, მუქი ფონი (იგივე ტონი, OKLCH 0.39), სტატისტიკის ზოლი. */
const PASTEL: Record<Face, [light: string, dark: string, bar: string]> = {
  fuel: ['#FFD6C9', '#593D34', '#E99F88'],
  market: ['#D9F1C4', '#3B4B2B', '#99C46E'],
  cafe: ['#FFDFB6', '#574022', '#E3A854'],
  transport: ['#FFEFA9', '#514507', '#D1B300'],
  utilities: ['#FFF5CC', '#4C4528', '#C8B465'],
  telecom: ['#CFE5FF', '#374658', '#8FB8E7'],
  health: ['#FFD0DA', '#5A3B42', '#EC98AD'],
  home: ['#EDE1CC', '#4C4435', '#C7B18A'],
  car: ['#D5DCE8', '#40454E', '#A8B5CB'],
  clothes: ['#FFCFE6', '#5A394A', '#EB95C1'],
  beauty: ['#F5D2F7', '#4F3F50', '#D7A0D9'],
  education: ['#B1EEE7', '#2E4B49', '#5FCBC2'],
  travel: ['#B4E9FF', '#2F4954', '#68C3E6'],
  fun: ['#E1D6FF', '#48405C', '#BCA5F1'],
  gifts: ['#FFE3A3', '#56420B', '#DFAC00'],
  other: ['#E3E5E8', '#444547', '#B1B4BA'],
  unknown: ['#E9E9EC', '#454547', '#B4B4B9'],
  salary: ['#C9EFD6', '#314C3B', '#7DC79A'],
  income: ['#DDF3E4', '#3A493F', '#97C0A5'],
};
export const pastel = (t: Theme, face: Face) => PASTEL[face][t.dark ? 1 : 0];
export const barColor = (face: Face) => PASTEL[face][2];

/** ხმის ეკრანის ნათება */
export const GLOW = { base: '#2C62DC', sky: '#7DB2FF', violet: '#A48BF0', peach: '#FFC7A8' };

export const font = {
  regular: 'AFChunky-Regular',
  medium: 'AFChunky-Medium',
  semibold: 'AFChunky-SemiBold',
  bold: 'AFChunky-Bold',
};
