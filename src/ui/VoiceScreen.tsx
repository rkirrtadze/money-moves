import { useEffect, useRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { faceOf } from '../faces';
import type { VoicePhase, VoiceState } from '../hooks/useVoice';
import { fullMoney } from '../money';
import type { Expense } from '../types';
import { FaceCircle } from './Face';
import { Icon } from './Icon';
import { Press, Rise, type ViewRef } from './motion';
import { GLOW } from './theme';
import { Txt } from './Txt';
import { where, type Point } from './where';

const WHITE = '#FFFFFF';
const MIC = 72;
const EXAMPLES = ['ყავა 5 და ტაქსი 12', 'გუშინ ბენზინი სამოცი ლარი', 'ხელფასი ორი ათას ოთხასი'];

/** რამდენ ხანს ჩანს ამოცნობილი, სანამ ხატულები გაფრინდება */
const READ_MS = 1250;

/** მთელი ეკრანი ხმისთვის: ნათება მიკროფონიდან იშლება. */
export function VoiceScreen({ phase, voice, origin, stage, onShown }: {
  phase: VoicePhase;
  voice: Pick<VoiceState, 'finish' | 'discard' | 'close' | 'start' | 'level'>;
  /** მიკროფონის ცენტრი */
  origin: Point;
  stage: { width: number; height: number; left: number; bottom: number };
  /** ამოცნობილი უკვე წაიკითხეს: ხატულები ამ ადგილებიდან გაფრინდება */
  onShown: (items: Expense[], from: (Point | null)[]) => void;
}) {
  const still = useReducedMotion();
  const open = useSharedValue(0);
  const cover = (Math.hypot(stage.width, origin.y) / (MIC / 2)) * 1.1;
  useEffect(() => { open.set(withTiming(1, { duration: 700, easing: Easing.bezier(0.4, 0, 0.2, 1) })); }, [open]);
  const disc = useAnimatedStyle(() => ({ transform: [{ scale: open.get() * cover }] }));
  // ფერები მხოლოდ მაშინ ჩნდება, როცა წრე ეკრანს უკვე ფარავს; ტექსტი დახურვისას პირველი ქრება
  const inside = useAnimatedStyle(() => ({ opacity: Math.max(0, open.get() * 5 - 4) }));
  const words = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, open.get() * 4 - 2.6)) }));
  const cancel = () => {
    voice.discard();
    open.set(withTiming(0, { duration: 420, easing: Easing.bezier(0.4, 0, 0.6, 1) }));
    setTimeout(voice.close, still ? 0 : 420);
  };

  const busy = phase.name === 'thinking';
  return (
    <Animated.View exiting={FadeOut.duration(360)} style={styles.screen} accessibilityViewIsModal>
      <Animated.View style={[styles.disc, { left: origin.x - MIC / 2, top: origin.y - MIC / 2 }, disc]} />
      <Animated.View style={[StyleSheet.absoluteFill, inside]}>
        <Blob color={GLOW.peach} size={stage.width * 1.5} left={-0.7 * stage.width} top={-0.34 * stage.width} to={[0.38, 0.22, 1.15]} ms={busy ? 1600 : 9000} />
        <Blob color={GLOW.violet} size={stage.width * 1.5} left={0.3 * stage.width} top={-0.26 * stage.width} to={[-0.34, 0.34, 0.9]} ms={busy ? 1600 : 11000} />
        <Blob color={GLOW.sky} size={stage.width * 1.5} left={-0.4 * stage.width} top={stage.height - 0.98 * stage.width} to={[0.3, -0.26, 1.2]} ms={busy ? 1600 : 8000} />
      </Animated.View>

      <Animated.View style={[styles.text, words]} accessibilityLiveRegion="polite">
        {phase.name === 'listening' && (
          <Rise delay={260} y={30} ms={560} style={styles.lines}>
            <Txt size={30} weight="bold" color={WHITE} style={styles.title}>თქვი, რაში დახარჯე</Txt>
            <Example />
          </Rise>
        )}
        {phase.name === 'thinking' && <Thinking />}
        {phase.name === 'problem' && (
          <Rise key={phase.text} delay={0} y={20} style={styles.lines}>
            <Txt size={24} weight="bold" color={WHITE} style={styles.title}>{phase.text}</Txt>
          </Rise>
        )}
        {phase.name === 'done' && <Heard items={phase.items} left={stage.left} onShown={onShown} />}
      </Animated.View>

      {(phase.name === 'listening' || phase.name === 'problem') && (
        <Animated.View exiting={FadeOut.duration(200)} style={[styles.place, { bottom: Math.max(28, stage.bottom) }]}>
          <Animated.View style={[styles.buttons, words]}>
            <Press onPress={cancel} accessibilityRole="button" accessibilityLabel="გაუქმება" style={styles.cancel}>
              <Icon name="x" size={26} color={WHITE} />
            </Press>
            {phase.name === 'listening' ? <Wave level={voice.level} /> : <View style={{ flex: 1 }} />}
            <Rise key={phase.name} delay={phase.name === 'listening' ? 340 : 0} scale={0} ms={500} spring>
              {phase.name === 'listening' ? (
                <Press onPress={voice.finish} to={0.9} accessibilityRole="button" accessibilityLabel="ჩაწერის დასრულება" style={styles.done}>
                  <Icon name="check" size={32} color="#17171A" />
                </Press>
              ) : (
                <Press onPress={voice.start} to={0.9} accessibilityRole="button" accessibilityLabel="კიდევ სცადე" style={styles.done}>
                  <Icon name="mic" size={30} color="#17171A" />
                </Press>
              )}
            </Rise>
          </Animated.View>
        </Animated.View>
      )}
    </Animated.View>
  );
}

