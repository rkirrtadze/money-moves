import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import * as db from '../../src/db';
import { takeArrived } from '../../src/inbox';
import { startSpeech } from '../../src/speech';
import type { Expense } from '../../src/types';
import { snapHead } from '../../src/ui/DiaryHead';
import { DiaryScreen } from '../../src/ui/DiaryScreen';

const wait = (ms = 6000) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const press = async (name: string | RegExp) => { await fireEvent.press(screen.getByText(name)); await wait(); };
const e = (id: string, name: string, lari: number, date: string, category: Expense['category'] = 'other'): Expense => ({ id, name, amount: lari * 100, category, date, createdAt: 1 });
const saved = () => db.loadExpenses().map((x) => [x.name, x.amount / 100, x.category]).sort();
const open = async (list: Expense[]) => { db.saveExpenses(list); await render(<DiaryScreen />); await wait(); };
const arrive = async (text: string, file = '1.txt') => {
  jest.mocked(takeArrived).mockImplementationOnce((save) => save([{ text, at: Date.now() }], [file]));
  await wait(3500);
};

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 24, 12) });
  db.deleteExpenses(db.loadExpenses().map((x) => x.id));
  for (const id of db.loadIgnored()) db.setIgnored(id, false);
  for (const name of Object.keys(db.loadLearned())) db.forgetLearned(name);
  db.saveApart([]);
});
afterEach(() => { jest.useRealTimers(); jest.mocked(SecureStore.getItem).mockReturnValue(null); });

test('შუაღამეს ახალი თვე თავისით იხსნება', async () => {
  jest.setSystemTime(new Date(2026, 11, 31, 23, 59, 30));
  await open([e('a', 'ყავა', 5, '2026-12-31', 'cafe')]);
  expect(screen.queryByLabelText('იანვარი 2027, თვის არჩევა')).toBeNull();
  await wait(40_000);
  expect(screen.getByLabelText('იანვარი 2027, თვის არჩევა')).toBeTruthy();
});

test('ხმით და SMS-ით ჩაწერილი ერთდება, გაუქმება ორივეს აბრუნებს', async () => {
  await open([e('v', 'ვისოლი', 60, '2026-12-24', 'fuel')]);
  await arrive('60.00GEL\n(*1111)\nWISSOL\nBalance: 518.20GEL\n24/12/26 09:42');
  expect(screen.getByText(/ორჯერ წერია. ერთი ყიდვაა/)).toBeTruthy();
  await press('კი, ერთია');
  expect(saved()).toEqual([['ვისოლი', 60, 'fuel']]);
  expect(screen.queryByText(/ორჯერ წერია/)).toBeNull();
  await fireEvent.press(screen.getByText('გაუქმება'));
  await wait();
  expect(saved()).toHaveLength(2);
  await press('ორი იყო');
  expect(screen.queryByText(/ორჯერ წერია/)).toBeNull();
  expect(db.loadApart()).toEqual(['v']);
});

test('დაბრუნებული თანხა ხარჯს აკლდება და უკან ბრუნდება', async () => {
  await open([e('sms-x', 'JETSHR', 5, '2026-12-20', 'transport')]);
  await arrive('Reversal: 5.00 GEL (*1111) JETSHR Balance: 461.34 GEL 24/12/26 10:45', '7.txt');
  expect(saved()).toEqual([]);
  expect(db.loadSmsFiles()).toEqual(['7.txt']);
  expect(screen.getByText(/^დაბრუნდა: JETSHR 5/)).toBeTruthy();
  await fireEvent.press(screen.getByText('გაუქმება'));
  expect(saved()).toEqual([['JETSHR', 5, 'transport']]);
  expect(db.loadIgnored()).toEqual([]);
});

test('შენახვის გარეშე დახურვა ცვლილებას ინახავს, ერთი კატეგორია კი ყველა ასეთზე გადადის', async () => {
  await open(['01', '02', '03'].map((d) => e(d, 'ORBI', 10, `2026-12-${d}`)));
  await fireEvent.press(screen.getAllByText('ORBI')[0]);
  await wait();
  await fireEvent.press(screen.getByLabelText(/^კატეგორია:/));
  await fireEvent.press(screen.getByRole('radio', { name: 'საჩუქრები' }));
  await wait();
  await fireEvent.press(screen.getByLabelText('დახურვა'));
  await wait(1000);
  expect(saved().map((x) => x[2]).sort()).toEqual(['gifts', 'other', 'other']);
  expect(screen.getByText('„ORBI“ კიდევ 2-ჯერ წერია. იქაც „საჩუქრები“?')).toBeTruthy();
  await fireEvent.press(screen.getByText('კი, ყველა'));
  await wait(1000);
  expect(saved().map((x) => x[2])).toEqual(['gifts', 'gifts', 'gifts']);
  await fireEvent.press(screen.getByText('გაუქმება'));
  await wait(1000);
  expect(saved().map((x) => x[2]).sort()).toEqual(['gifts', 'other', 'other']);
});

