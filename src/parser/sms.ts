import { addDays } from '../dates.ts';
import { CURRENCIES, isCurrency, type Currency } from '../currencies.ts';
import { categorize, incomingCategory, isIncomeCategory, nameKey, type CategoryId } from './categories.ts';
import { INCOME_NAME, TRANSFER_NAME, type OwnMove } from '../own.ts';
import { aboutLoan, isLoanCharge, isLoanReminder, loanName } from './loan.ts';

// ბანკის SMS → ხარჯი ან შემოსავალი. ყველაფერი ტელეფონზე მუშავდება. ფორმატები: საქართველოს ბანკი, TBC, კრედო, ლიბერთი, ბაზისი, ჰეშ ბანკი.

export type SkipReason = 'refund' | 'cash' | 'own' | 'failed' | 'code' | 'currency' | 'unknown';
export type SmsExpense = {
  id: string;
  name: string;
  /** მთელი თეთრები, ან ცენტები, თუ currency წერია */
  amount: number;
  currency?: Currency;
  category: CategoryId | null;
  date: string;
  /** გადარიცხვა: სახელი არ ჩანს, AI-ს აზრი არ აქვს */
  transfer: boolean;
};
/** ობიექტის დაბრუნებული თანხა: თავის ყიდვას აკლდება */
export type Refund = Pick<SmsExpense, 'id' | 'name' | 'amount' | 'currency' | 'date'>;
/** ბანკომატში გატანილი: ხარჯი ჯერ არ არის, მაგრამ ხელფასს აკლდება */
/** back — პირიქით, ნაღდი ანგარიშზე შეიტანეს */
export type Withdrawal = Pick<SmsExpense, 'id' | 'amount' | 'currency' | 'date'> & { back?: true };
/** ბანკის შეხსენება სესხზე: date დაფარვის დღეა. ხარჯი ჯერ არ არის. */
export type LoanNotice = Pick<SmsExpense, 'id' | 'name' | 'amount' | 'currency' | 'date'>;
export type SmsResult = { items: SmsExpense[]; loans: LoanNotice[]; skipped: { reason: SkipReason; text: string; refund?: Refund; cash?: Withdrawal; own?: OwnMove }[] };

export { INCOME_NAME, TRANSFER_NAME };
const CARD_NAME = 'ბარათით გადახდა';
/** ზოგადი სახელი: ერთის კატეგორია მეორეზე არაფერს ამბობს, ამიტომ არ ვიმახსოვრებთ. */
export const isNameless = (name: string) => [TRANSFER_NAME, INCOME_NAME, CARD_NAME].includes(name);

const NUM = String.raw`\d{1,3}(?:[ ,]\d{3})+(?:\.\d{1,2})?|\d+(?:[.,]\d{1,2})?`;
const GEL = String.raw`GEL|₾|ლარი|lari`;
/** ეროვნული ბანკი ამათ კურსს არ აქვეყნებს: SMS გამოტოვდება */
const NO_RATE = 'THB|BGN|MKD|BAM|MXN|SAR|IDR|VND|LKR';
const FOREIGN = String.raw`${CURRENCIES.join('|')}|RUR|${NO_RATE}|\$|€|£|აშშ დოლარი|ევრო`;
const ALIAS: Record<string, Currency> = { $: 'USD', 'აშშ დოლარი': 'USD', '€': 'EUR', ევრო: 'EUR', '£': 'GBP', RUR: 'RUB' };
const currencyOf = (unit: string): Currency | undefined => {
  const code = unit.toUpperCase();
  return isCurrency(code) ? code : ALIAS[unit] ?? ALIAS[code];
};
const isLari = (unit: string) => new RegExp(`^(?:${GEL})$`, 'i').test(unit);
const CUR = `${GEL}|${FOREIGN}`;
const MONEY = new RegExp(String.raw`(?<![\p{L}\d.,*])(?:(${CUR})\s?(${NUM})(?![\d*])|(${NUM})\s?(${CUR})(?!\p{L}))`, 'iu');
const DATE = /(?<!\d)(?:(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})|(\d{4})-(\d{2})-(\d{2}))(?!\d)/g;

