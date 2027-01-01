import { useEffect, useRef, useState, type ComponentRef, type Ref } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { faceLabel, faceOf } from '../faces';
import type { RatesState } from '../hooks/useRates';
import { formatAmount, money, parseAmount, toLari } from '../money';
import type { CategoryId } from '../parser/categories';
import { incomeOf, readForm, soundsLikeIncome, type FormChoice } from '../parser/form';
import type { Period } from '../recurring';
import { isIncome } from '../summary';
import type { Currency, Expense, Learned } from '../types';
import { CategoryPicker } from './CategoryPicker';
import { Dates } from './Dates';
import { Chip, Glyph } from './Glyph';
import { Press, Rise, type ViewRef } from './motion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sheet, SHEET_HEAD, SheetScroll, sheetTop, useAppear, useSheet } from './Sheet';
import { CurrencySwitch, KindSwitch, PeriodSwitch } from './Switch';
import { C, EDGE, FACE, font, themed } from './theme';
import { Txt } from './Txt';
import type { Rect } from './where';

/** სად იყო რიგის ნაწილები, როცა მას დააჭირეს */
export type RowRects = Record<'row' | 'face' | 'name' | 'amount', Rect>;

type Props = {
  today: string;
  learned: Learned;
  rates: RatesState;
  onClose: () => void;
} & ({
  /** ნათქვამი, რომელშიც თანხა ვერ ვიპოვეთ, და ახსნა */
  said: string;
  note: string;
  /** true, თუ ჩანაწერი შეინახა. icon — საიდან გაფრინდება ნიშანი */
  onAdd: (name: string, amount: number | null, choice: FormChoice, icon: ViewRef | null) => boolean;
  /** ცარიელი პასუხი ნიშნავს, რომ ჩაისვა */
  onPaste: () => Promise<string>;
  expense?: undefined;
} | {
  expense: Expense;
  /** ფანჯარა ამ რიგიდან იშლება; null — ჩვეულებრივ ამოდის */
  from: RowRects | null;
  /** რამდენ ხანში ერთხელ მეორდება */
  period: Period | null;
  /** closed — „შენახვის“ გარეშე დაიხურა */
  onSave: (e: Expense, period: Period | null, closed: boolean) => void;
  onDelete: (e: Expense) => void;
});

