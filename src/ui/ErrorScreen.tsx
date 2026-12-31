import { Component, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip } from './Glyph';
import { Press } from './motion';
import { C } from './theme';
import { Txt } from './Txt';

/** ბაზა თუ ვერ გაიხსნა ან ეკრანი ვერ დაიხატა, ცარიელი ეკრანის ნაცვლად მიზეზი და თავიდან ცდა ჩანს. */
export class ErrorScreen extends Component<{ children: ReactNode }, { error: unknown }> {
  state = { error: null };
  static getDerivedStateFromError = (error: unknown) => ({ error: error ?? new Error('?') });
  render() {
    const { error } = this.state;
    return error ? <Problem error={error} onRetry={() => this.setState({ error: null })} /> : this.props.children;
  }
}

function Problem({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <View style={styles.page}>
      <Chip mark="warn" color={C.yellow} size={64} />
      <Txt size={20} weight="bold" accessibilityRole="header" style={styles.text}>რაღაც აირია</Txt>
      <Txt color={C.soft} style={styles.text}>შენი ჩანაწერები არ წაშლილა. სცადე თავიდან, ან აპი დახურე და ხელახლა გახსენი.</Txt>
      <Press onPress={onRetry} accessibilityRole="button" style={styles.button}>
        <Txt size={16} weight="semibold" color={C.black}>თავიდან ცდა</Txt>
      </Press>
      <Txt size={13} color={C.soft} selectable numberOfLines={4} style={styles.text}>{error instanceof Error ? error.message : String(error)}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 32, backgroundColor: C.bg },
  text: { textAlign: 'center', maxWidth: 340 },
  button: { minHeight: 56, paddingHorizontal: 28, borderRadius: 18, backgroundColor: C.ink, justifyContent: 'center', marginVertical: 14 },
});
