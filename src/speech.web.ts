import { GeminiError, transcribe } from './gemini';
import type { SpeechCallbacks, SpeechSession } from './speech.types';

// ბრაუზერის საკუთარი ამოცნობა ქართულ რიცხვებს ხშირად ურევს, ამიტომ აქაც, როგორც ტელეფონზე, Gemini მუშაობს.
export const speechNeedsKey = true;
export const speechAvailable = (): boolean => !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

const MAX_MS = 30_000;
const MIN_MS = 500;
const RATE = 16_000;

/** ბრაუზერის ფორმატი (webm ან mp4) → 16 kHz მონო WAV, რომელსაც Gemini ყოველთვის კითხულობს. */
async function toWavBase64(blob: Blob): Promise<string> {
  const ctx = new OfflineAudioContext(1, 1, RATE);
  const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
  const mix = new Float32Array(audio.length);
  for (let c = 0; c < audio.numberOfChannels; c++) {
    audio.getChannelData(c).forEach((v, i) => { mix[i] += v / audio.numberOfChannels; });
  }
  const view = new DataView(new ArrayBuffer(44 + mix.length * 2));
  const tag = (at: number, s: string) => [...s].forEach((ch, i) => view.setUint8(at + i, ch.charCodeAt(0)));
  tag(0, 'RIFF'); view.setUint32(4, 36 + mix.length * 2, true); tag(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  tag(36, 'data'); view.setUint32(40, mix.length * 2, true);
  mix.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 0x7fff, true));
  const bytes = new Uint8Array(view.buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export async function startSpeech(cb: SpeechCallbacks, key: string | null): Promise<SpeechSession | null> {
  if (!key) return null;
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true },
    });
  } catch {
    cb.onError('not-allowed');
    return null;
  }
  const recorder = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  const startedAt = Date.now();
  let length = 0;
  let cancelled = false;
  const audio = new AudioContext();
  const analyser = audio.createAnalyser();
  audio.createMediaStreamSource(stream).connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  recorder.ondataavailable = (e) => chunks.push(e.data);
  recorder.onstop = async () => {
    clearTimeout(timer);
    stream.getTracks().forEach((t) => t.stop());
    audio.close();
    if (cancelled) return;
    if (length < MIN_MS) return cb.onFinal('');
    try {
      cb.onFinal(await transcribe(key, await toWavBase64(new Blob(chunks, { type: recorder.mimeType })), 'audio/wav'));
    } catch (e) {
      cb.onError(e instanceof GeminiError ? e.code : 'failed');
    }
  };
  const stop = () => {
    if (recorder.state === 'inactive') return;
    length = Date.now() - startedAt;
    if (!cancelled) cb.onProcessing();
    recorder.stop();
  };
  const timer = setTimeout(stop, MAX_MS);
  recorder.start();
  return {
    stop,
    cancel: () => { cancelled = true; stop(); },
    level: () => {
      analyser.getFloatTimeDomainData(samples);
      return Math.min(1, Math.sqrt(samples.reduce((s, v) => s + v * v, 0) / samples.length) * 7);
    },
  };
}
