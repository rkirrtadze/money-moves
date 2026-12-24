import { useEffect, useRef, useState, type ComponentRef, type Ref } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { faceLabel, faceOf } from '../faces';
import { formatAmount, parseAmount } from '../money';
import type { CategoryId } from '../parser/categories';
import { readForm, soundsLikeIncome, type FormChoice } from '../parser/form';
import { isIncome } from '../summary';
import type { Expense, Learned } from '../types';
import { CategoryPicker } from './CategoryPicker';
import { Dates } from './Dates';
import { FaceCircle, FaceIcon } from './Face';
import { Icon } from './Icon';
import { KindSwitch } from './KindSwitch';
import { Press, Rise, type ViewRef } from './motion';
import { Sheet, useSheet } from './Sheet';
import { font, pastel, useTheme } from './theme';
import { Txt } from './Txt';

type Props = {
  today: string;
  learned: Learned;
  onClose: () => void;
} & ({
  /** ნათქვამი, რომელშიც თანხა ვერ ვიპოვეთ, და ახსნა */
  said: string;
  note: string;
  /** true, თუ ჩანაწერი შეინახა. icon — საიდან გაფრინდება ხატულა */
  onAdd: (name: string, amount: number | null, choice: FormChoice, icon: ViewRef | null) => boolean;
  /** ცარიელი პასუხი ნიშნავს, რომ ჩაისვა */
  onPaste: () => Promise<string>;
  expense?: undefined;
} | {
  expense: Expense;
  onSave: (e: Expense) => void;
  onDelete: (e: Expense) => void;
});

