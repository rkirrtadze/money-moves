import { isRunningInExpoGo } from 'expo';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { addDays, clock, toISO } from '../dates';
import * as db from '../db';
import { HISTORY_MONTHS, type HistoryLoad, type SmsTrouble } from '../history';
import { appIdentity, installHistory, installShortcut, runHistory } from '../installShortcut';
import type { OwnNames } from '../own';
import { guessOwner } from '../ownName';
import { latinName } from '../parser/sms';
import { shortDate } from '../recurring';
import type { Expense } from '../types';
import { Chip, Glyph, type Mark } from './Glyph';
import { Press, Rise } from './motion';
import { Button, Field, Marked, Note, Steps } from './SettingsParts';
import { C, EDGE, themed } from './theme';
import { Txt } from './Txt';

// „ბანკის SMS-ები“: გვერდი ერთ კითხვას პასუხობს, იწერება თუ არა. დანარჩენი მხოლოდ მაშინ ჩანს, როცა საჭიროა.

/** ჩართვის ნაბიჯები; „again“ — თავიდან ჩართვა, სადაც ძველი SMS-ები და სახელი აღარ გვჭირდება */
type Step = 'add' | 'enable' | 'locked' | 'old' | 'name';
const FIRST: Step[] = ['add', 'enable', 'locked', 'old', 'name'];
const AGAIN: Step[] = ['add', 'enable', 'locked'];
export type SmsPage = 'sms' | 'sms-help' | 'sms-old' | 'sms-name' | 'sms-hand' | `first-${Step}` | `again-${Step}`;

const TITLES: Partial<Record<SmsPage, string>> = {
  sms: 'ბანკის SMS-ები', 'sms-help': 'რა არ ჩანს?', 'sms-old': 'რა გამოგვრჩა', 'sms-name': 'სახელი და გვარი', 'sms-hand': 'ხელით აწყობა',
};
export const smsTitle = (page: SmsPage): string => TITLES[page] ?? (page.startsWith('again') ? 'თავიდან ჩართვა' : 'ჩართვა');

export type SmsProps = {
  today: string;
  /** ბოლო SMS Shortcuts-იდან, მილიწამებში */
  lastSms: number | null;
  /** როდის ჩართეს ბოლოს */
  setup: number | null;
  history: HistoryLoad | null;
  trouble: SmsTrouble;
  expenses: Expense[];
  onSetup: () => void;
  onOwner: (names: OwnNames) => void;
};
type Go = { onOpen: (page: SmsPage) => void; onHome: () => void; onBack: () => void };

/** waiting — ჩართეს, პირველი SMS კი ჯერ არ მოსულა */
export function smsState({ lastSms, setup, trouble }: Pick<SmsProps, 'lastSms' | 'setup' | 'trouble'>): 'off' | 'waiting' | 'works' | 'quiet' | 'missed' {
  if (trouble) return trouble.kind;
  if (setup !== null && setup > (lastSms ?? 0)) return 'waiting';
  return lastSms === null ? 'off' : 'works';
}

/** მოკლედ, რომ ერთ ხაზზე ეტეოდეს: „დღეს, 13:20“, „20 დეკ, 13:20“ */
export function when(ms: number, today: string) {
  const at = new Date(ms);
  const day = toISO(at);
  return `${day === today ? 'დღეს' : day === addDays(today, -1) ? 'გუშინ' : shortDate(day)}, ${clock(at)}`;
}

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

export function SmsPages({ page, ...props }: SmsProps & Go & { page: SmsPage }) {
  const [app] = useState(appIdentity);
  const { onOpen, onHome, onBack } = props;
  if (page === 'sms') return <Front {...props} start={(again) => onOpen(app ? `${again ? 'again' : 'first'}-add` : 'sms-hand')} />;
  if (page === 'sms-help') {
    return (
      <View style={styles.rows}>
        <Line color={C.purple} mark="list" title="ზოგი ხარჯი" note={`ბოლო ${HISTORY_MONTHS} თვის SMS-ებს გადავამოწმებ`} onPress={() => onOpen('sms-old')} />
        <Line color={C.orange} mark="repeat" title="ახალი ხარჯები" note="SMS-ების მიღებას თავიდან ჩავრთავთ" onPress={() => onOpen(app ? 'again-add' : 'sms-hand')} />
      </View>
    );
  }
  if (page === 'sms-old') return <OldSms {...props} can={!!app} intro={`ბოლო ${HISTORY_MONTHS} თვის ბანკის SMS-ებს გადავამოწმებ და ჩავწერ მხოლოდ იმას, რაც აკლია.`} />;
  if (page === 'sms-name') return <OwnName {...props} onDone={onBack} />;
  if (page === 'sms-hand') {
    return (
      <>
        {isRunningInExpoGo() && <Note>ეს მხოლოდ ცალკე დაყენებულ აპში მუშაობს, Expo Go-ში არა.</Note>}
        <Steps list={BY_HAND} />
        <Foot><Button label="მზადაა" primary onPress={() => { props.onSetup(); onHome(); }} /></Foot>
      </>
    );
  }
  return <Guide key={page} {...props} page={page} />;
}

