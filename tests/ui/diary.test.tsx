import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import * as SecureStore from 'expo-secure-store';
import * as db from '../../src/db';
import { takeArrived } from '../../src/inbox';
import { appIdentity, installShortcut } from '../../src/installShortcut';
import { startSpeech } from '../../src/speech';
import { DiaryScreen } from '../../src/ui/DiaryScreen';

const NAME = 'რაში დახარჯე';
const AMOUNT = 'თანხა ლარებში';
const openAdd = () => fireEvent.press(screen.getByLabelText('დამატება'));
/** ფანჯარა იხურება, თანხა სიაში ეშვება და შეტყობინება ჩნდება */
const settle = () => act(async () => { await jest.advanceTimersByTimeAsync(6000); });
const submit = async () => { await fireEvent.press(screen.getByText('დამატება')); await settle(); };
/** თანხა სახელის ველშიც იწერება, ამიტომ ერთი ტექსტი საკმარისია */
const type = async (text: string) => {
  await openAdd();
  await fireEvent.changeText(screen.getByLabelText(NAME), text);
  await submit();
};
const saved = () => db.loadExpenses().map((e) => [e.name, e.amount, e.category]);

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 24, 12) });
  db.deleteExpenses(db.loadExpenses().map((e) => e.id));
  db.saveLastSms(0);
  db.saveSmsSetup(0);
  db.saveHistory(null as never);
  db.saveOwnNames({ ka: '', latin: '' });
  db.saveOwnMoves([]);
  db.saveCash([]);
  await render(<DiaryScreen />);
});
afterEach(() => {
  jest.useRealTimers();
  jest.mocked(SecureStore.getItem).mockReturnValue(null);
});

test('ცარიელი თვე', () => {
  expect(screen.getByText('ამ თვეში არაფერი გაქვს ჩაწერილი')).toBeTruthy();
});

test('ტექსტი ორ ხარჯად იწერება, ფანჯარა იხურება, გაუქმება ორივეს შლის', async () => {
  await type('ყავა 5 და ტაქსი 12');
  expect(saved()).toEqual([['ყავა', 500, 'cafe'], ['ტაქსი', 1200, 'transport']]);
  expect(screen.queryByLabelText(NAME)).toBeNull();
  expect(screen.getByLabelText(/^დეკემბრის ხარჯი 17/)).toBeTruthy();
  await fireEvent.press(screen.getByText('გაუქმება'));
  expect(saved()).toEqual([]);
});

test('თანხის გარეშე ფანჯარა ღია რჩება', async () => {
  await type('ყავა');
  expect(saved()).toEqual([]);
  expect(screen.getByLabelText(NAME).props.value).toBe('ყავა');
  expect(screen.getByLabelText('კატეგორია: კაფე და რესტორანი')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText(AMOUNT), '5,50');
  await submit();
  expect(saved()).toEqual([['ყავა', 550, 'cafe']]);
});

test('გასწორება, წაშლა და დაბრუნება', async () => {
  await type('ყავა 5');
  await fireEvent.press(screen.getByText('ყავა'));
  await fireEvent.changeText(screen.getByDisplayValue('5'), '7,50');
  await fireEvent.press(screen.getByLabelText(/^კატეგორია:/));
  await fireEvent.press(screen.getByRole('radio', { name: 'საჩუქრები' }));
  await settle();
  await fireEvent.press(screen.getByText('შენახვა'));
  await settle();
  expect(saved()).toEqual([['ყავა', 750, 'gifts']]);
  await fireEvent.press(screen.getByText('ყავა'));
  await fireEvent.press(screen.getByLabelText('წაშლა'));
  await settle();
  expect(saved()).toEqual([]);
  await fireEvent.press(screen.getByText('დაბრუნება'));
  expect(saved()).toEqual([['ყავა', 750, 'gifts']]);
});

test('კატეგორიის ფილტრი სიას ავიწროებს და იხსნება', async () => {
  await type('ყავა 5 და ტაქსი 12');
  const chip = () => screen.getByLabelText(/^ტრანსპორტი 12/);
  await fireEvent.press(chip());
  expect(screen.queryByText('ყავა')).toBeNull();
  expect(screen.getByText('1 ჩანაწერი, 71%')).toBeTruthy();
  await fireEvent.press(chip());
  expect(screen.getByText('ყავა')).toBeTruthy();
});

test('სტატისტიკა', async () => {
  await type('ყავა 5 და ტაქსი 15');
  await fireEvent.press(screen.getByRole('tab', { name: 'სტატისტიკა' }));
  expect(screen.getByText('კატეგორიები')).toBeTruthy();
  expect(screen.getByLabelText(/^ტრანსპორტი, 15/)).toBeTruthy();
  expect(screen.getByLabelText(/^ხუთშაბათი, საშუალოდ 5/)).toBeTruthy();
});

test('ჩანართზე დაბრუნებისას გვერდი ისეთივეა, როგორიც დატოვე', async () => {
  await type('ყავა 5 და ტაქსი 15');
  const tab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
  await fireEvent.press(screen.getByLabelText(/^ტრანსპორტი 15/));
  await tab('სტატისტიკა');
  await settle();
  // დამალული დღიური ეკრანის წამკითხველს არ ხვდება
  expect(screen.queryByText('1 ჩანაწერი, 75%')).toBeNull();
  await fireEvent.press(screen.getByRole('radio', { name: 'წელი' }));
  await tab('დღიური');
  await settle();
  expect(screen.queryByText('კატეგორიები')).toBeNull();
  expect(screen.queryByText('ყავა')).toBeNull();
  expect(screen.getByText('ტაქსი')).toBeTruthy();
  await tab('სტატისტიკა');
  await settle();
  expect(screen.getByRole('radio', { name: 'წელი', checked: true })).toBeTruthy();

  // ღია შიდა გვერდიდან დღიურზე გადასვლა მას ხურავს
  await fireEvent.press(screen.getByLabelText(/^ტრანსპორტი, 15/));
  await settle();
  await tab('დღიური');
  await settle();
  await tab('სტატისტიკა');
  await settle();
  expect(screen.queryByLabelText('უკან')).toBeNull();
});

