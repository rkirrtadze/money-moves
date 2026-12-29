import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, type DerivedValue } from 'react-native-reanimated';
import type { Face } from '../faces';
import { useSkyTime } from '../hooks/useSkyTime';
import { Fade } from './Fade';
import { Glow } from './Glow';
import { Rise } from './motion';
import { skyColors, useTheme } from './theme';

/** ლაქების ადგილი სიგანის წილებში და საიდან მოცურდება აპის გახსნისას */
const SPOTS = [
  { left: -0.62, top: -0.49, x: -0.4, y: -0.26 },
  { left: -0.08, top: -0.85, x: 0.13, y: -0.52 },
  { left: 0.38, top: -0.38, x: 0.45, y: -0.13 },
];

type SkyProps = {
  width: number; height: number; face: Face | null; opening: boolean;
  /** ფერს არ იცვლის და გვერდის დახურვისას მასთან ერთად ქრება */ steady?: boolean;
};

/** ცა მთელი ეკრანის უკან. სქროლისას ქრება (hide: 0–1); სიას რომ ჩამოსწევ, ადგილზე რჩება და ზემოთ ცარიელი ადგილი არ ჩანს. */
export function Backdrop({ hide, ...sky }: { hide: DerivedValue<number> } & SkyProps) {
  const fading = useAnimatedStyle(() => ({ opacity: 1 - hide.get() }));
  return <Animated.View style={[styles.backdrop, fading]}><Sky {...sky} /></Animated.View>;
}

/** ნათება თანხის უკან. დღის დროს მიჰყვება, არჩეული კატეგორია კი მას თავის ფერს აძლევს. height — სადამდე ქრება. */
export function Sky({ width, height, face, opening, steady }: SkyProps) {
  const t = useTheme();
  const colors = skyColors(t, useSkyTime(), face);
  const size = width * 1.3;
  return (
    <View style={[styles.sky, { height, opacity: t.dark ? 0.62 : 0.8 }]} aria-hidden>
      <Animated.View key={colors.join()} entering={FadeIn.duration(700)} exiting={steady ? undefined : FadeOut.duration(900)} style={StyleSheet.absoluteFill}>
        {SPOTS.map((s, i) => (
          <Rise key={i} delay={opening ? i * 140 : null} x={s.x * width} y={s.y * width} scale={0.7} ms={2200} style={{ position: 'absolute', left: s.left * width, top: s.top * width }}>
            <Glow color={colors[i]} size={size} />
          </Rise>
        ))}
      </Animated.View>
      <Fade color={t.bg} from="bottom" solid={0.05} style={{ bottom: 0, height: '75%' }} />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  sky: { position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden', pointerEvents: 'none' },
});