function Front({ start, ...props }: SmsProps & Go & { /** again — ადრე უკვე მუშაობდა */ start: (again: boolean) => void }) {
  const { today, lastSms, trouble, onOpen } = props;
  const [names] = useState(db.loadOwnNames);
  const state = smsState(props);
  const last = lastSms === null ? '' : `ბოლო SMS: ${when(lastSms, today)}`;
  return (
    <>
      {state === 'off' && (
        <Hero color={C.purple} mark="sms" title={'შენ გადაიხადე,\nმე ჩავწერ'} text="ბანკის SMS მოვა თუ არა, ხარჯი აპში გაჩნდება. ჩართვა მხოლოდ ერთხელ დაგჭირდება.">
          <Dark label="ჩართვა" onPress={() => start(false)} />
        </Hero>
      )}
      {state === 'waiting' && <Hero color={C.yellow} mark="sms" title="ჩართულია" text="ველოდები პირველ SMS-ს. ბარათით გადაიხდი და ხარჯი თავისით ჩაიწერება." />}
      {state === 'works' && <Hero color={C.green} mark="ok" title="ხარჯები თავისით იწერება" text={last} />}
      {state === 'quiet' && (
        <Hero color={C.yellow} mark="sms" title={`${trouble?.kind === 'quiet' ? trouble.days : ''} დღეა, SMS არ მოსულა`} text="თუ ამ დღეებში ბარათით გადაიხადე, შევამოწმოთ, რამე ხომ არ გამოგვრჩა.">
          <Dark label="შემოწმება" onPress={() => onOpen('sms-old')} />
        </Hero>
      )}
      {state === 'missed' && (
        <Hero color={C.red} mark="warn" title="SMS-ები აღარ მოდის" text={`${last}. თავიდან ჩართე, სამი მოკლე ნაბიჯია.`}>
          <Dark label="თავიდან ჩართვა" onPress={() => start(true)} />
        </Hero>
      )}
      {state !== 'off' && (
        <View style={styles.rows}>
          <Line color={C.purple} mark="unknown" title="რომელიმე ხარჯი არ ჩანს?" note="SMS-ებში მოვძებნი" onPress={() => onOpen('sms-help')} />
          <Line color={C.cyan} mark="person" title="სახელი და გვარი" note={names.ka || names.latin || 'ჯერ არ ვიცი'} onPress={() => onOpen('sms-name')} />
        </View>
      )}
    </>
  );
}

const FAILED = 'Shortcut ვერ მოვამზადე. შეამოწმე ინტერნეტი და კიდევ სცადე.';