/** ახალი ჩანაწერი ან არსებულის გასწორება: ერთი და იგივე ფანჯარა. */
export function EntrySheet(props: Props) {
  const { today, learned, rates, onClose, expense } = props;
  const from = props.expense ? props.from : null;
  const base = useSheet(onClose, from?.row);
  const [name, setName] = useState(expense ? expense.name : props.said);
  const [amount, setAmount] = useState(expense ? formatAmount(expense.foreign?.amount ?? expense.amount).replace(/\u00A0/g, '') : '');
  const [note, setNote] = useState(expense ? '' : props.note);
  /** null — ხელით არ აურჩევია: ტიპი, კატეგორია და თარიღი სახელიდან გამოდის */
  const [kind, setKind] = useState<boolean | null>(expense ? isIncome(expense) : null);
  const [category, setCategory] = useState<CategoryId | null>(!expense || expense.category === 'income' ? null : expense.category === 'transferIn' ? 'transfer' : expense.category);
  const [date, setDate] = useState<string | null>(expense?.date ?? null);
  /** undefined — არ აურჩევია: „10 დოლარი“ სახელშიც შეიძლება ეწეროს */
  const [picked, setPicked] = useState<Currency | null | undefined>(expense ? expense.foreign?.currency ?? null : undefined);
  const [period, setPeriod] = useState<Period | null>(props.expense ? props.period : null);
  const [picking, setPicking] = useState(false);

  const income = kind ?? soundsLikeIncome(name);
  const parsed = parseAmount(amount);
  const wrong = amount.trim() !== '' && parsed === null;
  const choice = { income, category, date, currency: picked };
  const items = wrong ? [] : readForm(name, parsed, choice, today, learned);
  // სანამ თანხა არ წერია, კატეგორია და თარიღი მხოლოდ სახელით ჩანს
  const guess = items[0] ?? readForm(name, 100, choice, today, learned)[0];
  const shownCategory = income ? (expense ? incomeOf(category, name) : guess?.category ?? 'income') : expense ? category ?? 'other' : guess?.category ?? 'other';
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

  const change = (closed: boolean) => {
    if (!expense || parsed === null) return;
    const foreign = currency && rate ? { currency, amount: parsed, rate: rate.rate, ...(rate.pending && { pending: true }) } : undefined;
    props.onSave({ ...expense, name: name.trim(), amount: rate ? toLari(parsed, rate.rate) : parsed, foreign, category: shownCategory, date: day }, income ? props.period : period, closed);
  };
  /** ერთხელ შენახული ან წაშლილი დახურვისას მეორედ აღარ ინახება */
  const settled = useRef(false);
  // ფანჯარა როგორც არ უნდა დაიხუროს, შეცვლილი არ იკარგება. ცარიელი სახელი ან თანხა არ ინახება
  const sheet = {
    ...base,
    close: (down?: boolean) => {
      const touched = expense && (name.trim() !== expense.name || parsed !== (expense.foreign?.amount ?? expense.amount) || currency !== (expense.foreign?.currency ?? null)
        || shownCategory !== expense.category || day !== expense.date || (!income && period !== props.period));
      if (touched && !settled.current && name.trim() && parsed !== null) change(true);
      settled.current = true;
      // სხვა დღეზე გადასული ჩანაწერი თავის ძველ ადგილას აღარ არის
      base.close(down || (!!expense && day !== expense.date));
    },
  };

  const icon = useRef<ViewRef>(null);
  // სახელი, თანხა და ნახატი თავიანთი რიგიდან მოფრინავს, დანარჩენი მერე ჩნდება
  const appear = useAppear(sheet);
  const top = sheetTop(useSafeAreaInsets().top) + SHEET_HEAD;
  const [firstFace] = useState(face);
  /** დახურვისას გადასქროლილი შიგთავსიც თავის რიგში უნდა დაბრუნდეს */
  const scrolled = useSharedValue(0);
  const nameFly = useFly(sheet.grown, scrolled, from?.name, top, 17 / 32);
  const amountFly = useFly(sheet.grown, scrolled, expense?.foreign ? undefined : from?.amount, top, 16 / AMOUNT, 22);
  const iconFly = useFly(sheet.grown, scrolled, from?.face, top, 1, 12);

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
      if (!settled.current) change(false);
      settled.current = true;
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

  const nameLabel = income ? 'საიდან მოვიდა' : 'რაში დახარჯე';
  const input = { color: C.ink, fontFamily: font.bold };
  /** რამდენიმე ხარჯზე ნაცრისფრად მათი ჯამი ჩანს, სხვადასხვა ვალუტა კი არ იკრიბება */
  const total = several ? (items.some((p) => p.currency) ? null : items.reduce((sum, p) => sum + p.amount, 0)) : original;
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
        <SheetScroll onScroll={(e) => scrolled.set(e.nativeEvent.contentOffset.y)} scrollEventThrottle={16} style={styles.body} contentContainerStyle={styles.content}>
          <Animated.View style={[styles.label, appear]}><Txt size={13} color={C.soft}>{nameLabel}</Txt></Animated.View>
          <Animated.View onLayout={nameFly.place} style={nameShake.style}>
            <Animated.View style={[styles.fly, nameFly.style]}>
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
                placeholder={income ? 'მაგალითად, ხელფასი' : 'მაგალითად, ყავა'}
                placeholderTextColor={C.dim}
                selectionColor={C.purple}
                maxFontSizeMultiplier={1.2}
                keyboardAppearance={C.light ? 'light' : 'dark'}
                style={[styles.name, input]}
              />
            </Animated.View>
          </Animated.View>

          <Animated.View style={[styles.label, appear]}><Txt size={13} color={C.soft}>თანხა</Txt></Animated.View>
          <Animated.View onLayout={amountFly.place} style={[styles.amountRow, amountShake.style]}>
            <Animated.View style={[{ flex: 1 }, styles.fly, expense?.foreign ? appear : amountFly.style]}>
              <AmountField ref={amountField} value={amount} hint={total ? formatAmount(total) : '0'} label={`თანხა ${IN[currency ?? 'GEL'] ?? currency}`} color={wrong ? C.redText : C.ink} onChange={setAmount} onSubmit={submit} />
            </Animated.View>
            <Animated.View style={appear}><CurrencySwitch value={currency} onChange={setPicked} /></Animated.View>
          </Animated.View>
          {rate && (
            <Animated.View style={appear}>
              <Txt size={14} color={C.soft} style={{ marginTop: 6 }}>
                {original ? `${rate.pending ? '≈' : '='} ${money(toLari(original, rate.rate))} · ` : ''}
                {rate.pending ? 'ბოლო ცნობილი' : 'ეროვნული ბანკის'} კურსი {Number(rate.rate < 1 ? rate.rate.toPrecision(4) : rate.rate.toFixed(4))}
              </Txt>
            </Animated.View>
          )}

          {!!hint && <Txt size={14} color={note ? C.ink : C.soft} accessibilityLiveRegion="polite" style={{ marginTop: 14 }}>{hint}</Txt>}
          {several ? (
            <View style={styles.several}>{items.slice(0, 6).map((p, i) => <Chip key={i} face={faceOf({ ...p, category: p.category ?? 'other' })} />)}</View>
          ) : (
            <View onLayout={iconFly.place} style={styles.categoryRow}>
              <Rise key={face} delay={from && face === firstFace ? null : 0} scale={0.9} ms={380} spring style={{ alignSelf: 'flex-start' }}>
                <Press
                  onPress={() => setPicking(true)}
                  disabled={income}
                  accessibilityRole="button"
                  accessibilityLabel={`კატეგორია: ${faceLabel(face)}`}
                  style={styles.category}
                >
                  <Animated.View style={[styles.colour, { backgroundColor: FACE[face] }, appear]} />
                  <Animated.View ref={icon} collapsable={false} style={[styles.fly, iconFly.style]}>
                    <Rise delay={from && face === firstFace ? null : 0} scale={0} turn={-50} ms={520} spring><Glyph face={face} size={26} /></Rise>
                  </Animated.View>
                  <Animated.View style={[styles.categoryName, appear]}>
                    <Txt weight="semibold" color={C.black}>{face === 'unknown' || (face === 'other' && !category) ? 'აირჩიე კატეგორია' : faceLabel(face)}</Txt>
                    {!income && <Glyph mark="next" size={14} color={C.black} />}
                  </Animated.View>
                </Press>
              </Rise>
            </View>
          )}

          <Animated.View style={appear}><Dates value={day} today={today} onChange={setDate} /></Animated.View>
          {expense && !income && (
            <Animated.View style={[{ marginTop: 20 }, appear]}>
              <Txt size={13} color={C.soft} style={{ marginBottom: 8 }}>მეორდება</Txt>
              <PeriodSwitch never value={period} onChange={setPeriod} />
            </Animated.View>
          )}

          <Animated.View style={[styles.actions, appear]}>
            {expense ? (
              <Press onPress={() => { settled.current = true; props.onDelete(expense); sheet.close(true); }} accessibilityRole="button" accessibilityLabel="წაშლა" style={[styles.action, styles.square, { backgroundColor: C.field }]}>
                <Glyph mark="trash" size={22} color={C.redText} />
              </Press>
            ) : (
              <Press onPress={paste} accessibilityRole="button" accessibilityLabel="SMS-ის ჩასმა" style={[styles.action, { flex: 1, backgroundColor: C.field }]}>
                <Glyph mark="sms" size={20} color={C.ink} />
                <Txt size={16} weight="semibold">SMS</Txt>
              </Press>
            )}
            <Press onPress={submit} accessibilityRole="button" style={[styles.action, { flex: 2, backgroundColor: C.purple }]}>
              <Glyph mark="ok" size={20} color={C.black} />
              <Txt size={16} weight="semibold" color={C.black}>{expense ? 'შენახვა' : 'დამატება'}</Txt>
            </Press>
          </Animated.View>
        </SheetScroll>
      </Sheet>
      {picking && <CategoryPicker selected={shownCategory} onPick={setCategory} onClose={() => setPicking(false)} />}
    </>
  );
}