test('უცვლელად დახურვა არაფერს ინახავს, გაუქმება კი ნასწავლსაც აბრუნებს', async () => {
  await open([e('a', 'ORBI', 10, '2026-12-01')]);
  await fireEvent.press(screen.getByText('ORBI'));
  await wait();
  await fireEvent.press(screen.getByLabelText('დახურვა'));
  await wait(1000);
  expect(screen.queryByText(/^შეინახა/)).toBeNull();
  await fireEvent.press(screen.getByText('ORBI'));
  await wait();
  await fireEvent.press(screen.getByLabelText(/^კატეგორია:/));
  await fireEvent.press(screen.getByRole('radio', { name: 'საჩუქრები' }));
  await wait();
  await fireEvent.press(screen.getByLabelText('დახურვა'));
  await wait(1000);
  expect(db.loadLearned()).toEqual({ orbi: 'gifts' });
  await fireEvent.press(screen.getByText('გაუქმება'));
  expect(saved()).toEqual([['ORBI', 10, 'other']]);
  expect(db.loadLearned()).toEqual({});
});

test('უცნობები სათითაოდ ლაგდება', async () => {
  await open([e('a', 'გადარიცხვა', 30, '2026-12-03', 'unknown'), e('b', 'გადარიცხვა', 70, '2026-12-02', 'unknown')]);
  await press('დალაგება');
  expect(screen.getByText('1 / 2')).toBeTruthy();
  await fireEvent.press(screen.getByRole('radio', { name: 'სახლი' }));
  await wait();
  await press('არ მახსოვს, შემდეგი');
  expect(screen.getByText('კატეგორია მიეცა 1 ჩანაწერს.')).toBeTruthy();
  await press('დღიურში დაბრუნება');
  expect(saved()).toEqual([['გადარიცხვა', 30, 'home'], ['გადარიცხვა', 70, 'unknown']]);
});

test('სვეტიდან კატეგორიის გვერდი, უკან კი ისევ დღიური', async () => {
  await open([e('a', 'ყავა', 5, '2026-12-24', 'cafe')]);
  await fireEvent.press(screen.getByLabelText(/^კაფე და რესტორანი 5/));
  await fireEvent.press(screen.getByLabelText('კაფე და რესტორანი, 6 თვე და ჩანაწერები'));
  await wait();
  expect(screen.getByText('საშუალოდ ერთი')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('უკან'));
  await wait();
  expect(screen.getByRole('tab', { name: 'დღიური', selected: true })).toBeTruthy();
  expect(screen.queryByText('საშუალოდ ერთი')).toBeNull();
});

test('პროგნოზი რეგულარულს თვითონ კითხულობს', async () => {
  const days = Array.from({ length: 24 }, (_, i) => e(`d${i}`, 'ლანჩი', 10, `2026-12-${String(i + 1).padStart(2, '0')}`, 'cafe'));
  await open([...days, ...['08', '09', '10', '11'].map((m) => e(`r${m}`, 'ქირა', 900, `2026-${m}-28`, 'home'))]);
  await fireEvent.press(screen.getByRole('tab', { name: 'სტატისტიკა' }));
  await fireEvent.press(screen.getByLabelText(/^თვის ბოლოს/));
  await wait();
  expect(screen.getByText('„ქირა“ 4 დღეში ჩამოიჭრება?')).toBeTruthy();
  await press('კი, ჩათვალე');
  expect(screen.queryByText(/ჩამოიჭრება\?$/)).toBeNull();
  expect(screen.getAllByText('900\u00A0₾').length).toBeGreaterThan(0);
  expect(db.loadDecisions()).toEqual([expect.objectContaining({ on: true, period: 'month' })]);
});

test('ხმა პაუზაზე თავისით მთავრდება', async () => {
  let level = 0.1;
  const stop = jest.fn();
  jest.mocked(startSpeech).mockImplementation(async () => ({ stop, cancel: () => {}, level: () => level }));
  jest.mocked(SecureStore.getItem).mockReturnValue('key');
  await open([]);
  await fireEvent.press(screen.getByLabelText('ხმით ჩაწერა'));
  await wait(4000);
  expect(stop).not.toHaveBeenCalled();
  level = 0.8;
  await wait(1000);
  level = 0.1;
  await wait(1500);
  expect(stop).not.toHaveBeenCalled();
  await wait(1000);
  expect(stop).toHaveBeenCalledTimes(1);
});

test('თავი ნახევრად დაკეცილი არ რჩება', () => {
  expect([0, 0.4, 40, 100, 199.5, 200, 900].map((y) => snapHead(y, 200))).toEqual([null, null, 0, 200, null, null, null]);
});