function Guide({ page, ...props }: SmsProps & Go & { page: SmsPage }) {
  const { onOpen, onHome, onSetup, expenses, onOwner } = props;
  const [flow, step] = page.split('-') as ['first' | 'again', Step];
  const steps = flow === 'again' ? AGAIN : FIRST;
  const at = steps.indexOf(step);
  const next = () => onOpen(`${flow}-${steps[at + 1]}`);
  const [app] = useState(appIdentity);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [guess] = useState(() => (step === 'name' ? guessOwner(expenses) : null));
  const [typing, setTyping] = useState(false);
  const install = () => {
    if (!app) return;
    setBusy(true);
    setFailed(false);
    installShortcut(app).then(next, () => { setFailed(true); setBusy(false); });
  };
  return (
    <>
      <View style={styles.bar} accessibilityRole="progressbar" accessibilityLabel={`ნაბიჯი ${at + 1}, სულ ${steps.length}`}>
        {steps.map((s, i) => <View key={s} style={[styles.part, { backgroundColor: i <= at ? C.purple : C.inner }]} />)}
      </View>
      {step === 'add' && (
        <>
          <Head>დაამატე Shortcut</Head>
          {flow === 'again' && <Txt>ჯერ Shortcuts-ში ძველი MoneyMoves წაშალე, თორემ ხარჯი ორჯერ ჩაიწერება.</Txt>}
          <Art>
            <View style={styles.apps}>
              <App name="AirDrop" /><App name="Messages" /><App name="Shortcuts" tap /><App name="Notes" />
            </View>
          </Art>
          <Txt><Marked>Shortcut ბანკის SMS-ს აპში მოიტანს. სიაში აირჩიე *Shortcuts*, მერე *Add Shortcut*.</Marked></Txt>
          {failed && <Wrong>{FAILED}</Wrong>}
          <Foot>
            <Note>Shortcut-ს ხელს უფასო სერვისი Shortcuty აწერს. შენს SMS-ებსა და ხარჯებს ის ვერ ხედავს.</Note>
            <Button label="Shortcut-ის დამატება" primary busy={busy} disabled={busy} onPress={install} />
            {failed ? <Button label="ხელით აწყობა" onPress={() => onOpen('sms-hand')} /> : <Button label="უკვე დავამატე" onPress={next} />}
          </Foot>
        </>
      )}
      {step === 'enable' && (
        <>
          <Head>ჩართე MoneyMoves</Head>
          <Art>
            <Setting name="When I receive a message…" open />
            <Setting name="Enabled" on tap />
            <Setting name="Confirm Before Run" on={false} />
          </Art>
          <Txt><Marked>Shortcuts-ში გახსენი MoneyMoves, დააჭირე ისარს პირველი ხაზის გვერდით და ჩართე *Enabled*. ზოგან მას *Automation* ჰქვია.</Marked></Txt>
          <Foot><Button label="ჩავრთე" primary onPress={next} /></Foot>
        </>
      )}
      {step === 'locked' && (
        <>
          <Head>ჩაკეტილ ტელეფონზეც იმუშავებს</Head>
          <Art>
            <Setting name="ⓘ  Privacy" open />
            <Setting name="Allow Running When Locked" on tap />
          </Art>
          <Txt><Marked>იქვე დააჭირე ⓘ-ს, მერე *Privacy*-ს და ჩართე *Allow Running When Locked*.</Marked></Txt>
          <Foot><Button label="ჩავრთე" primary onPress={() => { onSetup(); if (flow === 'again') onHome(); else next(); }} /></Foot>
        </>
      )}
      {step === 'old' && (
        <>
          <Head>ძველი ხარჯებიც ჩავწერო?</Head>
          <OldSms {...props} can intro={`ბოლო ${HISTORY_MONTHS} თვის ბანკის SMS-ებს ერთად წავიკითხავ.`} onNext={next} />
        </>
      )}
      {step === 'name' && (guess && !typing ? (
        <>
          <Head>ეს შენ ხარ?</Head>
          <View style={styles.line}>
            <Chip mark="person" color={C.cyan} size={48} />
            <Txt size={19} weight="bold" style={{ flex: 1 }}>{guess}</Txt>
          </View>
          <Txt>ეს სახელი შენს გადარიცხვებში შემხვდა. თუ შენია, საკუთარ ანგარიშებს შორის გადატანილ ფულს ხარჯად აღარ ჩავთვლი.</Txt>
          <Foot>
            <Button label="კი, მე ვარ" primary onPress={() => { onOwner(/[ა-ჰ]/.test(guess) ? { ka: guess, latin: latinName(guess) } : { ka: '', latin: guess }); onHome(); }} />
            <Button label="არა, სხვა ვარ" onPress={() => setTyping(true)} />
          </Foot>
        </>
      ) : (
        <>
          <Head>რა გქვია?</Head>
          <OwnName {...props} onDone={onHome} onSkip={onHome} />
        </>
      ))}
    </>
  );
}

