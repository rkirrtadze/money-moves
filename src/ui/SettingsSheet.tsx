import { isRunningInExpoGo } from 'expo';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Linking, StyleSheet, TextInput, View } from 'react-native';
import { addDays, clock, dayTitle, toISO } from '../dates';
import * as db from '../db';
import { checkKey, GeminiError } from '../gemini';
import { appIdentity, installShortcut } from '../installShortcut';
import { deleteKey, saveKey } from '../key';
import { shortDate } from '../recurring';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';
import { Press, Rise } from './motion';
import { Sheet, SheetScroll, useSheet } from './Sheet';
import { C, font } from './theme';
import { Txt } from './Txt';

export type SettingsPage = 'voice' | 'sms';
const TITLES: Record<SettingsPage, string> = { voice: 'ხმა და AI', sms: 'ბანკის SMS-ები' };

const AFTER_BUTTON = [
  'თუ Shortcuts-ში ძველი MoneyMoves გაქვს, ჯერ წაშალე, თორემ SMS ორჯერ ჩაიწერება.',
  'ჩამონათვალში აირჩიე *Shortcuts*, მერე *Add Shortcut*.',
  'დამატებული Shortcut გამორთულია: გახსენი, *When I receive a message where*-ის გვერდით ისარს დააჭირე და ჩართე *Enabled* (ზოგან *Automation* ჰქვია). *Confirm Before Run* გამორთული უნდა იყოს.',
  'დააჭირე ⓘ-ს, მერე *Privacy*, და ჩართე *Allow Running When Locked*.',
];

/** iOS 27: ავტომატიზაცია ცალკე გვერდზე აღარ არის, Shortcut-ის თავშია. „*“ ღილაკის სახელს გამოყოფს. */
const BY_HAND = [
  'გახსენი Shortcuts და დააჭირე *+*. თუ აღწერის ველი გაიხსნა, დააჭირე *Edit*.',
  'აირჩიე *Automation*, მერე *Message*.',
  '*Sender* შეცვალე *Message*-ით და contains-ის გვერდით ჩაწერე *GEL*. ხელით აწყობილი მხოლოდ ლარიან SMS-ებს გადმოსცემს.',
  'დააჭირე ისარს ამ ხაზის გვერდით: *Enabled* (ზოგან *Automation*) ჩართული დარჩეს, *Confirm Before Run* კი გამორთული.',
  'ქვემოთ მოძებნე *MoneyMoves* და დაამატე *SMS-ის ჩაწერა*. SMS-ის ადგილას აირჩიე *Shortcut Input*.',
  'დააჭირე ⓘ-ს, მერე *Privacy*, და ჩართე *Allow Running When Locked*.',
  'დაბრუნდი უკან, Shortcut თავისით შეინახება.',
];

const ERRORS: Record<string, string> = {
  'bad-key': 'Google-მა ეს გასაღები არ მიიღო. თავიდან დააკოპირე და ჩასვი.',
  network: 'ინტერნეტთან კავშირი ვერ დამყარდა. კიდევ სცადე.',
};

type Props = {
  /** პირდაპირ რომელ გვერდზე გაიხსნას; null — მთავარ სიაზე */
  start: SettingsPage | null;
  apiKey: string | null;
  today: string;
  /** ბოლო SMS Shortcuts-იდან, მილიწამებში */
  lastSms: number | null;
  onKey: (key: string | null) => void;
  onClose: () => void;
};

/** მოკლედ, რომ ნიშნის გვერდით ერთ ხაზზე ეტეოდეს: „დღეს, 13:20“, „20 დეკ, 13:20“ */
function when(at: Date, today: string) {
  const day = toISO(at);
  return `${day === today ? 'დღეს' : day === addDays(today, -1) ? 'გუშინ' : shortDate(day)}, ${clock(at)}`;
}