/** სიტყვა, რომლითაც ახალი შეტყობინება იწყება: რამდენიმე ერთად ჩასმულის დასაყოფად. */
const START = new RegExp(
  String.raw`^(?:${MONEY.source}|purchase|payment|gadaxda|გადახდა|card transaction|sabarate|საბარათე|withdraw|ganagdeba|განაღდება|cash|outgoing|money transfer|transfer|deposit|incoming|charicxva|ჩარიცხვა|თანხის გადარიცხვა|გადარიცხვა|გასავალი|gasavali|reversal|refund|ukugat|თანხის დაბრუნება|conver|კონვერტაცია|bank of georgia|solo|საქართველოს ბანკი|ანგარიშიდან|credo|client|canceled|cancelled|declined|service|ertjeradi|შეგახსენებ|shega(?:x|kh)seneb|\d{4,8}\s)`,
  'iu',
);

const SKIP: [SkipReason | 'income', RegExp][] = [
  ['code', /ertjeradi|ერთჯერადი|one[- ]time|\bOTP\b|\bcode\b|კოდი|\bkodi\b|make sure that you are making/i],
  ['failed', /declin|cancell?ed|fail|insufficient|unsuccess|უარყოფ|ვერ შესრულდა|არასაკმარის|uarkof|uaryof|ver shesrulda|gauqm/i],
  ['refund', /revers|refund|ukugat|უკუგატარ|დაბრუნება|dabruneba|dagibrund|დაგიბრუნდ/i],
  ['own', /conver|konvert|კონვერტ|transfer between|own account|საკუთარ ანგარიშ|sakutar angar/i],
  ['cash', /withdraw|cash (?:out|in\b|deposit)|shetana|შეტანა|\bATM\b|განაღდება|ganagdeba|ganaghdeba|bankomat|ბანკომატ/i],
  ['income', /deposit|incoming|credit(?:ing|ed)|charicx|ჩარიცხ|dagericxat|დაგერიცხათ|ჩაირიცხ|chairicx|გადმორიცხ|gadmoricx|payed out/i],
];
// „თქვენ დაგერიცხებათ 5 PLUS“ და „You have received 0.07GEL“ ბონუსია და არა შემოსავალი.
const TAIL =
  /\s*(?:balance|\bbal\b|nashti|ნაშთი|avail|avilable|remain|total\s*:|you will get|you(?:['’]ve| have)? received|in ertguli|თანხა ანგარიშზე|tanxa angarishze|დაგერიცხ|სულ\s*:|ჰეშბექი|hashback|tqven dagericx|ხელმისაწვდომი|xelmisa\w+|ჩაერთეთ|get ready|collect plus|plus-|\bID\s*:|creat|check your|details|join plus|thank you|gmadlobt|გმადლობ|angarishze|cashback|date\s*:|tarig?h?i\b|თარიღი|дата|sheamowm|https?:|account:\s*GE).*$/iu;

const BANKISH =
  /balance|(?:დანიშნულება|danishnuleba|purpose)\s*:|nashti|ნაშთი\s*:|\bID\s*:\s*\w*\d|card operation|gasavlis operacia|service\/utility|transfer between|\*{1,4}\s?\d{4}|GE\d{2}(?:[A-Z]{2}\d|\*)|(?:purchase|payment|gadaxda|გადახდა|outgoing transaction|money transfer|card transaction|sabarate operacia|საბარათე ოპერაცია|deposit|reversal|withdrawal|ჩარიცხვა|charicxva|გადარიცხვა|გასავალი|განაღდება|ganagdeba|ხელფასი|(?:x|kh)elfasi|salar(?:y|ies))[^\d]{0,40}(?:GEL|\d)[\s\S]*(?:\d{2}[./-]\d{2}[./-]\d{2}|\d{4}-\d{2}-\d{2})|\d\s?GEL\s+(?:MC|VISA)\b/iu;

// „····1111“ ბარათის ნომერია, ცალკე მდგომი „•“ კი ველების გამყოფი.
const flat = (s: string) => s.replace(/[·•∙]{2,}\s?|…\s?(?=\d{4})/g, '****').replace(/[·•∙]/g, ' | ').replace(/[\s\u00A0]+/g, ' ').trim();

export const looksLikeBankSms = (text: string): boolean => {
  const f = flat(text);
  if (!MONEY.test(f)) return false;
  // ნათქვამს „სესხი დაიფარა 300 ლარი“ არც თარიღი აქვს და არც ვალუტის კოდი
  return BANKISH.test(f) || (isLoanReminder(f) && f.search(DATE) >= 0) || (isLoanCharge(f) && (/GEL|₾/i.test(f) || f.search(DATE) >= 0));
};

/** თანხა წერია, მაგრამ ბანკის შეტყობინებას შეიძლება არ ჰგავდეს */
export const namesMoney = (text: string): boolean => MONEY.test(flat(text));

/** „---“ ხაზს Shortcuts-ის ავტომატიზაცია დებს შეტყობინებებს შორის; მის გარეშე თარიღებით ვყოფთ. */
export const splitMessages = (text: string): string[] => text.split(/^[ \t]*[-—–]{2,}[ \t]*$/m).flatMap(splitByDate).flatMap(splitReminder);

/** სესხის შეხსენება თანხით მთავრდება და არა თარიღით: მის მერე ჩასმული შეტყობინება ცალკეა */
function splitReminder(text: string): string[] {
  const money = MONEY.exec(text);
  const end = money ? money.index + money[0].length : 0;
  const rest = text.slice(end).replace(/^[\s|.,;]+/, '');
  const ends = end > 0 && isLoanReminder(text.slice(0, end)) && text.slice(0, end).search(DATE) >= 0;
  return ends && MONEY.test(rest) && START.test(rest) ? [text.slice(0, end), ...splitReminder(rest)] : [text];
}

function splitByDate(text: string): string[] {
  const f = flat(text);
  const out: string[] = [];
  let from = 0;
  for (const m of f.matchAll(DATE)) {
    const end = m.index + m[0].length;
    const after = /^(?: \d{1,2}:\d{2}(?::\d{2})?)?(?:\s*(?:check your[^:]*:?\s*)?https?:\S+)?(?:\s*(?:სულ )?(?:ხელმისაწვდომი )?ნაშთი\s*:?\s*(?:GEL|₾)?\s?[\d,.]+(?:\s?(?:GEL|₾))?)?[\s|]*/i.exec(f.slice(end))![0].length;
    const next = end + after;
    // თარიღი ზოგჯერ თანხის წინაა („Payment: 20/02/2020 84.67 GEL“): მაშინ შეტყობინება ჯერ არ დასრულებულა
    if (next < f.length && MONEY.test(f.slice(from, m.index)) && START.test(f.slice(next))) {
      out.push(f.slice(from, next).trim());
      from = next;
    }
  }
  out.push(f.slice(from).trim());
  return out.filter(Boolean);
}

function allDates(text: string): string[] {
  const pad = (s: string) => s.padStart(2, '0');
  return [...text.matchAll(DATE)].flatMap((m) => {
    const [y, mo, d] = m[4] ? [m[4], m[5], m[6]] : [m[3].length === 2 ? `20${m[3]}` : m[3], pad(m[2]), pad(m[1])];
    return +mo < 1 || +mo > 12 || +d < 1 || +d > 31 ? [] : [`${y}-${mo}-${d}`];
  });
}

function findDate(text: string, today: string): string {
  const iso = allDates(text).pop() ?? today;
  return iso > today ? today : iso;
}

const PRODUCT =
  /^(?:\(?card ending:?\s*\d{4}\)?|\/?\s*\.{2,}\d{4}|(?:MC|VISA|MASTERCARD|AMEX)\b(?:\s+(?:STANDARD|MIX|GOLD|CLASSIC|PLATINUM|WORLD|ELITE|BLACK|SIGNATURE|INFINITE|ELECTRON|CARD|DEBIT|CREDIT|BUSINESS|PLASTIC))*|TBC CARD|TotalSafe|Plus Account)\s*/i;
const CARD =
  /^(?:(?:from\s+account|card(?:\s+N)?|barat\p{L}*(?:\s+N)?|ბარათ\p{L}*|account|angarish\p{L}*|ანგარიშ\p{L}*)\s*:?\s*)?(?:\(?\*+\s?\d{2,4}\)?|\*{0,4}\d{4}(?=\s)|GE\d{2}[A-Z\d*]*)\s*/iu;
const LABEL = /^(?:from\s+account|card|barat\p{L}*|ბარათ\p{L}*|account|merchant|obiekti|ობიექტი|service|recipient|details?)\s*(?:N\s*)?:?\s*/iu;

const NAMED = /(?:merchant|obiekti|ობიექტი|object|service|(?<!\p{L})(?:სერვისი|servisi)|site)\s*:\s*(.+)$/iu;

/** მომსახურების გადახდაში სახელის მერე აბონენტის ნომერი წერია: „სერვისი: მაგთი იდენტიფიკატორი: 5…“ */
const SUBSCRIBER = /[\s,;|]+(?:იდენტიფიკა|identifi[ck]a|identifier|აბონენტ|abonent)\p{L}*(?:\s+(?:ნომერი|nomeri|number))?\s*(?::.*|N?\s*\d.*)?$/iu;

/** გადახდის შუამავალი: ნამდვილი ობიექტი ვარსკვლავის მერე წერია („KEEPZ.ME LLC*GRINVOSH“) */
const AGENT = /^keepz(?:\.\w+)?(?:\s+llc)?\s*\*\s*(?=\p{L})/iu;

function findMerchant(rest: string): string {
  // თუ ბანკი ობიექტს ცალკე ასახელებს, მას ვენდობით
  const named = NAMED.exec(rest)?.[1].replace(/\s+from account.*$/i, '');
  let s = (named ?? rest.replace(/^\s*cashback:?\s*\S+\s*[\d.,]+/i, '')).replace(TAIL, '').replace(DATE, ' | ').replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, ' ').trim();
  s = s.replace(/^[\s|:.,;-]+/, '');
  for (let i = 0; i < 6; i++) {
    const before = s;
    s = s.replace(CARD, '').replace(PRODUCT, '').replace(LABEL, '').replace(/^[\s|:.,;-]+/, '');
    if (s === before) break;
  }
  s = s.replace(SUBSCRIBER, '').split('|')[0].split('>')[0].replace(/["„“”]/g, '');
  s = s.replace(/\s+(?:#|N)\s?\d+.*$/i, '').replace(/(\p{L}.*?)\s+\d{2,}\s*$/u, '$1'); // ფილიალის ნომერი
  s = s.replace(/\s+(?:TBILISI|BATUMI|KUTAISI|RUSTAVI|GORI|TELAVI|ZUGDIDI)?\s*(?:GE|GEO)$/i, '');
  return s.replace(AGENT, '').replace(/[\s,.;:*-]+$/, '').trim();
}

/** ბარათის ტერმინალზე ნაწერი სახელები. */
const MERCHANTS: [CategoryId, RegExp][] = [
  ['cafe', /wolt|glovo|bolt ?food|mc ?donald|dunkin|wendy|\bkfc\b|starbucks|burger|pizza|coffee|\bcafe\b|\bkafe\b|restaura?n|\bbar\b|bakery|sushi|shaurma|khinkal|entree|subway/],
  ['fuel', /wissol|visol|socar|\bgulf\b|lukoil|rompetrol|\bportal\b|petrol|connect fuel|greenway/],
  ['travel', /booking\.com|airbnb|agoda|expedia|trip\.com|skyscanner|hotel|hostel|sastumro|guest ?house|resort|radisson|marriott|hilton|\btravel|airway|airline|ryanair|wizz|pegasus|flydubai/],
  ['transport', /bolt|yandex|maxim|taxi|tbctpbus|metro\b|\bttc\b|parking|railway|jetshr|scooter|qarimobility|(?:^|\W)bus(?:_|\b)/],
  ['market', /nikora|carrefour|\bspar\b|ori ?nabiji|2 ?nabiji|magnit|agrohub|europroduct|goodwill|fresco|libre|\bmarket|supermark|smart ?\b|ioli|dona\b|zgapari|clean house|\bpet ?shop|\bzoo ?(?:shop|market)/],
  // „Medical University“ სწავლაა, „University Clinic“ კი ჯანმრთელობა
  ['education', /universit(?!.*(?:clinic|klinika|hospital))|\bschool|\bskola|college|kolej|academy|akademia|kindergart|\bbaga\b|udemy|coursera|duolingo|preply/],
  ['health', /aversi|\bpsp\b|\bgpc\b|pharm|apteka|aptiaki|clinic|klinika|hospital|dental|medic|evex|optic|\bvet\b|veterin/],
  ['telecom', /magti|mag_fttp|silknet|cellfie|beeline|geocell|citycom/],
  ['utilities', /energy|enerji|energo|telmico|telasi|tskali|water|\bgwp\b|dasuptaveb|socar gas|sakorggas/],
  ['fun', /netflix|spotify|steam|apple\.com|itunes|google|youtube|playstation|cinema|cavea|openai|chatgpt|claude|anthropic|prime video|amazon prime|biblusi|\bgym\b|fitness|tkt\.ge|biletebi/],
  ['clothes', /\bzara\b|lc ?waikiki|\bh ?& ?m\b|bershka|pull ?& ?bear|adidas|nike|reserved|defacto|shein|shoes/],
  ['home', /ikea|jysk|domino\b|gorgia|zoommer|\balta\b|elite ?electr|megatechnica|nova\b/],
  ['car', /avto|\bauto|automotive|car ?wash|gr(?:i|ee)n ?(?:vosh|wash)|samre(?:c|ts)(?:x|kh)ao|tegeta|vianor|castrol|vulkani[sz]|saburav|insurance|\bgpi\b|aldagi|tekdat|tech(?:nical)? ?inspection|police\.ge|jarima/],
  ['beauty', /beauty|barber|\bsalon|\bhair|\bnails?\b|manicur|manikiur|cosmet|kosmet|sephora|\bspa\b|par(?:f|ph)um|perfum|occitane|yves rocher/],
  // აქ ყველაფერი იყიდება: კატეგორიას სახელი ვერ იტყვის
  ['other', /amazon|\btemu\b|aliexpress|\bebay\b/],
];

function merchantCategory(name: string, learned: Record<string, CategoryId>): CategoryId | null {
  const key = nameKey(name);
  // ხელით შემოსავლად მონიშნული სახელი ბარათით გადახდას არ ეხება
  if (learned[key] && !isIncomeCategory(learned[key])) return learned[key];
  for (const [id, re] of MERCHANTS) if (re.test(key)) return id;
  return categorize(name, learned);
}

/** გადარიცხვა „სხვაში“ არ ხვდება; სხვა კატეგორია მხოლოდ ამ სახელზე ნასწავლია. მისგან მიღებული შემოსავალი ამას არ ცვლის. */
function personCategory(name: string, learned: Record<string, CategoryId>): CategoryId {
  const known = learned[nameKey(name)];
  return known && known !== 'other' && !isIncomeCategory(known) ? known : 'transfer';
}

/** ერთი და იგივე SMS ორჯერ რომ არ ჩაიწეროს. */
function hash(s: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

const TRANSFER = /outgoing|გასავალი\s*:|gasavali\s*:|money transfer|ანგარიშიდან გასავალი|angarishidan gasavali|გადარიცხვა|gadaricxva|თანხის ჩამოჭრა/i;

/** ანგარიშზე შეტანილი ნაღდი გატანას აკლდება */
const PUT_IN = /deposit|\bcash in\b|shetana|შეტანა/i;
/** ანაბარზე გადატანილი ნაღდი არ არის */
const SAVINGS = /ანაბ[ა-ჰ]*|\banab/i;

/** ხელფასი ბანკის სიტყვებით ან დანიშნულებაში: ქართულად, ლათინური ასოებით ან ინგლისურად */
const SALARY = /ხელფას|შრომის ანაზღაურებ|\b(?:sa)?(?:x|kh|h)el(?:f|ph|p)as|\bshromis anaz(?:g|gh|r)aureb|\bsalar(?:y|ies)\b|\bpayroll\b/i;
const SALARY_NAME = 'ხელფასი';
/** შენი გადახდილი ხელფასი, მაგალითად ძიძისთვის, შემოსავალი არ არის */
const PAID_OUT = /outgoing|გასავალი|gasavali|purchase|გადახდა|gadaxda|ჩამოჭრა|გადარიცხვა|gadaricxva/i;

const toTetri = (raw: string) =>
  Math.round(Number(/[ ,]\d{3}(?!\d)/.test(raw) ? raw.replace(/[ ,]/g, '') : raw.replace(',', '.')) * 100);

/** გადარიცხვის მეორე მხარე: „მიმღები: …“, „გამომგზავნი: …“ ან სახელი ცალკე ხაზზე. */
function personName(rest: string): string {
  const s = rest.replace(DATE, ' | ').replace(TAIL, '').replace(/\s*[,;|.]?\s*(?:დანიშნულება|danishnuleba|purpose)(?!\p{L}).*$/iu, '').replace(/^[\s|:.,;-]+/, '')
    .replace(/^(?:მიმღები|გამომგზავნი|mimgebi|gamomgzavni|recipient|sender|beneficiary|to|from)\s*:\s*/iu, '')
    .split('|')[0].replace(/\s+\d{1,2}:\d{2}(?::\d{2})?.*$/, '').trim();
  return /^\p{L}[\p{L}\s.'’-]+$/u.test(s) && !/^(?:ანგარიშ|angarish|account|card|ბარათ)/iu.test(s) ? s : '';
}

const LATIN: Record<string, string> = {
  ა: 'a', ბ: 'b', გ: 'g', დ: 'd', ე: 'e', ვ: 'v', ზ: 'z', თ: 't', ი: 'i', კ: 'k', ლ: 'l', მ: 'm', ნ: 'n', ო: 'o', პ: 'p', ჟ: 'zh', რ: 'r',
  ს: 's', ტ: 't', უ: 'u', ფ: 'p', ქ: 'k', ღ: 'gh', ყ: 'k', შ: 'sh', ჩ: 'ch', ც: 'ts', ძ: 'dz', წ: 'ts', ჭ: 'ch', ხ: 'kh', ჯ: 'j', ჰ: 'h',
};
const latinWords = (s: string) =>
  s.toLowerCase().replace(/[ა-ჰ]/g, (c) => LATIN[c] ?? c).replace(/ph/g, 'p').replace(/q/g, 'k').split(/[^a-z]+/).filter(Boolean).sort().join(' ');

/** ქართული სახელი ისე, როგორც ბანკი ლათინურად წერს: „ნინო ბერიძე“ → „Nino Beridze“ */
export const latinName = (s: string): string =>
  s.replace(/[ა-ჰ]/g, (c) => (c === 'ყ' ? 'q' : LATIN[c] ?? c)).replace(/(^|[\s-])([a-z])/g, (_, gap: string, c: string) => gap + c.toUpperCase());

/** ერთი და იგივე სახელი ქართულად თუ ლათინურად, ნებისმიერი თანმიმდევრობით. */
export const samePerson = (a: string, b: string): boolean => latinWords(b) !== '' && latinWords(a) === latinWords(b);

/** „დაგიბრუნდათ“ ქეშბექია, ხშირად თვითონ ყიდვის შეტყობინებაში: მისგან ყიდვას არაფერი აკლდება */
function readRefund(text: string, m: RegExpExecArray | null, today: string, idOf: (text: string) => string): { refund?: Refund } {
  if (!m || /dagibrund|დაგიბრუნდ/i.test(text)) return {};
  const unit = m[1] ?? m[4];
  const currency = currencyOf(unit);
  const amount = toTetri(m[2] ?? m[3]);
  const name = findMerchant(text.slice(m.index + m[0].length));
  if (!name || !(amount > 0) || (!currency && !isLari(unit))) return {};
  return { refund: { id: idOf(text), name, amount, ...(currency && { currency }), date: findDate(text, today) } };
}

function readCash(text: string, m: RegExpExecArray | null, today: string, idOf: (text: string) => string): { cash?: Withdrawal } {
  const back = PUT_IN.test(text);
  if (!m || (back && SAVINGS.test(text))) return {};
  const unit = m[1] ?? m[4];
  const currency = currencyOf(unit);
  const amount = toTetri(m[2] ?? m[3]);
  if (!(amount > 0) || (!currency && !isLari(unit))) return {};
  return { cash: { id: idOf(text), amount, ...(currency && { currency }), date: findDate(text, today), ...(back && { back: true as const }) } };
}

/** დაფარვის დღე SMS-ის დღიდან ამაზე შორს არ არის: სხვა თარიღი ხელშეკრულებისაა */
const DUE_WITHIN = 45;
const OWED = /(?:თანხა|შენატანი|გადასახდელი|დასაფარი|გადახდა|tan(?:x|kh)a|shenatani|gadasa(?:x|kh)deli|amount|payment)\s*:?\s*$/iu;
/** სესხის ნაშთი და ლიმიტი თვის გადასახადი არ არის */
const REST = /(?:ნაშთი|ძირი|ლიმიტი|ჯარიმა|nashti|balance|limit|principal)\s*:?\s*$/iu;

function readLoan(text: string, today: string, idOf: (text: string) => string): LoanNotice | null {
  const sums = [...text.matchAll(new RegExp(MONEY.source, 'giu'))].map((m) => ({ m, before: text.slice(Math.max(0, m.index - 30), m.index) }));
  const m = (sums.find((s) => OWED.test(s.before)) ?? sums.find((s) => !REST.test(s.before)))?.m;
  const near = allDates(text).filter((d) => d >= addDays(today, -DUE_WITHIN) && d <= addDays(today, DUE_WITHIN));
  const date = near.find((d) => d >= today) ?? near[0];
  if (!m || !date) return null;
  const unit = m[1] ?? m[4];
  const currency = currencyOf(unit);
  const amount = toTetri(m[2] ?? m[3]);
  if (!(amount > 0) || (!currency && !isLari(unit))) return null;
  return { id: idOf(text), name: loanName(text), amount, ...(currency && { currency }), date };
}

export function parseSms(input: string, today: string, learned: Record<string, CategoryId> = {}, ownNames: string[] = []): SmsResult {
  // ჩარიცხვები, რომლებიც შეიძლება საკუთარი გადარიცხვის მეორე მხარე იყოს
  const incomes: { amount: number; currency?: Currency; date: string; id: string }[] = [];
  const texts = new Map<string, string>();
  const result: SmsResult = { items: [], loans: [], skipped: [] };
  const seen: Record<string, number> = {};
  const idOf = (text: string) => {
    const h = hash(text);
    seen[h] = (seen[h] ?? 0) + 1;
    return `sms-${h}${seen[h] > 1 ? `-${seen[h]}` : ''}`;
  };
  for (const text of splitMessages(input)) {
    const skip = (reason: SkipReason) => result.skipped.push({ reason, text });
    if (isLoanReminder(text)) {
      const loan = readLoan(text, today, idOf);
      if (loan) result.loans.push(loan);
      else skip('unknown');
      continue;
    }
    const auto = /shesrulda:\s*(.+?)\s+-\s+\d+\s+amount/i.exec(text); // საქართველოს ბანკის ავტომატური გადახდა
    // „სესხის დაბრუნება“ მაღაზიის დაბრუნებული თანხა არ არის
    const head = text.replace(TAIL, '').replace(/(სესხის|ses(?:x|kh)is)\s+(?:დაბრუნება|dabruneba)/iu, '$1');
    const kind = /dagibrund|დაგიბრუნდ/i.test(text) ? 'refund' : SKIP.find(([, re]) => re.test(head))?.[0];
    // დანიშნულება ზოგჯერ ნაშთის მერე წერია, ამიტომ ხელფასს მთელ ტექსტში ვეძებთ
    const salary = SALARY.test(text) && (kind === 'income' || (!kind && !PAID_OUT.test(head)));
    const reason = salary ? 'income' : kind;
    const m = MONEY.exec(text);
    if (reason === 'refund') { result.skipped.push({ reason, text, ...readRefund(text, m, today, idOf) }); continue; }
    if (reason === 'cash') { result.skipped.push({ reason, text, ...readCash(text, m, today, idOf) }); continue; }
    if (reason && reason !== 'income') { skip(reason); continue; }
    if (!m) { skip('unknown'); continue; }
    const unit = m[1] ?? m[4];
    const currency = currencyOf(unit);
    if (!currency && !isLari(unit)) { skip('currency'); continue; }
    const amount = toTetri(m[2] ?? m[3]);
    if (!(amount > 0)) { skip('unknown'); continue; }

    const income = reason === 'income';
    const date = findDate(text, today);
    const transfer = !income && TRANSFER.test(head);
    const person = transfer || income ? personName(text.slice(m.index + m[0].length)) : '';
    if (person && !salary && ownNames.some((name) => samePerson(person, name))) {
      result.skipped.push({ reason: 'own', text, own: { id: idOf(text), out: transfer, amount, ...(currency && { currency }), date } });
      continue;
    }
    const loan = !income && (!person || aboutLoan(person)) && isLoanCharge(text);
    const name = loan ? loanName(text) : salary ? SALARY_NAME : income ? person || INCOME_NAME : transfer ? person || TRANSFER_NAME : (auto?.[1] ?? findMerchant(text.slice(m.index + m[0].length))) || CARD_NAME;
    const id = idOf(text);
    texts.set(id, text);
    if (income && !person && !salary) incomes.push({ amount, currency, date, id });
    result.items.push({
      id,
      name, amount, transfer: transfer && !loan,
      ...(currency && { currency }),
      category: income ? incomingCategory(name) : loan ? categorize(name, learned) ?? 'other' : transfer ? personCategory(name, learned) : isNameless(name) ? 'unknown' : merchantCategory(name, learned),
      date,
    });
  }
  // ერთ დღეს იმავე თანხის გასვლა და შემოსვლა საკუთარ ანგარიშებს შორის გადარიცხვაა
  const own = new Set<string>();
  for (const e of result.items) {
    if (!e.transfer) continue;
    const i = incomes.findIndex((x) => x.amount === e.amount && x.currency === e.currency && x.date === e.date);
    if (i < 0) continue;
    const [other] = incomes.splice(i, 1);
    own.add(e.id).add(other.id);
  }
  for (const id of own) result.skipped.push({ reason: 'own', text: texts.get(id)! });
  result.items = result.items.filter((e) => !own.has(e.id));
  return result;
}
