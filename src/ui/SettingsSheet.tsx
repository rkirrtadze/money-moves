import { isRunningInExpoGo } from 'expo';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { monthName } from '../dates';
import * as db from '../db';
import type { Face } from '../faces';
import { checkKey, GeminiError } from '../gemini';
import { deleteKey, saveKey } from '../key';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';
import { Press, Rise } from './motion';
import { Sheet, useSheet } from './Sheet';
import { font, pastel, useTheme } from './theme';
import { Txt } from './Txt';

export type SettingsPage = 'voice' | 'sms' | 'backup';
const TITLES: Record<SettingsPage, string> = { voice: 'ხმა და AI', sms: 'ბანკის SMS-ები', backup: 'სარეზერვო ასლი' };

/** iOS 27: ავტომატიზაცია ცალკე გვერდზე აღარ არის, Shortcut-ის თავშია. „*“ ღილაკის სახელს გამოყოფს. */
const STEPS = [
  'გახსენი Shortcuts და დააჭირე *+*. თუ აღწერის ველი გაიხსნა, დააჭირე *Edit*.',
  'აირჩიე *Automation*, მერე *Message*.',
  '*Sender* შეცვალე *Message*-ით და contains-ის გვერდით მხოლოდ ერთი ცარიელი ადგილი (space) ჩაწერე.',
  'დააჭირე ისარს ამ ხაზის გვერდით: *Enabled* ჩართული დარჩეს, *Confirm Before Run* კი გამორთული.',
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
  month: string;
  /** რამდენი ჩანაწერია სულ და ამ თვეში */
  count: number;
  monthCount: number;
  onKey: (key: string | null) => void;
  onCSV: () => Promise<void>;
  onBackup: () => Promise<void>;
  onRestore: () => Promise<void>;
  onClose: () => void;
};

export function SettingsSheet({ start, apiKey, month, count, monthCount, onKey, onCSV, onBackup, onRestore, onClose }: Props) {
  const sheet = useSheet(onClose);
  const [page, setPage] = useState(start);
  return (
    <Sheet title={page ? TITLES[page] : 'პარამეტრები'} name="პარამეტრები" sheet={sheet} full={page === 'voice' || page === 'sms'} onBack={page ? () => setPage(null) : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 1 }}>
        <Rise key={page ?? 'menu'} delay={page === start ? null : 0} x={page ? 44 : -44} ms={380} style={styles.page}>
          {page === null && (
            <>
              <Option face="telecom" icon="mic" title={TITLES.voice} note={apiKey ? 'Gemini-ს გასაღები შენახულია' : 'გასაღები ჯერ არ არის'} onPress={() => setPage('voice')} />
              <Option face="utilities" icon="clipboard-paste" title={TITLES.sms} note="შენი სახელი და ავტომატური ჩაწერა" onPress={() => setPage('sms')} />
              <Option
                face="market" icon="list" title="თვის CSV" note={`${monthName(month)}, ${monthCount} ჩანაწერი, კოპირება ცხრილისთვის`}
                disabled={!monthCount} onPress={() => onCSV().finally(sheet.close)}
              />
              <Option face="clothes" icon="arrow-down-left" title={TITLES.backup} note="შენახვა და აღდგენა" onPress={() => setPage('backup')} />
            </>
          )}
          {page === 'voice' && <VoicePage apiKey={apiKey} onKey={onKey} onSaved={sheet.close} />}
          {page === 'sms' && <SmsPage />}
          {page === 'backup' && (
            <>
              <Note>ჩანაწერები მხოლოდ ამ მოწყობილობაშია. ასლი ხანდახან შეინახე Notes-ში ან გაუგზავნე შენს თავს. აღსადგენად მთელი ტექსტი დააკოპირე და აქ დააჭირე „აღდგენას“.</Note>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Button label="აღდგენა" style={{ flex: 1 }} onPress={() => onRestore().finally(sheet.close)} />
                <Button label="ასლის შენახვა" primary disabled={!count} style={{ flex: 1.5 }} onPress={() => onBackup().finally(sheet.close)} />
              </View>
            </>
          )}
        </Rise>
      </ScrollView>
    </Sheet>
  );
}

function VoicePage({ apiKey, onKey, onSaved }: { apiKey: string | null; onKey: (key: string | null) => void; onSaved: () => void }) {
  const t = useTheme();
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
            {!!error && <Txt size={14} color={t.danger} accessibilityLiveRegion="polite">{error}</Txt>}
          </View>
          <Button label="შემოწმება და შენახვა" primary busy={busy} disabled={!value.trim() || busy} onPress={save} />
        </>
      )}
    </>
  );
}