const AMOUNT = 52;
const IN: Partial<Record<Currency | 'GEL', string>> = { GEL: 'ლარებში', USD: 'დოლარებში', EUR: 'ევროებში' };

/** გრძელი თანხა პატარავდება, რომ ვალუტის გვერდით მთლიანად ჩანდეს. */
function AmountField({ ref, value, hint, label, color, onChange, onSubmit }: {
  ref: Ref<ComponentRef<typeof TextInput>>; value: string; /** სახელში ნახსენები თანხა, სანამ აქ არაფერი წერია */ hint: string; label: string; color: string; onChange: (v: string) => void; onSubmit: () => void;
}) {
  const [room, setRoom] = useState(0);
  const [width, setWidth] = useState(0);
  const fontSize = Math.floor(AMOUNT * (room && width > room ? room / width : 1));
  return (
    <View style={{ flex: 1 }} onLayout={(e) => setRoom(e.nativeEvent.layout.width - 6)}>
      <View aria-hidden style={styles.mirror}>
        <Txt maxFontSizeMultiplier={1.2} numberOfLines={1} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ fontSize: AMOUNT, letterSpacing: -1, fontFamily: font.bold }}>{value || hint}</Txt>
      </View>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={onChange}
        onSubmitEditing={onSubmit}
        submitBehavior="submit"
        keyboardType="decimal-pad"
        keyboardAppearance={C.light ? 'light' : 'dark'}
        placeholder={hint}
        placeholderTextColor={C.soft}
        maxLength={12}
        maxFontSizeMultiplier={1.2}
        accessibilityLabel={label}
        selectionColor={C.purple}
        style={[styles.amount, { color, fontFamily: font.bold, fontSize }]}
      />
    </View>
  );
}

