import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOutDown } from 'react-native-reanimated';
import { Press, Rise } from './motion';
import { useTheme } from './theme';
import { Txt } from './Txt';

export type ToastData = { id: number; lines: string[]; actions?: { label: string; run: () => void }[] };

/** შეტყობინება ქვედა ზოლის თავზე ამოდის: ზედა ღილაკები თავისუფალია და ცერიც წვდება. ერთი მოქმედება გვერდით ჯდება, ორი — ქვემოთ. */
export function Toast({ data, bottom, onDone }: { data: ToastData; bottom: number; onDone: () => void }) {
  const t = useTheme();
  const long = !!data.actions?.length;
  const inline = data.actions?.length === 1;
  useEffect(() => {
    const timer = setTimeout(onDone, long ? 10000 : 4000);
    return () => clearTimeout(timer);
  }, [data.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View exiting={FadeOutDown.duration(220)} style={[styles.place, { bottom }]}>
      <Rise delay={0} y={56} scale={0.86} ms={520} spring style={[styles.box, inline && styles.inline, { backgroundColor: t.ink }]}>
        <View accessibilityLiveRegion="polite" style={inline ? { flex: 1, paddingVertical: 4 } : { paddingVertical: 10 }}>
          {data.lines.map((l, i) => <Txt key={i} numberOfLines={!inline ? undefined : i < data.lines.length - 1 && data.lines.length > 3 ? 1 : 2} size={14} weight="medium" color={t.bg}>{l}</Txt>)}
        </View>
        {long && (
          <View style={styles.actions}>
            {data.actions!.map((a) => (
              <Press key={a.label} onPress={a.run} accessibilityRole="button" style={styles.action}>
                <Txt size={14} weight="bold" color={t.bg}>{a.label}</Txt>
              </Press>
            ))}
          </View>
        )}
      </Rise>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: 14, right: 14, zIndex: 7, pointerEvents: 'box-none' },
  box: { borderRadius: 24, minHeight: 52, paddingLeft: 18, paddingRight: 6, paddingVertical: 4, justifyContent: 'center', boxShadow: '0px 8px 30px rgba(0,0,0,0.22)' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 4 },
  action: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center' },
});
