import * as Clipboard from 'expo-clipboard';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as db from '../db';
import { useEntries } from '../hooks/useEntries';
import { useExpenses } from '../hooks/useExpenses';
import { useFlight } from '../hooks/useFlight';
import { useRecurring } from '../hooks/useRecurring';
import { useRates } from '../hooks/useRates';
import { useSmsInbox } from '../hooks/useSmsInbox';
import { useSmsLink } from '../hooks/useSmsLink';
import { useToast } from '../hooks/useToast';
import { useToday } from '../hooks/useToday';
import { useVoice } from '../hooks/useVoice';
import { loadKey } from '../key';
import { faceOf, type Face } from '../faces';
import { decisionFor, keyFor } from '../recurring';
import type { Topic } from '../stats';
import { monthSummary, monthTotals } from '../summary';
import type { Expense } from '../types';
import { Dock, type TabId } from './Dock';
import { EntrySheet, type RowRects } from './EntrySheet';
import { skyHeight } from './DiaryHead';
import { Fade } from './Fade';
import { Flight } from './Flight';
import { MonthsSheet } from './MonthsSheet';
import { MonthView, type DiaryRef } from './MonthView';
import { Rise } from './motion';
import { RecurringCard } from './RecurringCard';
import { RecurringReview } from './RecurringReview';
import { RecurringSheet } from './RecurringSheet';
import type { RowParts } from './Row';
import { SettingsSheet, type SettingsPage } from './SettingsSheet';
import { CLOSE_MS } from './Sheet';
import { Backdrop } from './Sky';
import { StatsView, type StatsRef } from './StatsView';
import { useTheme } from './theme';
import { Toast } from './Toast';
import { TopBar } from './TopBar';
import { TopicPage, type TopicRef } from './TopicPage';
import { rectOf, where } from './where';

/** ფართო ეკრანზე (ბრაუზერი, iPad) აპი შუაში ტელეფონის სიგანით დგას */
const MAX_WIDTH = 520;

type Open =
  | { name: 'add'; said: string; note: string }
  | { name: 'edit'; expense: Expense; from: RowRects | null }
  | { name: 'settings'; page: SettingsPage | null }
  | { name: 'months' }
  | { name: 'recurring' }
  | { name: 'review' };

