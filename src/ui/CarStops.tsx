import type { ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { brandOf, type Brand } from '../brands';
import type { CarKind, CarStop } from '../car';
import type { Face } from '../faces';
import { money } from '../money';
import { EntryCircle, FaceIcon } from './Face';
import { LOGOS } from './logos';
import { useTheme } from './theme';
import { Tint } from './Tint';
import { Txt } from './Txt';

/** რომელი კატეგორიის ფერი აქვს სახეობას */
export const KIND_FACE: Record<CarKind, Face> = { fuel: 'fuel', service: 'telecom', wash: 'cafe', parking: 'transport', insurance: 'health', other: 'car' };

const WRENCH = 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z';

const OWN: Partial<Record<CarKind, { top: string; bottom: string; art: ReactNode }>> = {
  service: { top: '#7D93BD', bottom: '#3F5583', art: <Path d={WRENCH} fill="url(#service)" stroke="url(#service)" strokeWidth={1.6} strokeLinejoin="round" /> },
  wash: { top: '#7CC4FF', bottom: '#2F6FE4', art: (
    <G>
      <Path d="M11 3C15 8 17.5 11 17.5 14.8A6.6 6.6 0 0 1 4.4 14.8C4.4 11 7 8 11 3Z" fill="url(#wash)" />
      <Path d="M7.6 14.6a3.4 3.4 0 0 0 2.6 3.2" fill="none" stroke="#FFFFFF" strokeWidth={1.7} strokeLinecap="round" opacity={0.85} />
      <Circle cx={19} cy={7} r={2.7} fill="#FFFFFF" stroke="#6FB2F5" strokeWidth={1.2} />
      <Circle cx={20.4} cy={12.6} r={1.6} fill="#FFFFFF" stroke="#6FB2F5" strokeWidth={1.1} />
    </G>
  ) },
  insurance: { top: '#FF7E98', bottom: '#E03A63', art: (
    <G>
      <Path d="M12 2l8.2 2.9v6.2c0 5.3-3.6 9-8.2 10.9c-4.6-1.9-8.2-5.6-8.2-10.9V4.9Z" fill="url(#insurance)" />
      <Path d="M8.3 11.8l2.7 2.7l4.900-5.300" fill="none" stroke="#FFFFFF" strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" />
    </G>
  ) },
};

/** კატეგორიის ხატულა; რასაც ზუსტი არ აქვს, საკუთარი */
export function KindIcon({ kind, size }: { kind: CarKind; size: number }) {
  const own = OWN[kind];
  if (!own) return <FaceIcon face={KIND_FACE[kind]} size={size} />;
  return (
    <Svg style={{ position: 'relative' }} width={size} height={size} viewBox="0 0 24 24">
      <Defs><LinearGradient id={kind} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={own.top} /><Stop offset="1" stopColor={own.bottom} /></LinearGradient></Defs>
      {own.art}
    </Svg>
  );
}

/** ბარათზე: ბენზინგასამართის ლოგო ან სახეობის ხატულა */
export function StopCircle({ stop: { expense, kind }, size }: { stop: CarStop; size: number }) {
  if (brandOf(expense.name)) return <EntryCircle entry={expense} size={size} />;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} aria-hidden>
      <Tint face={KIND_FACE[kind]} radius={size / 2} />
      <KindIcon kind={kind} size={size * 0.54} />
    </View>
  );
}

const ROOF: Partial<Record<Brand, string>> = { wissol: '#1E8E4E', gulf: '#F26A2E', socar: '#D0303B', lukoil: '#C8202F', rompetrol: '#E0612A' };
/** ნახატის ველი: ძირი (0, 0)-შია */
export const STOP_BOX = { left: -85, top: -160, width: 170, height: 172 };

const Shade = () => <Ellipse cy={1} rx={66} ry={5} fill="#17171A" opacity={0.14} />;

