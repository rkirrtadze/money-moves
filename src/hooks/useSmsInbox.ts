import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import * as db from '../db';
import { takeArrived, type Arrived } from '../inbox';

const EVERY = 3000;

/** Shortcuts-ის გადმოცემული SMS-ები: გახსნისას, აპში დაბრუნებისას და სანამ აპი ღიაა. */
export function useSmsInbox(onArrived: (list: Arrived[], files?: string[]) => void) {
  const receive = useRef(onArrived);
  useEffect(() => { receive.current = onArrived; });
  useEffect(() => {
    const check = () => {
      if (AppState.currentState === 'background') return;
      try {
        takeArrived((list, files) => receive.current(list, files), db.loadSmsFiles());
      } catch (e) {
        console.warn('sms-inbox', e);
      }
    };
    check();
    const timer = setInterval(check, EVERY);
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') check(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, []);
}
