import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeOut, interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import type { VoiceState } from '../hooks/useVoice';
import type { Expense } from '../types';
import { Drift } from './Glow';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';
import { Press, Rise, useBoxes } from './motion';
import { TabPill, type TabId, type Turn } from './tabs';
import { MIC_GLOW, VOICE, useTheme } from './theme';
import { Txt } from './Txt';
import { Aura, BAR, Clock, Heard, Problem, useLoudness, Waves } from './VoiceBar';
import type { Point } from './where';

const TABS: { id: TabId; icon: IconName; label: string }[] = [
  { id: 'list', icon: 'list', label: 'დღიური' },
  { id: 'stats', icon: 'chart-column', label: 'სტატისტიკა' },
];
const MIC = 72;
/** მიკროფონის ადგილი ზოლში, ღრიჭოიანად */
const GAP = 92;

/** ზოლის ქვედა კიდე და სად მთავრდება მიკროფონი: შეტყობინება მის თავზე ჯდება */
const dockBottom = (inset: number) => Math.max(12, inset - 6);
export const dockTop = (inset: number) => dockBottom(inset) + MIC + 24;

/** ხმის გათიშვისას წყალი მიკროფონში ბრუნდება */
const CLOSE_MS = 380;

/** ქვედა ზოლი: ჩანართები და მათ შუაში მიკროფონი. ჩაწერისას ზოლი ლურჯდება და ჩანართების ადგილას ✕ და დრო ჩნდება. */
export function Dock({ tab, turn, stage, live, voice, onTab, onMic, onHeard }: {
  tab: TabId; /** ფონი და ფერები გვერდებთან ერთად გადადის */ turn: Turn; stage: { width: number; left: number; bottom: number };
  /** false — სხვა რამ ფარავს და მიკროფონი აღარ მოძრაობს */ live: boolean;
  voice: VoiceState;
  onTab: (t: TabId) => void; onMic: () => void;
  /** ამოცნობილი უკვე წაიკითხეს: ხატულები ამ ადგილებიდან გაფრინდება */
  onHeard: (items: Expense[], from: (Point | null)[]) => void;
}) {
  const t = useTheme();
  const reduced = useReducedMotion();
  const { boxes, measure } = useBoxes(TABS.length);
  const bottom = dockBottom(stage.bottom);
  const width = stage.width - 24;

  const { phase } = voice;
  const [leaving, setLeaving] = useState(false);
  const name = leaving ? null : phase?.name ?? null;
  const blue = name === 'listening' || name === 'thinking' || name === 'problem';
  const busy = name === 'thinking';
  const loud = useLoudness(voice.level, name === 'listening');
  const open = useSharedValue(0);
  useEffect(() => {
    open.set(withTiming(blue ? 1 : 0, { duration: blue ? 550 : CLOSE_MS, easing: Easing.bezier(0.4, 0, 0.2, 1) }));
  }, [open, blue]);
  const cancel = () => {
    if (leaving) return;
    voice.discard();
    setLeaving(true);
    setTimeout(() => { voice.close(); setLeaving(false); }, reduced ? 0 : CLOSE_MS);
  };

  const tabsOut = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - 2.5 * open.get()), transform: [{ scale: 1 - 0.08 * open.get() }] }));
  const ring = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(open.get(), [0, 1], [t.raise, VOICE.ring]) }));
  return (
    <>
      {phase && <Aura open={open} loud={loud} width={stage.width} busy={busy} />}
      {/* ჩაწერისას დღიური ჩანს, მაგრამ შემთხვევით არაფერი იხსნება */}
      {phase && <Pressable accessible={false} testID="voice-shield" onPress={name === 'problem' ? cancel : undefined} style={styles.shield} />}

      <View style={[styles.dock, { bottom }]}>
        <View style={[styles.bar, { backgroundColor: t.raise, boxShadow: t.shadow }]}>
          <Animated.View accessibilityRole="tablist" aria-hidden={!!phase} style={[styles.tabs, { pointerEvents: phase ? 'none' : 'auto' }, tabsOut]}>
            <TabPill from={boxes[0]} to={boxes[1]} turn={turn} color={t.accentBg} />
            {TABS.map((x, i) => (
              <Press key={x.id} onPress={() => onTab(x.id)} onLayout={measure(i)} accessibilityRole="tab" accessibilityState={{ selected: x.id === tab }} accessibilityLabel={x.label} style={[styles.tab, i > 0 && { marginLeft: GAP - 10 }]}>
                <Face tab={x} color={t.soft} />
                <Lit of={x.id} turn={turn}><Face tab={x} color={t.accentInk} /></Lit>
              </Press>
            ))}
          </Animated.View>
          {phase && <Waves open={open} loud={loud} width={width} busy={busy} />}
          {blue && (
            <Animated.View exiting={FadeOut.duration(160)} style={styles.sides}>
              <Rise delay={200} scale={0.3} turn={-60} ms={450} spring>
                <Press onPress={cancel} to={0.9} accessibilityRole="button" accessibilityLabel="გაუქმება" style={styles.off}>
                  <Icon name="x" size={24} color={VOICE.ink} />
                </Press>
              </Rise>
              <Rise delay={260}>
                {name === 'listening' && <Clock />}
                {busy && <View accessibilityLiveRegion="polite"><Txt size={16} weight="semibold" color={VOICE.ink}>ვწერ…</Txt></View>}
              </Rise>
            </Animated.View>
          )}
        </View>

        <Animated.View style={[styles.middle, ring]}>
          <Halo live={live} />
          <Pulse on={busy}>
            <Press
              onPress={onMic}
              disabled={!!phase && name !== 'problem'}
              aria-hidden={!!phase && name !== 'problem'}
              to={0.9}
              accessibilityRole="button"
              accessibilityLabel={name === 'problem' ? 'კიდევ სცადე' : 'ხმით ჩაწერა'}
              style={styles.mic}
            >
              <View style={styles.glow}>
                <Drift color={MIC_GLOW.peach} size={MIC * 1.2} left={-0.55 * MIC} top={-0.5 * MIC} to={[0.38, 0.18, 1.15]} ms={6000} moving={live} />
                <Drift color={MIC_GLOW.violet} size={MIC * 1.2} left={0.25 * MIC} top={-0.35 * MIC} to={[-0.36, 0.42, 0.85]} ms={7000} moving={live} />
                <Drift color={MIC_GLOW.sky} size={MIC * 1.2} left={-0.2 * MIC} top={0.35 * MIC} to={[0.4, -0.3, 1.15]} ms={5000} moving={live} />
              </View>
              <Icon name="mic" size={30} color={t.onAccent} />
            </Press>
          </Pulse>
          {name === 'listening' && (
            <Animated.View exiting={FadeOut.duration(160)} style={styles.over}>
              <Rise delay={0} scale={0.3} ms={420} spring>
                <Press onPress={voice.finish} to={0.9} accessibilityRole="button" accessibilityLabel="ჩაწერის დასრულება" style={styles.done}>
                  <Rise delay={80} scale={0.3} turn={-50} ms={420} spring><Icon name="check" size={32} color={VOICE.front} /></Rise>
                </Press>
              </Rise>
            </Animated.View>
          )}
        </Animated.View>
      </View>

      {!leaving && (phase?.name === 'problem' || phase?.name === 'done') && (
        <Animated.View exiting={FadeOut.duration(220)} accessibilityLiveRegion="polite" style={[styles.above, { bottom: bottom + BAR + 34 }]}>
          {phase.name === 'problem' ? <Problem text={phase.text} /> : <Heard items={phase.items} left={stage.left} onShown={onHeard} />}
        </Animated.View>
      )}
    </>
  );
}

