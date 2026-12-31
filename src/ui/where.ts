import type { RefObject } from 'react';
import type { ViewRef } from './motion';

export type Point = { x: number; y: number };
export type Rect = Point & { width: number; height: number };

/** ელემენტის ჩარჩო სცენაზე, დაუყოვნებლივ. null, თუ არ იზომება. */
export function rectOf(node: ViewRef | null, left: number): Rect | null {
  const r = node?.getBoundingClientRect?.();
  return r?.width ? { x: r.x - left, y: r.y, width: r.width, height: r.height } : null;
}

/** ელემენტის ცენტრი სცენაზე. null, თუ ეკრანზე უკვე აღარ არის და ვერ გაიზომა. */
export function where(ref: RefObject<ViewRef | null> | ViewRef | null, left: number): Promise<Point | null> {
  const node = ref && 'current' in ref ? ref.current : ref;
  return new Promise((done) => {
    const timer = setTimeout(() => done(null), 100);
    node?.measureInWindow((x, y, w, h) => {
      clearTimeout(timer);
      done(w ? { x: x - left + w / 2, y: y + h / 2 } : null);
    });
  });
}
