export type SpeechCallbacks = {
  onPartial: (text: string) => void;
  /** ჩაწერა დასრულდა, ტექსტს ველოდებით */
  onProcessing: () => void;
  /** ცარიელი ტექსტი ნიშნავს, რომ ვერაფერი გაიგო */
  onFinal: (text: string) => void;
  onError: (code: string) => void;
};
export type SpeechSession = {
  stop: () => void;
  /** ჩანაწერი იშლება და არსად იგზავნება */
  cancel: () => void;
  /** ხმის სიმაღლე ახლა, 0-დან 1-მდე */
  level: () => number;
};
