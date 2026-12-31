import { AudioModule, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { GeminiError, transcribe } from './gemini';
import type { SpeechCallbacks, SpeechSession } from './speech.types';

// iPhone-ის საკუთარ ამოცნობას ქართული არ აქვს: ვწერთ ხმას და ტექსტად Gemini გადაჰყავს.
export const speechNeedsKey = true;
export const speechAvailable = (): boolean => true;

const MAX_MS = 30_000;
const MIN_MS = 500;
const preset = RecordingPresets.HIGH_QUALITY;
const OPTIONS = {
  extension: '.m4a',
  sampleRate: 44100,
  numberOfChannels: 1,
  bitRate: 64000,
  isMeteringEnabled: true,
  ...(Platform.OS === 'ios' ? preset.ios : preset.android),
};

export async function startSpeech(cb: SpeechCallbacks, key: string | null): Promise<SpeechSession | null> {
  if (!key) return null;
  const permission = await requestRecordingPermissionsAsync();
  if (!permission.granted) {
    cb.onError('not-allowed');
    return null;
  }
  await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
  // eslint-disable-next-line import/namespace -- კლასი მშობლიურ მოდულშია და სტატიკურად არ ჩანს
  const recorder = new AudioModule.AudioRecorder(OPTIONS);
  try {
    await recorder.prepareToRecordAsync();
    recorder.record();
  } catch (e) {
    recorder.release();
    await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    throw e;
  }
  const startedAt = Date.now();
  let stopped = false;

  const finish = async (send: boolean) => {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    let file: File | null = null;
    try {
      if (send) cb.onProcessing();
      try {
        await recorder.stop();
        if (recorder.uri) file = new File(recorder.uri);
      } finally {
        // მიკროფონი ტექსტს არ ელოდება: ამასობაში ახალი ჩაწერა შეიძლება დაიწყოს
        recorder.release();
        setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      }
      if (!send) return;
      if (!file || Date.now() - startedAt < MIN_MS) return cb.onFinal('');
      cb.onFinal(await transcribe(key, await file.base64(), 'audio/m4a'));
    } catch (e) {
      if (send) cb.onError(e instanceof GeminiError ? e.code : 'failed');
    } finally {
      try { file?.delete(); } catch { /* დროებითი ფაილია, სისტემა მაინც წაშლის */ }
    }
  };
  const stop = () => { finish(true); };
  const timer = setTimeout(stop, MAX_MS);
  return {
    stop,
    cancel: () => { finish(false); },
    // მიკროფონი დეციბელებს აბრუნებს: ჩუმი ოთახი დაახლოებით −50, ახლოს ლაპარაკი −10
    level: () => (stopped ? 0 : Math.max(0, Math.min(1, ((recorder.getStatus().metering ?? -50) + 50) / 40))),
  };
}
