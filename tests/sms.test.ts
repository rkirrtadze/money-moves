import assert from 'node:assert/strict';
import { test } from 'node:test';
import { looksLikeBankSms, parseSms, splitMessages } from '../src/parser/sms.ts';

// ფორმატები ნამდვილია, მონაცემები გამოგონილი.
const TODAY = '2026-12-24';
const run = (s: string) => parseSms(s, TODAY).items.map((i) => `${i.name}|${i.amount / 100}|${i.category}|${i.date}`);
const skip = (s: string) => parseSms(s, TODAY).skipped.map((x) => x.reason);

const TBC = '17.80GEL\n(*1111)\nNIKORA\nBalance: 518.20GEL\n\n20/12/26 09:42';
const BOG = 'Purchase: GEL12.90\nCard:***2222\nBOLT TAXI\nyou received: 29.03 PLUS\nTotal: 349.47 PLUS\n21.12.2026';
const BOG_KA = 'საქართველოს ბანკი: გადახდა: 1,023.65 ლარი ბარათი: **** 2222 ობიექტი: SPAR 251>Tbilisi GE თანხა ანგარიშზე: 86,665.96 ლარი თქვენ დაგერიცხებათ: 23.65 PLUS 19.12.2026';

test('ერთი გადახდა', () => {
  assert.deepEqual(run(TBC), ['NIKORA|17.8|market|2026-12-20']);
  assert.deepEqual(run(BOG), ['BOLT TAXI|12.9|transport|2026-12-21']);
  assert.deepEqual(run(BOG_KA), ['SPAR|1023.65|market|2026-12-19']);
  assert.deepEqual(run('48.80 GEL MC WORLD ELITE (***3333) Wolt 18/12/2026 12:38:10 Check your balance in the digital bank: https://link.example/b'), ['Wolt|48.8|cafe|2026-12-18']);
  assert.deepEqual(run('Payment: 17/12/2026 84.67 GEL Tbilisi Energy ID:100000001'), ['Tbilisi Energy|84.67|utilities|2026-12-17']);
  assert.deepEqual(run('Purchase: GEL 9.00 Card: **** 2222 UCNOBI SHOP 16.12.2026'), ['UCNOBI SHOP|9|null|2026-12-16']);
  assert.deepEqual(run('Outgoing transaction: GEL70.00 GE16***0000GEL Balance: GEL213.69 15.12.2026'), ['გადარიცხვა|70|transfer|2026-12-15']);
});

test('რამდენიმე შეტყობინება ერთად, ახალი ხაზებითაც და მათ გარეშეც', () => {
  for (const sep of ['\n\n', ' ']) {
    const all = [TBC, BOG, BOG_KA].join(sep);
    assert.equal(splitMessages(all).length, 3);
    assert.equal(run(all).length, 3);
    assert.equal(run(all.replace(/\n/g, ' ')).length, 3);
  }
});

test('ხარჯი არ არის', () => {
  assert.deepEqual(skip('Cash deposit: GEL 100.00 Card: **** 2222 14.12.2026'), ['cash']);
  assert.deepEqual(skip('Reversal: 5.00 GEL (*1111) JETSHR Balance: 461.34 GEL 27/11/26 15:45'), ['refund']);
  assert.deepEqual(skip('SOLO: Withdrawal: GEL 100.00 Card: **** 2222 Remaining balance: GEL 44.35 14.12.2026'), ['cash']);
  assert.deepEqual(skip('Transfer between Accounts: 200.00 GEL From: MC GOLD To: MC STANDARD 15/12/2026'), ['own']);
  assert.deepEqual(skip('Purchase: THB 4.49 Card: **** 2222 STEAMGAMES.COM Balance: GEL 100.00 23.12.2026'), ['currency']);
  assert.deepEqual(skip('98597 Please make sure that you are making payment at: SHOP 10.00 GEL 26.11.2026'), ['code']);
});

