import { categorize, SUFFIX } from './parser/categories.ts';
import type { Expense } from './types.ts';

// კომპანიის ამოცნობა ჩანაწერის სახელით: ბანკის SMS-ში ლათინურად წერია („WOLT GEORGIA“), ხმით ჩაწერილში ქართულად („ვოლტი“).

/** ლათინური — სახელის ნებისმიერ ადგილას; ქართული — სიტყვის ფუძეები, ბრუნვის გარეშე. პირველი დამთხვევა იგებს. */
const RULES = {
  mcdonalds: [/mc ?donald/, 'მაკდონალდს მაკდონალდ'],
  kfc: [/\bkfc\b/],
  burgerking: [/burger ?king/],
  wendys: [/\bwendy/, 'ვენდის'],
  dunkin: [/\bdunkin/, 'დუნკინ დანკინ'],
  subway: [/\bsubway\b/, 'საბვეი'],
  starbucks: [/starbucks/, 'სტარბაქს'],
  pizzahut: [/pizza ?hut/],
  glovo: [/\bglovo/, 'გლოვო'],
  wolt: [/\bwolt/, 'ვოლტ'],
  bolt: [/\bbolt(?:food|(?![a-z]|\.new))/, 'ბოლტ'],
  yandex: [/\byandex/, 'იანდექს'],
  uber: [/\buber\b/, 'უბერ'],
  nikora: [/\bnikora/, 'ნიკორა'],
  nabiji: [/\bori ?nabiji|(?:^|\W)2 ?nabiji/, 'ორინაბიჯ'],
  carrefour: [/carrefour/, 'კარფურ'],
  spar: [/\bspar\b/, 'სპარ'],
  agrohub: [/agro ?hub/, 'აგროჰაბ'],
  magniti: [/\bmagniti\b/, 'მაგნიტ'],
  europroduct: [/euro ?product/, 'ევროპროდუქტ'],
  goodwill: [/\bgood ?will\b/, 'გუდვილ'],
  wissol: [/wissol|\bvisol/, 'ვისოლ'],
  socar: [/\bsocar\b/, 'სოკარ'],
  gulf: [/\bgulf\b/, 'გალფ'],
  rompetrol: [/rompetrol/, 'რომპეტროლ'],
  lukoil: [/\bluk ?oil/, 'ლუკოილ'],
  magti: [/\bmagti|mag_fttp/, 'მაგთი მაგთიკომ'],
  silknet: [/silknet|geocell/, 'სილქნეტ'],
  cellfie: [/cellfie|\bbeeline/, 'სელფი'],
  telasi: [/\btelasi\b/, 'თელას'],
  psp: [/\bpsp\b/, 'პსპ'],
  gpc: [/\bgpc\b/, 'ჯიპისი'],
  aversi: [/\baversi/, 'ავერსი'],
  pharmadepot: [/pharma ?depot/, 'ფარმადეპო'],
  gorgia: [/\bgorgia\b/, 'გორგია'],
  jysk: [/\bjysk\b/, 'ჯისკ'],
  ikea: [/\bikea\b/, 'იკეა'],
  zoommer: [/\bzoommer/, 'ზუმერ'],
  elitelectronics: [/elite? ?electr/, 'ელიტელექტრონიქს'],
  alta: [/^alta\b/, 'ალტა'],
  megatechnica: [/mega ?te(?:ch|k)ni[ck]a/, 'მეგატექნიკა'],
  zara: [/\bzara\b/, 'ზარა'],
  handm: [/\bh ?& ?m\b/],
  lcw: [/\blc ?waikiki|\blcw\b/, 'ვაიკიკი'],
  nike: [/\bnike\b/, 'ნაიკ'],
  adidas: [/\badidas\b/, 'ადიდას'],
  puma: [/\bpuma\b/],
  youtube: [/youtube/, 'იუთუბ'],
  netflix: [/netflix/, 'ნეთფლიქს'],
  spotify: [/spotify/, 'სპოტიფაი'],
  apple: [/\bapple\b|\bitunes\b|\bicloud\b/],
  openai: [/openai|chatgpt/, 'ჩატჯიპიტი'],
  claude: [/\bclaude\b|anthropic/, 'კლოდ'],
  steam: [/\bsteam(?:games|powered)?\b/, 'სტიმ'],
  playstation: [/playstation/, 'ფლეისთეიშენ'],
  epicgames: [/epic ?games/],
  roblox: [/\broblox\b/, 'რობლოქს'],
  twitch: [/\btwitch\b/],
  discord: [/\bdiscord\b/],
  telegram: [/\btelegram\b/],
  github: [/\bgithub\b/],
  udemy: [/\budemy\b/],
  coursera: [/\bcoursera\b/],
  duolingo: [/\bduolingo\b/, 'დუოლინგო'],
  bookingdotcom: [/\bbooking\.com|^booking$/, 'ბუქინგ'],
  airbnb: [/\bairbnb\b/, 'აირბიენბი'],
  wizzair: [/\bwizz/, 'ვიზეირ'],
  ryanair: [/\bryanair\b/],
  pegasusairlines: [/\bpegasus\b/],
  turkishairlines: [/turkish ?air|\bthy\b/],
  lufthansa: [/\blufthansa\b/],
  emirates: [/\bemirates\b/],
  temu: [/\btemu\b/, 'თემუ'],
  aliexpress: [/ali ?express/, 'ალიექსპრეს'],
  amazon: [/\bamazon\b|\bamzn\b/, 'ამაზონ'],
  ebay: [/\bebay\b/, 'იბეი'],
  // ბოლოს: „GOOGLE*YOUTUBE“ იუთუბია
  google: [/\bgoogle\b/, 'გუგლ'],
} satisfies Record<string, [RegExp, string?]>;