/** ახალი ჩანაწერი ან არსებულის გასწორება: ერთი და იგივე ფანჯარა. */
export function EntrySheet(props: Props) {
  const t = useTheme();
  const { today, learned, onClose, expense } = props;
  const sheet = useSheet(onClose);
  const [name, setName] = useState(expense ? expense.name : props.said);
  const [amount, setAmount] = useState(expense ? formatAmount(expense.amount).replace(/\u00A0/g, '') : '');
  const [note, setNote] = useState(expense ? '' : props.note);
  /** null — ხელით არ აურჩევია: ტიპი, კატეგორია და თარიღი სახელიდან გამოდის */
  const [kind, setKind] = useState<boolean | null>(expense ? isIncome(expense) : null);
  const [category, setCategory] = useState<CategoryId | null>(expense && !isIncome(expense) ? expense.category : null);
  const [date, setDate] = useState<string | null>(expense?.date ?? null);
  const [picking, setPicking] = useState(false);

  const income = kind ?? soundsLikeIncome(name);
  const parsed = parseAmount(amount);
  const wrong = amount.trim() !== '' && parsed === null;
  const choice = { income, category, date };
  const items = wrong ? [] : readForm(name, parsed, choice, today, learned);
  // სანამ თანხა არ წერია, კატეგორია და თარიღი მხოლოდ სახელით ჩანს
  const guess = items[0] ?? readForm(name, 100, choice, today, learned)[0];
  const shownCategory = income ? 'income' : expense ? category ?? 'other' : guess?.category ?? 'other';
  const face = faceOf({ category: shownCategory, name });
  const several = !expense && items.length > 1;

  const icon = useRef<ViewRef>(null);
  const nameField = useRef<ComponentRef<typeof TextInput>>(null);
  const amountField = useRef<ComponentRef<typeof TextInput>>(null);
  const nameShake = useShake();
  const amountShake = useShake();

  useEffect(() => {
    if (expense) return;
    // ბრაუზერი ველამდე გვერდს ასქროლებს და ფანჯარა, რომელიც ჯერ ამოდის, ადგილიდან გადაიწეოდა
    const field: { focus: (options?: { preventScroll: boolean }) => void } | null = (props.said ? amountField : nameField).current;
    field?.focus({ preventScroll: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- მხოლოდ გახსნისას

  const submit = () => {
    if (expense) {
      if (!name.trim()) { nameField.current?.focus(); return nameShake.run(); }
      if (parsed === null) { amountField.current?.focus(); return amountShake.run(); }
      props.onSave({ ...expense, name: name.trim(), amount: parsed, category: shownCategory, date: date ?? expense.date });
      return sheet.close();
    }
    if (!items.length) {
      const field = name.trim() ? amountField : nameField;
      field.current?.focus();
      return (name.trim() ? amountShake : nameShake).run();
    }
    if (props.onAdd(name, parsed, choice, several ? null : icon.current)) sheet.close();
  };
  const paste = async () => {
    if (expense) return;
    const problem = await props.onPaste();
    if (problem) setNote(problem);
    else sheet.close();
  };

  const nameLabel = income ? 'საიდან' : 'რაში';
  const input = { color: t.ink, fontFamily: font.bold };
  const hint = note || (several ? `ჩაიწერება ${items.length} ცალკე ჩანაწერად` : '');
  return (
    <>
      <Sheet
        full
        covered={picking}
        name={expense ? 'ჩანაწერის გასწორება' : 'ახალი ჩანაწერი'}
        sheet={sheet}
        title={<KindSwitch income={income} onChange={setKind} />}
      >
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.body} contentContainerStyle={styles.content}>
          <Txt size={13} color={t.soft} style={styles.label}>{nameLabel}</Txt>
          <Animated.View style={nameShake.style}>
            <TextInput
              ref={nameField}
              value={name}
              onChangeText={(v) => { setName(v); setNote(''); }}
              onSubmitEditing={() => (items.length ? submit() : amountField.current?.focus())}
              submitBehavior="submit"
              autoCorrect={false}
              returnKeyType="done"
              maxLength={300}
              accessibilityLabel={nameLabel}
              selectionColor={t.accent}
              maxFontSizeMultiplier={1.2}
              style={[styles.name, input]}
            />
          </Animated.View>

          <Txt size={13} color={t.soft} style={styles.label}>თანხა</Txt>
          <Animated.View style={[styles.amountRow, amountShake.style]}>
            <AmountField ref={amountField} value={amount} color={wrong ? t.danger : t.ink} onChange={setAmount} onSubmit={submit} />
            <Txt size={30} color={t.soft} maxFontSizeMultiplier={1.2}>₾</Txt>
          </Animated.View>

          {!!hint && <Txt size={14} color={note ? t.ink : t.soft} accessibilityLiveRegion="polite" style={{ marginTop: 14 }}>{hint}</Txt>}
          {several ? (
            <View style={styles.several}>{items.slice(0, 6).map((p, i) => <FaceCircle key={i} face={faceOf({ ...p, category: p.category ?? 'other' })} />)}</View>
          ) : (
            <Rise key={face} delay={0} scale={0.9} ms={380} spring style={{ alignSelf: 'flex-start' }}>
              <Press
                onPress={() => setPicking(true)}
                disabled={income}
                accessibilityRole="button"
                accessibilityLabel={`კატეგორია: ${faceLabel(face)}`}
                style={[styles.category, { backgroundColor: pastel(t, face) }]}
              >
                <View ref={icon} collapsable={false}>
                  <Rise delay={0} scale={0} turn={-50} ms={520} spring><FaceIcon face={face} size={30} /></Rise>
                </View>
                <Txt weight="semibold">{face === 'unknown' || (face === 'other' && !category) ? 'აირჩიე კატეგორია' : faceLabel(face)}</Txt>
                {!income && <Icon name="chevron-right" size={18} />}
              </Press>
            </Rise>
          )}

          <Dates value={date ?? guess?.date ?? today} today={today} onChange={setDate} />

          <View style={styles.actions}>
            {expense ? (
              <Press onPress={() => { props.onDelete(expense); sheet.close(); }} accessibilityRole="button" accessibilityLabel="წაშლა" style={[styles.action, styles.square, { backgroundColor: t.fill }]}>
                <Icon name="trash" color={t.danger} />
              </Press>
            ) : (
              <Press onPress={paste} accessibilityRole="button" accessibilityLabel="SMS-ის ჩასმა" style={[styles.action, { flex: 1, backgroundColor: t.fill }]}>
                <Icon name="clipboard-paste" size={20} />
                <Txt size={16} weight="semibold">SMS</Txt>
              </Press>
            )}
            <Press onPress={submit} accessibilityRole="button" style={[styles.action, { flex: 2, backgroundColor: t.ink }]}>
              <Icon name="check" size={20} color={t.bg} />
              <Txt size={16} weight="semibold" color={t.bg}>{expense ? 'შენახვა' : 'დამატება'}</Txt>
            </Press>
          </View>
        </ScrollView>
      </Sheet>
      {picking && <CategoryPicker selected={shownCategory} onPick={setCategory} onClose={() => setPicking(false)} />}
    </>
  );
}

/** ველი რიცხვის სიგანეს მიჰყვება, რომ ₾ მის გვერდით იდგეს. */
function AmountField({ ref, value, color, onChange, onSubmit }: {
  ref: Ref<ComponentRef<typeof TextInput>>; value: string; color: string; onChange: (v: string) => void; onSubmit: () => void;
}) {
  const t = useTheme();
  const [width, setWidth] = useState(34);
  const style = [styles.amount, { color, fontFamily: font.bold }];
  return (
    <View>
      <Txt maxFontSizeMultiplier={1.2} numberOfLines={1} aria-hidden onLayout={(e) => setWidth(Math.ceil(e.nativeEvent.layout.width))} style={[style, styles.mirror]}>{value || '0'}</Txt>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={onChange}
        onSubmitEditing={onSubmit}
        submitBehavior="submit"
        keyboardType="decimal-pad"
        placeholder="0"
        placeholderTextColor={t.soft}
        maxLength={12}
        maxFontSizeMultiplier={1.2}
        accessibilityLabel="თანხა ლარებში"
        selectionColor={t.accent}
        style={[style, { width: width + 6 }]}
      />
    </View>
  );
}

/** ველი თავს აქნევს: აქ რაღაც აკლია */
function useShake() {
  const x = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return { style, run: () => { x.set(withSequence(...[-8, 8, -5, 5, 0].map((to) => withTiming(to, { duration: 72 })))); } };
}

const styles = StyleSheet.create({
  // კიდიდან კიდემდე: თარიღების ზოლი ეკრანის ბოლომდე სრიალებს
  body: { marginHorizontal: -20 },
  content: { paddingHorizontal: 20, paddingBottom: 8 },
  label: { marginTop: 18 },
  name: { height: 50, fontSize: 32, padding: 0, outlineWidth: 0, outlineStyle: 'solid' },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amount: { height: 68, fontSize: 52, letterSpacing: -1, padding: 0, outlineWidth: 0, outlineStyle: 'solid' },
  mirror: { position: 'absolute', opacity: 0, height: undefined, lineHeight: undefined },
  category: { height: 48, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 8, paddingRight: 14, marginTop: 16 },
  several: { flexDirection: 'row', gap: 8, marginTop: 10 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 24 },
  action: { height: 56, borderRadius: 28, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  square: { width: 56 },
});
