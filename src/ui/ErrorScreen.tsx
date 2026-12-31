import { Component, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { FaceIcon } from './Face';
import { Press } from './motion';
import { useTheme } from './theme';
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
  const t = useTheme();
  return (
    <View style={[styles.page, { backgroundColor: t.bg }]}>
      <FaceIcon face="other" size={56} />
      <Txt size={20} weight="bold" accessibilityRole="header" style={styles.text}>აპში შეცდომა მოხდა</Txt>
      <Txt color={t.soft} style={styles.text}>ჩანაწერები არ წაშლილა. სცადე თავიდან, ან აპი დახურე და გახსენი.</Txt>
      <Press onPress={onRetry} accessibilityRole="button" style={[styles.button, { backgroundColor: t.ink }]}>
        <Txt size={16} weight="semibold" color={t.bg}>თავიდან ცდა</Txt>
      </Press>
      <Txt size={13} color={t.soft} selectable numberOfLines={4} style={styles.text}>{error instanceof Error ? error.message : String(error)}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 32 },
  text: { textAlign: 'center', maxWidth: 340 },
  button: { minHeight: 56, paddingHorizontal: 28, borderRadius: 28, justifyContent: 'center', marginVertical: 14 },
});
