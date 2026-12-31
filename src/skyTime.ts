import type { SkyTime } from './ui/theme';

/** დღის დრო საათით: ცის ფერი მას მიჰყვება. */
export const skyTime = (hour: number): SkyTime => (hour < 6 || hour >= 22 ? 'night' : hour < 11 ? 'dawn' : hour < 18 ? 'day' : 'evening');