function Face({ tab, color }: { tab: (typeof TABS)[number]; color: string }) {
  return (
    <>
      <Icon name={tab.icon} size={23} color={color} />
      <Txt tight size={12} weight="semibold" color={color} numberOfLines={1}>{tab.label}</Txt>
    </>
  );
}

/** არჩეულის ფერი ჩვეულებრივს ზემოდან ეფინება, ამიტომ ფერი თანდათან იცვლება */
function Lit({ of, turn, children }: { of: TabId; turn: Turn; children: ReactNode }) {
  const lighting = useAnimatedStyle(() => ({ opacity: of === 'stats' ? turn.get() : 1 - turn.get() }));
  return <Animated.View aria-hidden style={[styles.lit, lighting]}>{children}</Animated.View>;
}

/** სანამ ტექსტს ველოდებით, მიკროფონი ფეთქავს */
function Pulse({ on, children }: { on: boolean; children: ReactNode }) {
  const p = useSharedValue(1);
  useEffect(() => {
    p.set(on ? withRepeat(withTiming(0.88, { duration: 480, easing: Easing.inOut(Easing.ease) }), -1, true) : withTiming(1, { duration: 200 }));
    return () => cancelAnimation(p);
  }, [p, on]);
  const beating = useAnimatedStyle(() => ({ transform: [{ scale: p.get() }] }));
  return <Animated.View style={beating}>{children}</Animated.View>;
}

