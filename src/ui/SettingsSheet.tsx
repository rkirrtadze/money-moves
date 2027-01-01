import { useState } from 'react';
import { Linking, View } from 'react-native';
import { checkKey, GeminiError } from '../gemini';
import { deleteKey, saveKey } from '../key';
import { Chip, Glyph, type Mark } from './Glyph';
import { Press, Rise } from './motion';
import { Button, Field, Note } from './SettingsParts';
import { Sheet, SheetScroll, useSheet } from './Sheet';
import { SmsPages, smsState, smsTitle, when, type SmsPage, type SmsProps } from './SmsSettings';
import { C, EDGE, themed } from './theme';
import { Txt } from './Txt';

export type SettingsPage = 'voice' | 'sms';
/** „ბანკის SMS-ების“ შიდა გვერდებიც ერთმანეთზე ეწყობა */
type Page = 'voice' | SmsPage;

const ERRORS: Record<string, string> = {
  'bad-key': 'Google-მა ეს გასაღები არ მიიღო. თავიდან დააკოპირე და ჩასვი.',
  network: 'ინტერნეტი არ არის. შეამოწმე და კიდევ სცადე.',
};

type Props = SmsProps & {
  /** პირდაპირ რომელ გვერდზე გაიხსნას; null — მთავარ სიაზე */
  start: SettingsPage | null;
  apiKey: string | null;
  onKey: (key: string | null) => void;
  onClose: () => void;
};

const SMS_NOTE = { missed: 'აღარ მოდის', waiting: 'ველოდები პირველ SMS-ს', off: 'ხარჯს თავისით ჩაწერს' };

export function SettingsSheet({ start, apiKey, onKey, onClose, ...sms }: Props) {
  const sheet = useSheet(onClose);
  const [pages, setPages] = useState<Page[]>(start ? [start] : []);
  const [back, setBack] = useState(false);
  const page = pages.at(-1) ?? null;
  const go = (next: Page[], backwards = false) => { setBack(backwards); setPages(next); };
  const state = smsState(sms);
  return (
    <Sheet title={page === null ? 'პარამეტრები' : page === 'voice' ? 'ხმით ჩაწერა' : smsTitle(page)} name="პარამეტრები" sheet={sheet} full={page !== null} onBack={page ? () => go(pages.slice(0, -1), true) : undefined}>
      <SheetScroll style={page ? { flex: 1 } : { flexGrow: 0, flexShrink: 1 }} contentContainerStyle={page && { flexGrow: 1 }}>
        <Rise key={page ?? 'menu'} delay={page === start && !back ? null : 0} x={back ? -44 : 44} ms={380} style={page ? [styles.page, styles.inner] : styles.menu}>
          {page === null && (
            <>
              <Option color={C.purple} mark="mic" title="ხმით ჩაწერა" note="თქვი და ჩაიწერება" done={!!apiKey} delay={300} onPress={() => go(['voice'])} />
              <Option color={C.cyan} mark="sms" title={smsTitle('sms')} note={state === 'works' || state === 'quiet' ? `ბოლო: ${when(sms.lastSms!, sms.today)}` : SMS_NOTE[state]} done={state === 'works' || state === 'quiet'} delay={400} onPress={() => go(['sms'])} />
            </>
          )}
          {page === 'voice' && <VoicePage apiKey={apiKey} onKey={onKey} onSaved={sheet.close} />}
          {page !== null && page !== 'voice' && <SmsPages {...sms} page={page} onOpen={(next) => go([...pages, next])} onHome={() => go(['sms'])} onBack={() => go(pages.slice(0, -1), true)} />}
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

const styles = themed(() => ({
  page: { gap: 14, flexGrow: 1 },
  menu: { gap: 4 },
  // შიდა გვერდი ტექსტით იწყება და თავის ღილაკებს არ უნდა ეკვროდეს
  inner: { paddingTop: 10 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, padding: 12, borderRadius: 18, backgroundColor: C.field, ...EDGE },
  todo: { width: 28, height: 28, borderRadius: 9, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.dim },
}));
