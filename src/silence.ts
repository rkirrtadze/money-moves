/** ამდენი სიჩუმე ლაპარაკის მერე ნიშნავს, რომ დაამთავრა */
export const PAUSE_MS = 2200;
/** ერთი ხმაური ლაპარაკი არ არის */
const SPOKEN_MS = 300;

/**
 * ხმის სიმაღლით (0–1) ხვდება, როდის დამთავრდა ლაპარაკი. სანამ არაფერი უთქვამთ, ელოდება.
 * ოთახის ხმაური ყველგან სხვაა, ამიტომ ლაპარაკი ყველაზე ჩუმ წამთან შედარებით იზომება.
 */
export function silenceWatch() {
  let floor = 1;
  let spoken = 0;
  let quiet = 0;
  return (level: number, ms: number): boolean => {
    floor = Math.min(floor, level);
    if (level > Math.max(0.25, floor + 0.18)) { spoken += ms; quiet = 0; } else quiet += ms;
    return spoken >= SPOKEN_MS && quiet >= PAUSE_MS;
  };
}
