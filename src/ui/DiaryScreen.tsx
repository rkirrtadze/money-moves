import * as Clipboard from 'expo-clipboard';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as db from '../db';
import { useEntries } from '../hooks/useEntries';
import { useExpenses } from '../hooks/useExpenses';
import { useFlight } from '../hooks/useFlight';
import { useRecurring } from '../hooks/useRecurring';
import { useRates } from '../hooks/useRates';
import { useTwins } from '../hooks/useTwins';
import { useSmsInbox } from '../hooks/useSmsInbox';
import { useToast } from '../hooks/useToast';
import { useToday } from '../hooks/useToday';
import { useVoice } from '../hooks/useVoice';
import { carMonth } from '../car';
import { cashEntry, notesOf } from '../cash';
import { newestBank, readHistory, smsTrouble } from '../history';
import { loadKey } from '../key';
import { decisionFor, dueThisMonth, keyFor, recurringMonth, type Period, type Recurring } from '../recurring';
import { salaryNow } from '../salary';
import { aboutEnd, forecast } from '../stats';
import { monthSummary, monthTotals } from '../summary';
import type { Expense } from '../types';
import { SmsCard, TwinCard, UnknownCard } from './AskCard';
import { CarPage } from './CarPage';
import { CashPage } from './CashPage';
import { ChangesPage } from './ChangesPage';
import { Dock, dockTop } from './Dock';
import { EntrySheet, type RowRects } from './EntrySheet';
import { Subscribed } from './Face';
import { Fade } from './Fade';
import { Flight } from './Flight';
import { ForecastPage } from './ForecastPage';
import { Home, type DiaryRef } from './Home';
import { Rise } from './motion';
import { MonthsSheet } from './MonthsSheet';
import { RecurringCard } from './RecurringCard';
import { RecurringReview } from './RecurringReview';
import { RecurringSheet } from './RecurringSheet';
import type { RowParts } from './Row';
import { SettingsSheet, type SettingsPage } from './SettingsSheet';
import { CLOSE_MS } from './Sheet';
import type { SidePageRef } from './SidePage';
import { StatsView, type StatsPage, type StatsRef } from './StatsView';
import { SalaryPage } from './SalaryPage';
import { TabPart, TURN_MS, useTurn, type TabId } from './tabs';
import { SpanSwitch } from './Switch';
import { C } from './theme';
import { CarTile, SalaryTile, Tiles } from './Tiles';
import { Toast } from './Toast';
import { TopBar } from './TopBar';
import { TopicPage } from './TopicPage';
import { UnknownReview } from './UnknownReview';
import { rectOf, where, type Rect } from './where';

/** ფართო ეკრანზე (ბრაუზერი, iPad) აპი შუაში ტელეფონის სიგანით დგას */
const MAX_WIDTH = 520;

/** რამდენით იწევა გვერდი გადასვლისას */
const SHIFT = 26;

type Open =
  | { name: 'add'; said: string; note: string }
  | { name: 'edit'; expense: Expense; from: RowRects | null }
  | { name: 'settings'; page: SettingsPage | null }
  | { name: 'months' }
  | { name: 'recurring' }
  | { name: 'unknown'; list: Expense[] }
  | { name: 'review' };