export type Brand = keyof typeof RULES;

const LIST = (Object.entries(RULES) as [Brand, [RegExp, string?]][]).map(([brand, [latin, stems]]) => ({ brand, latin, stems: stems?.split(' ') ?? [] }));

/** ზარა → ზარაში, ვოლტ → ვოლტის. ხმოვანზე დაბოლოებული ფუძე ბოლო ხმოვანს ინარჩუნებს: „ზარი“ ზარა არ არის. */
const isForm = (word: string, stem: string) => word.startsWith(stem) && SUFFIX.test(word.slice(stem.length));

function find(name: string): Brand | null {
  const text = name.toLowerCase();
  const words = text.replace(/(?:ორი|2)\s+(?=ნაბიჯ)/g, 'ორი').replace(/2(?=ნაბიჯ)/g, 'ორი').split(/[^ა-ჰ]+/).filter(Boolean);
  return LIST.find(({ latin, stems }) => latin.test(text) || stems.some((s) => words.some((w) => isForm(w, s))))?.brand ?? null;
}

// სია ხშირად იხატება, სახელები კი მეორდება
const known = new Map<string, Brand | null>();
export function brandOf(name: string): Brand | null {
  let brand = known.get(name);
  if (brand === undefined) known.set(name, brand = find(name));
  return brand;
}

/** ნაცნობი მაღაზია, რომელიც გვარიცაა: „ნინო გორგია“ ადამიანია */
const ALSO_SURNAME = /^(?:გორგია|gorgia)$/i;
const SURNAME = /(?:ძე|შვილი|ია|უა|ავა|ანი|ური|ული|ელი)$|(?:dze|shvili|ia|ua|ava|ani|uri|uli|eli)$/i;

/** ადამიანთან გადარიცხვა: სახელის და გვარის პირველი ასოები. ვინც ადამიანს არ ჰგავს ან თავისი კატეგორია აქვს, null. */
function initialsOf({ name, category }: Pick<Expense, 'name' | 'category'>): string | null {
  if (category !== 'other' && category !== 'income') return null;
  const words = name.trim().split(/\s+/);
  if (words.length !== 2 || !words.every((w) => /^(?:[ა-ჰ]{2,}|[a-z]{2,})$/i.test(w)) || !words.some((w) => w.length > 4 && SURNAME.test(w)) 
    || words.some((w) => /^(?:georgia|tbilisi|batumi)$/i.test(w) || (!ALSO_SURNAME.test(w) && categorize(w)))) return null;
  return words.map((w) => w[0].replace(/[a-z]/, (c) => c.toUpperCase())).join('');
}

/** რით ჩანს ჩანაწერი კატეგორიის ხატულის ნაცვლად; null — ხატულა რჩება */
export function markOf(entry: Pick<Expense, 'name' | 'category'>): { brand: Brand } | { initials: string } | null {
  const brand = brandOf(entry.name);
  const initials = !brand || brand === 'gorgia' ? initialsOf(entry) : null;
  return initials ? { initials } : brand && { brand };
}
