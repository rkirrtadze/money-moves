import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, interpolateColor, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Face } from '../faces';
import { formatAmount } from '../money';
import type { Smile as Data } from '../smile';
import { Flag, FLAG } from './Flag';
import { OUT, SOFT } from './motion';
import { depthOf, piece, pointAt, THICK, type Frame } from './smileShape';
import { C, FACE, themed } from './theme';
import { Txt } from './Txt';

const Arc = Animated.createAnimatedComponent(Path);
const Cap = Animated.createAnimatedComponent(Circle);
const MOVE = { duration: 800, easing: OUT };
/** რით გრძელდება გახსნა: რკალი იღუნება და ფერები მარცხნიდან ივსება */
const OPEN_MS = 1150;

export type Slice = { face: Face; total: number };
/** სად იწყება და მთავრდება კატეგორია რკალზე, 0-დან 1-მდე */
export function spans(slices: Slice[], whole: number) {
  let sum = 0;
  return slices.map(({ face, total }) => {
    const from = sum / whole;
    sum += total;
    return { face, from, to: sum / whole };
  });
}

/** მთელი ფული ერთი რკალია და პირივით იღიმის: რაც მეტი რჩება, მით ფართოდ. */
export function Smile({ smile, slices, frame, width, height, picked, dim, opening }: {
  smile: Data; slices: Slice[]; frame: Frame; width: number; height: number;
  picked: Face | null; /** შემოსავალია არჩეული: ხარჯი მკრთალია */ dim: boolean; opening: boolean;
}) {
  const parts = spans(slices, smile.whole);
  const spent = parts.at(-1)?.to ?? 0;
  const target = depthOf(smile.share);
  const depth = useSharedValue(opening ? 14 : target);
  const open = useSharedValue(opening ? 0 : 1);
  const end = useSharedValue(spent);
  useEffect(() => { depth.set(withTiming(target, { duration: OPEN_MS, easing: SOFT })); }, [depth, target]);
  useEffect(() => { open.set(withTiming(1, { duration: OPEN_MS, easing: OUT })); }, [open]);
  useEffect(() => { end.set(withTiming(spent, MOVE)); }, [end, spent]);

  const track = useAnimatedProps(() => ({ d: piece(frame, depth.get(), 0, 1, false) }));
  const flag = useAnimatedStyle(() => {
    const { x, y } = pointAt(frame, depth.get(), Math.min(1, end.get() * open.get() + 17 / (frame.x1 - frame.x0)));
    return { transform: [{ translateX: x - FLAG / 2 }, { translateY: y - FLAG / 2 }] };
  });
  const ends = useAnimatedStyle(() => ({ transform: [{ translateY: pointAt(frame, depth.get(), 0).y - frame.y }] }));
  return (
    <View style={[styles.layer, { width, height }]} aria-hidden>
      <Svg width={width} height={height}>
        {C.light && <Arc animatedProps={track} fill="none" stroke={C.ink} strokeWidth={THICK + 5} strokeLinecap="round" />}
        <Arc animatedProps={track} fill="none" stroke={C.inner} strokeWidth={THICK} strokeLinecap="round" />
        {parts.map((part, i) => (
          <Part key={part.face} {...part} first={i === 0} open={open} depth={depth} frame={frame} on={picked === part.face} dim={dim || (picked !== null && picked !== part.face)} />
        ))}
      </Svg>
      {smile.left !== null && (
        <>
          <Animated.View style={[styles.flag, flag]}><Flag /></Animated.View>
          <Animated.View style={[styles.ends, { top: frame.y - 40 }, ends]}>
            <Label>0</Label>
            <Label>{formatAmount(Math.round(smile.whole / 100) * 100)}</Label>
          </Animated.View>
        </>
      )}
    </View>
  );
}

/** პატარა წარწერა ხაზის ბოლოში */
export const Label = ({ children, on }: { children: string; on?: string }) => (
  <View style={[styles.label, { backgroundColor: on ?? C.plum }]}>
    <Txt size={12} weight="semibold" color={on ? C.black : C.lilac} allowFontScaling={false} style={{ lineHeight: 16 }}>{children}</Txt>
  </View>
);