export function DiaryScreen() {
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const width = Math.min(screen.width, MAX_WIDTH);
  const stage = { width, height: screen.height, left: (screen.width - width) / 2, top: insets.top, bottom: insets.bottom };

  const today = useToday();
  const store = useExpenses();
  const rates = useRates(store);
  const toast = useToast();
  const { hide: hideToast } = toast;
  const recurring = useRecurring(store.expenses, store.loans, today);
  const subscribed = useMemo(() => new Set(recurring.list.flatMap((r) => r.payments.map((e) => e.id))), [recurring.list]);
  const twins = useTwins(store, toast, today);
  const [month, setMonth] = useState(today.slice(0, 7));
  // ახალი თვე თავისით იხსნება, თუ მიმდინარე თვე იყო გახსნილი
  const [day, setDay] = useState(today);
  if (day !== today) {
    setDay(today);
    if (month === day.slice(0, 7)) setMonth(today.slice(0, 7));
  }
  const [tab, setTab] = useState<TabId>('list');
  const [open, setOpen] = useState<Open | null>(null);
  const [apiKey, setApiKey] = useState(loadKey);

  const diary = useRef<DiaryRef>(null);
  const stats = useRef<StatsRef>(null);
  const [span, setSpan] = useState<Period>('month');
  /** სტატისტიკის შიდა გვერდები, ერთმანეთზე */
  const [opened, setPages] = useState<StatsPage[]>([]);
  const openPage = (page: StatsPage) => setPages((all) => [...all, page]);
  const sidePage = useRef<SidePageRef>(null);
  /** ხელფასის, მანქანის ან ნაღდის გვერდი; from — ბარათის ნახატის ადგილი, საიდანაც გაფრინდა */
  const [space, setSpace] = useState<{ name: 'salary' | 'car'; from: Rect | null } | { name: 'cash'; month: string } | null>(null);
  const flight = useFlight(diary);
  const entries = useEntries({
    store, rates, toast, apiKey, onMonth: setMonth,
    onEdit: (expense) => setOpen({ name: 'edit', expense, from: null }),
    onAdded: (list) => { flight.hold(list); changeTab('list'); },
  });
  const [lastSms, setLastSms] = useState(db.loadLastSms);
  const [smsSetup, setSmsSetup] = useState(db.loadSmsSetup);
  const [history, setHistory] = useState(db.loadHistory);
  useSmsInbox((list, files) => {
    const fresh = list.filter((sms) => readHistory(sms.text) === null);
    if (fresh.length) {
      const { at } = fresh[fresh.length - 1];
      db.saveLastSms(at);
      setLastSms(at);
      entries.addArrived(fresh, files);
    }
    if (fresh.length === list.length) return;
    // ძველებიდან მხოლოდ ის ემატება, რაც აკლია, ამიტომ ახლები პირველი იწერება
    const old = list.flatMap((sms) => readHistory(sms.text) ?? []);
    const load = { at: list[list.length - 1].at, newest: newestBank(old), added: entries.addOld(old, files) };
    db.saveHistory(load);
    setHistory(load);
  });
  const trouble = month === today.slice(0, 7) ? smsTrouble(lastSms, history, today, smsSetup) : null;

  const { waiting } = flight;
  // სანამ ახალი ხარჯის ნიშანი მოფრინავს, ღიმილი, ხელფასი და მანქანა ელოდება და მის დაშვებაზე ერთად რეაგირებს
  const landed = useMemo(() => {
    const later = new Set(waiting.map((e) => e.id));
    return later.size ? store.expenses.filter((e) => !later.has(e.id)) : store.expenses;
  }, [store.expenses, waiting]);
  const notes = useMemo(() => notesOf(store.cash, landed, new Set(twins.list.map((p) => p.said.id))), [store.cash, landed, twins.list]);
  const settled = useMemo(() => [...landed, ...notes.filter((n) => n.left > 0).map(cashEntry)], [landed, notes]);
  const summary = useMemo(() => monthSummary(settled, month, today), [settled, month, today]);
  const ahead = useMemo(() => forecast(settled, recurring, today), [settled, recurring, today]);
  // უპასუხო რჩევაც ითვლება: ამ გადახდასაც ჩვეულებრივ დღიურ ხარჯში ვერ ჩავთვლით
  const salary = useMemo(() => salaryNow(settled, [...recurring.list, ...recurring.suggestions], today), [settled, recurring, today]);
  const car = useMemo(() => carMonth(settled, month), [settled, month]);
  // პროგნოზი შეიძლება გვერდის ღიად დარჩენისასაც გაქრეს: ახალი თვე დაიწყო
  const pages = opened.filter((p) => p.name !== 'forecast' || ahead !== 'early');
  // კითხვა რეგულარულზე, რომელსაც ჯერ არ უპასუხეს: მის გარეშე თვის ბოლო უფრო იაფი ჩანს
  const asking = useMemo(() => {
    const item = dueThisMonth(recurring.suggestions, today);
    if (!item) return null;
    const list = [...recurring.list, item];
    const f = forecast(settled, { list, month: recurringMonth(list, today) }, today);
    return f === 'early' ? null : { item, end: aboutEnd(f) };
  }, [settled, recurring, today]);

  /** ცარიელი პასუხი ნიშნავს, რომ ჩაისვა; სხვა შემთხვევაში აბრუნებს, რა უთხრას მომხმარებელს */
  const paste = async (): Promise<string> => {
    const text = (await Clipboard.getStringAsync().catch(() => '')).trim();
    if (!text) return 'ჯერ SMS დააკოპირე, მერე აქ ჩასვი.';
    const list = entries.add(text);
    if (!list) return 'დაკოპირებულ ტექსტში თანხა ვერ ვიპოვე.';
    flight.run(list, [{ x: width / 2, y: stage.height * 0.7 }], CLOSE_MS);
    return '';
  };

  // აპის გახსნისას ღიმილი იღუნება; სტატისტიკა მერე, ჩუმად ემზადება, რომ პირველი გადასვლაც გლუვი იყოს
  const [opening, setOpening] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setOpening(false), 1600);
    return () => clearTimeout(timer);
  }, []);
  const turn = useTurn(tab);
  /** უკვე გახსნილ ჩანართზე დაჭერა გვერდს თავში აბრუნებს, შიდა გვერდიდან კი სტატისტიკაზე */
  function pressTab(next: TabId) {
    if (next !== tab) return changeTab(next);
    if (tab === 'list') diary.current?.top();
    else if (pages.length) { setPages(pages.slice(-1)); sidePage.current?.back(); }
    else stats.current?.top();
  }
  function changeTab(next: TabId) {
    if (next === tab) return;
    setOpening(false);
    setTab(next);
  }
  // სტატისტიკის შიდა გვერდი დღიურზე გადასვლისას სტატისტიკასთან ერთად ქრება და მერე იხურება
  useEffect(() => {
    if (tab !== 'list' || !opened.length) return;
    const timer = setTimeout(() => setPages([]), TURN_MS);
    return () => clearTimeout(timer);
  }, [tab, opened]);
  // დამალული დღიური სხვა თვეზე თავიდან იწყება
  const showMonth = (m: string) => {
    setMonth(m);
    if (tab === 'stats' && m !== month) diary.current?.top();
  };

  const openAdd = (said = '', note = '') => {
    hideToast();
    setOpen({ name: 'add', said, note });
  };
  const voice = useVoice({
    apiKey,
    onNeedKey: () => setOpen({ name: 'settings', page: 'voice' }),
    onText: (said) => {
      const list = entries.add(said);
      if (!list) openAdd(said, 'თანხა ვერ გავიგე. შენ ჩაწერე.');
      return list;
    },
    onUnavailable: () => openAdd('', 'აქ ხმით ვერ ვიწერ. დაწერე, ან კლავიატურის მიკროფონით უკარნახე.'),
  });
  const listen = () => {
    hideToast();
    voice.start();
  };

  // რიგის ფანჯარა თვითონ რიგიდან იშლება
  const edit = (expense: Expense, parts: RowParts) => {
    if (expense.category === 'cash') return setSpace({ name: 'cash', month: expense.date.slice(0, 7) });
    const [row, face, name, amount] = [parts.row, parts.face, parts.name, parts.amount].map((node) => rectOf(node, stage.left));
    setOpen({ name: 'edit', expense, from: row && face && name && amount ? { row, face, name, amount } : null });
  };

  // ერთდროულად ერთი კითხვა: ჯერ ორჯერ ჩაწერილი, მერე კატეგორიის გარეშე დარჩენილები
  const pair = flight.busy ? undefined : twins.list.find((p) => p.said.date.startsWith(month));
  const unknown = summary.out.items.filter((e) => e.category === 'unknown');
  const unknownTotal = unknown.reduce((n, e) => n + e.amount, 0);
  const regular = month === today.slice(0, 7) && (recurring.suggestions.length > 0 || recurring.list.length > 0);
  const showSalary = salary !== null && month === today.slice(0, 7);
  const cards = trouble || pair || unknown.length > 1 || regular || showSalary || car ? (
    <>
      {trouble && <SmsCard trouble={trouble} onOpen={() => { hideToast(); setOpen({ name: 'settings', page: 'sms' }); }} />}
      {(showSalary || car) && (
        <Tiles>
          {showSalary && <SalaryTile salary={salary} today={today} half={!!car} away={space?.name === 'salary'} left={stage.left} onOpen={(from) => setSpace({ name: 'salary', from })} />}
          {car && <CarTile car={car} half={showSalary} away={space?.name === 'car'} left={stage.left} onOpen={(from) => setSpace({ name: 'car', from })} />}
        </Tiles>
      )}
      {pair ? <Rise key={pair.said.id} delay={0} y={14} scale={0.96}><TwinCard pair={pair} today={today} onApart={() => twins.keep(pair)} onMerge={() => twins.merge(pair)} /></Rise>
        : unknown.length > 1 && <UnknownCard count={unknown.length} total={unknownTotal} share={Math.round((unknownTotal / summary.out.total) * 100)} onSort={() => { hideToast(); setOpen({ name: 'unknown', list: unknown }); }} />}
      {regular && <RecurringCard recurring={recurring} today={today} onReview={() => setOpen({ name: 'review' })} onOpen={() => setOpen({ name: 'recurring' })} />}
    </>
  ) : null;
  const editing = open?.name === 'edit' ? decisionFor(open.expense, recurring.decided) : undefined;
  /** სესხს გადაწყვეტილება არ აქვს: ბანკის შეხსენებებიდან მოდის */
  const debt = open?.name === 'edit' ? recurring.list.find((r) => r.loan && r.payments.some((e) => e.id === open.expense.id)) : undefined;
  const stopLoan = (r: Recurring) => store.dropLoans((r.loan ?? []).map((l) => l.id));

  // ფანჯარა ჩადის და მერე იხურება; ამასობაში სხვა თუ გაიხსნა, მას არ ვეხებით
  const closeOpen = () => setOpen((now) => (now === open ? null : now));
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.bg }}>
      <Subscribed value={subscribed}>
      <View style={[styles.stage, { width, backgroundColor: C.bg }]}>
        <TabPart of="list" tab={tab} turn={turn} shift={SHIFT}>
          <Home
            active={tab === 'list' && !open && !space}
            ref={diary}
            today={today}
            summary={summary}
            salary={salary}
            landed={flight.landed}
            stage={stage}
            opening={opening}
            onOpen={edit}
            cards={cards}
            onTopic={(face) => { if (face === 'cash') return setSpace({ name: 'cash', month }); openPage({ name: 'topic', topic: { face }, month, fromDiary: true }); changeTab('stats'); }}
            onSmsSetup={store.expenses.length || lastSms ? undefined : () => setOpen({ name: 'settings', page: 'sms' })}
          />
        </TabPart>
        {(tab === 'stats' || !opening) && (
          <TabPart of="stats" tab={tab} turn={turn} shift={SHIFT}>
            {/* გახსნილი შიდა გვერდი ქრობისას ქვეშ სტატისტიკას არ უნდა აჩენდეს */}
            <View style={{ flex: 1, opacity: pages.length && tab === 'list' ? 0 : 1 }} aria-hidden={pages.length > 0}>
              <StatsView
                active={tab === 'stats' && !pages.length && !space}
                ref={stats}
                span={span}
                entries={settled}
                today={today}
                summary={summary}
                forecast={ahead}
                salary={salary}
                top={insets.top}
                bottom={insets.bottom}
                height={stage.height}
                width={width}
                onPage={openPage}
                onSalary={(icon) => setSpace({ name: 'salary', from: rectOf(icon, stage.left) })}
                onMonth={(m) => { showMonth(m); setSpan('month'); }}
                onMonths={() => setOpen({ name: 'months' })}
                onOpen={edit}
              />
            </View>
          </TabPart>
        )}

        <Fade color={C.bg} from="bottom" solid={0.22} style={[styles.above, { bottom: 0, height: insets.bottom + 120 }]} />
        <TopBar
          month={month}
          today={today}
          top={insets.top}
          onMonths={() => setOpen({ name: 'months' })}
          onSettings={() => setOpen({ name: 'settings', page: null })}
          onAdd={() => openAdd()}
          covered={pages.length > 0 && tab === 'stats'}
          tab={tab}
          turn={turn}
        >
          <SpanSwitch span={span} onChange={setSpan} />
        </TopBar>
        {pages.length > 0 && (
          <TabPart of="stats" tab={tab} turn={turn} shift={SHIFT} style={{ zIndex: 6 }}>
            {pages.map((page, i) => {
              const common = {
                ref: i === pages.length - 1 ? sidePage : undefined, stage, covered: i < pages.length - 1,
                onClose: () => setPages((all) => all.filter((p) => p !== page)),
              };
              if (page.name === 'topic') return <TopicPage key={i} {...common} onLeave={page.fromDiary ? () => changeTab('list') : undefined} topic={page.topic} month={page.month} entries={settled} today={today} onOpen={edit} />;
              if (page.name === 'changes') return <ChangesPage key={i} {...common} summary={summary} onTopic={(topic) => openPage({ name: 'topic', topic, month })} />;
              return ahead !== 'early' && (
                <ForecastPage key={i} {...common} forecast={ahead} summary={summary} today={today} asking={asking} onAnswer={(r, on) => recurring.decide({ key: r.key, on, period: r.period })} onRecurring={recurring.list.length ? () => setOpen({ name: 'recurring' }) : undefined} />
              );
            })}
          </TabPart>
        )}
        <Dock
          tab={tab}
          turn={turn}
          stage={stage}
          voice={voice}
          onTab={pressTab}
          onMic={listen}
          onHeard={(items, from) => { voice.close(); flight.run(items, from); }}
        />

        {space?.name === 'salary' && showSalary && <SalaryPage salary={salary} today={today} from={space.from} stage={stage} onClose={() => setSpace(null)} />}
        {space?.name === 'cash' && (
          <CashPage
            notes={notes.filter((n) => n.cash.date.startsWith(space.month) && n.back < n.cash.amount)}
            today={today}
            stage={stage}
            onSay={() => { setSpace(null); listen(); }}
            onDrop={(c) => { setSpace(null); entries.delCash(c); }}
            onClose={() => setSpace(null)}
          />
        )}
        {space?.name === 'car' && car && <CarPage key={month} car={car} today={today} from={space.from} stage={stage} onClose={() => setSpace(null)} />}

        {toast.toast && !flight.busy && <Toast key={toast.toast.id} data={toast.toast} bottom={dockTop(stage.bottom)} onDone={toast.hide} />}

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
            period={debt?.period ?? editing?.period ?? null}
            onSave={(e, period, closed) => {
              if (debt) {
                entries.save(open.expense, e, closed ? () => store.addLoans(debt.loan ?? []) : undefined);
                if (!period) stopLoan(debt);
                return;
              }
              const turned = period !== (editing?.period ?? null);
              const key = editing?.key ?? keyFor(e, store.current());
              entries.save(open.expense, e, closed ? () => { if (turned) recurring.decide(editing ?? { key, on: false, period: period! }); } : undefined);
              if (!turned) return;
              if (period) recurring.decide({ key, on: true, period });
              else if (editing) recurring.decide({ ...editing, on: false });
            }}
            onDelete={entries.del}
            onClose={closeOpen}
          />
        )}
        {open?.name === 'months' && <MonthsSheet months={monthTotals(settled, today)} month={month} onPick={showMonth} onClose={closeOpen} />}
        {open?.name === 'recurring' && <RecurringSheet recurring={recurring} today={today} onStopLoan={stopLoan} onReview={() => setOpen({ name: 'review' })} onClose={closeOpen} />}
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
        {open?.name === 'unknown' && (
          <UnknownReview
            list={open.list}
            entries={store.expenses}
            today={today}
            top={insets.top}
            bottom={insets.bottom}
            onPick={(e, category) => store.upsert([{ ...e, category }])}
            onClose={closeOpen}
          />
        )}
        {open?.name === 'settings' && (
          <SettingsSheet
            start={open.page}
            apiKey={apiKey}
            today={today}
            lastSms={lastSms}
            history={history}
            trouble={trouble}
            setup={smsSetup}
            expenses={store.expenses}
            onSetup={() => { const at = Date.now(); db.saveSmsSetup(at); setSmsSetup(at); }}
            onOwner={entries.setOwner}
            onKey={setApiKey}
            onClose={closeOpen}
          />
        )}
        {flight.flying && <Flight key={flight.flying.id} flying={flight.flying} />}
      </View>
      </Subscribed>
      <StatusBar style={C.light ? 'dark' : 'light'} />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, alignSelf: 'center', overflow: 'hidden' },
  above: { zIndex: 4 },
});
