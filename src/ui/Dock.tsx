import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import type { VoiceState } from '../hooks/useVoice';
import type { Expense } from '../types';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';
import { Press, Rise } from './motion';
import type { TabId, Turn } from './tabs';
import { C } from './theme';
import { Txt } from './Txt';
import { Bars, Clock, Heard, Problem, useLoudness } from './VoiceBar';
import type { Point } from './where';

const TABS: { id: TabId; icon: IconName; label: string }[] = [
  { id: 'list', icon: 'list', label: 'დღიური' },
  { id: 'stats', icon: 'chart-column', label: 'სტატისტიკა' },
];
const BAR = 66;
const MIC = 72;
/** მიკროფონის კიდე ფონის ფერია: ზოლს მისგან აშორებს */
const RING = 5;

const dockBottom = (inset: number) => Math.max(12, inset - 6);
/** სად მთავრდება მიკროფონი: შეტყობინება მის თავზე ჯდება */
export const dockTop = (inset: number) => dockBottom(inset) + MIC + 24;

const CLOSE_MS = 280;

/** ქვედა ზოლი: ჩანართები და მათ შუაში მიკროფონი. ჩაწერისას ზოლი იისფერდება და ჩანართების ადგილას ✕, ხმის ხაზები და დრო ჩნდება. */
export function Dock({ tab, turn, stage, voice, onTab, onMic, onHeard }: {
  tab: TabId; /** ფერები გვერდებთან ერთად გადადის */ turn: Turn; stage: { left: number; bottom: number };
  voice: VoiceState;
  onTab: (t: TabId) => void; onMic: () => void;
  /** ამოცნობილი უკვე წაიკითხეს: ნიშნები ამ ადგილებიდან გაფრინდება */
  onHeard: (items: Expense[], from: (Point | null)[]) => void;
}) {
  const reduced = useReducedMotion();
  const bottom = dockBottom(stage.bottom);
  const { phase } = voice;
  const [leaving, setLeaving] = useState(false);
  const name = leaving ? null : phase?.name ?? null;
  const on = name === 'listening' || name === 'thinking' || name === 'problem';
  const busy = name === 'thinking';
  const loud = useLoudness(voice.level, name === 'listening');
  const open = useSharedValue(0);
  useEffect(() => { open.set(withTiming(on ? 1 : 0, { duration: on ? 320 : CLOSE_MS, easing: Easing.bezier(0.4, 0, 0.2, 1) })); }, [open, on]);
  const cancel = () => {
    if (leaving) return;
    voice.discard();
    setLeaving(true);
    setTimeout(() => { voice.close(); setLeaving(false); }, reduced ? 0 : CLOSE_MS);
  };
  const tabsOut = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - 2.5 * open.get()) }));
  const filling = useAnimatedStyle(() => ({ opacity: open.get(), transform: [{ scaleX: 0.3 + 0.7 * open.get() }] }));
  const hidden = !!phase && name !== 'problem';
  return (
    <>
      {/* ჩაწერისას დღიური ჩანს, მაგრამ შემთხვევით არაფერი იხსნება */}
      {phase && <Pressable accessible={false} testID="voice-shield" onPress={name === 'problem' ? cancel : undefined} style={styles.shield} />}

      <View style={[styles.dock, { bottom }]}>
        <View style={styles.bar}>
          <Animated.View accessibilityRole="tablist" aria-hidden={!!phase} style={[styles.tabs, { pointerEvents: phase ? 'none' : 'auto' }, tabsOut]}>
            {TABS.map((x, i) => (
              <Press key={x.id} onPress={() => onTab(x.id)} accessibilityRole="tab" accessibilityState={{ selected: x.id === tab }} accessibilityLabel={x.label} style={[styles.tab, i > 0 && { marginLeft: MIC + 2 * RING }]}>
                <Face tab={x} color={C.soft} />
                <Lit of={x.id} turn={turn}><Face tab={x} color={C.ink} /></Lit>
              </Press>
            ))}
          </Animated.View>
          <Animated.View style={[styles.fill, filling]} aria-hidden />
          {on && (
            <Animated.View exiting={FadeOut.duration(140)} style={styles.sides}>
              <Rise delay={120} style={styles.side}>
                <Press onPress={cancel} to={0.9} accessibilityRole="button" accessibilityLabel="გაუქმება" style={styles.off}><Icon name="x" size={24} color={C.black} width={2.6} /></Press>
                <Bars loud={loud} on={name === 'listening'} from={0} />
              </Rise>
              <Rise delay={120} style={[styles.side, { justifyContent: 'flex-end', paddingRight: 20 }]}>
                {busy ? <View accessibilityLiveRegion="polite"><Txt size={16} weight="semibold" color={C.black}>ვწერ…</Txt></View> : (
                  <>
                    <Bars loud={loud} on={name === 'listening'} from={5} />
                    {name === 'listening' && <Clock />}
                  </>
                )}
              </Rise>
            </Animated.View>
          )}
        </View>

        <View style={styles.middle}>
          <Pulse on={busy}>
            <Press onPress={onMic} disabled={hidden} aria-hidden={hidden} to={0.93} accessibilityRole="button" accessibilityLabel={name === 'problem' ? 'კიდევ სცადე' : 'ხმით ჩაწერა'} style={styles.mic}>
              <Icon name="mic" size={32} color={C.black} width={2.4} />
            </Press>
          </Pulse>
          {name === 'listening' && (
            <Animated.View exiting={FadeOut.duration(140)} style={styles.over}>
              <Rise delay={0} scale={0.6} ms={360} spring>
                <Press onPress={voice.finish} to={0.93} accessibilityRole="button" accessibilityLabel="ჩაწერის დასრულება" style={[styles.mic, { backgroundColor: C.ink }]}>
                  <Icon name="check" size={34} color={C.black} width={3.4} />
                </Press>
              </Rise>
            </Animated.View>
          )}
        </View>
      </View>

      {!leaving && (phase?.name === 'problem' || phase?.name === 'done') && (
        <Animated.View exiting={FadeOut.duration(220)} accessibilityLiveRegion="polite" style={[styles.above, { bottom: bottom + BAR + 30 }]}>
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

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 12, right: 12, zIndex: 6, pointerEvents: 'box-none' },
  bar: { height: BAR, borderRadius: 22, overflow: 'hidden', backgroundColor: C.card },
  tabs: { flex: 1, flexDirection: 'row' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  lit: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 2, pointerEvents: 'none' },
  // მიკროფონი ზოლს ზემოდან სცდება
  middle: { position: 'absolute', alignSelf: 'center', bottom: 2, padding: RING, borderRadius: 22 + RING, backgroundColor: C.bg },
  mic: { width: MIC, height: MIC, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: C.purple },
  // ჩაწერის ნაწილები
  shield: { ...StyleSheet.absoluteFill, zIndex: 6 },
  fill: { ...StyleSheet.absoluteFill, borderRadius: 22, backgroundColor: C.purple, pointerEvents: 'none' },
  sides: { ...StyleSheet.absoluteFill, flexDirection: 'row', gap: MIC + 2 * RING + 12, pointerEvents: 'box-none' },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  off: { width: 56, height: BAR, alignItems: 'center', justifyContent: 'center' },
  over: { position: 'absolute', left: RING, top: RING },
  above: { position: 'absolute', left: 16, right: 16, zIndex: 6, alignItems: 'center', gap: 4, pointerEvents: 'none' },
});
