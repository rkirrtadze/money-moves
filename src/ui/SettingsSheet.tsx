import { isRunningInExpoGo } from 'expo';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Linking, TextInput, View } from 'react-native';
import { addDays, clock, toISO } from '../dates';
import * as db from '../db';
import { checkKey, GeminiError } from '../gemini';
import { HISTORY_MONTHS, type HistoryLoad } from '../history';
import { appIdentity, installHistory, installShortcut, runHistory } from '../installShortcut';
import { deleteKey, saveKey } from '../key';
import { shortDate } from '../recurring';
import { Chip, Glyph, type Mark } from './Glyph';
import { Press, Rise } from './motion';
import { Sheet, SheetScroll, useSheet } from './Sheet';
import { C, EDGE, font, themed } from './theme';
import { Txt } from './Txt';

export type SettingsPage = 'voice' | 'sms';
const TITLES: Record<SettingsPage, string> = { voice: 'ხმით ჩაწერა', sms: 'ბანკის SMS-ები' };

const AFTER_BUTTON = [
  'თუ Shortcuts-ში ძველი MoneyMoves გაქვს, ჯერ ის წაშალე, თორემ SMS ორჯერ ჩაიწერება.',
  'ჩამონათვალში აირჩიე *Shortcuts*, მერე *Add Shortcut*.',
  'ახალი Shortcut გამორთული დაგხვდება. გახსენი, დააჭირე ისარს *When I receive a message where*-ის გვერდით და ჩართე *Enabled* (ზოგან *Automation* ჰქვია). *Confirm Before Run* გამორთული დატოვე.',
  'დააჭირე ⓘ-ს, მერე *Privacy*, და ჩართე *Allow Running When Locked*.',
];

/** iOS 27: ავტომატიზაცია ცალკე გვერდზე აღარ არის, Shortcut-ის თავშია. „*“ ღილაკის სახელს გამოყოფს. */
const BY_HAND = [
  'გახსენი Shortcuts და დააჭირე *+*. თუ აღწერის ველი გაიხსნა, დააჭირე *Edit*.',
  'აირჩიე *Automation*, მერე *Message*.',
  '*Sender* შეცვალე *Message*-ით და contains-ის გვერდით ჩაწერე *GEL*. ასე აწყობილი მხოლოდ ლარში გადახდილს ჩაწერს.',
  'დააჭირე ისარს ამ ხაზის გვერდით: *Enabled* (ზოგან *Automation*) ჩართული დატოვე, *Confirm Before Run* კი გამორთული.',
  'ქვემოთ მოძებნე *MoneyMoves* და დაამატე *SMS-ის ჩაწერა*. SMS-ის ადგილას აირჩიე *Shortcut Input*.',
  'დააჭირე ⓘ-ს, მერე *Privacy*, და ჩართე *Allow Running When Locked*.',
  'დაბრუნდი უკან, Shortcut თავისით შეინახება.',
];

const ERRORS: Record<string, string> = {
  'bad-key': 'Google-მა ეს გასაღები არ მიიღო. თავიდან დააკოპირე და ჩასვი.',
  network: 'ინტერნეტი არ არის. შეამოწმე და კიდევ სცადე.',
};

type Props = {
  /** პირდაპირ რომელ გვერდზე გაიხსნას; null — მთავარ სიაზე */
  start: SettingsPage | null;
  apiKey: string | null;
  today: string;
  /** ბოლო SMS Shortcuts-იდან, მილიწამებში */
  lastSms: number | null;
  history: HistoryLoad | null;
  /** ბანკმა მოგვწერა, Shortcut-მა კი SMS აღარ გადმოგვცა */
  missed: boolean;
  onKey: (key: string | null) => void;
  onClose: () => void;
};

/** მოკლედ, რომ ნიშნის გვერდით ერთ ხაზზე ეტეოდეს: „დღეს, 13:20“, „20 დეკ, 13:20“ */
function when(at: Date, today: string) {
  const day = toISO(at);
  return `${day === today ? 'დღეს' : day === addDays(today, -1) ? 'გუშინ' : shortDate(day)}, ${clock(at)}`;
}