function Example() {
  // ყოველ დღე სხვა მაგალითი
  const phrase = EXAMPLES[new Date().getDate() % EXAMPLES.length];
  return <Txt size={16} weight="medium" color={WHITE} style={{ textAlign: 'center' }}>მაგალითად: {phrase}</Txt>;
}

function Thinking() {
  const p = useSharedValue(1);
  useEffect(() => {
    p.set(withRepeat(withTiming(0.35, { duration: 450 }), -1, true));
    return () => cancelAnimation(p);
  }, [p]);
  const breathing = useAnimatedStyle(() => ({ opacity: p.get() }));
  return <Animated.View style={breathing}><Txt size={30} weight="bold" color={WHITE}>ვწერ…</Txt></Animated.View>;
}

function Heard({ items, left, onShown }: { items: Expense[]; left: number; onShown: (items: Expense[], from: (Point | null)[]) => void }) {
  const { height } = useWindowDimensions();
  const icons = useRef<(ViewRef | null)[]>([]);
  // დიდ სიაშიც ყველა ერთად უნდა დაეტიოს
  const small = items.length > Math.floor((height * 0.5) / 78);
  useEffect(() => {
    const timer = setTimeout(async () => {
      const from = await Promise.all(items.map((_, i) => where(icons.current[i] ?? null, left)));
      onShown(items, from);
    }, READ_MS);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- ერთხელ, გამოჩენისას
  return (
    <View style={{ gap: small ? 8 : 14 }}>
      {items.map((e, i) => (
        <Rise key={e.id} delay={Math.min(i, 5) * 160} y={30} scale={0.8} ms={560} spring style={styles.item}>
          <View ref={(node) => { icons.current[i] = node; }} collapsable={false}>
            <Rise delay={120 + Math.min(i, 5) * 160} scale={0} turn={-60} ms={700} spring>
              <FaceCircle face={faceOf(e)} size={small ? 40 : 64} icon={small ? 24 : 36} />
            </Rise>
          </View>
          <Txt size={small ? 20 : 28} weight="bold" color={WHITE} style={{ flexShrink: 1 }}>{e.name} {fullMoney(e)}</Txt>
        </Rise>
      ))}
    </View>
  );
}

/** რბილი ფერადი ლაქა, რომელიც ნელა დაცურავს. to: [x, y, მასშტაბი], ზომის წილებში */
function Blob({ color, size, left, top, to, ms }: { color: string; size: number; left: number; top: number; to: [number, number, number]; ms: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withRepeat(withTiming(1, { duration: ms, easing: Easing.inOut(Easing.ease) }), -1, true));
    return () => cancelAnimation(p);
  }, [p, ms]);
  const [x, y, scale] = to;
  const drifting = useAnimatedStyle(() => ({
    transform: [{ translateX: x * size * p.get() }, { translateY: y * size * p.get() }, { scale: 1 + (scale - 1) * p.get() }],
  }));
  const id = `blob${color.slice(1)}`;
  return (
    <Animated.View style={[{ position: 'absolute', left, top, width: size, height: size }, drifting]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={1} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

const BARS = Array.from({ length: 21 }, (_, i) => ({ phase: i * 1.3, share: 1 - Math.abs(i - 10) / 12 }));

/** ტალღა ნამდვილ ხმას მიჰყვება: ჩუმად ხარ — თითქმის წევს. */
function Wave({ level }: { level: () => number }) {
  const loud = useSharedValue(0);
  const clock = useSharedValue(0);
  useEffect(() => {
    clock.set(withRepeat(withTiming(1, { duration: 2100, easing: Easing.linear }), -1));
    const timer = setInterval(() => loud.set(withTiming(level(), { duration: 110 })), 90);
    return () => { clearInterval(timer); cancelAnimation(clock); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={styles.wave} aria-hidden>
      {BARS.map((bar, i) => <WaveBar key={i} loud={loud} clock={clock} {...bar} />)}
    </View>
  );
}

function WaveBar({ loud, clock, phase, share }: { loud: SharedValue<number>; clock: SharedValue<number>; phase: number; share: number }) {
  const moving = useAnimatedStyle(() => ({
    transform: [{ scaleY: Math.max(0.09, share * loud.get() * (0.55 + 0.45 * Math.sin(clock.get() * 6 * Math.PI + phase))) }],
  }));
  return <Animated.View style={[styles.bar, moving]} />;
}

const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFill, zIndex: 15, overflow: 'hidden' },
  disc: { position: 'absolute', width: MIC, height: MIC, borderRadius: MIC / 2, backgroundColor: GLOW.base },
  text: { position: 'absolute', left: 24, right: 24, top: '14%', height: '52%', alignItems: 'center', justifyContent: 'center' },
  lines: { alignItems: 'center', gap: 14 },
  title: { textAlign: 'center', lineHeight: 37 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  place: { position: 'absolute', left: 24, right: 24 },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  cancel: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.24)' },
  done: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: WHITE },
  wave: { flex: 1, height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  bar: { width: 4, height: 48, borderRadius: 2, backgroundColor: WHITE },
});
