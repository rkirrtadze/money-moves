export type CategoryId =
  | 'fuel' | 'market' | 'cafe' | 'transport' | 'utilities' | 'telecom' | 'health'
  | 'home' | 'car' | 'clothes' | 'beauty' | 'education' | 'travel' | 'fun' | 'gifts' | 'transfer' | 'cash' | 'other' | 'unknown' | 'income' | 'transferIn';

export const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'fuel', label: 'საწვავი' },
  { id: 'market', label: 'მარკეტი' },
  { id: 'cafe', label: 'კაფე და რესტორანი' },
  { id: 'transport', label: 'ტრანსპორტი' },
  { id: 'utilities', label: 'კომუნალური' },
  { id: 'telecom', label: 'ინტერნეტი და ტელეფონი' },
  { id: 'health', label: 'ჯანმრთელობა' },
  { id: 'home', label: 'სახლი' },
  { id: 'car', label: 'მანქანა' },
  { id: 'clothes', label: 'ტანსაცმელი' },
  { id: 'beauty', label: 'თავის მოვლა' },
  { id: 'education', label: 'სწავლა' },
  { id: 'travel', label: 'მოგზაურობა' },
  { id: 'fun', label: 'გართობა და გამოწერა' },
  { id: 'gifts', label: 'საჩუქრები' },
  { id: 'transfer', label: 'გადარიცხვა' },
  // ბანკომატიდან გატანილი, რომლის ხარჯიც ჯერ არ ჩაწერილა
  { id: 'cash', label: 'ნაღდი' },
  { id: 'other', label: 'სხვა' },
  // ბანკის SMS, რომელსაც არც მაღაზია უწერია და არც მიმღები
  { id: 'unknown', label: 'უცნობი' },
  // შემოსული თანხა: ხარჯის ჯამებსა და სტატისტიკაში არ შედის
  { id: 'income', label: 'შემოსავალი' },
  // შემოსული გადარიცხვა
  { id: 'transferIn', label: 'ჩარიცხვა' },
];

export const isIncomeCategory = (id: CategoryId) => id === 'income' || id === 'transferIn';

/** კატეგორიები, რომლებსაც ხარჯს ვურჩევთ */
export const SPENDING = CATEGORIES.filter((c) => c.id !== 'unknown' && c.id !== 'cash' && !isIncomeCategory(c.id));

export const categoryLabel = (id: CategoryId) =>
  CATEGORIES.find((c) => c.id === id)?.label ?? 'სხვა';

