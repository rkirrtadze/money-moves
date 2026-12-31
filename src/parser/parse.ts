import type { Currency } from '../types.ts';
import { addDays, addMonths, daysIn, fromISO, MONTHS, toISO, WEEKDAYS } from '../dates.ts';
import { categorize, nominative, type CategoryId } from './categories.ts';
import { canJoin, openTwenty, wordToNumber } from './numbers.ts';

export type Parsed = {
  name: string;
  /** მთელი თეთრები, ან ცენტები, თუ currency წერია */
  amount: number;
  currency?: Currency;
  /** null — სიტყვა უცნობია */
  category: CategoryId | null;
  /** YYYY-MM-DD */
  date: string;
};
export type ParseResult = { items: Parsed[]; /** ტექსტი, რომელსაც თანხა ვერ მოეძებნა */ leftover: string[] };

/** სახელი, როცა მხოლოდ თანხა ითქვა */
export const NO_NAME = 'ხარჯი';

type Token =
  | { t: 'word'; text: string }
  | { t: 'num'; value: number; marked: boolean; currency?: Currency } // value თეთრებში ან ცენტებში; marked: ახლავს „ლარი“, „თეთრი“ ან ვალუტა
  | { t: 'date'; date: string }
  | { t: 'and' }
  | { t: 'sep' };

const LARI = /^(ლარ(ი|ად|ის|ს|ია|ში|იან(ი|ს)?|ამდე)?|ლ|₾|gel|lari)$/;
const TETRI = /^(თეთრ(ი|ად|ის|ს|ია|იანი)?|თ)$/;
const FOREIGN: [Currency, RegExp][] = [
  ['USD', /^(დოლარ(ი|ად|ის|ს|ია|ში|იანი|ამდე)?|ბაქს(ი|ად|ის|ს)?|\$|usd)$/],
  ['EUR', /^(ევრო(დ|ს|ა|ში|იანი|მდე)?|€|eur)$/],
];
const foreign = (word = '') => FOREIGN.find(([, re]) => re.test(word))?.[0];
const CENT = /^(ცენტ(ი|ად|ის|ს|ია|იანი)?)$/;
/** რიცხვის წინ მხოლოდ ნიშანი და კოდი იწერება: „$10“, „USD 10“ */
const BEFORE = /^(\$|€|usd|eur)$/;
const COUNT_UNIT = /^(ც|ცალი?|კგ|კილო|კილოგრამი?|ლიტრი?|ჭიქა|ბოთლი?|პაკეტი|კოლოფი|შეკვრა|გრამი?|გრ|ჯერ|კაცზე|კაცი)$/;
const SEPARATOR = /^(კიდევ|მერე|შემდეგ|ასევე|აგრეთვე|პლუს)$/;
const NOISE =
  /^(გადავიხადე|გადავუხადე|გადავიხადეთ|დავხარჯე|დავხარჯეთ|ვიყიდე|ვიყიდეთ|შევიძინე|მივეცი|დამიჯდა|დაჯდა|ღირდა|ღირს|ჩავასხი|ჩავასხით|დავლიე|დავლიეთ|ვჭამე|ვჭამეთ|დავახარჯე|დამეხარჯა|დაიხარჯა|იყო|მე|სულ|დაახლოებით|დაამატე|ჩაწერე|ჩამიწერე|შეინახე|მაშინ|აი|ანუ|ეე|ხო)$/;