test('სტატისტიკიდან კატეგორიის გვერდი, გასწორება და უკან', async () => {
  await type('ვახშამი 5 და ლანჩი 20 და ტაქსი 15');
  await fireEvent.press(screen.getByRole('tab', { name: 'სტატისტიკა' }));
  await fireEvent.press(screen.getByLabelText(/^კაფე და რესტორანი, 25/));
  await settle();
  expect(screen.getByText('საშუალო თანხა')).toBeTruthy();
  expect(screen.getAllByText('დღეს, 24 დეკემბერი')).toHaveLength(2);
  await fireEvent.press(screen.getByLabelText(/^ნოემბერი 2026, 0/));
  expect(screen.getByText('ამ თვეში ჩანაწერი არ არის.')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText(/^დეკემბერი 2026, 25/));

  // ჩანაწერი იქვე სწორდება და გვერდიც მაშინვე იცვლება
  await fireEvent.press(screen.getAllByRole('button', { name: /ლანჩი/ }).pop()!);
  await fireEvent.changeText(screen.getByLabelText(AMOUNT), '10');
  await fireEvent.press(screen.getByText('შენახვა'));
  await settle();
  expect(screen.getByLabelText(/^დეკემბერი 2026, 15/)).toBeTruthy();

  // გახსნილ ჩანართზე დაჭერა სტატისტიკაზე აბრუნებს
  await fireEvent.press(screen.getByRole('tab', { name: 'სტატისტიკა' }));
  await settle();
  expect(screen.queryByText('საშუალო თანხა')).toBeNull();

  await fireEvent.press(screen.getAllByRole('button', { name: /ერთხელ ტაქსი/ })[0]);
  await settle();
  expect(screen.getByRole('header', { name: 'ტაქსი' })).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('უკან'));
  await settle();
  expect(screen.queryByLabelText('უკან')).toBeNull();
});

test('სტატისტიკა: პროგნოზი, კვირა და წელი', async () => {
  // ყოველ დღე 10 ლარი 1 ნოემბრიდან 24 დეკემბრამდე, დეკემბერში კი ერთი საჩუქარიც
  const days = Array.from({ length: 54 }, (_, i) => ({ id: `d${i}`, name: 'ლანჩი', amount: 1000, category: 'cafe' as const, date: new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10), createdAt: i }));
  db.saveExpenses([...days, { id: 'g', name: 'თაიგული', amount: 2500, category: 'gifts', date: '2026-12-22', createdAt: 99 }]);
  await screen.unmount();
  await render(<DiaryScreen />);
  const stats = () => fireEvent.press(screen.getByRole('tab', { name: 'სტატისტიკა' }));
  await stats();
  expect(screen.getByText('ნოემბერში სულ 300\u00A0₾')).toBeTruthy();

  await fireEvent.press(screen.getByLabelText(/^თვის ბოლოს, ≈ 340/));
  await settle();
  expect(screen.getByText('უკვე დახარჯე')).toBeTruthy();
  expect(screen.getByText(/რომ არ დახარჯო/)).toHaveTextContent('ნოემბერზე მეტი რომ არ დახარჯო, დღეში 5\u00A0₾ გრჩება.');
  await stats();
  await settle();

  // სანამ თვე გრძელდება, წინა თვესთან შედარება არ ჩანს; ხელფასი კი ჯერ არ მოსულა
  expect(screen.queryByLabelText(/^წინა თვეზე/)).toBeNull();
  expect(screen.queryByLabelText(/^ხელფასამდე დარჩა/)).toBeNull();

  await fireEvent.press(screen.getByRole('radio', { name: 'კვირა' }));
  expect(screen.getByText('21–27 დეკემბერი')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText(/^სამშაბათი, 22 დეკემბერი, 35/));
  expect(screen.getByText('თაიგული')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('წინა'));
  expect(screen.getByText('14–20 დეკემბერი')).toBeTruthy();

  await fireEvent.press(screen.getByRole('radio', { name: 'წელი' }));
  await fireEvent.press(screen.getByLabelText(/^ნოემბერი 2026, 300/));
  await fireEvent.press(screen.getByText('გახსენი ნოემბერი'));
  expect(screen.getByLabelText('ნოემბერი, თვის არჩევა')).toBeTruthy();
});

