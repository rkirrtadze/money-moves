import { memo, useEffect, useId, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeOut, useAnimatedStyle, useFrameCallback, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import type { Face } from '../faces';
import { Fade } from './Fade';
import { COLUMN, type Light } from './lights';
import { OUT, SOFT } from './motion';
import { beamColor, sparkColor, useTheme } from './theme';

/** ნელ სუნთქვას წამში 30 კადრი ჰყოფნის და ბატარეაც ნაკლებად იხარჯება */
const FRAME_MS = 32;
/** ნახატის ველი ნამდვილი ზომის დაახლოებით ნახევარია: რბილი ნათება გაჭიმვას იტანს, პროპორცია კი იგივე უნდა იყოს, თორემ ფერს ზოლები აჩნდება */
const FIELD = { width: 126, height: 300 };
/** შიდა შუქი განიერზე ამდენჯერ ვიწროა */
const NARROW = 1.9;
/** შუა წერტილი სვეტის ზედა კიდიდან ცოტა ქვემოთაა: ნათება სვეტის უკნიდან ამოდის */
const SINK = 26;
/** შუქის ქვედა ნახევარი აქედან იწყებს ქრობას, რომ ბარათებსა და რიგებს ფერი არ მოხვდეს */
const DISSOLVE = { above: 30, height: 260, solid: 0.66 };
/** ნაპერწკლები მხოლოდ პირველ სვეტებს აქვს */
const SPARKLING = 6;
const FALLOFF = [[0, 1], [0.25, 0.78], [0.55, 0.34], [0.8, 0.09], [1, 0]] as const;

type Num = Pick<SharedValue<number>, 'get'>;

/**
 * სვეტების ნათება: ყოველი კატეგორია ფონს თავის ფერს აძლევს და ნელა სუნთქავს.
 * კადრებში მხოლოდ ადგილი, მასშტაბი და გამჭვირვალობა იცვლება: ნახატი ერთხელ იხატება.
 */
export function Beams({ lights, base, width, picked = null, landed = null, opening = false, active, soft = 1, scroll, range = 1, slide, ceiling }: {
  lights: Light[];
  /** სვეტების ძირი */ base: number;
  width: number;
  /** არჩეული კატეგორია ძლიერდება, დანარჩენი მკრთალდება */ picked?: Face | null;
  /** სად დაეშვა ახალი თანხა: მისი შუქი იფეთქებს */ landed?: { face: Face; id: number } | null;
  opening?: boolean;
  /** დამალულ გვერდზე ჩერდება */ active: boolean;
  /** სიძლიერე: ტექსტის უკან უფრო მშვიდია */ soft?: number;
  /** სიის სქროლი: ნათება გვერდს მიჰყვება და range-ზე ბოლომდე ქრება */ scroll?: Num; range?: number;
  /** სვეტების გვერდზე გადაწევა */ slide?: Num;
  /** ნაპერწკლები აქამდე ადის: ზემოთ ტექსტია. მის გარეშე ნაპერწკლები არ არის */ ceiling?: number;
}) {
  const t = useTheme();
  const still = useReducedMotion();
  const clock = useSharedValue(0);
  const waited = useSharedValue(0);
  const flow = useFrameCallback(({ timeSincePreviousFrame }) => {
    if (scroll && scroll.get() > range * 0.7) return;
    // დიდი შესვენების მერე შუქი არ ხტება
    waited.set(waited.get() + Math.min(100, timeSincePreviousFrame ?? 0));
    if (waited.get() < FRAME_MS) return;
    clock.set(clock.get() + waited.get() / 1000);
    waited.set(0);
  }, false);
  const moving = active && !still;
  useEffect(() => {
    flow.setActive(moving);
    return () => flow.setActive(false);
  }, [flow, moving]);

  const following = useAnimatedStyle(() => {
    const y = scroll ? scroll.get() : 0;
    return { opacity: Math.max(0, Math.min(1, 1 - y / range)), transform: [{ translateY: -y }] };
  });
  const sliding = useAnimatedStyle(() => ({ transform: [{ translateX: slide ? -slide.get() : 0 }] }));
  return (
    <Animated.View style={[styles.layer, following]} aria-hidden>
      <Animated.View style={[styles.layer, sliding]}>
        {lights.map((l, i) => (
          <Beam
            key={l.key}
            face={l.face}
            x={l.x}
            y={base - l.tall}
            tall={l.tall}
            spread={l.wide ?? 1}
            i={i}
            clock={clock}
            scroll={scroll}
            range={range}
            soft={soft}
            on={picked === l.face}
            dim={picked !== null && picked !== l.face}
            flash={landed?.face === l.face ? landed.id : 0}
            opening={opening}
            settle={landed ? 380 : 0}
            rise={ceiling !== undefined && moving && i < SPARKLING ? Math.min(230, base - l.tall - ceiling) : 0}
          />
        ))}
      </Animated.View>
      <Fade color={t.bg} from="bottom" solid={DISSOLVE.solid} style={{ top: base - DISSOLVE.above, width, height: DISSOLVE.height }} />
    </Animated.View>
  );
}

/** სვეტის ადგილს და სიმაღლეს იმავე დროით მიჰყვება, რითაც თვითონ სვეტი იცვლება */
const Beam = memo(function Beam({ face, x, y, tall, spread, i, clock, scroll, range, soft, on, dim, flash, opening, settle, rise }: {
  face: Face; x: number; y: number; tall: number; spread: number; i: number; clock: SharedValue<number>; scroll?: Num; range: number; soft: number;
  on: boolean; dim: boolean; flash: number; opening: boolean; settle: number; /** რამდენზე ადის ნაპერწკლები */ rise: number;
}) {
  const t = useTheme();
  const { dark } = t;
  const left = useSharedValue(x);
  const top = useSharedValue(y);
  const h = useSharedValue(tall);
  /** 0 ჩამქრალია, 1 ჩვეულებრივი, მეტი — არჩეული */
  const level = useSharedValue(0);
  const burst = useSharedValue(0);
  const wait = opening ? 120 + i * 90 : 0;
  useEffect(() => { left.set(withDelay(settle, withTiming(x, { duration: 500, easing: OUT }))); }, [x]); // eslint-disable-line react-hooks/exhaustive-deps -- სვეტი ჯერ იზრდება და მერე იცვლის ადგილს
  useEffect(() => {
    top.set(withTiming(y, { duration: 750, easing: SOFT }));
    h.set(withTiming(tall, { duration: 750, easing: SOFT }));
  }, [top, h, y, tall]);
  useEffect(() => { level.set(withDelay(wait, withTiming(dim ? 0.12 : on ? 1.9 : 1, { duration: wait ? 1500 : 520, easing: OUT }))); }, [on, dim]); // eslint-disable-line react-hooks/exhaustive-deps -- დაყოვნება მხოლოდ გახსნისასაა
  const [seen] = useState(flash);
  useEffect(() => {
    const by = flash && flash !== seen ? 1.4 : on ? 0.6 : 0;
    if (by) burst.set(withSequence(withTiming(by, { duration: 140 }), withTiming(0, { duration: 1700, easing: OUT })));
  }, [flash, on]); // eslint-disable-line react-hooks/exhaustive-deps

  const standing = useAnimatedStyle(() => {
    // სვეტი რომ იკეცება, შუქიც მასთან ერთად დაბლდება
    const p = scroll ? Math.max(0, Math.min(1, scroll.get() / range)) : 0;
    return { transform: [{ translateX: left.get() }, { translateY: top.get() + SINK + Math.max(0, h.get() - COLUMN.chip) * p }] };
  });
  const strength = soft * (dark ? 0.62 : 0.86);
  const shining = useAnimatedStyle(() => {
    const [s, l, f] = [clock.get(), level.get(), burst.get()];
    const more = Math.max(0, l - 1);
    const wide = spread * (66 + more * (dark ? 50 : 78)) * (1 + f * 0.4);
    const high = (150 + h.get() * 0.75) * (0.5 + 0.5 * Math.min(1, l) + more * (dark ? 0.05 : 0.4)) * (1 + 0.1 * Math.sin(s * 0.8 + i * 1.3) + f * 0.25);
    return {
      opacity: Math.min(1, Math.min(l, dark ? 1.15 : 2) * strength * (0.9 + 0.1 * Math.sin(s * 1.1 + i * 2)) + f * 0.25),
      transform: [{ translateX: 7 * Math.sin(s * 0.35 + i) }, { scaleX: (wide * NARROW * 2) / FIELD.width }, { scaleY: (high * 2) / FIELD.height }],
    };
  });
  return (
    <Animated.View exiting={FadeOut.duration(500)} style={[styles.point, standing]}>
      <Animated.View style={[styles.field, shining]}><Shine color={beamColor(t, face)} /></Animated.View>
      {rise > 0 && [0, 1, 2].map((n) => <Spark key={n} seed={((i * 3 + n) * 0.618) % 1} size={2.4 + ((i + n * 2) % 4) * 0.7} color={sparkColor(t, face)} clock={clock} level={level} rise={rise} />)}
    </Animated.View>
  );
});

/** ვიწრო შუქი და მის უკან განიერი ანარეკლი */
function Shine({ color }: { color: string }) {
  const id = `beam${useId().replace(/\W/g, '')}`;
  const [cx, cy] = [FIELD.width / 2, FIELD.height / 2];
  return (
    <Svg {...FIELD}>
      <Defs>
        {[1, 0.5].map((a) => (
          <RadialGradient key={a} id={`${id}${a * 2}`} cx="50%" cy="50%" rx="50%" ry="50%">
            {FALLOFF.map(([at, o]) => <Stop key={at} offset={at} stopColor={color} stopOpacity={o * a} />)}
          </RadialGradient>
        ))}
      </Defs>
      <Ellipse cx={cx} cy={cy} rx={cx} ry={cy * 0.82} fill={`url(#${id}1)`} />
      <Ellipse cx={cx} cy={cy} rx={cx / NARROW} ry={cy} fill={`url(#${id}2)`} />
    </Svg>
  );
}

/** ნაპერწკალი სვეტის თავიდან ადის და გზაში ქრება */
function Spark({ seed, size, color, clock, level, rise }: { seed: number; size: number; color: string; clock: SharedValue<number>; level: SharedValue<number>; rise: number }) {
  const rising = useAnimatedStyle(() => {
    const s = clock.get() * (0.03 + size * 0.008) + seed * 7;
    const turn = Math.floor(s);
    const v = s - turn;
    const u = (seed + turn * 0.37) % 1;
    return {
      opacity: Math.sin(v * Math.PI) * 0.8 * Math.min(1, level.get()),
      transform: [{ translateX: (u - 0.5) * 100 + 8 * Math.sin(v * 9 + seed * 9) }, { translateY: -SINK - v * rise }],
    };
  });
  return <Animated.View style={[styles.spark, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }, rising]} />;
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  point: { position: 'absolute', left: 0, top: 0 },
  field: { position: 'absolute', left: -FIELD.width / 2, top: -FIELD.height / 2, ...FIELD },
  spark: { position: 'absolute', left: 0, top: 0 },
});