function SmsPage() {
  return (
    <>
      <View style={{ gap: 6 }}>
        <Note>შენი სახელი და გვარი</Note>
        <Field defaultValue={db.loadOwnName()} onChangeText={(v) => db.saveOwnName(v.trim())} placeholder="როგორც ბანკი წერს" accessibilityLabel="შენი სახელი და გვარი" />
      </View>
      <Note>შენს სახელზე გადარიცხვა ხარჯად არ ჩაითვლება, ქართულად ეწერება თუ ლათინურად. სახელი მხოლოდ ამ მოწყობილობაში ინახება.</Note>
      <Txt size={17} weight="bold" accessibilityRole="header" style={{ marginTop: 10 }}>ავტომატური ჩაწერა</Txt>
      <Note>აპს SMS-ების წაკითხვა iPhone-ზე არ შეუძლია, მაგრამ Shortcuts მათ თავად გადასცემს. ერთხელ უნდა ააწყო:</Note>
      <View style={{ gap: 8 }}>
        {STEPS.map((step, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
            <Txt weight="bold" style={{ width: 16 }}>{i + 1}</Txt>
            <Txt style={{ flex: 1 }}>{step.split('*').map((part, j) => (j % 2 ? <Txt key={j} weight="semibold">{part}</Txt> : part))}</Txt>
          </View>
        ))}
      </View>
      <Note>თანხის გარეშე მოსულ SMS-ებს აპი არ ინახავს, დანარჩენიდან მხოლოდ ბანკისას წერს.{isRunningInExpoGo() ? ' ეს მოქმედება მხოლოდ ცალკე დაყენებულ აპს აქვს, Expo Go-ში არ ჩანს.' : ''}</Note>
      <Txt size={17} weight="bold" accessibilityRole="header" style={{ marginTop: 10 }}>ძველი SMS-ები</Txt>
      <Note>დააკოპირე და აპში ჩასვი: „+“, მერე „SMS“. რამდენიმე ერთადაც შეიძლება, უკვე ჩაწერილი აღარ განმეორდება.</Note>
    </>
  );
}

function Note({ children }: { children: ReactNode }) {
  const t = useTheme();
  return <Txt size={14} color={t.soft}>{children}</Txt>;
}

function Option({ face, icon, title, note, disabled, onPress }: { face: Face; icon: IconName; title: string; note: string; disabled?: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Press onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled }} style={[styles.option, disabled && { opacity: 0.45 }]}>
      <View style={[styles.circle, { backgroundColor: pastel(t, face) }]}><Icon name={icon} /></View>
      <View style={{ flex: 1 }}>
        <Txt size={16} weight="semibold">{title}</Txt>
        <Note>{note}</Note>
      </View>
      <Icon name="chevron-right" size={18} color={t.soft} />
    </Press>
  );
}

function Button({ label, primary, danger, link, busy, disabled, style, onPress }: {
  label: string; primary?: boolean; danger?: boolean; link?: boolean; busy?: boolean; disabled?: boolean; style?: object; onPress: () => void;
}) {
  const t = useTheme();
  const color = primary ? t.bg : danger ? t.danger : t.ink;
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={link ? 'link' : 'button'}
      accessibilityState={{ disabled, busy }}
      style={[styles.button, { backgroundColor: primary ? t.ink : t.fill, opacity: disabled && !busy ? 0.4 : 1 }, style]}
    >
      {busy ? <ActivityIndicator color={color} /> : <Txt size={16} weight="semibold" color={color} style={{ textAlign: 'center' }}>{label}</Txt>}
    </Press>
  );
}

function Field({ wrong, ...rest }: ComponentProps<typeof TextInput> & { wrong?: boolean }) {
  const t = useTheme();
  return (
    <TextInput
      placeholderTextColor={t.soft}
      autoCorrect={false}
      selectionColor={t.accent}
      {...rest}
      style={[styles.field, { backgroundColor: t.fill, color: t.ink, borderColor: wrong ? t.danger : t.fill, fontFamily: font.medium }]}
    />
  );
}

const styles = StyleSheet.create({
  page: { gap: 14, paddingBottom: 12 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 62 },
  circle: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  field: { height: 56, borderRadius: 20, borderWidth: 1.5, paddingHorizontal: 18, fontSize: 17, outlineWidth: 0, outlineStyle: 'solid' },
  button: { minHeight: 56, paddingHorizontal: 16, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
});