test('სტატისტიკა: მიმდინარე თვეში ხელფასიდან დარჩენილი ჩანს, დამთავრებულში კი წინა თვესთან შედარება', async () => {
  const one = (id: string, date: string, amount: number, category: 'cafe' | 'gifts' | 'income', name: string) => ({ id, name, amount, category, date, createdAt: 1 });
  db.saveExpenses([
    one('o', '2026-10-05', 3000, 'cafe', 'ლანჩი'), one('n', '2026-11-05', 3000, 'cafe', 'ლანჩი'), one('g', '2026-11-22', 2500, 'gifts', 'თაიგული'),
    one('sms-pay', '2026-12-10', 200000, 'income', 'ხელფასი'), one('d', '2026-12-20', 5000, 'cafe', 'ლანჩი'),
  ]);
  await screen.unmount();
  await render(<DiaryScreen />);
  await fireEvent.press(screen.getByRole('tab', { name: 'სტატისტიკა' }));
  expect(screen.queryByLabelText(/^წინა თვეზე/)).toBeNull();
  await fireEvent.press(screen.getByLabelText(/^ხელფასამდე დარჩა, 1.950/));
  await settle();
  expect(screen.getByRole('header', { name: 'ხელფასი' })).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('უკან'));
  await settle();
  expect(screen.queryByRole('header', { name: 'ხელფასი' })).toBeNull();

  // თვის პირველ დღეს, როცა ხარჯი ჯერ არ არის, დარჩენილი მაინც ჩანს
  await screen.unmount();
  db.deleteExpenses(['d']);
  await render(<DiaryScreen />);
  await fireEvent.press(screen.getByRole('tab', { name: 'სტატისტიკა' }));
  expect(screen.getByText('ამ თვეში არაფერი დაგიხარჯავს.')).toBeTruthy();
  expect(screen.getByLabelText(/^ხელფასამდე დარჩა, 2.000/)).toBeTruthy();
  expect(screen.queryByLabelText(/^თვის ბოლოს/)).toBeNull();

  await fireEvent.press(screen.getByLabelText('წინა'));
  expect(screen.queryByLabelText(/^ხელფასამდე დარჩა/)).toBeNull();
  await fireEvent.press(screen.getByLabelText(/^წინა თვეზე მეტი, 25/));
  await settle();
  expect(screen.getByText('მეტი დახარჯე')).toBeTruthy();
  // კატეგორია ამ გვერდის თავზე იხსნება, უკან კი ერთი ნაბიჯით ბრუნდება
  await fireEvent.press(screen.getByText('ოქტომბერში არ დაგიხარჯავს'));
  await settle();
  expect(screen.getByRole('header', { name: 'საჩუქრები' })).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('უკან'));
  await settle();
  expect(screen.getByRole('header', { name: 'რა შეიცვალა' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('tab', { name: 'სტატისტიკა' }));
  await settle();
  expect(screen.queryByLabelText('უკან')).toBeNull();
});

test('თვის არჩევა', async () => {
  await type('ყავა 5');
  await fireEvent.press(screen.getByLabelText('დეკემბერი 2026, თვის არჩევა'));
  await fireEvent.press(screen.getByLabelText(/^ნოემბერი 2026, 0/));
  await settle();
  expect(screen.getByText('ამ თვეში არაფერი გაქვს ჩაწერილი')).toBeTruthy();
});

test('არჩეული თარიღით ჩაიწერება', async () => {
  await openAdd();
  await fireEvent.changeText(screen.getByLabelText(NAME), 'ყავა 5');
  await fireEvent.press(screen.getByLabelText(/20 დეკემბერი$/));
  await submit();
  expect(db.loadExpenses()[0].date).toBe('2026-12-20');
});

test('ხმა: ნათქვამი იწერება, გაუქმებული კი არსად მიდის', async () => {
  const cancel = jest.fn();
  let said: (text: string) => void = () => {};
  jest.mocked(startSpeech).mockImplementation(async (cb) => { said = cb.onFinal; return { stop: () => {}, cancel, level: () => 0 }; });
  await screen.unmount();
  jest.mocked(SecureStore.getItem).mockReturnValue('key');
  await render(<DiaryScreen />);
  const listen = async () => {
    await fireEvent.press(screen.getByLabelText('ხმით ჩაწერა'));
    await act(async () => { await jest.advanceTimersByTimeAsync(300); });
  };
  await listen();
  await fireEvent.press(screen.getByLabelText('გაუქმება'));
  expect(cancel).toHaveBeenCalled();
  await settle();
  await act(async () => said('ლუდი ხუთი ლარი'));
  expect(saved()).toEqual([]);

  await listen();
  await act(async () => said('ლუდი ხუთი ლარი'));
  expect(saved()).toEqual([['ლუდი', 500, 'cafe']]);
  await settle();
  expect(screen.queryByLabelText('ჩაწერის დასრულება')).toBeNull();
  expect(screen.getByLabelText(/^დეკემბრის ხარჯი 5/)).toBeTruthy();
});

test('ხმა ზოლში: ვერ გაიგო, თავიდან ცდა, ლოდინში გათიშვა', async () => {
  const cancel = jest.fn();
  let cb: Parameters<typeof startSpeech>[0];
  jest.mocked(startSpeech).mockImplementation(async (given) => { cb = given; return { stop: () => cb.onProcessing(), cancel, level: () => 0.5 }; });
  await screen.unmount();
  jest.mocked(SecureStore.getItem).mockReturnValue('key');
  await render(<DiaryScreen />);
  const wait = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

  await fireEvent.press(screen.getByLabelText('ხმით ჩაწერა'));
  await wait(2300);
  expect(screen.getByText('0:02')).toBeTruthy();
  await act(async () => cb.onFinal(''));
  expect(screen.getByText('ვერ გავიგე. კიდევ სცადე.')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('კიდევ სცადე'));
  await wait(300);
  expect(screen.getByText('0:00')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('ჩაწერის დასრულება'));
  expect(screen.getByText('ვწერ…')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('გაუქმება'));
  await wait(1000);
  expect(cancel).toHaveBeenCalled();
  await act(async () => cb.onFinal('ყავა 5'));
  expect(saved()).toEqual([]);
  expect(screen.queryByText('ვწერ…')).toBeNull();
  // ზოლი ისევ ჩვეულებრივია
  await fireEvent.press(screen.getByRole('tab', { name: 'სტატისტიკა' }));
  expect(screen.getByRole('tab', { name: 'სტატისტიკა', selected: true })).toBeTruthy();
});

