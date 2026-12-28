import { useEffect, useRef, useState, type ComponentRef, type Ref } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { faceLabel, faceOf } from '../faces';
import type { RatesState } from '../hooks/useRates';
import { formatAmount, money, parseAmount, toLari } from '../money';
import type { CategoryId } from '../parser/categories';
import { readForm, soundsLikeIncome, type FormChoice } from '../parser/form';
import { isIncome } from '../summary';
import type { Currency, Expense, Learned } from '../types';
import { CategoryPicker } from './CategoryPicker';
import { CurrencySwitch } from './CurrencySwitch';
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
  rates: RatesState;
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
  const { today, learned, rates, onClose, expense } = props;
  const sheet = useSheet(onClose);
  const [name, setName] = useState(expense ? expense.name : props.said);
  const [amount, setAmount] = useState(expense ? formatAmount(expense.foreign?.amount ?? expense.amount).replace(/\u00A0/g, '') : '');
  const [note, setNote] = useState(expense ? '' : props.note);
  /** null — ხელით არ აურჩევია: ტიპი, კატეგორია და თარიღი სახელიდან გამოდის */
  const [kind, setKind] = useState<boolean | null>(expense ? isIncome(expense) : null);
  const [category, setCategory] = useState<CategoryId | null>(expense && !isIncome(expense) ? expense.category : null);
  const [date, setDate] = useState<string | null>(expense?.date ?? null);
  /** undefined — არ აურჩევია: „10 დოლარი“ სახელშიც შეიძლება ეწეროს */
  const [picked, setPicked] = useState<Currency | null | undefined>(expense ? expense.foreign?.currency ?? null : undefined);
  const [picking, setPicking] = useState(false);

  const income = kind ?? soundsLikeIncome(name);
  const parsed = parseAmount(amount);
  const wrong = amount.trim() !== '' && parsed === null;
  const choice = { income, category, date, currency: picked };
  const items = wrong ? [] : readForm(name, parsed, choice, today, learned);
  // სანამ თანხა არ წერია, კატეგორია და თარიღი მხოლოდ სახელით ჩანს
  const guess = items[0] ?? readForm(name, 100, choice, today, learned)[0];
  const shownCategory = income ? 'income' : expense ? category ?? 'other' : guess?.category ?? 'other';
  const face = faceOf({ category: shownCategory, name });
  const several = !expense && items.length > 1;

  const currency = picked ?? (picked === undefined && !several ? items[0]?.currency : null) ?? null;
  const day = date ?? guess?.date ?? today;
  // უკვე ჩაწერილს თავისი კურსი აქვს, სანამ დღე ან ვალუტა არ შეიცვლება
  const kept = expense?.foreign?.currency === currency && expense?.date === day && !expense?.foreign?.pending ? expense?.foreign : undefined;
  const rate = currency && (kept ?? rates.of(currency, day));
  const original = parsed ?? (expense || wrong ? null : items[0]?.amount ?? null);
  const { load } = rates;
  const needsRate = !!rate && !!rate.pending;
  useEffect(() => { if (needsRate) load(day); }, [needsRate, day, load]);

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
      const foreign = currency && rate ? { currency, amount: parsed, rate: rate.rate, ...(rate.pending && { pending: true }) } : undefined;
      props.onSave({ ...expense, name: name.trim(), amount: rate ? toLari(parsed, rate.rate) : parsed, foreign, category: shownCategory, date: date ?? expense.date });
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
            <AmountField ref={amountField} value={amount} label={`თანხა ${IN[currency ?? 'GEL'] ?? currency}`} color={wrong ? t.danger : t.ink} onChange={setAmount} onSubmit={submit} />
            <CurrencySwitch value={currency} onChange={setPicked} />
          </Animated.View>
          {rate && (
            <Txt size={14} color={t.soft} style={{ marginTop: 6 }}>
              {original ? `${rate.pending ? '≈' : '='} ${money(toLari(original, rate.rate))} · ` : ''}
              {rate.pending ? 'ბოლო ცნობილი' : 'ეროვნული ბანკის'} კურსი {Number(rate.rate < 1 ? rate.rate.toPrecision(4) : rate.rate.toFixed(4))}
            </Txt>
          )}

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

          <Dates value={day} today={today} onChange={setDate} />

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

const AMOUNT = 52;
const IN: Partial<Record<Currency | 'GEL', string>> = { GEL: 'ლარებში', USD: 'დოლარებში', EUR: 'ევროებში' };

/** გრძელი თანხა პატარავდება, რომ ვალუტის გვერდით მთლიანად ჩანდეს. */
function AmountField({ ref, value, label, color, onChange, onSubmit }: {
  ref: Ref<ComponentRef<typeof TextInput>>; value: string; label: string; color: string; onChange: (v: string) => void; onSubmit: () => void;
}) {
  const t = useTheme();
  const [room, setRoom] = useState(0);
  const [width, setWidth] = useState(0);
  const fontSize = Math.floor(AMOUNT * (room && width > room ? room / width : 1));
  return (
    <View style={{ flex: 1 }} onLayout={(e) => setRoom(e.nativeEvent.layout.width - 6)}>
      <View aria-hidden style={styles.mirror}>
        <Txt maxFontSizeMultiplier={1.2} numberOfLines={1} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ fontSize: AMOUNT, letterSpacing: -1, fontFamily: font.bold }}>{value || '0'}</Txt>
      </View>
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
        accessibilityLabel={label}
        selectionColor={t.accent}
        style={[styles.amount, { color, fontFamily: font.bold, fontSize }]}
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
  amount: { height: 68, letterSpacing: -1, padding: 0, outlineWidth: 0, outlineStyle: 'solid' },
  mirror: { position: 'absolute', opacity: 0, width: 2000, alignItems: 'flex-start', pointerEvents: 'none' },
  category: { height: 48, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 8, paddingRight: 14, marginTop: 16 },
  several: { flexDirection: 'row', gap: 8, marginTop: 10 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 24 },
  action: { height: 56, borderRadius: 28, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  square: { width: 56 },
});