test('ხელფასს ქართულადაც ცნობს: დანიშნულებაში, ნაშთის მერე, ლათინური ასოებით', () => {
  for (const text of [
    'ჩარიცხვა: 3000.00 GEL\nდანიშნულება: ხელფასი\n24.12.2026',
    'ჩარიცხვა: 3000.00 GEL\nშპს ალფა\nდანიშნულება: დეკემბრის ხელფასი\nნაშთი: 3100.00 GEL\n24.12.2026',
    'ჩარიცხვა: 3000.00 GEL ნაშთი: 3100.00 GEL დანიშნულება: ხელფასი 24.12.2026',
    'Charicxva: GEL 3000.00 Nashti: GEL 3100.00 Danishnuleba: xelfasi 24.12.2026',
    'Charicxva: GEL 3000.00 danishnuleba: khelfasi 24.12.2026',
    'Incoming transfer: GEL 3000.00 Purpose: Salaries 24.12.2026',
    'ხელფასი: 3000.00 GEL ნაშთი: 3100.00 GEL 24.12.2026',
    'ჩარიცხვა: 3000.00 GEL დანიშნულება: შრომის ანაზღაურება 24.12.2026',
    'თანხის ჩარიცხვა 3000.00 GEL სახელფასო 24.12.2026',
    'დაგერიცხათ 3000.00 GEL. დანიშნულება: ხელფასი. 24.12.2026',
    'გადმორიცხვა 3000.00 GEL დანიშნულება: ხელფასი 24.12.2026',
  ]) {
    assert.ok(looksLikeBankSms(text), text);
    assert.deepEqual(run(text), ['ხელფასი|3000|income|2026-12-24'], text);
  }
  // საკუთარი სახელი ან იმავე დღეს გადატანილი თანხა ხელფასს არ მალავს
  assert.equal(parseSms('ჩარიცხვა: GEL 3000.00\nნინო ბერიძე\nდანიშნულება: ხელფასი\n24.12.2026', TODAY, {}, ['Nino Beridze']).items[0].category, 'income');
});

test('სხვისთვის გადახდილი ხელფასი და სხვა დანიშნულება ხელფასი არ არის', () => {
  assert.deepEqual(run('გასავალი: 500.00 GEL მიმღები: ნინო ბერიძე დანიშნულება: ხელფასი 24.12.2026'), ['ნინო ბერიძე|500|transfer|2026-12-24']);
  assert.deepEqual(run('ჩარიცხვა: 300.00 GEL\nგამომგზავნი: ნინო ბერიძე\nდანიშნულება: ვალი\n24.12.2026'), ['ნინო ბერიძე|300|transferIn|2026-12-24']);
});

test('ჩარიცხვა შემოსავალია', () => {
  assert.deepEqual(run('Deposit: 470.98GEL (*1111) PMT $ Bal: 1258.48 GEL 03/12/26 10:54').map((x) => x.split('|').slice(1)), [['470.98', 'transferIn', '2026-12-03']]);
  assert.deepEqual(run('ჩარიცხვა: GEL 50.00\nანგარიშზე: GE00LB07***00\n24.12.2026'), ['ჩარიცხვა|50|transferIn|2026-12-24']);
  // ნასწავლი კატეგორია ტიპს არ ცვლის
  const learned = { 'nino beridze': 'gifts', nikora: 'income' } as const;
  assert.equal(parseSms('ჩარიცხვა: GEL20.00\nNino Beridze\n24.12.2026', TODAY, learned).items[0].category, 'transferIn');
  assert.equal(parseSms(TBC, TODAY, learned).items[0].category, 'market');
  assert.equal(parseSms('ჩარიცხვა: GEL20.00\nნინო ბერიძე\n24.12.2026', TODAY, {}, ['Nino Beridze']).skipped[0].reason, 'own');
});

test('ერთი და იგივე SMS ერთსა და იმავე id-ს იღებს', () => {
  const id = (s: string) => parseSms(s, TODAY).items[0].id;
  assert.equal(id(TBC), id(TBC.replace(/\n+/g, ' ')));
  assert.notEqual(id(TBC), id(BOG));
  const twice = parseSms(`${TBC}\n${TBC}`, TODAY).items;
  assert.equal(new Set(twice.map((x) => x.id)).size, 2);
});

test('ჩვეულებრივი ფრაზა SMS-ად არ ითვლება', () => {
  for (const s of ['ბენზინი 60 ლარი', 'ყავა 5 და ტაქსი 12', 'გადახდა 20 ლარი', 'ინტერნეტის გადახდა 45 ლარი გუშინ', 'iPhone 16 3000 ლარი', '20 დეკემბერს კინო 25 ლარი', '2026 წლის კალენდარი 15 ლარი'])
    assert.equal(looksLikeBankSms(s), false, s);
  for (const s of [TBC, BOG, BOG_KA]) assert.equal(looksLikeBankSms(s), true);
});