test('შეტყობინება თავისით ქრება, მიკროფონი გასაღების გარეშე პარამეტრებს ხსნის', async () => {
  await type('ყავა 5');
  expect(screen.getByText(/^დაემატა: ყავა/)).toBeTruthy();
  await act(async () => { jest.advanceTimersByTime(10_001); });
  expect(screen.queryByText(/^დაემატა: ყავა/)).toBeNull();
  await fireEvent.press(screen.getByLabelText('ხმით ჩაწერა'));
  await settle();
  expect(screen.getByLabelText('Gemini-ს გასაღები')).toBeTruthy();
});

test('შემოსავალი ჯამს არ ცვლის, სიაში იფილტრება და ხარჯად გადაიქცევა', async () => {
  await type('ყავა 5');
  await openAdd();
  await fireEvent.changeText(screen.getByLabelText(NAME), 'ხელფასი');
  // ტიპი სიტყვიდან შეირჩა
  expect(screen.getByRole('radio', { name: 'შემოსავალი' }).props.accessibilityState.checked).toBe(true);
  await fireEvent.changeText(screen.getByLabelText(AMOUNT), '1200');
  await submit();
  expect(saved()).toContainEqual(['ხელფასი', 120000, 'income']);
  expect(screen.getByLabelText(/^დეკემბრის ხარჯი 5/)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText(/^დეკემბრის შემოსავალი 1/));
  expect(screen.queryByText('ყავა')).toBeNull();
  await fireEvent.press(screen.getByLabelText(/^დეკემბრის შემოსავალი 1/));
  expect(screen.getByText('ყავა')).toBeTruthy();

  await fireEvent.press(screen.getByText('ხელფასი'));
  await fireEvent.press(screen.getByRole('radio', { name: 'ხარჯი' }));
  await fireEvent.press(screen.getByText('შენახვა'));
  await settle();
  expect(saved()).toContainEqual(['ხელფასი', 120000, 'other']);
});

test('SMS-ები ერთი ღილაკით: გადახდაც და ჩარიცხვაც', async () => {
  jest.mocked(Clipboard.getStringAsync).mockResolvedValue('17.80GEL\n(*1111)\nNIKORA\nBalance: 518.20GEL\n\n20/12/26 09:42\nჩარიცხვა: GEL20.00\nმაისურაძე ლევანი\n24.12.2026');
  await openAdd();
  await fireEvent.press(screen.getByLabelText('SMS-ის ჩასმა'));
  await waitFor(() => expect(saved()).toHaveLength(2));
  expect(saved()).toEqual(expect.arrayContaining([['NIKORA', 1780, 'market'], ['მაისურაძე ლევანი', 2000, 'transferIn']]));
  await settle();
  expect(screen.queryByLabelText(NAME)).toBeNull();
});

test('Shortcuts-ის გადმოცემული SMS თავად იწერება და გახსნილ ფანჯარას არ ეხება', async () => {
  await openAdd();
  await fireEvent.changeText(screen.getByLabelText(NAME), 'ყავა');
  jest.mocked(takeArrived).mockImplementationOnce((save) => save([{ text: 'ჩარიცხვა: GEL1.00\nმაისურაძე ლევანი\n24.12.2026', at: Date.now() }], []));
  await settle();
  expect(saved()).toEqual([['მაისურაძე ლევანი', 100, 'transferIn']]);
  expect(screen.getByLabelText(NAME).props.value).toBe('ყავა');
});

const arriveAt = async (text: string, at: number) => {
  jest.mocked(takeArrived).mockImplementationOnce((save) => save([{ text, at }], [`${at}.txt`]));
  await settle();
};
const press = async (label: string | RegExp) => { await fireEvent.press(screen.getByRole('button', { name: label })); await settle(); };

test('მთავარი გვერდიდან SMS-ების ჩართვა იხსნება, პირველი SMS-ის მერე კი ჩანს, რომ იწერება', async () => {
  await fireEvent.press(screen.getByText('შენ გადაიხადე, მე ჩავწერ'));
  await settle();
  // Expo Go-ში მზა Shortcut ვერ აეწყობა: რჩება ხელით აწყობა
  await press('ჩართვა');
  expect(screen.getByText(/Allow Running When Locked/)).toBeTruthy();
  await press('მზადაა');
  expect(screen.getByText(/ველოდები პირველ SMS-ს/)).toBeTruthy();
  jest.setSystemTime(Date.now() + 60_000);
  await arriveAt('ჩარიცხვა: GEL1.00\nმაისურაძე ლევანი\n24.12.2026', Date.now());
  expect(screen.getByText('ხარჯები თავისით იწერება')).toBeTruthy();
  expect(screen.getByText(/^ბოლო SMS: დღეს/)).toBeTruthy();
});

