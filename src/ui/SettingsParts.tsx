import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, TextInput, View } from 'react-native';
import { Press } from './motion';
import { C, EDGE, font, themed } from './theme';
import { Txt } from './Txt';

export function Note({ children }: { children: ReactNode }) {
  return <Txt size={14} color={C.soft}>{children}</Txt>;
}

/** „*“ ღილაკის ან მენიუს სახელს გამოყოფს */
export const Marked = ({ children }: { children: string }) => <>{children.split('*').map((part, i) => (i % 2 ? <Txt key={i} weight="semibold">{part}</Txt> : part))}</>;

export function Steps({ list }: { list: string[] }) {
  return (
    <View style={{ gap: 8 }}>
      {list.map((step, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
          <Txt weight="bold" style={{ width: 16 }}>{i + 1}</Txt>
          <Txt style={{ flex: 1 }}><Marked>{step}</Marked></Txt>
        </View>
      ))}
    </View>
  );
}

export function Button({ label, primary, danger, link, busy, disabled, style, onPress }: {
  label: string; primary?: boolean; danger?: boolean; link?: boolean; busy?: boolean; disabled?: boolean; style?: object; onPress: () => void;
}) {
  const color = primary ? C.black : danger ? C.redText : C.ink;
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={link ? 'link' : 'button'}
      accessibilityState={{ disabled, busy }}
      style={[styles.button, { backgroundColor: primary ? C.purple : C.field, opacity: disabled && !busy ? 0.4 : 1, ...EDGE }, style]}
    >
      {busy ? <ActivityIndicator color={color} /> : <Txt size={16} weight="semibold" color={color} style={{ textAlign: 'center' }}>{label}</Txt>}
    </Press>
  );
}

export function Field({ wrong, ...rest }: ComponentProps<typeof TextInput> & { wrong?: boolean }) {
  return (
    <TextInput
      placeholderTextColor={C.soft}
      autoCorrect={false}
      keyboardAppearance={C.light ? 'light' : 'dark'}
      selectionColor={C.purple}
      {...rest}
      style={[styles.field, { backgroundColor: C.field, color: C.ink, borderColor: wrong ? C.red : C.light ? C.ink : C.field, fontFamily: font.medium }]}
    />
  );
}

const styles = themed(() => ({
  field: { height: 56, borderRadius: 18, borderWidth: C.edge || 1.5, paddingHorizontal: 18, fontSize: 17, outlineWidth: 0, outlineStyle: 'solid' },
  button: { minHeight: 56, paddingHorizontal: 16, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
}));
