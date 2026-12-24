import type { RefObject } from 'react';
import type { ViewRef } from './motion';

export type Point = { x: number; y: number };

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