describe('დაყენებულ აპში', () => {
  const app = { bundleId: 'com.example.app', teamId: 'ABCDE12345' };
  beforeEach(() => { jest.mocked(appIdentity).mockReturnValue(app); });
  afterEach(() => { jest.mocked(appIdentity).mockReturnValue(null); });

  test('ჩართვა ნაბიჯ-ნაბიჯ: Shortcut, ძველი SMS-ები და ნაპოვნი სახელი', async () => {
    jest.mocked(installShortcut).mockRejectedValueOnce(new Error('signer 503'));
    await fireEvent.press(screen.getByText('შენ გადაიხადე, მე ჩავწერ'));
    await settle();
    await press('ჩართვა');
    await press('Shortcut-ის დამატება');
    expect(screen.getByText(/ვერ მოვამზადე/)).toBeTruthy();
    await press('Shortcut-ის დამატება');
    expect(installShortcut).toHaveBeenLastCalledWith(app);
    await press('ჩავრთე');
    await press('უკან');
    await press('ჩავრთე');
    await press('ჩავრთე');
    expect(db.loadSmsSetup()).not.toBeNull();
    await press('Shortcut-ის დამატება');
    await press('SMS-ების წაკითხვა');
    jest.setSystemTime(Date.now() + 60_000);
    await arriveAt(`MONEYMOVES HISTORY GEL
@@SMS 2026-12-20T09:00:00+04:00
თანხის გადარიცხვა: 2,400.00 GEL მიმღები: ნინო ბერიძე 20-12-2026 08:48:06
@@SMS 2026-12-21T09:00:00+04:00
ჩარიცხვა: GEL 2400.00
ანგარიშზე: GE00LB07***00
21.12.2026
@@SMS 2026-12-22T09:00:00+04:00
Purchase: GEL 25.00
Card:***2222
CAR WASH
22.12.2026`, Date.now());
    expect(screen.getByText('დავამატე 3 ჩანაწერი')).toBeTruthy();
    await press('გაგრძელება');
    expect(screen.getByText('ნინო ბერიძე')).toBeTruthy();
    await press('კი, მე ვარ');
    expect(db.loadOwnNames()).toEqual({ ka: 'ნინო ბერიძე', latin: 'Nino Beridze' });
    expect(db.loadExpenses().map((e) => e.name)).toEqual(['CAR WASH']);
    expect(screen.getByText(/დღიურიდან ამოვიღე: 2 ჩანაწერი/, { includeHiddenElements: true })).toBeTruthy();
    await fireEvent.press(screen.getByText('გაუქმება', { includeHiddenElements: true }));
    expect(db.loadExpenses()).toHaveLength(3);
  });

  test('როცა SMS-ები შეწყდა, თავიდან ჩართვა სამი ნაბიჯია და მერე პირველ SMS-ს ველოდებით', async () => {
    db.saveLastSms(new Date(2026, 11, 22, 9).getTime());
    db.saveHistory({ at: Date.now(), newest: new Date(2026, 11, 23, 9).getTime() });
    await screen.unmount();
    await render(<DiaryScreen />);
    await fireEvent.press(screen.getByLabelText('პარამეტრები'));
    await press(/^ბანკის SMS/);
    expect(screen.getByText('SMS-ები აღარ მოდის')).toBeTruthy();
    await press('თავიდან ჩართვა');
    await press('უკვე დავამატე');
    await press('ჩავრთე');
    await press('ჩავრთე');
    expect(screen.getByText(/ველოდები პირველ SMS-ს/)).toBeTruthy();
  });
});

test('სახელში ნახსენები თანხა ცარიელ ველშიც ჩანს', async () => {
  await openAdd();
  expect(screen.getByLabelText(AMOUNT).props.placeholder).toBe('0');
  await fireEvent.changeText(screen.getByLabelText(NAME), 'ყავა 6.50');
  expect(screen.getByLabelText(AMOUNT).props.placeholder).toBe('6.50');
  await fireEvent.changeText(screen.getByLabelText(NAME), 'ყავა 6 და ტაქსი 8');
  expect(screen.getByLabelText(AMOUNT).props.placeholder).toBe('14');
  await fireEvent.changeText(screen.getByLabelText(NAME), 'ყავა 6 და ტაქსი 8 დოლარი');
  expect(screen.getByLabelText(AMOUNT).props.placeholder).toBe('0');
});

test('დოლარი უინტერნეტოდ იწერება და კავშირის აღდგენისას იმ დღის კურსით სწორდება', async () => {
  const stored = () => db.loadExpenses().map((e) => [e.name, e.amount, e.foreign]);
  await openAdd();
  await fireEvent.changeText(screen.getByLabelText(NAME), 'Netflix');
  await fireEvent.changeText(screen.getByLabelText(AMOUNT), '10');
  await fireEvent.press(screen.getByRole('radio', { name: 'დოლარი' }));
  expect(screen.getByLabelText('თანხა დოლარებში').props.value).toBe('10');
  expect(screen.getByText(/^≈ .*ბოლო ცნობილი კურსი/)).toBeTruthy();
  await submit();
  expect(stored()).toEqual([['Netflix', 2580, { currency: 'USD', amount: 1000, rate: 2.58, pending: true }]]);
  expect(screen.getByText('$10')).toBeTruthy();

  jest.mocked(fetch).mockImplementation(async () => ({
    ok: true, json: async () => [{ currencies: [{ code: 'USD', quantity: 1, rate: 2.7 }, { code: 'EUR', quantity: 1, rate: 3 }] }],
  }) as Response);
  await type('სასტუმრო 20 ევრო');
  expect(stored()).toEqual(expect.arrayContaining([
    ['Netflix', 2700, { currency: 'USD', amount: 1000, rate: 2.7 }],
    ['სასტუმრო', 6000, { currency: 'EUR', amount: 2000, rate: 3 }],
  ]));
  expect(screen.getByText(/^დაემატა: სასტუმრო €20 = 60/)).toBeTruthy();

  // გასწორება: ჯერ თანხა, მერე ლარზე გადართვა
  await fireEvent.press(screen.getByText('Netflix'));
  await fireEvent.changeText(screen.getByLabelText('თანხა დოლარებში'), '20');
  expect(screen.getByText(/^= 54/)).toBeTruthy();
  await fireEvent.press(screen.getByText('შენახვა'));
  await settle();
  expect(stored()).toContainEqual(['Netflix', 5400, { currency: 'USD', amount: 2000, rate: 2.7 }]);
  await fireEvent.press(screen.getByText('Netflix'));
  await fireEvent.press(screen.getByRole('radio', { name: 'ლარი' }));
  await fireEvent.press(screen.getByText('შენახვა'));
  await settle();
  expect(stored()).toContainEqual(['Netflix', 2000, undefined]);
});

