import { faceLabel, type Face } from './faces.ts';

/** მოკლე სახელი ვიწრო ბარათისთვის; სრული სია და ფანჯარა სრულ სახელს წერს */
const SHORT: Partial<Record<Face, string>> = { cafe: 'კაფე', telecom: 'ინტერნეტი', fun: 'გართობა' };
export const shortLabel = (face: Face) => SHORT[face] ?? faceLabel(face);
