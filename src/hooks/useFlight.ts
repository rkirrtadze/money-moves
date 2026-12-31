import { useEffect, useRef, useState, type RefObject } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { faceOf, type Face } from '../faces';
import { kindOf } from '../summary';
import type { Expense } from '../types';
import type { DiaryRef } from '../ui/Home';
import type { Point } from '../ui/where';

export const AIR = 620;
/** ამაზე მეტი ჩანაწერი ერთად: დანარჩენი მათთან ერთად ჩნდება */
const MANY = 3;
const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

export type Flying = { id: number; face: Face; start: Point; end: Point };

/**
 * ახალი ჩანაწერის ნახატი ღიმილის რკალში, თავის ფერთან მიფრინავს.
 * ბაზაში ჩანაწერი მაშინვე ინახება; აქ მხოლოდ მისი გამოჩენა ყოვნდება, რომ ჯამი და რკალი დაშვებისას შეიცვალოს.
 */
export function useFlight(diary: RefObject<DiaryRef | null>) {
  const still = useReducedMotion();
  const [waiting, setWaiting] = useState<Expense[]>([]);
  const [flying, setFlying] = useState<Flying | null>(null);
  const [landed, setLanded] = useState<{ face: Face; id: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const count = useRef(0);
  const held = useRef(new Set<string>());
  const queue = useRef(Promise.resolve());
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const fly = async (list: Expense[], from: (Point | null)[], settle: number) => {
    const diaryWait = diary.current?.prepare(kindOf(list[0])) ?? 0;
    // თვის შეცვლა, ფანჯრის დახურვა და სიის თავში დაბრუნება ერთდროულად ხდება
    await pause(Math.max(settle, diaryWait));
    for (const [i, e] of list.slice(0, MANY).entries()) {
      const end = await diary.current?.aim(e);
      if (!end || !alive.current) break;
      await pause(180);
      const id = ++count.current;
      setFlying({ id, face: faceOf(e), start: from[i] ?? from[0] ?? { x: end.x, y: end.y + 300 }, end });
      await pause(AIR);
      setLanded({ face: faceOf(e), id });
      setWaiting((w) => w.filter((x) => x.id !== e.id));
    }
    setWaiting((w) => w.filter((x) => !list.some((e) => e.id === x.id)));
    await pause(500);
    setFlying(null);
    setLanded(null);
  };

  return {
    /** შენახულია, მაგრამ ეკრანზე ჯერ არ ჩანს */
    waiting, flying, landed,
    /** შეტყობინება დაშვებას ელოდება */
    busy,
    /** ჩაწერისთანავე, სანამ ეკრანი განახლდება */
    hold: (list: Expense[]) => {
      if (still) return;
      for (const e of list) held.current.add(e.id);
      setWaiting((w) => [...w, ...list]);
      setBusy(true);
    },
    /** settle — რამდენი ხანი სჭირდება ეკრანს გაფრენამდე */
    run: (all: Expense[], from: (Point | null)[], settle = 0) => {
      if (still && all.length) diary.current?.prepare(kindOf(all[0]));
      const list = all.filter((e) => held.current.delete(e.id));
      if (!list.length) return;
      const mine = queue.current.then(() => fly(list, from, settle)).catch(() => setWaiting([]));
      queue.current = mine;
      mine.then(() => {
        if (queue.current !== mine) return;
        setBusy(false);
        setTimeout(() => diary.current?.home(), 1300);
      });
    },
  };
}