export function SettingsSheet({ start, apiKey, today, lastSms, onKey, onClose }: Props) {
  const sheet = useSheet(onClose);
  const [page, setPage] = useState(start);
  const last = lastSms === null ? null : when(new Date(lastSms), today);
  return (
    <Sheet title={page ? TITLES[page] : 'პარამეტრები'} name="პარამეტრები" sheet={sheet} full={page !== null} onBack={page ? () => setPage(null) : undefined}>
      <SheetScroll style={{ flexGrow: 0, flexShrink: 1 }}>
        <Rise key={page ?? 'menu'} delay={page === start ? null : 0} x={page ? 44 : -44} ms={380} style={page ? [styles.page, styles.inner] : styles.menu}>
          {page === null && (
            <>
              <Option color={C.purple} icon="mic" title={TITLES.voice} note="ხარჯს ხმით ჩაწერ" done={!!apiKey} delay={300} onPress={() => setPage('voice')} />
              <Option color={C.cyan} icon="clipboard-paste" title={TITLES.sms} note={last ? `ბოლო: ${last}` : 'თავისით ჩაიწერება'} done={!!last} delay={400} onPress={() => setPage('sms')} />
            </>
          )}
          {page === 'voice' && <VoicePage apiKey={apiKey} onKey={onKey} onSaved={sheet.close} />}
          {page === 'sms' && <SmsPage today={today} lastSms={lastSms} />}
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
      <Txt>ქართულ ხმას ტექსტად Google Gemini გადაიყვანს, უცნობ სიტყვას კი კატეგორიას შეურჩევს.</Txt>
      <Note>Google-ს ეგზავნება მხოლოდ ჩაწერილი ხმა და უცნობი სახელი. უფასო გეგმაზე Google ამ მონაცემებს თავისი პროდუქტების გასაუმჯობესებლად იყენებს.</Note>
      {apiKey ? (
        <>
          <Txt weight="semibold">გასაღები შენახულია ამ ტელეფონში.</Txt>
          <Button label="გასაღების წაშლა" danger onPress={remove} />
        </>
      ) : (
        <>
          <Button label="გასაღების შექმნა Google-ზე" link onPress={() => Linking.openURL('https://aistudio.google.com/apikey')} />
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
            {!!error && <Txt size={14} color={C.red} accessibilityLiveRegion="polite">{error}</Txt>}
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
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Icon name="chevron-down" size={18} color={C.soft} /></View>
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
      {failed && <Txt size={14} color={C.red} accessibilityRole="alert">Shortcut ვერ მომზადდა. შეამოწმე ინტერნეტი და კიდევ სცადე, ან ხელით ააწყვე.</Txt>}
      <Steps list={AFTER_BUTTON} />
      <Note>iPhone ხელმოწერილ Shortcut-ს ითხოვს, ხელს უფასო სერვისი Shortcuty აწერს. SMS-ები და ხარჯები მას არ ეგზავნება.</Note>
      <More label="ხელით აწყობა"><Steps list={BY_HAND} /></More>
    </>
  );
}

function SmsPage({ today, lastSms }: { today: string; lastSms: number | null }) {
  const last = lastSms === null ? null : new Date(lastSms);
  return (
    <>
      <Txt size={17} weight="bold" accessibilityRole="header">ავტომატური ჩაწერა</Txt>
      {last ? (
        <>
          <View style={styles.works}>
            <View style={[styles.sign, { backgroundColor: C.green }]}><Icon name="check" size={26} color={C.black} width={3.4} /></View>
            <View style={{ flex: 1 }}>
              <Txt size={16} weight="semibold">მუშაობს</Txt>
              <Note>ბოლო SMS მოვიდა: {dayTitle(toISO(last), today)}, {clock(last)}</Note>
            </View>
          </View>
          <More label="თავიდან დაყენება"><SmsSetup /></More>
        </>
      ) : (
        <>
          <Txt>ბანკის SMS მოსვლისთანავე ჩაიწერება, ჩასმა აღარ დაგჭირდება. ერთხელ დააყენე:</Txt>
          <SmsSetup />
        </>
      )}
      <Txt size={17} weight="bold" accessibilityRole="header" style={{ marginTop: 10 }}>შენი სახელი და გვარი</Txt>
      <Field defaultValue={db.loadOwnName()} onChangeText={(v) => db.saveOwnName(v.trim())} placeholder="როგორც ბანკი წერს" accessibilityLabel="შენი სახელი და გვარი" />
      <Note>შენს სახელზე გადარიცხვა ხარჯად არ ჩაითვლება, ქართულად ეწერება თუ ლათინურად. სახელი მხოლოდ ამ მოწყობილობაში ინახება.</Note>
      <Txt size={17} weight="bold" accessibilityRole="header" style={{ marginTop: 10 }}>ძველი SMS-ები</Txt>
      <Note>დააკოპირე და აპში ჩასვი: „+“, მერე „SMS“. რამდენიმე ერთადაც შეიძლება, უკვე ჩაწერილი აღარ განმეორდება.</Note>
    </>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <Txt size={14} color={C.soft}>{children}</Txt>;
}

/** მწვანე ნიშანი: შემობრუნებით ხტება ადგილზე */
const Tick = ({ delay }: { delay: number }) => (
  <Rise delay={delay} scale={0.3} turn={-50} ms={420} spring style={[styles.tick, { backgroundColor: C.green }]}><Icon name="check" size={18} color={C.black} width={3.4} /></Rise>
);

function Option({ color, icon, title, note, done, delay, onPress }: {
  color: string; icon: IconName; title: string; note: string;
  /** უკვე მუშაობს */
  done: boolean; /** როდის გამოჩნდეს ნიშანი */ delay: number; onPress: () => void;
}) {
  return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityValue={{ text: done ? 'ჩართულია' : 'არ არის ჩართული' }} style={styles.option}>
      <View style={[styles.sign, { backgroundColor: color }]}><Icon name={icon} size={24} color={C.black} width={2.6} /></View>
      <View style={{ flex: 1 }}>
        <Txt size={16} weight="semibold">{title}</Txt>
        <Note>{note}</Note>
      </View>
      {done ? <Tick delay={delay} /> : <View style={[styles.tick, styles.todo]} />}
      <Icon name="chevron-right" size={18} color={C.soft} />
    </Press>
  );
}

function Button({ label, primary, danger, link, busy, disabled, style, onPress }: {
  label: string; primary?: boolean; danger?: boolean; link?: boolean; busy?: boolean; disabled?: boolean; style?: object; onPress: () => void;
}) {
  const color = primary ? C.black : danger ? C.red : C.ink;
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={link ? 'link' : 'button'}
      accessibilityState={{ disabled, busy }}
      style={[styles.button, { backgroundColor: primary ? C.purple : C.field, opacity: disabled && !busy ? 0.4 : 1 }, style]}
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
      keyboardAppearance="dark"
      selectionColor={C.purple}
      {...rest}
      style={[styles.field, { backgroundColor: C.field, color: C.ink, borderColor: wrong ? C.red : C.field, fontFamily: font.medium }]}
    />
  );
}

const styles = StyleSheet.create({
  page: { gap: 14 },
  menu: { gap: 4 },
  // შიდა გვერდი ტექსტით იწყება და თავის ღილაკებს არ უნდა ეკვროდეს
  inner: { paddingTop: 10 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, padding: 12, borderRadius: 18, backgroundColor: C.field },
  sign: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  tick: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  todo: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.dim },
  works: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 18, backgroundColor: C.field },
  more: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' },
  field: { height: 56, borderRadius: 18, borderWidth: 1.5, paddingHorizontal: 18, fontSize: 17, outlineWidth: 0, outlineStyle: 'solid' },
  button: { minHeight: 56, paddingHorizontal: 16, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