/**
 * ელემენტი თავის ადგილზე დგას, მაგრამ გაშლის დასაწყისში იქ ჩანს, სადაც რიგში იყო, და იმავე ზომით.
 * top — სად იწყება შიგთავსი ეკრანზე; inset — რამდენით არის ტექსტი თავის ჩარჩოში შეწეული.
 */
function useFly(grown: SharedValue<number>, scrolled: SharedValue<number>, from: Rect | undefined, top: number, small: number, inset = 0) {
  const at = useSharedValue<{ x: number; y: number } | null>(null);
  const style = useAnimatedStyle(() => {
    const q = 1 - grown.get();
    const place = at.get();
    if (!from) return { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] };
    if (!place) return { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] };
    return {
      opacity: 1,
      transform: [{ translateX: (from.x + inset - 20 - place.x) * q }, { translateY: (from.y + from.height / 2 - place.y + scrolled.get()) * q }, { scale: 1 - (1 - small) * q }],
    };
  });
  return {
    style,
    /** onLayout: მარცხენა კიდე და შუა ხაზი შიგთავსში */
    place: (e: { nativeEvent: { layout: Rect } }) => { const l = e.nativeEvent.layout; at.set({ x: l.x - 20, y: top + l.y + l.height / 2 }); },
  };
}

/** ველი თავს აქნევს: აქ რაღაც აკლია */
function useShake() {
  const x = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return { style, run: () => { x.set(withSequence(...[-8, 8, -5, 5, 0].map((to) => withTiming(to, { duration: 72 })))); } };
}

const styles = themed(() => ({
  // კიდიდან კიდემდე: თარიღების ზოლი ეკრანის ბოლომდე სრიალებს
  body: { marginHorizontal: -20 },
  content: { paddingHorizontal: 20 },
  label: { marginTop: 18, alignItems: 'flex-start' },
  fly: { transformOrigin: 'left' },
  name: { height: 50, fontSize: 32, padding: 0, outlineWidth: 0, outlineStyle: 'solid' },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amount: { height: 68, letterSpacing: -1, padding: 0, outlineWidth: 0, outlineStyle: 'solid' },
  mirror: { position: 'absolute', opacity: 0, width: 2000, alignItems: 'flex-start', pointerEvents: 'none' },
  categoryRow: { marginTop: 16 },
  colour: { ...StyleSheet.absoluteFill, borderRadius: 16, ...EDGE },
  category: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 9, paddingLeft: 12, paddingRight: 12 },
  categoryName: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  several: { flexDirection: 'row', gap: 4, marginTop: 10 },
  actions: { flexDirection: 'row', gap: 4, marginTop: 24 },
  action: { height: 56, borderRadius: 18, ...EDGE, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  square: { width: 56 },
}));