/** ბოლო თვეების SMS-ები ერთად: მეორე Shortcut, ხელით გასაშვები. onNext — ჩართვის დროს, როცა გამოტოვებაც შეიძლება */
function OldSms({ today, history, can, intro, onNext }: Pick<SmsProps, 'today' | 'history'> & { /** ეს აპი Shortcut-ს აწყობს */ can: boolean; intro: string; onNext?: () => void }) {
  const [app] = useState(appIdentity);
  const [opened] = useState(history?.at ?? 0);
  const [ready, setReady] = useState(history !== null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');
  if (!can) return <Txt>{'დააკოპირე SMS, აპში დააჭირე „+“-ს, მერე „SMS“-ს. რამდენიმე ერთადაც შეგიძლია, უკვე ჩაწერილს მეორედ არ დავამატებ.'}</Txt>;
  const install = () => {
    if (!app) return;
    setBusy(true);
    setFailed('');
    installHistory(app).then(() => setReady(true), () => setFailed(FAILED)).finally(() => setBusy(false));
  };
  const load = () => {
    setFailed('');
    runHistory().catch(() => setFailed('Shortcuts ვერ გავხსენი. გახსენი თავად და გაუშვი MoneyMoves-SMS.'));
  };
  const skip = onNext && <Button label="ახლა არა" onPress={onNext} />;
  if (history && history.at > opened) {
    return (
      <>
        <Rise delay={0} y={16} style={styles.line}>
          <Chip mark="ok" color={C.green} size={48} />
          <View style={{ flex: 1 }}>
            <Txt size={16} weight="semibold">{history.added ? `დავამატე ${history.added} ჩანაწერი` : 'ყველაფერი ჩაწერილია'}</Txt>
            <Note>{history.added ? 'რაც უკვე გეწერა, არ შემიცვლია' : 'არაფერი გამოგვრჩა'}</Note>
          </View>
        </Rise>
        {onNext && <Foot><Button label="გაგრძელება" primary onPress={onNext} /></Foot>}
      </>
    );
  }
  return (
    <>
      <Txt>{intro}</Txt>
      {ready
        ? <Note><Marked>თუ iPhone ნებართვას გკითხავს, აირჩიე *Always Allow*. ერთი-ორი წუთი შეიძლება დასჭირდეს, მანამდე Shortcuts არ დახურო.</Marked></Note>
        : <Note><Marked>ამას ცალკე Shortcut სჭირდება. სიაში აირჩიე *Shortcuts*, მერე *Add Shortcut* და აქ დაბრუნდი.</Marked></Note>}
      {ready && history && <Note>ბოლოს შევამოწმე: {when(history.at, today)}</Note>}
      {!!failed && <Wrong>{failed}</Wrong>}
      <Foot>
        {ready
          ? <><Button label="SMS-ების წაკითხვა" primary onPress={load} />{skip ?? <Button label="Shortcut-ის თავიდან დამატება" busy={busy} disabled={busy} onPress={install} />}</>
          : <><Button label="Shortcut-ის დამატება" primary busy={busy} disabled={busy} onPress={install} />{skip}</>}
      </Foot>
    </>
  );
}

/** ერთი ველი: ლათინურს აპი თავად წერს, და თუ ბანკი სხვანაირად წერს, სწორდება */
function OwnName({ onOwner, onDone, onSkip }: Pick<SmsProps, 'onOwner'> & { onDone: () => void; onSkip?: () => void }) {
  const [saved] = useState(db.loadOwnNames);
  const [ka, setKa] = useState(saved.ka);
  /** null — ქართულიდან გამოდის */
  const [typed, setTyped] = useState(saved.latin && saved.latin !== latinName(saved.ka) ? saved.latin : null);
  const [fixing, setFixing] = useState(false);
  const latin = typed ?? latinName(ka);
  const save = () => {
    const names = { ka: ka.trim(), latin: latin.trim() };
    if (names.ka !== saved.ka || names.latin !== saved.latin) onOwner(names);
    onDone();
  };
  return (
    <>
      <Txt>როცა ფულს შენს ანგარიშებს შორის გადაიტან, სახელით გიცნობ და ხარჯად არ ჩავთვლი.</Txt>
      <Field value={ka} onChangeText={setKa} placeholder="მაგ. ნინო ბერიძე" accessibilityLabel="სახელი და გვარი ქართულად" />
      {fixing ? (
        <View style={{ gap: 6 }}>
          <Note>ისე, როგორც ბანკის SMS-ში წერია</Note>
          <Field value={latin} onChangeText={setTyped} placeholder="მაგ. Nino Beridze" autoCapitalize="words" accessibilityLabel="სახელი და გვარი ლათინურად" />
        </View>
      ) : !!latin.trim() && (
        <View style={styles.latin}>
          <Txt style={{ flex: 1 }} color={C.soft}>ლათინურად: <Txt weight="semibold">{latin}</Txt></Txt>
          <Press onPress={() => setFixing(true)} accessibilityRole="button" accessibilityLabel="ლათინურის შესწორება" style={styles.fix}><Txt weight="semibold" color={C.purpleText}>შესწორება</Txt></Press>
        </View>
      )}
      <Foot>
        <Note>სახელი მხოლოდ ამ ტელეფონში ინახება.</Note>
        <Button label="შენახვა" primary disabled={!!onSkip && !latin.trim()} onPress={save} />
        {onSkip && <Button label="ახლა არა" onPress={onSkip} />}
      </Foot>
    </>
  );
}

function Hero({ color, mark, title, text, children }: { color: string; mark: Mark; title: string; text: string; children?: ReactNode }) {
  return (
    <View style={[styles.hero, { backgroundColor: color }]}>
      <Rise delay={120} scale={0.3} turn={-40} ms={460} spring style={{ alignSelf: 'flex-start' }}><Glyph mark={mark} size={64} /></Rise>
      <Txt size={28} weight="bold" color={C.black} accessibilityRole="header" style={{ marginTop: 24 }}>{title}</Txt>
      <Txt weight="medium" color={C.black}>{text}</Txt>
      {children}
    </View>
  );
}

/** ფერად ბარათზე ღილაკი შავია */
const Dark = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Press onPress={onPress} accessibilityRole="button" style={styles.dark}><Txt size={16} weight="semibold" color={C.white}>{label}</Txt></Press>
);

