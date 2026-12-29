import { useEffect, useRef, useState } from 'react';
import { buzzTap } from '../haptics';
import { silenceWatch } from '../silence';
import { speechAvailable, speechNeedsKey, startSpeech } from '../speech';
import type { SpeechSession } from '../speech.types';
import type { Expense } from '../types';

type Options = {
  apiKey: string | null;
  onNeedKey: () => void;
  /** ნათქვამი ტექსტად. აბრუნებს ჩაწერილს, ან null-ს, თუ თანხა ვერ ვიპოვეთ */
  onText: (text: string) => Expense[] | null;
  /** ხმის ამოცნობა არ არის: ხელით ჩაწერა სჯობს */
  onUnavailable: () => void;
};

const ERRORS: Record<string, string> = {
  'not-allowed': 'მიკროფონზე წვდომა გამორთულია. ჩართე ტელეფონის პარამეტრებიდან.',
  'bad-key': 'Gemini-ს გასაღები აღარ მუშაობს. შეამოწმე პარამეტრებში.',
  limit: 'Gemini-ს უფასო ლიმიტი ამოიწურა. მოგვიანებით სცადე, ან „+“-ით დაწერე.',
  network: 'ხმის ამოცნობას ინტერნეტი სჭირდება. მოგვიანებით სცადე, ან „+“-ით დაწერე.',
  failed: 'ხმა ტექსტად ვერ გადავიყვანე. კიდევ სცადე.',
};
/** რამდენ ხანში ერთხელ მოწმდება, ისევ ლაპარაკობს თუ არა */
const LISTEN_MS = 100;
const NOT_HEARD = 'ვერ გავიგე. კიდევ სცადე.';

export type VoicePhase =
  | { name: 'listening' }
  | { name: 'thinking' }
  | { name: 'done'; items: Expense[] }
  | { name: 'problem'; text: string };

/** ხმით ჩაწერა: phase === null ნიშნავს, რომ გამორთულია. */
export function useVoice({ apiKey, onNeedKey, onText, onUnavailable }: Options) {
  const [phase, setPhase] = useState<VoicePhase | null>(null);
  const session = useRef<SpeechSession | null>(null);
  /** დახურვის შემდეგ მოსული პასუხი აღარ გვჭირდება */
  const turn = useRef(0);

  const level = () => { try { return session.current?.level() ?? 0; } catch { return 0; } };
  const finish = () => {
    if (!session.current) return;
    buzzTap();
    session.current.stop();
  };

  // დამთავრების ღილაკს რომ არ დააჭირონ, პაუზაც საკმარისია
  const listening = phase?.name === 'listening';
  useEffect(() => {
    if (!listening) return;
    const watch = silenceWatch();
    const timer = setInterval(() => {
      if (!session.current || !watch(level(), LISTEN_MS)) return;
      clearInterval(timer);
      finish();
    }, LISTEN_MS);
    return () => clearInterval(timer);
  }, [listening]);

  const start = async () => {
    if (!speechAvailable()) return onUnavailable();
    if (speechNeedsKey && !apiKey) return onNeedKey();
    const mine = ++turn.current;
    const live = () => turn.current === mine;
    const fail = (code: string) => { if (live()) setPhase({ name: 'problem', text: ERRORS[code] ?? NOT_HEARD }); };
    buzzTap();
    setPhase({ name: 'listening' });
    try {
      const started = await startSpeech({
        onPartial: () => {},
        onProcessing: () => { if (live()) setPhase({ name: 'thinking' }); },
        onFinal: (said) => {
          session.current = null;
          if (!live()) return;
          if (!said.trim()) return setPhase({ name: 'problem', text: NOT_HEARD });
          const items = onText(said.trim());
          setPhase(items?.length ? { name: 'done', items } : null);
        },
        onError: (code) => { session.current = null; fail(code); },
      }, apiKey);
      if (live()) session.current = started;
      else started?.cancel();
    } catch {
      fail('failed');
    }
  };

  /** ჩანაწერი იშლება, Google-ს აღარაფერი ეგზავნება */
  const discard = () => {
    turn.current++;
    session.current?.cancel();
    session.current = null;
  };

  return {
    phase, start, discard, finish, level,
    close: () => { discard(); setPhase(null); },
  };
}

export type VoiceState = ReturnType<typeof useVoice>;