export function SettingsSheet({ start, apiKey, today, lastSms, history, missed, onKey, onClose }: Props) {
  const sheet = useSheet(onClose);
  const [page, setPage] = useState(start);
  const last = lastSms === null ? null : when(new Date(lastSms), today);
  return (
    <Sheet title={page ? TITLES[page] : 'პარამეტრები'} name="პარამეტრები" sheet={sheet} full={page !== null} onBack={page ? () => setPage(null) : undefined}>
      <SheetScroll style={{ flexGrow: 0, flexShrink: 1 }}>
        <Rise key={page ?? 'menu'} delay={page === start ? null : 0} x={page ? 44 : -44} ms={380} style={page ? [styles.page, styles.inner] : styles.menu}>
          {page === null && (
            <>
              <Option color={C.purple} mark="mic" title={TITLES.voice} note="თქვი და ჩაიწერება" done={!!apiKey} delay={300} onPress={() => setPage('voice')} />
              <Option color={C.cyan} mark="sms" title={TITLES.sms} note={missed ? 'თავისით აღარ მოდის' : last ? `ბოლო: ${last}` : 'თავისით ჩაიწერება'} done={!!last && !missed} delay={400} onPress={() => setPage('sms')} />
            </>
          )}
          {page === 'voice' && <VoicePage apiKey={apiKey} onKey={onKey} onSaved={sheet.close} />}
          {page === 'sms' && <SmsPage today={today} lastSms={lastSms} history={history} missed={missed} />}
        </Rise>
      </SheetScroll>
    </Sheet>
  );
}

function VoicePage({ apiKey, onKey, onSaved }: { apiKey: string | null; onKey: (key: string | null) => void; onSaved: () => void }) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async () => {
    const key = value.trim();
    setBusy(true);
    setError('');
    try {
      await checkKey(key);
      await saveKey(key);
      onKey(key);
      onSaved();
    } catch (e) {
      setError(ERRORS[e instanceof GeminiError ? e.code : ''] ?? 'გასაღები ვერ შევამოწმე. კიდევ სცადე.');
      setBusy(false);
    }
  };
  const remove = async () => {
    await deleteKey();
    onKey(null);
  };
  return (
    <>
      <Txt>ნათქვამს ტექსტად Google Gemini აქცევს. უცნობ სახელს კატეგორიასაც ის ურჩევს.</Txt>
      <Note>Google-ს მხოლოდ შენი ხმა და უცნობი სახელები ეგზავნება. უფასო გეგმაზე ის მათ თავისი პროდუქტების გასაუმჯობესებლად იყენებს.</Note>
      {apiKey ? (
        <>
          <Txt weight="semibold">გასაღები მხოლოდ ამ ტელეფონში ინახება.</Txt>
          <Button label="გასაღების წაშლა" danger onPress={remove} />
        </>
      ) : (
        <>
          <Button label="გასაღების შექმნა Google-ში" link onPress={() => Linking.openURL('https://aistudio.google.com/apikey')} />
          <View style={{ gap: 6 }}>
            <Note>გასაღები</Note>
            <Field
              value={value}
              onChangeText={(v) => { setValue(v); setError(''); }}
              placeholder="ჩასვი აქ"
              accessibilityLabel="Gemini-ს გასაღები"
              secureTextEntry
              autoCapitalize="none"
              wrong={!!error}
            />
            {!!error && <Txt size={14} color={C.redText} accessibilityLiveRegion="polite">{error}</Txt>}
          </View>
          <Button label="შემოწმება და შენახვა" primary busy={busy} disabled={!value.trim() || busy} onPress={save} />
        </>
      )}
    </>
  );
}

function Steps({ list }: { list: string[] }) {
  return (
    <View style={{ gap: 8 }}>
      {list.map((step, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
          <Txt weight="bold" style={{ width: 16 }}>{i + 1}</Txt>
          <Txt style={{ flex: 1 }}>{step.split('*').map((part, j) => (j % 2 ? <Txt key={j} weight="semibold">{part}</Txt> : part))}</Txt>
        </View>
      ))}
    </View>
  );
}

/** სათაური, რომელზე დაჭერაც ქვემოთ მოთავსებულს ხსნის */
function More({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Press onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.more}>
        <Txt weight="medium" color={C.soft}>{label}</Txt>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Glyph mark="down" size={14} color={C.soft} /></View>
      </Press>
      {open && children}
    </>
  );
}