test('რეგულარული: აპი პოულობს, კითხულობს, სიაში წერს და აჩერებს', async () => {
  const pays = ['2026-10-06', '2026-11-06', '2026-12-06'].map((date, i) => ({ id: `r${i}`, name: 'Magti', amount: 4500, category: 'telecom' as const, date, createdAt: i }));
  db.saveExpenses(pays);
  await screen.unmount();
  await render(<DiaryScreen />);
  await fireEvent.press(screen.getByText('1 გადახდა მეორდება'));
  expect(screen.getByText('ყოველი თვის 6-ში, 45\u00A0₾')).toBeTruthy();
  await fireEvent.press(screen.getByText('კი, რეგულარულია'));
  await settle();
  expect(db.loadDecisions()).toEqual([{ key: 'magti|', on: true, period: 'month' }]);
  await fireEvent.press(screen.getByText('სიის ნახვა'));
  await settle();
  expect(screen.getByText('უკვე გადახდილი')).toBeTruthy();
  await fireEvent.press(within(screen.getByLabelText('რეგულარული გადახდები')).getByText('Magti'));
  expect(screen.getByText('ჩამოიჭრება 6 იანვარს')).toBeTruthy();
  await fireEvent.press(screen.getByText('აღარ ვიხდი'));
  await settle();
  expect(db.loadDecisions()).toEqual([{ key: 'magti|', on: false, period: 'month' }]);
  expect(screen.queryByText('უკვე გადახდილი')).toBeNull();
});

test('ლოგო სიაში მხოლოდ გამოწერებს აქვს', async () => {
  const pays = ['2026-10-06', '2026-11-06', '2026-12-06'].map((date, i) => ({ id: `n${i}`, name: 'Netflix', amount: 3690, category: 'fun' as const, date, createdAt: i }));
  db.saveExpenses([...pays, { id: 'm', name: "McDonald's", amount: 2450, category: 'cafe', date: '2026-12-07', createdAt: 9 }]);
  db.saveDecision({ key: 'netflix|', on: false, period: 'month' });
  // მხოლოდ სურათის მისამართი: მთელ ხეში წრიული ბმულებია
  const logos = () => {
    const found: string[] = [];
    const walk = (node: unknown): void => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!node || typeof node !== 'object') return;
      const { props, children } = node as { props?: { source?: unknown }; children?: unknown };
      found.push(...(JSON.stringify(props?.source ?? '').match(/brands\/\w+/g) ?? []));
      walk(children);
    };
    walk(screen.toJSON());
    return found;
  };
  const reopen = async () => { await screen.unmount(); await render(<DiaryScreen />); await settle(); };
  await reopen();
  expect(screen.getByText('Netflix')).toBeTruthy();
  expect(logos()).toEqual([]);
  db.saveDecision({ key: 'netflix|', on: true, period: 'month' });
  await reopen();
  // ერთი ბარათზე, ერთი სიაში
  expect(logos()).toEqual(['brands/netflix', 'brands/netflix']);
});

test('რეგულარული ახალ თვეში პირველივე ჩანაწერამდე ჩანს', async () => {
  db.saveExpenses([{ id: 'n1', name: 'Magti', amount: 4500, category: 'telecom', date: '2026-11-28', createdAt: 1 }]);
  db.saveDecision({ key: 'magti|', on: true, period: 'month' });
  await screen.unmount();
  await render(<DiaryScreen />);
  expect(screen.getByText('ამ თვეში არაფერი გაქვს ჩაწერილი')).toBeTruthy();
  await fireEvent.press(screen.getByText('კიდევ ჩამოიჭრება 45\u00A0₾'));
  expect(screen.getByLabelText('რეგულარული გადახდები')).toBeTruthy();
});

test('პარამეტრებში ჩანს, რა მუშაობს', async () => {
  const state = (title: RegExp) => screen.getByRole('button', { name: title }).props.accessibilityValue.text;
  await fireEvent.press(screen.getByLabelText('პარამეტრები'));
  expect([state(/^ხმით ჩაწერა/), state(/^ბანკის SMS/)]).toEqual(['არ არის ჩართული', 'არ არის ჩართული']);
  await screen.unmount();
  jest.mocked(SecureStore.getItem).mockReturnValue('key');
  db.saveLastSms(new Date(2026, 11, 24, 9, 5).getTime());
  await render(<DiaryScreen />);
  await fireEvent.press(screen.getByLabelText('პარამეტრები'));
  expect([state(/^ხმით ჩაწერა/), state(/^ბანკის SMS/)]).toEqual(['ჩართულია', 'ჩართულია']);
  expect(screen.getByText('ბოლო: დღეს, 09:05')).toBeTruthy();
});

