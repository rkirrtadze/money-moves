import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { toISO } from '../dates';

/** დღევანდელი თარიღი. ახლდება, როცა აპი ფონიდან ბრუნდება ან ღია ეკრანზე შუაღამე გადადის. */
export function useToday(): string {
  const [today, setToday] = useState(() => toISO(new Date()));
  useEffect(() => {
    const sub = AppState.addEventListener('change', () => setToday(toISO(new Date())));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const timer = setTimeout(() => setToday(toISO(new Date())), midnight.getTime() - now.getTime() + 1000);
    return () => clearTimeout(timer);
  }, [today]);
  return today;
}