function SmsSetup() {
  const [app] = useState(appIdentity);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!app) return <>{isRunningInExpoGo() && <Note>ეს მხოლოდ ცალკე დაყენებულ აპში მუშაობს, Expo Go-ში არა.</Note>}<Steps list={BY_HAND} /></>;
  const install = () => {
    setBusy(true);
    setFailed(false);
    installShortcut(app).catch(() => setFailed(true)).finally(() => setBusy(false));
  };
  return (
    <>
      <Button label="Shortcut-ის დაყენება" primary busy={busy} disabled={busy} onPress={install} />
      {failed && <Txt size={14} color={C.redText} accessibilityRole="alert">Shortcut ვერ მოვამზადე. შეამოწმე ინტერნეტი და კიდევ სცადე, ან ხელით ააწყვე.</Txt>}
      <Steps list={AFTER_BUTTON} />
      <Note>iPhone-ს ხელმოწერილი Shortcut სჭირდება, ხელს კი უფასო სერვისი Shortcuty აწერს. შენი SMS-ები და ხარჯები მას არ ეგზავნება.</Note>
      <More label="ხელით აწყობა"><Steps list={BY_HAND} /></More>
    </>
  );
}

const OLD_STEPS = [
  'ჩამონათვალში აირჩიე *Shortcuts*, მერე *Add Shortcut*. ეს მხოლოდ ერთხელ სჭირდება.',
  'დაბრუნდი აქ და დააჭირე *SMS-ების ჩატვირთვას*.',
  'iPhone შეტყობინებებზე წვდომას გკითხავს: დააჭირე *Always Allow*.',
];

/** ბოლო თვეების SMS-ები ერთად: მეორე Shortcut, ხელით გასაშვები */
function OldSms({ today, history }: { today: string; history: HistoryLoad | null }) {
  const [app] = useState(appIdentity);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');
  const byHand = <Note>დააკოპირე, აპში დააჭირე „+“-ს, მერე კი ღილაკს „SMS“. რამდენიმე ერთადაც შეიძლება, უკვე ჩაწერილი მეორედ არ დაემატება.</Note>;
  if (!app) return byHand;
  const install = () => {
    setBusy(true);
    setFailed('');
    installHistory(app).catch(() => setFailed('Shortcut ვერ მოვამზადე. შეამოწმე ინტერნეტი და კიდევ სცადე.')).finally(() => setBusy(false));
  };
  const load = () => {
    setFailed('');
    runHistory().catch(() => setFailed('Shortcuts ვერ გავხსენი. გახსენი თავად და გაუშვი MoneyMoves-SMS.'));
  };
  const setup = <><Button label="ჩამტვირთავის დაყენება" busy={busy} disabled={busy} onPress={install} /><Steps list={OLD_STEPS} /></>;
  return (
    <>
      <Note>ბოლო {HISTORY_MONTHS} თვის ბანკის SMS-ებს ერთად ჩავწერ. რაც უკვე წერია, მეორედ არ დაემატება. შეტყობინება, რომელშიც თანხა არ წერია, აპამდე არ მოდის.</Note>
      {!history && setup}
      <Button label="SMS-ების ჩატვირთვა" primary onPress={load} />
      {!!failed && <Txt size={14} color={C.red} accessibilityRole="alert">{failed}</Txt>}
      <Note>{history ? `ბოლოს ჩაიტვირთა: ${when(new Date(history.at), today)}` : 'ერთი-ორი წუთი შეიძლება დასჭირდეს. მანამდე Shortcuts არ დახურო.'}</Note>
      {history && <More label="თავიდან დაყენება">{setup}</More>}
      <More label="ხელით ჩასმა">{byHand}</More>
    </>
  );
}