test('სახელის ლათინურს აპი თავად წერს, შესწორებული კი ადგილზე რჩება', async () => {
  db.saveLastSms(Date.now());
  await screen.unmount();
  await render(<DiaryScreen />);
  await fireEvent.press(screen.getByLabelText('პარამეტრები'));
  await press(/^ბანკის SMS/);
  await press(/^სახელი და გვარი/);
  await fireEvent.changeText(screen.getByLabelText('სახელი და გვარი ქართულად'), 'ჯანო ჭიჭუა ');
  expect(screen.getByText('Jano Chichua ')).toBeTruthy();
  await press('შენახვა');
  expect(db.loadOwnNames()).toEqual({ ka: 'ჯანო ჭიჭუა', latin: 'Jano Chichua' });
  await press(/^სახელი და გვარი/);
  await press('ლათინურის შესწორება');
  await fireEvent.changeText(screen.getByLabelText('სახელი და გვარი ლათინურად'), 'Jano Tchitchua');
  await press('შენახვა');
  expect(db.loadOwnNames()).toEqual({ ka: 'ჯანო ჭიჭუა', latin: 'Jano Tchitchua' });
  await press(/^სახელი და გვარი/);
  expect(screen.getByText('Jano Tchitchua')).toBeTruthy();
});

describe('გადარიცხვა შენს ანგარიშებს შორის', () => {
  const SENT = 'თანხის გადარიცხვა: 2,400.00 GEL მიმღები: Nino Beridze 24-12-2026 11:48:06';
  const GOT = 'ჩარიცხვა: GEL 2400.00\nანგარიშზე: GE00LB07***00\n24.12.2026';
  const OUT = 'გასავალი: GEL287.00\nGE00***1111GEL\n24.12.2026';
  const come = async (...texts: string[]) => {
    jest.mocked(takeArrived).mockImplementationOnce((save) => save(texts.map((text) => ({ text, at: Date.now() })), []));
    await settle();
  };
  beforeEach(() => db.saveOwnNames({ ka: '', latin: 'Nino Beridze' }));

  test('SMS-ები ერთად, ცალ-ცალკე ან უკუღმა რომ მოვიდეს, დღიურში არაფერი რჩება', async () => {
    await come(SENT, GOT);
    expect(saved()).toEqual([]);
    await come(SENT);
    await come(GOT);
    expect(saved()).toEqual([]);
    await come(GOT);
    expect(saved()).toEqual([['ჩარიცხვა', 240000, 'transferIn']]);
    await come(SENT);
    expect(saved()).toEqual([]);
    expect(screen.getByText(/2.400.₾ შენივე ფულია, შემოსავლიდან ამოვიღე/)).toBeTruthy();
    expect(screen.queryByText(/არ ჩაიწერა/)).toBeNull();
    await fireEvent.press(screen.getByText('გაუქმება'));
    expect(saved()).toEqual([['ჩარიცხვა', 240000, 'transferIn']]);
    // დაბრუნებულს შემდეგი SMS აღარ შლის
    await come('გადახდა: 5.30 GEL • KFC • ····1111 • 2026-12-24 14:59');
    expect(saved()).toHaveLength(2);
  });

  test('სხვისგან მიღებული და სხვა თანხა რჩება', async () => {
    await come(SENT, 'ჩარიცხვა: GEL2400.00\nმაისურაძე ლევანი\n24.12.2026', GOT.replace('2400', '2500'));
    expect(saved()).toHaveLength(2);
  });

  test('სახელი არცერთს უწერია: ხარჯი ქრება, გაუქმება კი ორივეს აბრუნებს', async () => {
    await come(OUT);
    expect(saved()).toEqual([['გადარიცხვა', 28700, 'transfer']]);
    await come(GOT.replace('2400', '287'));
    expect(saved()).toEqual([]);
    await fireEvent.press(screen.getByText('გაუქმება'));
    expect(saved()).toHaveLength(2);
  });
});

test('რეგულარული ხელით: ჩანაწერიდან ირთვება და ითიშება', async () => {
  await type('ქირა 800');
  const pick = async (name: string) => {
    await fireEvent.press(screen.getByText('ქირა'));
    await fireEvent.press(screen.getByRole('radio', { name }));
    await fireEvent.press(screen.getByText('შენახვა'));
    await settle();
  };
  const mine = () => db.loadDecisions().find((d) => d.key === 'ქირა|');
  await pick('თვე');
  expect(mine()).toEqual({ key: 'ქირა|', on: true, period: 'month' });
  expect(screen.getByText('დეკემბერში ყველაფერი გადახდილია')).toBeTruthy();
  await pick('არა');
  expect(mine()?.on).toBe(false);
  expect(screen.queryByText('დეკემბერში ყველაფერი გადახდილია')).toBeNull();
});

test('ხელფასის SMS-ის მერე ბარათი თავად ჩნდება, გატანილი ნაღდი აკლდება, გვერდი იხსნება', async () => {
  expect(screen.queryByLabelText(/^ხელფასიდან დარჩა/)).toBeNull();
  const sms = async (text: string) => {
    jest.mocked(Clipboard.getStringAsync).mockResolvedValueOnce(text);
    await openAdd();
    await fireEvent.press(screen.getByLabelText('SMS-ის ჩასმა'));
    await settle();
  };
  await sms('Salary deposit: GEL 3000.00\n24.12.2026');
  expect(screen.getByLabelText(/^ხელფასიდან დარჩა 3.000.₾\. ხელფასამდე გეყოფა, კიდევ 31.დღე/)).toBeTruthy();
  await sms('Withdrawal: GEL 200.00 Card: **** 2222 Balance: GEL 2800.00 24.12.2026');
  await fireEvent.press(screen.getByLabelText(/^ხელფასიდან დარჩა 2.800/));
  await settle();
  expect(screen.getByText('ხელფასი მოვიდა!')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('უკან'));
  await settle();
  expect(screen.queryByText('ხელფასი მოვიდა!')).toBeNull();
});