export function DiaryScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const width = Math.min(screen.width, MAX_WIDTH);
  const stage = { width, height: screen.height, left: (screen.width - width) / 2, top: insets.top, bottom: insets.bottom };

  const today = useToday();
  const store = useExpenses();
  const rates = useRates(store);
  const toast = useToast();
  const recurring = useRecurring(store.expenses, today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [tab, setTab] = useState<TabId>('list');
  const [open, setOpen] = useState<Open | null>(null);
  const [apiKey, setApiKey] = useState(loadKey);
  const [pill, setPill] = useState(0);

  const diary = useRef<DiaryRef>(null);
  const stats = useRef<StatsRef>(null);
  const [topic, setTopic] = useState<Topic | null>(null);
  const topicPage = useRef<TopicRef>(null);
  const flight = useFlight(diary);
  const entries = useEntries({
    store, rates, toast, apiKey, onMonth: setMonth,
    onEdit: (expense) => setOpen({ name: 'edit', expense, from: null }),
    onAdded: (list) => { flight.hold(list); changeTab('list'); },
  });
  useSmsLink(entries.addSms);
  const [lastSms, setLastSms] = useState(db.loadLastSms);
  useSmsInbox((list) => {
    const { at } = list[list.length - 1];
    db.saveLastSms(at);
    setLastSms(at);
    entries.addArrived(list);
  });

  const { waiting } = flight;
  const summary = useMemo(() => {
    const later = new Set(waiting.map((e) => e.id));
    return monthSummary(later.size ? store.expenses.filter((e) => !later.has(e.id)) : store.expenses, month, today);
  }, [store.expenses, waiting, month, today]);
  const expected = useMemo(() => waiting.filter((e) => e.date.startsWith(month)).map(faceOf), [waiting, month]);

  /** ცარიელი პასუხი ნიშნავს, რომ ჩაისვა; სხვა შემთხვევაში აბრუნებს, რა უთხრას მომხმარებელს */
  const paste = async (): Promise<string> => {
    const text = (await Clipboard.getStringAsync().catch(() => '')).trim();
    if (!text) return 'ჩასასმელი ტექსტი არ არის. ჯერ SMS დააკოპირე.';
    const list = entries.add(text);
    if (!list) return 'დაკოპირებულ ტექსტში თანხა ვერ ვიპოვე.';
    flight.run(list, [{ x: width / 2, y: stage.height * 0.7 }], CLOSE_MS);
    return '';
  };

  // აპის გახსნისას სვეტები იზრდება; ჩანართზე გადასვლისას გვერდი დაჭერილი ღილაკის მხრიდან შემოდის
  const [opening, setOpening] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setOpening(false), 1600);
    return () => clearTimeout(timer);
  }, []);
  const [swapped, setSwapped] = useState(false);
  // ცა გვერდების უკანაა და გადასვლისას ადგილზე რჩება
  const skyHide = useSharedValue(0);
  const [skyFace, setSkyFace] = useState<Face | null>(null);
  /** უკვე გახსნილ ჩანართზე დაჭერა გვერდს თავში აბრუნებს, კატეგორიის გვერდიდან კი სტატისტიკაზე */
  function pressTab(next: TabId) {
    if (next !== tab) return changeTab(next);
    if (tab === 'list') diary.current?.top();
    else if (topic) topicPage.current?.back();
    else stats.current?.top();
  }
  function changeTab(next: TabId) {
    if (next === tab) return;
    setOpening(false);
    setSwapped(true);
    setSkyFace(null);
    setTopic(null);
    skyHide.set(withTiming(0, { duration: 260 }));
    setTab(next);
  }

  const openAdd = (said = '', note = '') => {
    toast.hide();
    setOpen({ name: 'add', said, note });
  };
  const voice = useVoice({
    apiKey,
    onNeedKey: () => setOpen({ name: 'settings', page: 'voice' }),
    onText: (said) => {
      const list = entries.add(said);
      if (!list) openAdd(said, 'თანხა ვერ გავიგე. ჩაწერე და დაამატე.');
      return list;
    },
    onUnavailable: () => openAdd('', 'აქ ხმის ამოცნობა არ არის. დაწერე, ან კლავიატურის მიკროფონით თქვი.'),
  });
  const listen = () => {
    toast.hide();
    voice.start();
  };

  // რიგის ფანჯარა თვითონ რიგიდან იშლება
  const edit = (expense: Expense, parts: RowParts) => {
    const [row, face, name, amount] = [parts.row, parts.face, parts.name, parts.amount].map((node) => rectOf(node, stage.left));
    setOpen({ name: 'edit', expense, from: row && face && name && amount ? { row, face, name, amount } : null });
  };

  const recurringCard = useMemo(() => (month === today.slice(0, 7) && (recurring.suggestions.length || recurring.list.length)
    ? <RecurringCard recurring={recurring} today={today} onReview={() => setOpen({ name: 'review' })} onOpen={() => setOpen({ name: 'recurring' })} />
    : null), [month, today, recurring, setOpen]);
  const editing = open?.name === 'edit' ? decisionFor(open.expense, recurring.decided) : undefined;

  // ფანჯარა ჩადის და მერე იხურება; ამასობაში სხვა თუ გაიხსნა, მას არ ვეხებით
  const closeOpen = () => setOpen((now) => (now === open ? null : now));
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={[styles.stage, { width, backgroundColor: t.bg }]}>
        <Backdrop hide={skyHide} width={width} height={skyHeight(insets.top, stage.height)} face={skyFace} opening={opening} />
        <Rise key={tab} delay={swapped ? 0 : null} x={tab === 'stats' ? 44 : -44} ms={380} style={{ flex: 1 }}>
          {tab === 'list' ? (
            <MonthView
              ref={diary}
              today={today}
              summary={summary}
              expected={expected}
              landed={flight.landed}
              stage={stage}
              pill={pill}
              opening={opening}
              onOpen={edit}
              recurring={recurringCard}
              skyHide={skyHide}
              onFace={setSkyFace}
              onSmsSetup={store.expenses.length || lastSms ? undefined : () => setOpen({ name: 'settings', page: 'sms' })}
            />
          ) : (
            <View style={{ flex: 1 }} aria-hidden={!!topic}>
              <StatsView ref={stats} today={today} summary={summary} top={insets.top} bottom={insets.bottom} height={stage.height} width={width} skyHide={skyHide} onTopic={setTopic} />
            </View>
          )}
        </Rise>

        <Fade color={t.bg} from="bottom" solid={0.22} style={[styles.above, { bottom: 0, height: insets.bottom + 120 }]} />
        <TopBar
          month={month}
          today={today}
          top={insets.top}
          onPill={setPill}
          onMonths={() => setOpen({ name: 'months' })}
          onSettings={() => setOpen({ name: 'settings', page: null })}
          onAdd={() => openAdd()}
          covered={!!topic}
        />
        {topic && (
          <TopicPage
            ref={topicPage}
            topic={topic}
            entries={store.expenses}
            month={month}
            today={today}
            stage={stage}
            onOpen={edit}
            onClose={() => setTopic(null)}
          />
        )}
        <Dock
          tab={tab}
          stage={stage}
          live={!open && !voice.phase}
          voice={voice}
          onTab={pressTab}
          onMic={listen}
          onHeard={(items, from) => { voice.close(); flight.run(items, from); }}
        />

        {toast.toast && !flight.busy && <Toast key={toast.toast.id} data={toast.toast} top={insets.top} onDone={toast.hide} />}

        {open?.name === 'add' && (
          <EntrySheet
            said={open.said}
            note={open.note}
            learned={store.learned}
            rates={rates}
            today={today}
            onAdd={(name, amount, choice, icon) => {
              const list = entries.addForm(name, amount, choice);
              where(icon, stage.left).then((from) => flight.run(list, [from], CLOSE_MS));
              return list.length > 0;
            }}
            onPaste={paste}
            onClose={closeOpen}
          />
        )}
        {open?.name === 'edit' && (
          <EntrySheet
            key={open.expense.id}
            expense={open.expense}
            from={open.from}
            learned={store.learned}
            rates={rates}
            today={today}
            period={editing?.period ?? null}
            onSave={(e, period) => {
              entries.save(open.expense, e);
              if (period === (editing?.period ?? null)) return;
              if (period) recurring.decide({ key: editing?.key ?? keyFor(e, store.current()), on: true, period });
              else if (editing) recurring.decide({ ...editing, on: false });
            }}
            onDelete={entries.del}
            onClose={closeOpen}
          />
        )}
        {open?.name === 'months' && <MonthsSheet months={monthTotals(store.expenses, today)} month={month} onPick={setMonth} onClose={closeOpen} />}
        {open?.name === 'recurring' && <RecurringSheet recurring={recurring} today={today} onReview={() => setOpen({ name: 'review' })} onClose={closeOpen} />}
        {open?.name === 'review' && (
          <RecurringReview
            list={recurring.suggestions}
            top={insets.top}
            bottom={insets.bottom}
            onDecide={recurring.decide}
            onList={() => setOpen({ name: 'recurring' })}
            onClose={closeOpen}
          />
        )}
        {open?.name === 'settings' && (
          <SettingsSheet
            start={open.page}
            apiKey={apiKey}
            today={today}
            lastSms={lastSms}
            onKey={setApiKey}
            onClose={closeOpen}
          />
        )}
        {flight.flying && <Flight key={flight.flying.id} flying={flight.flying} />}
      </View>
      <StatusBar style="auto" />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, alignSelf: 'center', overflow: 'hidden' },
  above: { zIndex: 4 },
});
