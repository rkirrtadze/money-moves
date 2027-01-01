import { useImperativeHandle, useRef, useEffect, type ComponentRef, type Ref } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { money } from '../money';
import { colorOf, Glyph, type Drawn } from './Glyph';
import { OUT, Press, Rise, SPRING } from './motion';
import { C, EDGE, mix, themed } from './theme';
import { Txt } from './Txt';

const CARD = { width: 96, height: 64 };
const PITCH = CARD.width + 4;
const LIFT = 9;
export const STRIP_HEIGHT = 14 + CARD.height + 43 + 16;

export type StripItem = { key: string; what: Drawn; name: string; total: number; /** ეკრანის წამკითხველისთვის, თუ სრული სახელი სხვაა */ label?: string };
export type StripRef = { /** ბარათი ჩანს */ show: (key: string) => void; home: () => void };

/** ფერადი ბარათები ერთ რიგში, დიდიდან პატარისკენ. არჩეული აიწევა; თანხის შეცვლისას ბარათები ადგილს თავად იცვლის. */
export function Strip({ ref, items, picked, dim, opening, onPick }: {
  ref?: Ref<StripRef>; items: StripItem[]; picked: string | null; /** არჩეულის გარდა დანარჩენი მკრთალდება */ dim?: boolean; opening: boolean; onPick: (key: string) => void;
}) {
  const still = useReducedMotion();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const to = (i: number) => scroll.current?.scrollTo({ x: Math.max(0, i * PITCH), animated: !still });
  useImperativeHandle(ref, () => ({
    show: (key) => { const i = items.findIndex((x) => x.key === key); if (i >= 0) to(i); },
    home: () => to(0),
  }));
  return (
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={{ width: items.length * PITCH + 28, height: STRIP_HEIGHT }}>
      {items.map((item, i) => (
        <Card key={item.key} item={item} i={i} on={picked === item.key} dim={!!dim && picked !== null && picked !== item.key} opening={opening} onPress={() => { onPick(item.key); if (picked !== item.key) to(i); }} />
      ))}
    </ScrollView>
  );
}

function Card({ item, i, on, dim, opening, onPress }: { item: StripItem; i: number; on: boolean; dim: boolean; opening: boolean; onPress: () => void }) {
  const { what, name, total } = item;
  const color = colorOf(what);
  const x = useSharedValue(i * PITCH);
  const up = useSharedValue(on ? 1 : 0);
  const light = useSharedValue(1);
  useEffect(() => { x.set(withTiming(i * PITCH, { duration: 520, easing: OUT })); }, [x, i]);
  useEffect(() => { up.set(withTiming(on ? 1 : 0, { duration: 350, easing: SPRING })); }, [up, on]);
  useEffect(() => { light.set(withTiming(dim ? 0.4 : 1, { duration: 260 })); }, [light, dim]);
  const placed = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const lifted = useAnimatedStyle(() => ({ transform: [{ translateY: -LIFT * up.get() }] }));
  const lit = useAnimatedStyle(() => ({ opacity: light.get() }));
  return (
    <Animated.View style={[styles.place, placed]}>
      <Rise delay={opening && i < 6 ? 420 + i * 55 : null} y={46} turn={5} ms={560} spring>
        <Press onPress={onPress} to={0.95} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${item.label ?? name} ${money(total)}`}>
          <Animated.View style={lit}>
            <View style={[styles.card, { backgroundColor: C.light ? C.black : mix(color, C.black, 0.48) }]}>
              <Animated.View style={[styles.card, { backgroundColor: color, ...EDGE }, lifted]}><Glyph {...what} size={40} style={styles.glyph} /></Animated.View>
            </View>
          </Animated.View>
          <Txt size={15} weight="bold" numberOfLines={1} style={styles.sum}>{money(total)}</Txt>
          <Txt size={12} color={C.soft} numberOfLines={1} style={{ lineHeight: 16 }}>{name}</Txt>
        </Press>
      </Rise>
    </Animated.View>
  );
}

const styles = themed(() => ({
  scroll: { flexGrow: 0, height: STRIP_HEIGHT },
  place: { position: 'absolute', left: 16, top: 14, width: CARD.width },
  card: { ...CARD, borderRadius: 14 },
  glyph: { position: 'absolute', right: 11, top: 12 },
  sum: { marginTop: 8, lineHeight: 19 },
}));