test('Shortcuts-ის შეგროვებული ტექსტი: „---“ ყოფს უთარიღო შეტყობინებებსაც', () => {
  const r = parseSms('17.80GEL\n(*1111)\nNIKORA\nBalance: 518.20GEL\n---\n5.00GEL\n(*1111)\nSPAR\nBalance: 513.20GEL\n---\n', '2026-12-24');
  assert.deepEqual(r.items.map((i) => [i.name, i.amount]), [['NIKORA', 1780], ['SPAR', 500]]);
  assert.equal(r.skipped.length, 0);
});

const SAMPLES = [
  "გადახდა: 7.20 GEL • KFC • ····1111 • 2026-12-12 18:30",
  "გადახდა: 33.50 GEL • DODO'S PIZZA • ····1111 • ჰეშბექი: +0.00001111 BTC • 2026-12-12 11:05",
  'ჩარიცხვა: 1,500.00 GEL • გამომგზავნი: Some Bank • 12-12-2026 10:20:30',
  'თანხის გადარიცხვა: 350.00 GEL მიმღები: Nino Beridze 12-12-2026 16:10:20',
  'ჩარიცხვა: GEL45.00\nმაისურაძე ლევანი\n12.12.2026',
  'გასავალი: GEL120.00\nGE00***1111GEL\n11.12.2026',
  'გადახდა: GEL15.30\nCard:***2222\nspar\nდაგერიცხა: 3.10 PLUS\nსულ: 1,111.11 PLUS\n11.12.2026',
  'ჩარიცხვა: GEL 350.00\nანგარიშზე: GE00LB07***00\n12.12.2026',
  'საბარათე ოპერაცია: GEL 25.00\nბარათი:  / ....3333\nMagti\nთარიღი: 11/12/2026\nსულ ხელმისაწვდომი ნაშთი:\nGEL 1,111.22',
  'საბარათე ოპერაცია: GEL 60.00\nბარათი:  / ....3333\nTEGETA MOTORS\nთარიღი: 10/12/2026\nსულ ხელმისაწვდომი ნაშთი:\nGEL 1,136.22',
];
const EXPECTED = [
  ['KFC', 720, 'cafe', '2026-12-12'],
  ["DODO'S PIZZA", 3350, 'cafe', '2026-12-12'],
  ['Some Bank', 150000, 'transferIn', '2026-12-12'],
  ['მაისურაძე ლევანი', 4500, 'transferIn', '2026-12-12'],
  ['გადარიცხვა', 12000, 'transfer', '2026-12-11'],
  ['spar', 1530, 'market', '2026-12-11'],
  ['Magti', 2500, 'telecom', '2026-12-11'],
  ['TEGETA MOTORS', 6000, 'car', '2026-12-10'],
];
const rows = (r: ReturnType<typeof parseSms>) => r.items.map((i) => [i.name, i.amount, i.category, i.date]);

test('ჰეშ ბანკის, საქართველოს ბანკისა და ლიბერთის ქართული SMS-ები', () => {
  for (const s of SAMPLES) assert.equal(looksLikeBankSms(s), true, s);
  // საკუთარი გადარიცხვა ამოიცნობა იმავე დღის იმავე თანხის ჩარიცხვით, სახელის გარეშეც
  for (const sep of ['\n', '\n\n', '\n---\n']) assert.deepEqual(rows(parseSms(SAMPLES.join(sep), '2026-12-24')), EXPECTED, JSON.stringify(sep));
  assert.deepEqual(rows(parseSms([...SAMPLES].reverse().join('\n'), '2026-12-24')), [...EXPECTED].reverse());
});

test('საკუთარ სახელზე გადარიცხვა ხარჯი არ არის, სხვაზე კი არის', () => {
  const s = SAMPLES[3];
  assert.equal(parseSms(s, '2026-12-24', {}, ['ბერიძე ნინო']).skipped[0].reason, 'own');
  const other = parseSms(s, '2026-12-24', {}, ['ლევან მაისურაძე']).items[0];
  assert.deepEqual([other.name, other.amount, other.transfer], ['Nino Beridze', 35000, true]);
  // სხვისგან მიღებული იგივე თანხა ხარჯს არ აუქმებს
  assert.equal(parseSms('გასავალი: GEL45.00\nGE00***1111GEL\n12.12.2026\n' + SAMPLES[4], '2026-12-24').items.length, 2);
});