// სიტყვის ფუძე იწარმოება სახელობითიდან (ბოლო ხმოვნის გარეშე).
// ორწერტილის შემდეგ — დამატებითი ფუძეები, როცა ბრუნებისას ფუძე იკუმშება.
const WORDS: Record<Exclude<CategoryId, 'transfer' | 'transferIn' | 'cash' | 'other' | 'unknown'>, string> = {
  fuel: 'ბენზინი საწვავი:საწვავ დიზელი სოლარკა გაზგასამართი ბენზოგასამართი ვისოლი სოკარი ლუკოილი რომპეტროლი',
  market:
    'მარკეტი სუპერმარკეტი მაღაზია პროდუქტი საყიდლები:საყიდლ:საყიდელ ნიკორა კარფური სპარი მაგნიტი აგროჰაბი ორინაბიჯი ევროპროდუქტი გუდვილი ფრესკო ბაზარი:ბაზრ პური ყველი რძე კვერცხი ხორცი ქათამი:ქათმ თევზი ხილი ბოსტნეული კარტოფილი პომიდორი:პომიდვრ კიტრი ხახვი:ხახვ ვაშლი ბანანი შაქარი:შაქრ კარაქი:კარაქ მაწონი:მაწვნ არაჟანი ბრინჯი მაკარონი წყალი ნაბეღლავი ბორჯომი წვენი შოკოლადი ნაყინი სიგარეტი თამბაქო',
  cafe:
    'კაფე რესტორანი:რესტორნ ყავა ჩაი ლატე კაპუჩინო ამერიკანო სადილი ვახშამი:ვახშმ საუზმე ლანჩი ლანჩბოქსი საჭმელი:საჭმლ ხაჭაპური ხინკალი:ხინკლ მწვადი შაურმა ლობიანი პიცა ბურგერი სუში მაკდონალდსი:მაკდონალდ ვენდისი დუნკინი სტარბაქსი ბარი ლუდი ღვინო კოქტეილი გლოვო ვოლტი ნამცხვარი:ნამცხვრ ტორტი საცხობი ფუნთუშა',
  transport:
    'ტაქსი ბოლტი bolt იანდექსი yandex მაქსიმი მეტრო ავტობუსი მარშრუტკა პარკინგი პარკირება სადგომი მატარებელი:მატარებლ ტრანსპორტი მგზავრობა სკუტერი საბაგირო ტრამვაი',
  utilities:
    'კომუნალური დენი შუქი გაზი გათბობა დასუფთავება ნაგავი:ნაგვ თელასი თელმიკო ყაზტრანსგაზი',
  telecom:
    'ინტერნეტი ტელეფონი მობილური მაგთი:მაგთიკომ magti სილქნეტი:სილქ silknet სელფი cellfie ბალანსი ტარიფი სიმბარათი როუმინგი',
  health:
    'აფთიაქი წამალი:წამლ ექიმი კლინიკა საავადმყოფო სტომატოლოგი დანტისტი კბილი ანალიზი ვიტამინი ავერსი პსპ psp ჯიპისი gpc ფარმადეპო მასაჟი ფსიქოლოგი სათვალე ოპტიკა ჯანმრთელობა ექოსკოპია ვეტერინარი ვეტკლინიკა',
  home:
    'ქირა სახლი ბინა ავეჯი რემონტი იპოთეკა ჭურჭელი:ჭურჭლ სარეცხი ფხვნილი დომინო გორგია ჯისკი jysk იკეა ikea ნათურა სკამი მაგიდა საწოლი ლეიბი დამლაგებელი:დამლაგებლ ტექნიკა ელიტელექტრონიქსი ზუმერი ალტა',
  car: 'მანქანა ავტომობილი საბურავი ზეთი სამრეცხაო ხელოსანი:ხელოსნ დაზღვევა ტექდათვალიერება ჯარიმა ავტონაწილი ნაწილი აკუმულატორი ავტოსერვისი',
  clothes:
    'ტანსაცმელი:ტანსაცმლ ფეხსაცმელი:ფეხსაცმლ მაისური:მაისურ შარვალი:შარვლ ჯინსი კაბა ქურთუკი პალტო პერანგი:პერანგ სვიტერი ჩანთა ქუდი წინდა კეტები ბოტასი ზარა zara',
  beauty:
    'სალონი სილამაზე ბარბერი ბარბერშოპი სტილისტი პარიკმახერი თმა:თმ ვარცხნილობა მანიკური პედიკური ეპილაცია კოსმეტიკა კოსმეტოლოგი მაკიაჟი სოლარიუმი სპა შამპუნი სუნამო პარფიუმი კრემი',
  education:
    'სწავლა სკოლა უნივერსიტეტი კოლეჯი აკადემია ბაღი კურსი გაკვეთილი ლექცია რეპეტიტორი ტრენინგი სემესტრი სახელმძღვანელო რვეული',
  travel:
    'მოგზაურობა სასტუმრო ჰოსტელი კოტეჯი ავიაბილეთი ფრენა ტური ექსკურსია ვიზა ჩემოდანი ბუქინგი აირბიენბი booking airbnb',
  fun: 'კინო თეატრი კონცერტი თამაში გამოწერა ნეთფლიქსი netflix სპოტიფაი spotify იუთუბი youtube ჩატჯიპიტი chatgpt claude steam სტიმი playstation გართობა კლუბი წიგნი ფიტნესი სპორტი სპორტდარბაზი დარბაზი ვარჯიში აუზი ბოულინგი სტადიონი ბილეთი მუზეუმი icloud',
  gifts: 'საჩუქარი:საჩუქრ სუვენირი ყვავილი თაიგული ქორწილი',
  income: 'ხელფასი შემოსავალი:შემოსავლ სტიპენდია პენსია პრემია ჰონორარი დივიდენდი',
};

