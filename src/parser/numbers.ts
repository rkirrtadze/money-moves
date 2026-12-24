// ქართული რიცხვითი სიტყვები → რიცხვი. აბრუნებს null-ს, თუ სიტყვა რიცხვი არ არის.

const UNITS: Record<string, number> = {
  ნულ: 0, ერთ: 1, ორ: 2, სამ: 3, ოთხ: 4, ხუთ: 5, ექვს: 6, შვიდ: 7, რვა: 8, ცხრა: 9,
  ათ: 10, თერთმეტ: 11, თორმეტ: 12, ცამეტ: 13, თოთხმეტ: 14, თხუთმეტ: 15,
  თექვსმეტ: 16, ჩვიდმეტ: 17, თვრამეტ: 18, ცხრამეტ: 19,
};
const TWENTIES: Record<string, number> = { ოც: 20, ორმოც: 40, სამოც: 60, ოთხმოც: 80 };
const HUNDREDS: Record<string, number> = {
  ას: 100, ორას: 200, სამას: 300, ოთხას: 400, ხუთას: 500,
  ექვსას: 600, შვიდას: 700, რვაას: 800, ცხრაას: 900,
};

/** ბრუნვის დაბოლოებები, რომლებიც რიცხვით სიტყვას შეიძლება ჰქონდეს. */
const ENDINGS = ['', 'ი', 'ს', 'ის', 'ად', 'დ', 'იც', 'მა', 'ც'];

function stems(word: string): string[] {
  const out: string[] = [];
  for (const e of ENDINGS) {
    if (word.endsWith(e) && word.length > e.length) out.push(word.slice(0, word.length - e.length));
  }
  return out;
}

function below100(stem: string): number | null {
  if (stem in UNITS) return UNITS[stem];
  if (stem in TWENTIES) return TWENTIES[stem];
  for (const [t, v] of Object.entries(TWENTIES)) {
    const head = t + 'და';
    if (stem.startsWith(head)) {
      const rest = stem.slice(head.length);
      if (rest in UNITS && UNITS[rest] > 0) return v + UNITS[rest];
    }
  }
  return null;
}

function stemValue(stem: string): number | null {
  const small = below100(stem);
  if (small !== null) return small;
  if (stem in HUNDREDS) return HUNDREDS[stem];
  if (stem === 'ათას') return 1000;
  // ერთად დაწერილი: „ასოცი“, „ორასორმოცდაათი“
  for (const [h, v] of Object.entries(HUNDREDS)) {
    if (stem.startsWith(h)) {
      const rest = below100(stem.slice(h.length));
      if (rest) return v + rest;
    }
  }
  if (stem.startsWith('ათას')) {
    const rest = stemValue(stem.slice(4));
    if (rest && rest < 1000) return 1000 + rest;
  }
  // „ხუთნახევარი“ = 5.5
  if (stem.endsWith('ნახევარ')) {
    const n = below100(stem.slice(0, -7));
    if (n) return n + 0.5;
  }
  return null;
}

export function wordToNumber(word: string): number | null {
  for (const s of stems(word)) {
    const v = stemValue(s);
    if (v !== null) return v;
  }
  return null;
}

/** „ოცდა“, „ორმოცდა“ — ცალკე დაწერილი პირველი ნაწილი („ოცდა ხუთი“). */
export function openTwenty(word: string): number | null {
  return word.endsWith('და') ? TWENTIES[word.slice(0, -2)] ?? null : null;
}

/** აერთიანებს მიმდევრობით რიცხვით სიტყვებს: „ას ოცი“, „ორი ათას ხუთასი“. */
export function canJoin(acc: number, next: number): number | null {
  if (!Number.isInteger(acc) || !Number.isInteger(next) || acc === 0 || next === 0) return null;
  if (next === 1000 && acc < 1000) return acc * 1000;
  if (acc % 1000 === 0 && next < 1000) return acc + next;
  if (acc % 100 === 0 && next < 100) return acc + next;
  return null;
}
