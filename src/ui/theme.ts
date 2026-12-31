import { useColorScheme } from 'react-native';
import type { Face } from '../faces';

const light = {
  dark: false,
  bg: '#FDFDFD', ink: '#17171A', soft: '#6B6B74', /** მშვიდი ტექსტი ცის ფონზე */ softOnSky: '#50505A', line: '#ECECEF', danger: '#B3403A',
  /** მშვიდი შევსება: დღის წარწერა, თანხა, ველი */ fill: '#F2F2F4',
  /** არჩეულის მონიშვნა გადამრთველში */ pick: '#F2F2F4',
  /** ეკრანის ზემოთ აწეული ღილაკი ან ბარათი */ raise: '#FFFFFF',
  shadow: '0px 1px 2px rgba(20,20,30,0.05), 0px 6px 20px rgba(20,20,30,0.08)',
  accent: '#2F6FE4', onAccent: '#FFFFFF',
  /** აქცენტი ტექსტში */ accentInk: '#2563D6',
  income: '#23784C', incomeBg: '#DDF3E4',
  /** წინა თვე: წყვეტილი ჩარჩო და ხაზი */ dash: 'rgba(23,23,26,0.34)',
  scrim: 'rgba(10,10,14,0.36)',
  /** ნიშნები რეგულარულ გადახდებზე: რჩევა, გაძვირდა, დაგვიანდა */
  accentBg: '#E3EDFD', up: '#9A2F1C', upBg: '#FFE3DC', late: '#6E5200', lateBg: '#FFEFC2',
};
const dark: typeof light = {
  dark: true,
  bg: '#0F0F11', ink: '#F5F5F6', soft: '#A2A2AB', softOnSky: '#B7B7C2', line: '#2A2A2F', danger: '#F0A19B',
  fill: '#1D1D21', pick: '#2F2F35', raise: '#1C1C20', shadow: '0px 0px 0px 1px rgba(255,255,255,0.06), 0px 8px 24px rgba(0,0,0,0.5)',
  accent: '#2F6FE4', onAccent: '#FFFFFF', accentInk: '#8AB4FF',
  income: '#7FD3A2', incomeBg: '#1C3728', dash: 'rgba(255,255,255,0.4)', scrim: 'rgba(10,10,14,0.36)',
  accentBg: '#1B2A47', up: '#FFB8A6', upBg: '#4A2219', late: '#F0D27A', lateBg: '#43360F',
};

export type Theme = typeof light;
export const useTheme = (): Theme => (useColorScheme() === 'dark' ? dark : light);

