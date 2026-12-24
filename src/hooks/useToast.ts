import { useCallback, useRef, useState } from 'react';
import type { ToastData } from '../ui/Toast';

export function useToast() {
  const [toast, setToast] = useState<ToastData | null>(null);
  const count = useRef(0);
  const hide = useCallback(() => setToast(null), []);
  /** ღილაკზე დაჭერა შეტყობინებას თავად ხურავს */
  const show = useCallback((lines: string[], actions?: ToastData['actions']) => {
    count.current += 1;
    setToast({ id: count.current, lines, actions: actions?.map((a) => ({ label: a.label, run: () => { setToast(null); a.run(); } })) });
  }, []);
  /** უკვე ნაჩვენები ხაზის შესწორება, მაგალითად როცა AI-მ კატეგორია იპოვა */
  const replaceLine = useCallback((from: string, to: string) =>
    setToast((t) => t && { ...t, lines: t.lines.map((l) => (l === from ? to : l)) }), []);
  return { toast, show, hide, replaceLine };
}

export type ToastControls = ReturnType<typeof useToast>;
