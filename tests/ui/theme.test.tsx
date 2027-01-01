import { act, render, screen } from '@testing-library/react-native';
import { Appearance, AppState, StyleSheet, type ColorSchemeName } from 'react-native';
import App from '../../App';
import { C, CARD, paint, themed } from '../../src/ui/theme';

jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));

const tell: (() => void)[] = [];
let scheme: ColorSchemeName = 'dark';
/** ტელეფონი თემას ცვლის, აპი ღიაა ან დაკეცილი */
const turn = (to: ColorSchemeName, state = 'active') => act(async () => {
  scheme = to;
  AppState.currentState = state as typeof AppState.currentState;
  tell.forEach((f) => f());
});

beforeEach(() => {
  paint(false);
  jest.spyOn(Appearance, 'getColorScheme').mockImplementation(() => scheme);
  jest.spyOn(Appearance, 'addChangeListener').mockImplementation((f) => { tell.push(() => f({ colorScheme: scheme })); return { remove: () => {} } as ReturnType<typeof Appearance.addChangeListener>; });
});
afterEach(() => { tell.length = 0; jest.restoreAllMocks(); paint(false); });

test('სტილი და ბარათი თემას მიჰყვება', () => {
  const styles = themed(() => ({ box: { backgroundColor: C.bg }, card: { ...CARD } }));
  expect([styles.box.backgroundColor, styles.card.borderWidth]).toEqual(['#0C0C0C', 0]);
  paint(true);
  expect([styles.box.backgroundColor, styles.card.backgroundColor, styles.card.borderWidth]).toEqual(['#FFFFFF', '#FFFFFF', 2.5]);
  paint(false);
  expect([styles.box.backgroundColor, styles.card.backgroundColor, styles.card.borderWidth]).toEqual(['#0C0C0C', '#1F1F1F', 0]);
});

test('ღია აპი ტელეფონის თემას მაშინვე იღებს, დაკეცილი კი გახსნამდე ელოდება', async () => {
  await render(<App />);
  const ink = () => StyleSheet.flatten(screen.getByText('ამ თვეში არაფერი გაქვს ჩაწერილი').props.style).color;
  const dark = ink();
  await turn('light');
  expect(C.light).toBe(true);
  expect(ink()).not.toBe(dark);
  await turn('dark', 'background');
  expect(C.light).toBe(true);
  await turn('dark');
  expect(ink()).toBe(dark);
});