function tokenizeRaw(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/\u00A0/g, ' ')
    .replace(/(\d)[ ](?=\d{3}(?!\d))/g, '$1') // 1 200 → 1200
    .replace(/(\d)[.,](\d{1,2})(?!\d)/g, '$1․$2') // ათწილადი
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1') // 1,200 → 1200
    .replace(/([\d]+(?:․\d+)?)(?=[^\d\s․.,;])/g, '$1 ') // 60ლ → 60 ლ
    .replace(/გუშინ\s+წინ(ა|აზე)?(?=\s|$)/g, 'გუშინწინ')
    .replace(/[₾$€]/g, ' $& ')
    .replace(/აშშ[-\s]+(?=დოლარ)/g, '')
    .replace(/[,;\n]+/g, ' , ')
    .replace(/[.!?]+(?=\s|$)/g, ' , ')
    .replace(/[„“”"«»()+:]/g, ' ')
    .replace(/\s[-–—]+\s/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function weekdayDate(word: string, today: string): string | null {
  const m = /^(.*?)(ს|ის)$/.exec(word);
  if (!m) return null;
  const idx = WEEKDAYS.findIndex((d) => d === m[1] || d === m[1] + 'ი' || d.slice(0, -1) === m[1]);
  if (idx < 0) return null;
  // ყველაზე ახლო გასული დღე; დღევანდელი დღის სახელი დღეს ნიშნავს.
  return addDays(today, -((fromISO(today).getDay() - idx + 7) % 7));
}

/** „2 თვის წინ“: იგივე რიცხვი, მოკლე თვეში ბოლო დღე */
function monthsAgo(today: string, n: number): string {
  const month = addMonths(today.slice(0, 7), -n);
  return `${month}-${String(Math.min(Number(today.slice(8)), daysIn(month))).padStart(2, '0')}`;
}

/** „დღის წინ“, „კვირის წინ“, „თვის წინ“ */
function ago(unit: string | undefined, word: string | undefined, n: number, today: string): string | null {
  if (!/^(წინ|უკან)$/.test(word ?? '') || !Number.isInteger(n)) return null;
  return unit === 'დღის' ? addDays(today, -n) : unit === 'კვირის' ? addDays(today, -7 * n) : unit === 'თვის' ? monthsAgo(today, n) : null;
}

function monthIndex(word: string): number {
  return MONTHS.findIndex((m) => {
    const stem = m.replace(/[იო]$/, '');
    const short = stem.replace(/ე([რ])$/, '$1').replace(/ალ$/, 'ლ'); // დეკემბერი → დეკემბრის
    return [stem, short].some((s) => new RegExp(`^${s}(ს|ის|ი|ო|ოს|ში|ისთვის)$`).test(word));
  });
}

function lex(input: string, today: string): Token[] {
  const raw = tokenizeRaw(input);
  const out: Token[] = [];
  let i = 0;

  const readNumber = (at: number): { value: number; next: number } | null => {
    const w = raw[at];
    if (w === undefined) return null;
    if (/^\d+(․\d+)?$/.test(w)) {
      let value = Number(w.replace('․', '.'));
      let next = at + 1;
      if (raw[next] && /^ათას/.test(raw[next]) && wordToNumber(raw[next]) === 1000) { value *= 1000; next++; }
      return { value, next };
    }
    let value: number | null;
    let next = at + 1;
    const open = openTwenty(w);
    if (open !== null) {
      const rest = raw[next] ? wordToNumber(raw[next]) : null;
      if (rest === null || rest < 1 || rest > 19) return null;
      value = open + rest;
      next++;
    } else {
      value = wordToNumber(w);
      if (value === null) return null;
    }
    while (raw[next]) {
      let n = wordToNumber(raw[next]);
      let step = 1;
      const o = openTwenty(raw[next]);
      if (o !== null && raw[next + 1]) {
        const r = wordToNumber(raw[next + 1]);
        if (r !== null && r >= 1 && r <= 19) { n = o + r; step = 2; }
      }
      const joined: number | null = n === null ? null : canJoin(value, n);
      if (joined === null) break;
      value = joined;
      next += step;
    }
    return { value, next };
  };

  while (i < raw.length) {
    const w = raw[i];
    if (w === ',' || SEPARATOR.test(w)) { out.push({ t: 'sep' }); i++; continue; }
    if (w === 'და') { out.push({ t: 'and' }); i++; continue; }
    if (NOISE.test(w)) { i++; continue; }
    if (/^დღეს(აც)?$/.test(w)) { out.push({ t: 'date', date: today }); i++; continue; }
    if (/^გუშინ(დელი)?$/.test(w)) { out.push({ t: 'date', date: addDays(today, -1) }); i++; continue; }
    if (/^გუშინწინ(დელი)?$/.test(w)) { out.push({ t: 'date', date: addDays(today, -2) }); i++; continue; }
    // მომავალი დღე არ იწერება: ხარჯი დღევანდელია
    if (/^(ხვალ|ზეგ)$/.test(w)) { i++; continue; }
    // „გასულ კვირას“ ერთი კვირის წინაა, „გასულ პარასკევს“ კი უბრალოდ ბოლო პარასკევი
    if (/^(გასულ|წინა)$/.test(w) && raw[i + 1]) {
      const next = raw[i + 1];
      const date = /^კვირა(ს|ში)$/.test(next) ? addDays(today, -7) : /^თვე(ს|ში)$/.test(next) ? monthsAgo(today, 1) : weekdayDate(next, today);
      if (date) { out.push({ t: 'date', date }); i += 2; continue; }
    }
    const single = ago(w, raw[i + 1], 1, today);
    if (single) { out.push({ t: 'date', date: single }); i += 2; continue; }
    const wd = weekdayDate(w, today);
    if (wd) { out.push({ t: 'date', date: wd }); i++; continue; }

    const before = BEFORE.test(w) && readNumber(i + 1) ? foreign(w) : undefined;
    const num = readNumber(before ? i + 1 : i);
    if (num) {
      const after = raw[num.next];
      // „3 დღის წინ“, „ორი კვირის წინ“
      const past = ago(after, raw[num.next + 1], num.value, today);
      if (past) {
        out.push({ t: 'date', date: past });
        i = num.next + 2;
        continue;
      }
      // „20 დეკემბერს“
      const mi = after ? monthIndex(after) : -1;
      if (mi >= 0 && Number.isInteger(num.value) && num.value >= 1 && num.value <= 31) {
        const y = fromISO(today).getFullYear();
        let d = new Date(y, mi, num.value);
        if (toISO(d) > today) d = new Date(y - 1, mi, num.value);
        out.push({ t: 'date', date: toISO(d) });
        i = num.next + 1;
        continue;
      }
      let value = num.value;
      let next = num.next;
      if (raw[next] === 'და' && /^ნახევარი?$/.test(raw[next + 1] ?? '')) { value += 0.5; next += 2; }
      const unit = raw[next] ?? '';
      if (COUNT_UNIT.test(unit)) {
        // რაოდენობა სახელის ნაწილია: „2 კილო ვაშლი 8 ლარი“
        out.push({ t: 'word', text: `${value} ${unit}` });
        i = next + 1;
        continue;
      }
      if (TETRI.test(unit)) {
        out.push({ t: 'num', value: Math.round(value), marked: true });
        i = next + 1;
        continue;
      }
      if (CENT.test(unit)) {
        out.push({ t: 'num', value: Math.round(value), marked: true, currency: 'USD' });
        i = next + 1;
        continue;
      }
      let tetri = Math.round(value * 100);
      const currency = before ?? foreign(unit);
      let marked = currency !== undefined;
      if (LARI.test(unit) || foreign(unit)) { marked = true; next++; }
      if (marked && raw[next] === 'და' && /^ნახევარი?$/.test(raw[next + 1] ?? '')) { tetri += 50; next += 2; }
      // „5 ლარი და 50 თეთრი“, „5 ლარი 50“, „5 და 50“
      if (tetri % 100 === 0) {
        const j = raw[next] === 'და' ? next + 1 : next;
        const sub = readNumber(j);
        if (sub && Number.isInteger(sub.value) && sub.value > 0 && sub.value < 100) {
          const u = raw[sub.next] ?? '';
          const ends = !raw[sub.next] || [',', 'და'].includes(raw[sub.next]);
          if ((currency ? CENT : TETRI).test(u)) { tetri += sub.value; next = sub.next + 1; marked = true; }
          else if (ends && sub.value >= 10) { tetri += sub.value; next = sub.next; }
        }
      }
      out.push({ t: 'num', value: tetri, marked, currency });
      i = next;
      continue;
    }
    if (LARI.test(w)) { i++; continue; }
    out.push({ t: 'word', text: w });
    i++;
  }
  return out;
}

type Money = { value: number; marked: boolean; currency?: Currency };
type Draft = { words: string[]; amount: number | null; currency?: Currency; date: string | null; numberFirst: boolean };

/** ერთ მონაკვეთს შლის ხარჯებად, როცა მათ შორის „და“ ან მძიმე არ არის. */
function splitChunk(tokens: Token[]): Draft[] {
  let date: string | null = null;
  const seq: (Extract<Token, { t: 'word' | 'num' }>)[] = [];
  for (const k of tokens) {
    if (k.t === 'date') date = k.date;
    else if (k.t === 'word' || k.t === 'num') seq.push(k);
  }
  const make = (words: string[], n: Money | null, numberFirst = false): Draft => ({ words, amount: n?.value ?? null, currency: n?.currency, date, numberFirst });
  const nums = seq.filter((k) => k.t === 'num').length;
  if (nums === 0) return seq.length || date ? [make(seq.map((k) => (k as { text: string }).text), null)] : [];

  // დაჯგუფება: სიტყვების ჯგუფები და რიცხვები მორიგეობით
  const groups: ({ words: string[] } | Money)[] = [];
  for (const k of seq) {
    const last = groups[groups.length - 1];
    if (k.t === 'word') {
      if (last && 'words' in last) last.words.push(k.text);
      else groups.push({ words: [k.text] });
    } else if (last && 'value' in last) {
      // ორი რიცხვი ზედიზედ: პირველი სახელის ნაწილია („iPhone 16 3000 ლარი“)
      const before = groups[groups.length - 2];
      if (before && 'words' in before && !last.marked) before.words.push(String(last.value / 100));
      groups[groups.length - 1] = k;
    } else groups.push(k);
  }

  const startsWithNumber = 'value' in groups[0];
  const endsWithNumber = 'value' in groups[groups.length - 1];
  if (startsWithNumber && endsWithNumber && groups.length > 1) {
    // „2 ყავა 10 ლარი“: პირველი რიცხვი რაოდენობაა
    const q = groups.shift() as { value: number };
    const first = groups[0] as { words: string[] };
    if (q.value !== 100) first.words.unshift(String(q.value / 100)); // „ერთი ყავა 6 ლარი“ უბრალოდ ყავაა
  }
  const drafts: Draft[] = [];
  if ('value' in groups[0]) {
    for (let g = 0; g < groups.length; g += 2) {
      const n = groups[g] as Money;
      const w = groups[g + 1] as { words: string[] } | undefined;
      drafts.push(make(w?.words ?? [], n, true));
    }
  } else {
    for (let g = 0; g < groups.length; g += 2) {
      const w = groups[g] as { words: string[] };
      const n = groups[g + 1] as Money | undefined;
      if (n) drafts.push(make(w.words, n));
      else drafts[drafts.length - 1].words.push(...w.words); // „ტაქსი 12 სახლამდე“
    }
  }
  return drafts;
}

/** lex ტექსტს პატარა ასოებით ამუშავებს; სახელში ლათინური ასოების ზომას ვაბრუნებთ („iPhone“). */
function restoreCase(word: string, input: string): string {
  if (!/[a-z]/.test(word)) return word;
  const at = input.toLowerCase().indexOf(word);
  return at < 0 ? word : input.slice(at, at + word.length);
}

function cleanName(words: string[], input: string): string {
  if (!words.length) return '';
  const w = words.map((x) => restoreCase(x, input));
  w[w.length - 1] = nominative(w[w.length - 1]);
  return w.join(' ').trim();
}

export function parse(input: string, today: string, learned: Record<string, CategoryId> = {}): ParseResult {
  const tokens = lex(input, today);

  // მონაკვეთებად დაყოფა: „და“, მძიმე, ან ახალი თარიღი უკვე დასრულებული ხარჯის შემდეგ
  const chunks: { tokens: Token[]; joiner: string }[] = [{ tokens: [], joiner: '' }];
  tokens.forEach((k, idx) => {
    const cur = chunks[chunks.length - 1];
    if (k.t === 'and' || k.t === 'sep') chunks.push({ tokens: [], joiner: k.t === 'and' ? ' და ' : ', ' });
    else {
      const hasAmount = cur.tokens.some((x) => x.t === 'num');
      const more = tokens.slice(idx + 1).some((x) => x.t === 'num');
      if (k.t === 'date' && hasAmount && more) chunks.push({ tokens: [k], joiner: ', ' });
      else cur.tokens.push(k);
    }
  });

  const drafts: Draft[] = [];
  let pending: { words: string[]; joiner: string } | null = null;
  let carriedDate: string | null = null;
  let trailingDate: string | null = null;
  const leftover: string[] = [];

  for (const chunk of chunks) {
    for (const d of splitChunk(chunk.tokens)) {
      if (d.date) carriedDate = d.date;
      if (d.amount === null) {
        const prev = drafts[drafts.length - 1];
        if (!d.words.length) { trailingDate = d.date; continue; }
        if (prev?.numberFirst && !pending) {
          prev.words.push(chunk.joiner.trim() === 'და' ? 'და' : ',', ...d.words); // „10 ლარი პური და ყველი“
        } else {
          pending = pending
            ? { words: [...pending.words, chunk.joiner.trim(), ...d.words], joiner: '' }
            : { words: d.words, joiner: '' };
        }
        continue;
      }
      if (pending) {
        d.words = [...pending.words, ...(d.words.length ? [chunk.joiner.trim() || 'და', ...d.words] : [])]; // „პური და ყველი 10“
        pending = null;
      }
      d.date = d.date ?? carriedDate;
      drafts.push(d);
    }
  }
  if (pending) leftover.push(pending.words.join(' ').replace(/ ,/g, ','));

  // „ყავა 5 და ტაქსი 12 გუშინ“: ბოლოში ნათქვამი თარიღი ყველას ეხება
  const lastToken = tokens[tokens.length - 1];
  if (lastToken?.t === 'date' && tokens.filter((k) => k.t === 'date').length === 1) trailingDate = lastToken.date;

  const items = drafts
    .filter((d) => d.amount! > 0)
    .map((d): Parsed => {
      const name = cleanName(d.words, input).replace(/ ,/g, ',');
      return {
        name: name || NO_NAME,
        amount: d.amount!,
        ...(d.currency && { currency: d.currency }),
        category: name ? categorize(name, learned) : null,
        date: trailingDate ?? d.date ?? today,
      };
    });
  return { items, leftover };
}