/** მიკროფონის ირგვლივ ნელა იშლება რგოლი */
function Halo({ live }: { live: boolean }) {
  const t = useTheme();
  const still = useReducedMotion();
  const p = useSharedValue(0);
  const on = live && !still;
  useEffect(() => {
    p.set(0);
    if (!on) return;
    p.set(withRepeat(withTiming(1, { duration: 3400, easing: Easing.linear }), -1));
    return () => cancelAnimation(p);
  }, [p, on]);
  const spreading = useAnimatedStyle(() => {
    const q = Math.min(1, p.get() / 0.6);
    return { opacity: p.get() > 0 ? 0.3 * (1 - q) : 0, transform: [{ scale: 1 + 0.42 * (1 - (1 - q) * (1 - q)) }] };
  });
  return <Animated.View style={[styles.halo, { backgroundColor: t.accent }, spreading]} />;
}

const RING = 5;
const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 12, right: 12, zIndex: 6, pointerEvents: 'box-none' },
  bar: { height: BAR, borderRadius: BAR / 2 },
  tabs: { flex: 1, padding: 5, flexDirection: 'row' },
  tab: { flex: 1, borderRadius: 28, alignItems: 'center', justifyContent: 'center', gap: 2 },
  lit: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 2, pointerEvents: 'none' },
  // მიკროფონი ზოლს ზემოდან სცდება; თეთრი რგოლი ზოლის გაგრძელებაა
  middle: { position: 'absolute', alignSelf: 'center', bottom: 5, width: MIC + 2 * RING, height: MIC + 2 * RING, padding: RING, borderRadius: MIC / 2 + RING },
  halo: { position: 'absolute', left: RING, top: RING, width: MIC, height: MIC, borderRadius: MIC / 2, pointerEvents: 'none' },
  glow: { ...StyleSheet.absoluteFill, borderRadius: MIC / 2, overflow: 'hidden', backgroundColor: MIC_GLOW.base, pointerEvents: 'none' },
  // ჩაწერის ნაწილები
  shield: { ...StyleSheet.absoluteFill, zIndex: 6 },
  sides: { ...StyleSheet.absoluteFill, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 8, paddingRight: 26, pointerEvents: 'box-none' },
  off: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: VOICE.button },
  over: { position: 'absolute', left: RING, top: RING },
  done: { width: MIC, height: MIC, borderRadius: MIC / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: VOICE.ink },
  above: { position: 'absolute', left: 20, right: 20, zIndex: 6, alignItems: 'center', gap: 8, pointerEvents: 'none' },
  mic: { width: MIC, height: MIC, borderRadius: MIC / 2, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 8px 24px rgba(47,111,228,0.42)' },
});