// ფრაზები, სადაც ცალკე სიტყვა მცდარ კატეგორიას მისცემდა.
const PHRASES: [RegExp, CategoryId][] = [
  [/შემოსავლის\s+გადასახად/, 'other'],
  [/(?:^|\s)(?:ჩამერიცხ|ჩამირიცხ|დამერიცხ|გადმომირიცხ|მივიღე)/, 'income'],
  [/(ძაღლის|კატის)\s+(საჭმ|საკვ)/, 'market'],
  [/წყლის\s+(გადასახად|ფულ|ქვითარ)/, 'utilities'],
  [/(დენის|გაზის|შუქის|ნაგვის)\s/, 'utilities'],
  [/მანქანის\s/, 'car'],
  [/ზეით(უნ|ის)/, 'market'],
  [/(სახლის|ბინის)\s+ქირა/, 'home'],
  [/იპოთეკ/, 'home'],
  [/(ავტობუსის|მატარებლის|მეტროს)\s+ბილეთ/, 'transport'],
  [/თვითმფრინავის\s+ბილეთ/, 'travel'],
  [/ტელეფონის\s+(ქეის|შალითა|დამტენ)/, 'other'],
];

/** ბრუნვა + მრავლობითი + თანდებული. */
export const SUFFIX =
  /^(?:ებ)?(?:ი|ის|ისა|ით|ითი|ს|სა|მა|მ|ად|დ|ა|ას|ე|ეს|ო|ოს|აი|აის|აით|უ)?(?:ზე|ში|თვის|თან|დან|მდე|კენ|გან)?(?:ც)?$/;
/** ფორმები, რომლებიც ჩანაწერის სახელში სახელობითით იცვლება („ბენზინზე“ → „ბენზინი“). */
const OBLIQUE = /(?:ზე|ში|თვის|თან|დან|მდე|კენ|გან|ით|ად|ს|მა|ის)$/;

type Entry = { stem: string; nominative: string; category: CategoryId };

const LEXICON: Entry[] = Object.entries(WORDS)
  .flatMap(([category, words]) =>
    words.split(' ').flatMap((w) => {
      const [nominative, ...extra] = w.split(':');
      const base = /[აეიო]$/.test(nominative) && nominative.length > 3 ? nominative.slice(0, -1) : nominative;
      return [...new Set([base, ...extra])].map((stem) => ({
        stem, nominative, category: category as CategoryId,
      }));
    }),
  )
  .sort((a, b) => b.stem.length - a.stem.length);

export function lookup(word: string): Entry | null {
  const w = word.toLowerCase();
  return LEXICON.find((e) => w.startsWith(e.stem) && SUFFIX.test(w.slice(e.stem.length))) ?? null;
}

export function nominative(word: string): string {
  const hit = lookup(word);
  if (hit) {
    // მრავლობითს და უკვე სახელობით ფორმას არ ვცვლით.
    if (word.toLowerCase() === hit.nominative || !OBLIQUE.test(word) || /ებ(ი|ს|ის|ზე|ში|ით)/.test(word)) return word;
    return hit.nominative;
  }
  // უცნობი სიტყვა: მხოლოდ აშკარა თანდებული მოვაშოროთ.
  const m = /^(.{3,})(ზე|ში)$/.exec(word);
  if (!m) return word;
  return /[აეიოუ]$/.test(m[1]) ? m[1] : m[1] + 'ი';
}

export const nameKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ');

/** null ნიშნავს, რომ სიტყვა უცნობია. `learned` — მომხმარებლის ნასწავლი შესწორებები. */
export function categorize(name: string, learned: Record<string, CategoryId> = {}): CategoryId | null {
  const key = nameKey(name);
  if (learned[key]) return learned[key];
  for (const [re, id] of PHRASES) if (re.test(key)) return id;
  const words = key.split(' ');
  const hits = words.map(lookup);
  // ქართულში მთავარი სიტყვა ბოლოშია
  for (let i = hits.length - 1; i >= 0; i--) if (hits[i]) return hits[i]!.category;
  for (const w of [...words].reverse()) if (learned[w]) return learned[w];
  // ბოლოს, რომ „ქირის გადარიცხვა“ ქირად დარჩეს
  if (words.some((w) => /^ჩარიცხვ/.test(w))) return 'transferIn';
  return words.some((w) => /^გადარიცხვ/.test(w)) ? 'transfer' : null;
}

/** მიღებული გადარიცხვა, თუ სახელი ხელფასს ან სხვა შემოსავალს არ ახსენებს */
export const incomingCategory = (name: string): CategoryId => (categorize(name) === 'income' ? 'income' : 'transferIn');
