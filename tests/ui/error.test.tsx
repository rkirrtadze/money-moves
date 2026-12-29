import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import * as db from '../../src/db';
import { ErrorScreen } from '../../src/ui/ErrorScreen';

const Diary = () => <Text>ჩანაწერი: {db.loadExpenses().length}</Text>;

test('ბაზა თუ ვერ გაიხსნა, მიზეზი ჩანს და თავიდან ცდა მუშაობს', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const opening = jest.spyOn(jest.requireMock('expo-sqlite'), 'openDatabaseSync').mockImplementation(() => { throw new Error('disk I/O error'); });
  await render(<ErrorScreen><Diary /></ErrorScreen>);
  screen.getByText('აპში შეცდომა მოხდა');
  screen.getByText('disk I/O error');
  opening.mockRestore();
  await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'თავიდან ცდა' })); });
  screen.getByText('ჩანაწერი: 0');
});

test('გაერთიანებული ჩანაწერის დრო ბაზაშიც იცვლება', () => {
  const e = { id: 'sms-1', name: 'WISSOL', amount: 6000, category: 'fuel' as const, date: '2026-12-29', createdAt: 5 };
  db.saveExpenses([e]);
  db.saveExpenses([{ ...e, createdAt: 2 }]);
  expect(db.loadExpenses()).toEqual([{ ...e, createdAt: 2 }]);
});