function Line({ color, mark, title, note, onPress }: { color: string; mark: Mark | 'unknown'; title: string; note: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} accessibilityRole="button" style={styles.line}>
      {mark === 'unknown' ? <Chip face="unknown" color={color} size={48} /> : <Chip mark={mark} color={color} size={48} />}
      <View style={{ flex: 1 }}>
        <Txt size={16} weight="semibold">{title}</Txt>
        <Note>{note}</Note>
      </View>
      <Glyph mark="next" size={14} color={C.soft} />
    </Press>
  );
}

const Head = ({ children }: { children: string }) => <Txt size={24} weight="bold" accessibilityRole="header">{children}</Txt>;
const Foot = ({ children }: { children: ReactNode }) => <View style={styles.foot}>{children}</View>;
const Wrong = ({ children }: { children: string }) => <Txt size={14} color={C.redText} accessibilityRole="alert">{children}</Txt>;

// iPhone-ის ეკრანის სქემა: რას უნდა დააჭირო, იისფერ ჩარჩოშია. ეკრანის წამკითხველს ტექსტი ჰყოფნის.
const Art = ({ children }: { children: ReactNode }) => <View style={styles.art} aria-hidden>{children}</View>;
const App = ({ name, tap }: { name: string; tap?: boolean }) => (
  <View style={styles.app}>
    <View style={[styles.ring, tap && { borderColor: C.purple }]}><View style={[styles.icon, { backgroundColor: tap ? C.pink : C.light ? C.white : C.inner }]}>{tap && <Glyph mark="list" size={24} />}</View></View>
    <Txt tight size={12} weight={tap ? 'semibold' : 'regular'} color={tap ? C.ink : C.soft}>{name}</Txt>
  </View>
);
const Setting = ({ name, on, open, tap }: { name: string; on?: boolean; /** შიგნით შედის */ open?: boolean; tap?: boolean }) => (
  <View style={[styles.setting, tap && { borderColor: C.purple, borderWidth: 3 }]}>
    <Txt size={14} weight="medium" style={{ flex: 1 }}>{name}</Txt>
    {open ? <Glyph mark="next" size={13} color={C.purpleText} /> : <View style={[styles.track, { backgroundColor: on ? C.green : C.inner, alignItems: on ? 'flex-end' : 'flex-start' }]}><View style={styles.knob} /></View>}
  </View>
);

const styles = themed(() => ({
  rows: { gap: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 76, padding: 12, borderRadius: 18, backgroundColor: C.field, ...EDGE },
  hero: { borderRadius: 24, padding: 20, gap: 6, ...EDGE },
  dark: { minHeight: 56, marginTop: 14, paddingHorizontal: 16, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.black },
  bar: { flexDirection: 'row', gap: 4 },
  part: { flex: 1, height: 8, borderRadius: 3 },
  foot: { marginTop: 'auto', paddingTop: 10, gap: 6 },
  latin: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  fix: { minHeight: 44, justifyContent: 'center' },
  art: { borderRadius: 22, padding: 14, gap: 8, backgroundColor: C.light ? C.hillNear : C.bg },
  apps: { flexDirection: 'row', justifyContent: 'space-between' },
  app: { alignItems: 'center', gap: 4, width: 72 },
  ring: { padding: 3, borderRadius: 18, borderWidth: 3, borderColor: 'transparent' },
  icon: { width: 50, height: 50, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  setting: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 13, borderRadius: 14, borderWidth: 3, borderColor: 'transparent', backgroundColor: C.light ? C.white : C.field },
  track: { width: 46, height: 28, borderRadius: 14, padding: 2 },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.white },
}));
