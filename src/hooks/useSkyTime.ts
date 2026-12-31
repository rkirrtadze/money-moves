import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { skyTime } from '../skyTime';

const now = () => skyTime(new Date().getHours());

/** ახლა დილაა, დღე, საღამო თუ ღამე. მოწმდება აპში დაბრუნებისას და ყოველ წუთს. */
export function useSkyTime() {
  const [time, setTime] = useState(now);
  useEffect(() => {
    const update = () => setTime(now());
    const sub = AppState.addEventListener('change', update);
    const timer = setInterval(update, 60000);
    return () => { sub.remove(); clearInterval(timer); };
  }, []);
  return time;
}
