/** ამდენი სიჩუმე ლაპარაკის მერე ნიშნავს, რომ დაამთავრა */
export const PAUSE_MS = 2200;
/** ერთი ხმაური ლაპარაკი არ არის */
const SPOKEN_MS = 300;
/** ჩართვისას მიკროფონი ცოტა ხანს სრულ სიჩუმეს აბრუნებს, თუნდაც ოთახი ხმაურიანი იყოს */
const WARM_MS = 500;
/** ამაზე ხმამაღალი ფონად არ ითვლება: შეიძლება ლაპარაკი მაშინვე დაიწყეს */
const LOUDEST_ROOM = 0.5;

/**
 * ხმის სიმაღლით (0–1) ხვდება, როდის დამთავრდა ლაპარაკი. სანამ არაფერი უთქვამთ, ელოდება.
 * ოთახის ხმაური ყველგან სხვაა, ამიტომ ლაპარაკი ყველაზე ჩუმ მეხუთედთან შედარებით იზომება.
 */
export function silenceWatch() {
  const heard: number[] = [];
  let passed = 0;
  let spoken = 0;
  let quiet = 0;
  return (level: number, ms: number): boolean => {
    passed += ms;
    if (passed <= WARM_MS) return false;
    heard.push(level);
    const room = Math.min(LOUDEST_ROOM, [...heard].sort((a, b) => a - b)[Math.floor(heard.length / 5)]);
    if (level > Math.max(0.25, room + 0.18)) { spoken += ms; quiet = 0; } else quiet += ms;
    return spoken >= SPOKEN_MS && quiet >= PAUSE_MS;
  };
}
