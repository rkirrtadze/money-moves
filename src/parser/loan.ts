// სესხი ბანკის SMS-ში: შეხსენება, რომ თანხა მალე ჩამოიჭრება, და თვითონ ჩამოჭრა. პირველი ხარჯი ჯერ არ არის.

const LOAN = /სესხ|იპოთეკ|განვადებ|(?<!\p{L})(?:ses(?:x|kh)|ipotek|ganvadeb)|\bloan\b|\bmortgage\b/iu;
/** რეკლამა: „დამტკიცებული გაქვს სესხი“ */
const OFFER = /დამტკიც|შემოთავაზ|ისარგებლ|აიღე|მიიღე|damtkic|isargebl|shemotavaz|approved|\boffer/iu;
const DUE = new RegExp([
  String.raw`შეგახსენებ|შეხსენებ|shega(?:x|kh)seneb|she(?:x|kh)seneb|remind|\bdue\b`,
  String.raw`(?:დაფარვის|გადახდის|შენატანის|dafarvis|gada(?:x|kh)dis|shenatanis)\s+(?:თარიღ|ვადა|დღე|tarig|vada|dge)`,
  String.raw`უნდა\s+(?:გადაიხად|დაფარ)|unda\s+(?:gadai(?:x|kh)ad|dafar)|დასაფარ|გადასახდელ|dasafar|gadasa(?:x|kh)del`,
].join('|'), 'iu');
/** შეხსენება შეიძლება სხვა რამეზეც იყოს: აქ ფული უნდა იხდებოდეს */
const PAY = /დაფარ|გადახდ|გადაიხად|გადასახდ|შენატან|dafar|gada(?:x|kh)d|gadai(?:x|kh)ad|gadasa(?:x|kh)d|shenatan|pay|\bdue\b|instal/iu;
const DONE = /დაიფარა|დაფარულია|ჩამოიჭრა|ჩამოგეჭრა|ჩამოჭრილ|გადახდილია|daipara|daifara|chamoi(?:ch|j)ra|chamoge(?:ch|j)ra|has been (?:paid|charged|debited)/iu;
const CHARGE = new RegExp(
  String.raw`${DONE.source}|ჩამოჭრა|(?:სესხის|განვადების|იპოთეკის|ses(?:x|kh)is|ganvadebis|ipotekis)\s+(?:დაფარვა|გადახდა|შენატანი|dafarva|daparva|gada(?:x|kh)da|shenatani)|(?:loan|mortgage) (?:re)?payment`,
  'iu',
);

export const aboutLoan = (text: string): boolean => LOAN.test(text);
export const isLoanReminder = (text: string): boolean => LOAN.test(text) && DUE.test(text) && PAY.test(text) && !DONE.test(text) && !OFFER.test(text);
export const isLoanCharge = (text: string): boolean => LOAN.test(text) && CHARGE.test(text) && !OFFER.test(text) && !isLoanReminder(text);

const KINDS: [RegExp, string][] = [
  [/იპოთეკ|ipotek|mortgage/i, 'იპოთეკური სესხი'],
  [/სამომხმარებლ|samom(?:x|kh)mareb|consumer/i, 'სამომხმარებლო სესხი'],
  [/ავტო\s?სესხ|avto\s?ses|(?:auto|car) loan/i, 'ავტოსესხი'],
  [/განვადებ|ganvadeb|instal/i, 'განვადება'],
];
/** „სესხის ტიპი: იპოთეკური სესხი“ როგორც ბანკი ამბობს, სხვაგან კი სიტყვებით */
export function loanName(text: string): string {
  const typed = /სესხის\s+(?:ტიპი|სახეობა)\s*:?\s*([ა-ჰ][ა-ჰ\s-]{2,40}?)(?=\s+(?:თანხა|ვალუტა|თარიღი|ხელშეკრულ|ნომერი)|\s*[^ა-ჰ\s-]|\s*$)/u.exec(text)?.[1];
  return typed ?? KINDS.find(([re]) => re.test(text))?.[1] ?? 'სესხი';
}
