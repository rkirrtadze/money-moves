import { act, renderHook } from '@testing-library/react-native';
import { useVoice } from '../../src/hooks/useVoice';
import { startSpeech } from '../../src/speech';
import type { SpeechCallbacks, SpeechSession } from '../../src/speech.types';

const turns: { cb: SpeechCallbacks; session: SpeechSession }[] = [];
beforeEach(() => {
  turns.length = 0;
  jest.mocked(startSpeech).mockImplementation(async (cb) => {
    const session = { stop: jest.fn(), cancel: jest.fn(), level: () => 0 };
    turns.push({ cb, session });
    return session;
  });
});
const open = async () => {
  const onText = jest.fn(() => null);
  const { result } = await renderHook(() => useVoice({ apiKey: 'k', onNeedKey() {}, onText, onUnavailable() {} }));
  await act(async () => { await result.current.start(); });
  return { result, onText };
};

test.each(['onFinal', 'onError'] as const)('დახურული ჩანაწერის პასუხი (%s) ახალს არ ეხება', async (late) => {
  const { result, onText } = await open();
  await act(async () => { turns[0].cb.onProcessing(); });
  await act(async () => { result.current.close(); });
  await act(async () => { await result.current.start(); });
  await act(async () => { turns[0].cb[late]('network'); });
  expect(onText).not.toHaveBeenCalled();
  expect(result.current.phase).toEqual({ name: 'listening' });
  await act(async () => { result.current.finish(); });
  expect(turns[1].session.stop).toHaveBeenCalledTimes(1);
  await act(async () => { result.current.close(); });
  expect(turns[1].session.cancel).toHaveBeenCalledTimes(1);
});

test('ჩაწერა ვერ დაიწყო', async () => {
  jest.mocked(startSpeech).mockRejectedValue(new Error('mic'));
  const { result } = await open();
  expect(result.current.phase).toEqual({ name: 'problem', text: 'ხმა ტექსტად ვერ გადავიყვანე. კიდევ სცადე.' });
});