/** კატეგორიის ფერი ზემოდან ქვემოთ გადადის: ღია თემის წყვილი, მუქის წყვილი (იგივე ტონი, OKLCH 0.50 და 0.36), სტატისტიკის ზოლი. */
const PASTEL: Record<Face, [lightTop: string, lightBottom: string, darkTop: string, darkBottom: string, bar: string]> = {
  fuel: ['#FFDCD0', '#FEB39B', '#825749', '#573227', '#E99F88'],
  market: ['#DCF5C6', '#B3E087', '#536D3A', '#2F4517', '#99C46E'],
  cafe: ['#DADFFD', '#A1ABFB', '#585E93', '#353962', '#9BA4EF'],
  transport: ['#FFF3BF', '#F7D41E', '#746302', '#483D00', '#D1B300'],
  utilities: ['#FFF9E0', '#F0DC89', '#6F6334', '#473D11', '#C8B465'],
  telecom: ['#D7E9FE', '#A5CEFE', '#4D6581', '#2A3F56', '#8FB8E7'],
  health: ['#FFD6DE', '#FFAABE', '#84535F', '#582E39', '#EC98AD'],
  home: ['#F2E5CF', '#DEC79E', '#6E614A', '#473B27', '#C7B18A'],
  car: ['#D9E0ED', '#B7C4DB', '#5C6471', '#373D48', '#A8B5CB'],
  clothes: ['#FFD5E9', '#FEA7D4', '#84516B', '#582D44', '#EB95C1'],
  beauty: ['#FAD5FC', '#EFACF3', '#79547C', '#502F52', '#D7A0D9'],
  education: ['#B2F3EB', '#54E1D5', '#1E716B', '#034743', '#5FCBC2'],
  travel: ['#BFECFF', '#6CD7FF', '#286C85', '#024458', '#68C3E6'],
  fun: ['#E4DBFF', '#CCB7FF', '#685A87', '#41355B', '#BCA5F1'],
  gifts: ['#FFE8B4', '#FDC51C', '#7C5E00', '#4E3A00', '#DFAC00'],
  transfer: ['#F3F7C8', '#DCE46B', '#676B27', '#404304', '#BDC651'],
  transferIn: ['#E0F7E8', '#B5E0C4', '#526A5A', '#2E4335', '#97C0A5'],
  other: ['#E7E9EC', '#C9CDD2', '#616367', '#3B3D40', '#B1B4BA'],
  unknown: ['#EDEDF0', '#D0D0D6', '#636366', '#3D3D3F', '#B4B4B9'],
  salary: ['#CBF4D9', '#93E0B0', '#436F54', '#1F4630', '#7DC79A'],
  income: ['#E0F7E8', '#B5E0C4', '#526A5A', '#2E4335', '#97C0A5'],
};
/** [ზედა, ქვედა]; ფონად <Tint> ხატავს */
export const pastel = (t: Theme, face: Face): [top: string, bottom: string] => (t.dark ? [PASTEL[face][2], PASTEL[face][3]] : [PASTEL[face][0], PASTEL[face][1]]);
/** ხელფასის ბარათი: ეყოფა ან არ ეყოფა */
export const SALARY = {
  ok: [['#E3EDFD', '#CFE0FC'], ['#22375F', '#1A2947']],
  short: [['#FFE9E3', '#FFC4B4'], ['#5E352A', '#43251D']],
} as const;
export const barColor = (face: Face) => PASTEL[face][4];

/** ცა თანხის უკან: დღის დრო და სამი ლაქის ფერი, მარცხნიდან მარჯვნივ. მუქი თემა იმავე ტონებს მუქად იღებს. */
export type SkyTime = 'dawn' | 'day' | 'evening' | 'night';
type Three = [string, string, string];
const SKY: Record<SkyTime, [light: Three, dark: Three]> = {
  dawn: [['#FFBE9B', '#FFE1A0', '#FFC9D6'], ['#984B18', '#7D5E02', '#8B4D5F']],
  day: [['#9CC9FF', '#C2E2FF', '#C9C4FF'], ['#2965A6', '#406789', '#61579E']],
  evening: [['#C3A8FF', '#FFB9A6', '#9DB4FF'], ['#7146B4', '#9A4731', '#455AB7']],
  night: [['#8C9DF5', '#A493EE', '#79B3EA'], ['#4953C4', '#6847BE', '#0367AB']],
};
/** არჩეული კატეგორია ცას თავის ფერს აძლევს */
export function skyColors(t: Theme, time: SkyTime, face: Face | null): Three {
  if (!face) return SKY[time][t.dark ? 1 : 0];
  const [top, bottom] = pastel(t, face);
  return t.dark ? [top, bottom, top] : [bottom, top, bottom];
}

/** ხმის ჩაწერა ქვედა ზოლში: წყალი ზემოდან ქვემოთ და ნათება მის უკან. თეთრი წარწერა middle-ზე და front-ზე დგას. */
export const VOICE = {
  top: '#8CC2FF', back: '#5AA4FF', middle: '#2F6FE4', front: '#2257CC',
  sky: '#3E9BFF', deep: '#2A62DA', violet: '#7D7BF5',
  ink: '#FFFFFF', button: 'rgba(255,255,255,0.22)', ring: 'rgba(255,255,255,0.35)',
};
/** აბრეშუმის ძაფები დღიურის თავში: ხარჯი და შემოსავალი */
export const SILK = { out: '#EE7F63', in: '#3DAE73' };
/** ცოცხალი ფერები მიკროფონის ღილაკში, მუქად: ხატულა თეთრია */
export const MIC_GLOW = { base: '#2A62DA', sky: '#3E9BFF', violet: '#8E63F2', peach: '#F58E6B' };

export const font = {
  regular: 'AFChunky-Regular',
  medium: 'AFChunky-Medium',
  semibold: 'AFChunky-SemiBold',
  bold: 'AFChunky-Bold',
};
