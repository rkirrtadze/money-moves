import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { toISO } from '../dates';

/** დღევანდელი თარიღი. ახლდება, როცა აპი ფონიდან ბრუნდება: შეიძლება შუაღამე უკვე გადასულია. */
export function useToday(): string {
  const [today, setToday] = useState(() => toISO(new Date()));
  useEffect(() => {
    const sub = AppState.addEventListener('change', () => setToday(toISO(new Date())));
    return () => sub.remove();
  }, []);
  return today;
}