const ART: Record<CarKind, (brand: Brand | null) => ReactNode> = {
  fuel: (brand) => (
    <>
      <Shade />
      <Rect x={-50} y={-84} width={7} height={84} fill="#C9D0DE" />
      <Rect x={43} y={-84} width={7} height={84} fill="#C9D0DE" />
      <Rect x={-58} y={-104} width={116} height={20} rx={7} fill={(brand && ROOF[brand]) ?? '#2F6FE4'} />
      <Rect x={-22} y={-56} width={40} height={56} rx={6} fill="#F2F4F9" stroke="#D6D9E0" strokeWidth={2} />
      <Rect x={-15} y={-49} width={26} height={16} rx={3} fill="#2B2D38" />
      <Path d="M18 -40q14 0 12 16v8q0 6 6 6" fill="none" stroke="#2B2D38" strokeWidth={3.5} strokeLinecap="round" />
      <Circle cy={-94} r={17} fill="#FFFFFF" />
    </>
  ),
  service: () => (
    <>
      <Shade />
      <Rect x={-58} y={-84} width={116} height={84} rx={6} fill="#FFC64F" />
      <Rect x={-64} y={-98} width={128} height={20} rx={7} fill="#17171A" />
      <Path d="M-38 0V-54a8 8 0 0 1 8-8H30a8 8 0 0 1 8 8V0Z" fill="#FFFFFF" />
      <Path d="M-38 -47H38M-38 -33H38M-38 -19H38" stroke="#17171A" strokeOpacity={0.16} strokeWidth={3} />
      <Circle cy={-92} r={19} fill="#2F6FE4" />
      <G transform="translate(-10.8 -102.8) scale(0.9)"><Path d={WRENCH} fill="#FFFFFF" /></G>
    </>
  ),
  wash: () => (
    <>
      <Shade />
      <Rect x={-34} y={-66} width={68} height={66} fill="#DCE8FF" />
      {[-26, -13, 0, 13, 26].map((x, i) => <Rect key={x} x={x - 5} y={-66} width={10} height={50 + (i % 2) * 7} rx={5} fill={i % 2 ? '#FF9DB0' : '#FFFFFF'} />)}
      <Path d="M-56 0V-78a16 16 0 0 1 16-16H40a16 16 0 0 1 16 16V0H34V-66H-34V0Z" fill="#7FA8FF" />
      {[[-30, -104, 9], [-12, -112, 6], [30, -103, 7]].map(([x, y, r]) => <Circle key={x} cx={x} cy={y} r={r} fill="#FFFFFF" stroke="#9CC9FF" strokeWidth={2} />)}
    </>
  ),
  parking: () => (
    <>
      <Ellipse cy={1} rx={26} ry={4} fill="#17171A" opacity={0.14} />
      <Rect x={-4} y={-70} width={8} height={70} fill="#8D97AB" />
      <Rect x={-29} y={-116} width={58} height={58} rx={13} fill="#2F6FE4" stroke="#FFFFFF" strokeWidth={4} />
      <Path d="M-9 -71V-103H2a10 10 0 0 1 0 20H-9" fill="none" stroke="#FFFFFF" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  insurance: () => (
    <>
      <Shade />
      <Rect x={-46} y={-96} width={92} height={96} rx={8} fill="#FFB8C8" />
      {[0, 1, 2, 3, 4, 5].map((i) => <Rect key={i} x={-35 + (i % 3) * 26} y={-52 + Math.floor(i / 3) * 24} width={18} height={15} rx={3} fill="#FFFFFF" opacity={0.9} />)}
      <Path d="M0 -116l20 7v14c0 13-9 22-20 27c-11-5-20-14-20-27v-14Z" fill="#E5486D" />
      <Path d="M-8 -93l6 6l11 -12" fill="none" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  other: () => (
    <>
      <Ellipse cy={1} rx={26} ry={4} fill="#17171A" opacity={0.14} />
      <Rect x={-4} y={-70} width={8} height={70} fill="#8D97AB" />
      <Circle cy={-88} r={31} fill="#FFFFFF" stroke="#8D97AB" strokeWidth={5} />
    </>
  ),
};

/** შენობა გზის პირას და მის თავზე თანხა */
export function StopArt({ stop: { expense, kind }, k, plain }: { stop: CarStop; k: number; /** ბარათზე თანხის გარეშე */ plain?: boolean }) {
  const t = useTheme();
  const brand = kind === 'fuel' ? brandOf(expense.name) : null;
  const badge = kind === 'fuel' ? { y: -94, size: 28 } : kind === 'other' ? { y: -88, size: 38 } : null;
  const { left, top, width, height } = STOP_BOX;
  return (
    <>
      <Svg width={width * k} height={height * k} viewBox={`${left} ${top} ${width} ${height}`}>{ART[kind](brand)}</Svg>
      {badge && (
        <View style={[styles.wide, { top: (badge.y - badge.size / 2 - top) * k }]}>
          {brand
            ? <Image source={LOGOS[brand]} style={{ width: badge.size * k, height: badge.size * k, borderRadius: badge.size * k }} fadeDuration={0} />
            : <FaceIcon face={kind === 'fuel' ? 'fuel' : 'car'} size={badge.size * k * (kind === 'fuel' ? 0.8 : 1)} />}
        </View>
      )}
      {!plain && (
        <View style={[styles.wide, { top: (-155 - top) * k }]}>
          <View style={[styles.plate, { height: 30 * k, borderRadius: 15 * k, paddingHorizontal: 12 * k, backgroundColor: t.ink }]}>
            <Txt size={16 * k} weight="bold" color={t.bg} numberOfLines={1} allowFontScaling={false}>{money(expense.amount)}</Txt>
          </View>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  // მშობელზე განიერი, რომ iPhone-მა გრძელი თანხა არ მოჭრას
  wide: { position: 'absolute', left: -40, right: -40, alignItems: 'center' },
  plate: { justifyContent: 'center' },
});
