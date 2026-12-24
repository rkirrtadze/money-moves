import { useEffect, useRef } from 'react';
import { Linking, Platform } from 'react-native';
import { looksLikeBankSms, smsFromUrl } from '../parser/sms';

/** iPhone-ის Shortcuts ხსნის ბმულს analyzefinance://sms?text=… */
export function useSmsLink(onSms: (text: string) => void) {
  const receive = useRef(onSms);
  useEffect(() => { receive.current = onSms; });
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const open = (url: string | null | undefined) => {
      const text = url && smsFromUrl(url);
      if (text && looksLikeBankSms(text)) receive.current(text);
    };
    Linking.getInitialURL().then(open, () => {});
    const sub = Linking.addEventListener('url', (e) => open(e.url));
    return () => sub.remove();
  }, []);
}