/** ერთი კატეგორიის ფერი რკალზე */
function Part({ face, from, to, first, open, depth, frame, on, dim }: {
  face: Face; from: number; to: number; first: boolean; open: SharedValue<number>; depth: SharedValue<number>; frame: Frame; on: boolean; dim: boolean;
}) {
  const a = useSharedValue(from);
  const b = useSharedValue(from);
  const wide = useSharedValue(THICK);
  const light = useSharedValue(1);
  useEffect(() => { a.set(withTiming(from, MOVE)); b.set(withTiming(to, MOVE)); }, [a, b, from, to]);
  useEffect(() => { wide.set(withTiming(on ? 32 : THICK, { duration: 300, easing: SOFT })); }, [wide, on]);
  useEffect(() => { light.set(withTiming(dim ? 0.3 : 1, { duration: 260 })); }, [light, dim]);
  // worklet-ში მხოლოდ ფერები შედის და არა თვითონ თემა
  const [pale, color] = [C.inner, FACE[face]];
  const drawn = useAnimatedProps(() => ({ d: piece(frame, depth.get(), a.get() * open.get(), b.get() * open.get()), strokeWidth: wide.get(), stroke: interpolateColor(light.get(), [0, 1], [pale, color]) }));
  // პირველი ფერის მომრგვალებული დასაწყისი
  const cap = useAnimatedProps(() => {
    const { x, y } = pointAt(frame, depth.get(), 0);
    return { cx: x, cy: y, r: (wide.get() / 2) * Math.min(1, open.get() * 20), fill: interpolateColor(light.get(), [0, 1], [pale, color]) };
  });
  const rim = useAnimatedProps(() => ({ d: piece(frame, depth.get(), a.get() * open.get(), b.get() * open.get(), first), strokeWidth: wide.get() + (wide.get() > THICK + 0.5 ? 5 : 0) }));
  return (
    <>
      {C.light && on && <Arc animatedProps={rim} fill="none" stroke={C.ink} strokeLinecap={first ? 'round' : 'butt'} />}
      {first && <Cap animatedProps={cap} />}
      <Arc animatedProps={drawn} fill="none" />
    </>
  );
}

/** თვალები: დროდადრო ახამხამებს, არჩეულ კატეგორიას უყურებს; როცა ცოტა რჩება, ქუთუთოები ეშვება. */
export function Eyes({ x: toX, y: toY, tired, beat, live, gap }: {
  /** საით იყურება */ x: number; y: number; tired: boolean; /** ახალი ჩანაწერი დაეშვა: შეხტება */ beat: number; live: boolean; gap: number;
}) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const open = useSharedValue(1);
  const lid = useSharedValue(tired ? 1 : 0);
  const hop = useSharedValue(0);
  useEffect(() => {
    x.set(withTiming(toX, { duration: 350, easing: SOFT }));
    y.set(withTiming(toY, { duration: 350, easing: SOFT }));
  }, [x, y, toX, toY]);
  useEffect(() => { lid.set(withTiming(tired ? 1 : 0, { duration: 400 })); }, [lid, tired]);
  useEffect(() => { if (beat) hop.set(withSequence(withTiming(1, { duration: 170, easing: OUT }), withTiming(0, { duration: 330, easing: SOFT }))); }, [hop, beat]);
  // ხამხამებს შორის არაფერი მუშაობს
  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => open.set(withSequence(withTiming(0.08, { duration: 90 }), withDelay(40, withTiming(1, { duration: 130 })))), 4700);
    return () => clearInterval(timer);
  }, [open, live]);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: -9 * hop.get() }] }));
  const eye = useAnimatedStyle(() => ({ transform: [{ scaleY: open.get() }] }));
  const pupil = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }] }));
  const left = useAnimatedStyle(() => ({ transform: [{ translateY: 16 * lid.get() }, { rotate: `${-14 * lid.get()}deg` }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ translateY: 16 * lid.get() }, { rotate: `${14 * lid.get()}deg` }] }));
  return (
    <Animated.View style={[styles.eyes, { gap }, face]} aria-hidden>
      {[left, right].map((side, i) => (
        <Animated.View key={i} style={[styles.eye, eye]}>
          <Animated.View style={[styles.pupil, pupil]}><View style={styles.glint} /></Animated.View>
          <Animated.View style={[styles.lid, side]} />
        </Animated.View>
      ))}
    </Animated.View>
  );
}

const styles = themed(() => {
  // თეთრ ფონზე თვალს შავი კიდე სჭირდება
  const rim = C.light ? 3 : 0;
  return {
    layer: { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' },
    flag: { position: 'absolute', left: 0, top: 0 },
    ends: { position: 'absolute', left: 20, right: 14, flexDirection: 'row', justifyContent: 'space-between' },
    label: { height: 20, borderRadius: 7, paddingHorizontal: 7, justifyContent: 'center' },
    eyes: { flexDirection: 'row', justifyContent: 'center', pointerEvents: 'none' },
    eye: { width: 30, height: 40, borderRadius: 15, backgroundColor: C.white, overflow: 'hidden', borderWidth: rim, borderColor: C.black },
    pupil: { position: 'absolute', left: 8 - rim, top: 12 - rim, width: 14, height: 18, borderRadius: 7, backgroundColor: C.black },
    glint: { position: 'absolute', right: 2, top: 3, width: 5, height: 5, borderRadius: 3, backgroundColor: C.white },
    lid: { position: 'absolute', left: -6, right: -6, top: -24, height: 22, backgroundColor: C.bg, borderBottomWidth: rim, borderColor: C.black },
  };
});