function SmsPage({ today, lastSms, history, missed }: { today: string; lastSms: number | null; history: HistoryLoad | null; missed: boolean }) {
  const last = lastSms === null ? null : new Date(lastSms);
  return (
    <>
      <Txt size={17} weight="bold" accessibilityRole="header">ავტომატური ჩაწერა</Txt>
      {missed ? (
        <>
          <Txt>ბანკის ახალი SMS-ები აპში თავისით აღარ მოდის. წაშალე Shortcuts-ში ძველი MoneyMoves და თავიდან დააყენე:</Txt>
          <SmsSetup />
        </>
      ) : last ? (
        <>
          <View style={styles.works}>
            <Chip mark="ok" color={C.green} size={48} />
            <View style={{ flex: 1 }}>
              <Txt size={16} weight="semibold">მუშაობს</Txt>
              <Note>ბოლო SMS: {when(last, today)}</Note>
            </View>
          </View>
          <More label="თავიდან დაყენება"><SmsSetup /></More>
        </>
      ) : (
        <>
          <Txt>ბანკის SMS მოსვლისთანავე თავისით ჩაიწერება. საკმარისია, ერთხელ დააყენო:</Txt>
          <SmsSetup />
        </>
      )}
      <Txt size={17} weight="bold" accessibilityRole="header" style={{ marginTop: 10 }}>ძველი SMS-ები</Txt>
      <OldSms today={today} history={history} />
      <Txt size={17} weight="bold" accessibilityRole="header" style={{ marginTop: 10 }}>შენი სახელი და გვარი</Txt>
      <OwnNameFields />
      <Note>ბანკი სახელს ხან ქართულად წერს, ხან ლათინურად. შენს ანგარიშებს შორის გადატანილი ფული არც ხარჯად ჩაითვლება და არც შემოსავლად. სახელი მხოლოდ ამ ტელეფონში ინახება.</Note>
    </>
  );
}

function OwnNameFields() {
  const [names, setNames] = useState(db.loadOwnNames);
  const change = (next: Partial<typeof names>) => {
    const all = { ...names, ...next };
    setNames(all);
    db.saveOwnNames({ ka: all.ka.trim(), latin: all.latin.trim() });
  };
  return (
    <>
      <View style={{ gap: 6 }}>
        <Note>ქართულად</Note>
        <Field value={names.ka} onChangeText={(ka) => change({ ka })} placeholder="მაგ. ნინო ბერიძე" accessibilityLabel="შენი სახელი და გვარი ქართულად" />
      </View>
      <View style={{ gap: 6 }}>
        <Note>ლათინურად</Note>
        <Field value={names.latin} onChangeText={(latin) => change({ latin })} placeholder="მაგ. Nino Beridze" autoCapitalize="words" accessibilityLabel="შენი სახელი და გვარი ლათინურად" />
      </View>
    </>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <Txt size={14} color={C.soft}>{children}</Txt>;
}

/** მწვანე ნიშანი: შემობრუნებით ხტება ადგილზე */
const Tick = ({ delay }: { delay: number }) => (
  <Rise delay={delay} scale={0.3} turn={-50} ms={420} spring><Chip mark="ok" color={C.green} size={28} glyph={19} /></Rise>
);

function Option({ color, mark, title, note, done, delay, onPress }: {
  color: string; mark: Mark; title: string; note: string;
  /** უკვე მუშაობს */
  done: boolean; /** როდის გამოჩნდეს ნიშანი */ delay: number; onPress: () => void;
}) {
  return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityValue={{ text: done ? 'ჩართულია' : 'არ არის ჩართული' }} style={styles.option}>
      <Chip mark={mark} color={color} size={48} />
      <View style={{ flex: 1 }}>
        <Txt size={16} weight="semibold">{title}</Txt>
        <Note>{note}</Note>
      </View>
      {done ? <Tick delay={delay} /> : <View style={styles.todo} />}
      <Glyph mark="next" size={14} color={C.soft} />
    </Press>
  );
}

function Button({ label, primary, danger, link, busy, disabled, style, onPress }: {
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

function Field({ wrong, ...rest }: ComponentProps<typeof TextInput> & { wrong?: boolean }) {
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
  page: { gap: 14 },
  menu: { gap: 4 },
  // შიდა გვერდი ტექსტით იწყება და თავის ღილაკებს არ უნდა ეკვროდეს
  inner: { paddingTop: 10 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, padding: 12, borderRadius: 18, backgroundColor: C.field, ...EDGE },
  todo: { width: 28, height: 28, borderRadius: 9, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.dim },
  works: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 18, backgroundColor: C.field, ...EDGE },
  more: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' },
  field: { height: 56, borderRadius: 18, borderWidth: C.edge || 1.5, paddingHorizontal: 18, fontSize: 17, outlineWidth: 0, outlineStyle: 'solid' },
  button: { minHeight: 56, paddingHorizontal: 16, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
}));