test('ბანკომატიდან გატანილი ხარჯია, ხმით ჩაწერილი მას აკლდება, დაბრუნებული და ამოღებული კი ხარჯი აღარ არის', async () => {
  const sms = async (text: string) => {
    jest.mocked(Clipboard.getStringAsync).mockResolvedValueOnce(text);
    await openAdd();
    await fireEvent.press(screen.getByLabelText('SMS-ის ჩასმა'));
    await settle();
  };
  const spent = (n: string) => expect(screen.getByLabelText(new RegExp(`^დეკემბრის ხარჯი ${n}`))).toBeTruthy();
  const out = 'Withdrawal: GEL 300.00 Card: **** 2222 Balance: GEL 2800.00 24.12.2026';
  await sms(out);
  expect(screen.getByText(/^დაემატა: ნაღდი 300/)).toBeTruthy();
  spent('300');
  await sms(out);
  expect(db.loadCash()).toHaveLength(1);
  spent('300');
  await type('ბაზარი 45');
  expect(screen.getByText('ნაღდს მოვაკელი, ხარჯი იგივეა')).toBeTruthy();
  spent('300');
  await sms('Cash deposit: GEL 100.00 Card: **** 2222 24.12.2026');
  expect(screen.getByText(/^100.₾ ანგარიშზე დააბრუნე, ხარჯს მოვაკელი/)).toBeTruthy();
  spent('200');

  await fireEvent.press(screen.getByText(/^45.₾ უკვე ჩაწერილია/));
  await settle();
  expect(screen.getByText('არ ვიცი, რაში დახარჯე')).toBeTruthy();
  expect(screen.getByText(/100.₾ დააბრუნე$/)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('ხარჯიდან ამოღება'));
  await settle();
  spent('45');
  await sms(out);
  spent('45');
  expect(db.loadCash().filter((c) => !c.back)).toEqual([]);
});

test('მანქანის ხარჯი ბარათად ჩანს, გვერდზე კი გაჩერებებად', async () => {
  await type('ყავა 5');
  expect(screen.queryByLabelText(/^მანქანა, დეკემბერი/)).toBeNull();
  db.saveExpenses([{ id: 'c1', name: 'TEGETA MOTORS', amount: 12000, category: 'car', date: '2026-12-13', createdAt: 1 }]);
  await screen.unmount();
  await render(<DiaryScreen />);
  await settle();
  await type('ბენზინი 60');
  await fireEvent.press(screen.getByLabelText(/^მანქანა, დეკემბერი, 180.₾\. ბოლოს: ბენზინი, 60/));
  await settle();
  const road = screen.getByLabelText('თვის გზა');
  expect(screen.getByLabelText(/^დეკემბერში დახარჯე 180/)).toBeTruthy();
  expect(road.props.accessibilityValue.text).toMatch(/^დღეს, ბენზინი, 60/);
  await fireEvent(road, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
  await settle();
  expect(screen.getByLabelText(/^13 დეკემბრამდე დახარჯე 120/)).toBeTruthy();
  expect(screen.getByLabelText('თვის გზა').props.accessibilityValue.text).toMatch(/^13 დეკემბერი, TEGETA MOTORS/);
  // ღია გვერდზე მოსულ SMS-თან მანქანა თავისით მიდის
  jest.mocked(takeArrived).mockImplementationOnce((save) => save([{ text: 'Purchase: GEL 25.00\nCard:***2222\nCAR WASH\n24.12.2026', at: Date.now() }], []));
  await settle();
  expect(screen.getByLabelText(/^დეკემბერში დახარჯე 205/)).toBeTruthy();
  expect(screen.getByLabelText('თვის გზა').props.accessibilityValue.text).toMatch(/^დღეს, CAR WASH, 25/);
  await fireEvent.press(screen.getByLabelText('უკან'));
  await settle();
  expect(screen.queryByLabelText('თვის გზა')).toBeNull();
});

test('ძველი SMS-ების ჩატვირთვა მხოლოდ დაკლებულს ამატებს და ავტომატურ ჩაწერად არ ითვლება', async () => {
  const fare = 'Purchase: GEL 25.00\nCard:***2222\nCAR WASH\n24.12.2026';
  const other = 'Purchase: GEL 40.00\nCard:***2222\nSPAR\n23.12.2026';
  const arrive = async (text: string, at = Date.now()) => {
    jest.mocked(takeArrived).mockImplementationOnce((save) => save([{ text, at }], [`${at}.txt`]));
    await act(async () => { await jest.advanceTimersByTimeAsync(3000); });
  };
  const old = `MONEYMOVES HISTORY GEL\n@@SMS 2026-12-24T09:00:00+04:00\n${fare}\n@@SMS 2026-12-23T09:00:00+04:00\n${other}`;
  await arrive(fare);
  const last = db.loadLastSms();
  await arrive(old);
  expect(db.loadExpenses().map((e) => e.amount).sort()).toEqual([2500, 4000]);
  expect(screen.getByText('უკვე ჩაწერილი იყო: 1')).toBeTruthy();
  expect(db.loadLastSms()).toBe(last);
  expect(db.loadHistory()?.newest).toBe(Date.parse('2026-12-24T09:00:00+04:00'));
  await arrive(old);
  expect(db.loadExpenses()).toHaveLength(2);
  expect(screen.getByText('ახალი არაფერია: 2 SMS უკვე ჩაწერილი იყო')).toBeTruthy();
});