test('გადარიცხვა „სხვაში“ აღარ ხვდება, ხელფასი კი შემოსავლად რჩება', () => {
  const category = (s: string, learned = {}) => parseSms(s, '2026-12-24', learned).items[0].category;
  assert.equal(category(SAMPLES[3]), 'transfer');
  assert.equal(category(SAMPLES[3], { 'nino beridze': 'other' }), 'transfer');
  assert.equal(category(SAMPLES[3], { 'nino beridze': 'home' }), 'home');
  assert.equal(category('Salary deposit: GEL 900.00\n24.12.2026'), 'income');
  // უსახელო ბარათით გადახდა გადარიცხვა არ არის
  assert.equal(category('გადახდა: GEL 9.00\nბარათი: ***2222\n24.12.2026'), 'unknown');
});

test('მაღაზიის სახელი კატეგორიას ამბობს', () => {
  const names: Record<string, string> = {
    'BEAUTY SALON': 'beauty', 'BARBERSHOP N1': 'beauty', 'KOSMETIKA': 'beauty',
    'MEDICAL UNIVERSITY': 'education', 'KINDERGARTEN': 'education', 'UNIVERSITY CLINIC': 'health',
    'BOOKING.COM': 'travel', 'AIRBNB': 'travel', 'HOTEL TBILISI': 'travel', 'TURKISH AIRLINES': 'travel',
    'AMAZON': 'other', 'AMAZON PRIME': 'fun', 'TEMU.COM': 'other', 'SHEIN': 'clothes', 'BIBLUSI': 'fun',
    'VETERINARI': 'health', 'PET SHOP': 'market',
    // მსგავსი სახელები ძველ ადგილას რჩება
    'SPAR': 'market', 'BOLT': 'transport', 'JETSHR': 'transport', 'NOVA BAR': 'cafe', 'ZOOMMER': 'home', 'AVTOSALONI': 'car',
  };
  for (const [name, category] of Object.entries(names)) {
    assert.equal(parseSms(`Payment: GEL 10.00 Card: ***1234 ${name} 20/12/2026`, '2026-12-24').items[0].category, category, name);
  }
});

test('შუამავლის მერე ნამდვილი ობიექტი წერია', () => {
  const read = (name: string, learned = {}) => parseSms(`Purchase: GEL 25.00\nCard:***2222\n${name}\n10.12.2026`, '2026-12-10', learned).items.map((e) => [e.name, e.category]);
  assert.deepEqual(read('KEEPZ.ME LLC*GRINVOSH', { 'keepz.me llc*grinvosh': 'fun' }), [['GRINVOSH', 'car']]);
  assert.deepEqual(read('Keepz.me * Cafe Leila'), [['Cafe Leila', 'cafe']]);
  assert.deepEqual(read('KEEPZ.ME LLC'), [['KEEPZ.ME LLC', null]]);
  assert.deepEqual(read('GOOGLE*YOUTUBE'), [['GOOGLE*YOUTUBE', 'fun']]);
});

test('მომსახურების გადახდა: სახელში მხოლოდ კომპანია რჩება', () => {
  const read = (body: string) => run(`გადახდა: GEL1.00\n${body}\n20.12.2026`);
  for (const body of ['სერვისი: სელფი\nიდენტიფიკატორი: 500000000', 'სერვისი: სელფი, იდენტიფიკატორი: 500000000', 'სერვისი: სელფი იდენტიფიკატორი 500000000', 'ბარათი: ***2222\nსერვისი: სელფი\nაბონენტის ნომერი: 500000000'])
    assert.deepEqual(read(body), ['სელფი|1|telecom|2026-12-20'], body);
  assert.deepEqual(read('Servisi: Magti\nIdentifikatori: 500000000'), ['Magti|1|telecom|2026-12-20']);
  assert.deepEqual(read('Service: Silknet\nIdentifier: 500000000'), ['Silknet|1|telecom|2026-12-20']);
  assert.deepEqual(read('ავტოსერვისი'), ['ავტოსერვისი|1|car|2026-12-20']);
});
