<div align="center">

<img src="docs/logo.png" width="88" alt="MoneyMoves logo" />

# MoneyMoves

**A personal spending diary that understands Georgian.**
Say „ყავა 5 და ტაქსი 12“ or paste a bank SMS; the app works out the amounts, picks the categories and shows where the month went.

![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white)
![React Native 0.88](https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=black)
![TypeScript 6](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![SQLite](https://img.shields.io/badge/data-SQLite%20on%20the%20phone-003B57?logo=sqlite&logoColor=white)
![Language](https://img.shields.io/badge/language-Georgian-2F6FE4)

<br />

<img src="docs/screenshots/diary.jpg" width="30%" alt="The diary: the month's spending as a smile, one colour per category, with the salary and the car below" />
&nbsp;
<img src="docs/screenshots/salary.jpg" width="30%" alt="The salary pocket: what is left, how much a day and whether it lasts until the next salary" />
&nbsp;
<img src="docs/screenshots/car.jpg" width="30%" alt="The road of the month: a roadside board for every payment for the car" />

</div>

---

## Contents

- [What's inside](#whats-inside)
- [Screenshots](#screenshots)
- [Quick start](#quick-start)
- [Open it without the computer](#open-it-without-the-computer)
- [Install it as a real app](#install-it-as-a-real-app)
- [How it works](#how-it-works)
- [Privacy](#privacy)
- [Architecture](#architecture)
- [Development](#development)
- [Troubleshooting](#troubleshooting)
- [Credits](#credits)

## What's inside

One phone app with no account and no server of its own. The interface is in Georgian.

| | Way in | What happens |
| :-- | :-- | :-- |
| 🎙️ **Voice** | Tap the microphone and talk; the bottom bar turns purple with bars that follow your voice, and recording ends by itself after a pause | Several purchases in one sentence become separate entries, each with its amount and category |
| ➕ **By hand** | The **+** button | Name, amount, category and date; the category is suggested as you type |
| 💬 **Bank SMS** | Arrive by themselves through Shortcuts, or copy them and **+** → **SMS** | One or many at once; purchases, transfers and incoming money are told apart, and a message is never counted twice. If the same purchase was also spoken, the app asks whether it is one |

<details>
<summary><b>Feature highlights</b></summary>

<br />

- **Undo everywhere**: a new entry can be taken back and a deleted one restored from the message above the bottom bar.
- **Learns your categories**: change the category of a name once and the app remembers it, and offers to change the older entries of that name too.
- **Dollars and euros**: say, type or paste them; the entry is saved in lari at the National Bank of Georgia's rate for that day, with the original amount under it.
- **Spending and income**: the month's spending is the big number on the home screen and the income stands under it. Tap the income to see only incoming money. Statistics are about spending only.
- **Month against month**: pick a category to see its total for the previous month, and a dotted line in Statistics shows that month day by day. While a month is still running you see last month's total; "more" or "less" appears only once it is over.
- **Statistics**: the running total as a line you can drag along, a daily average, the biggest purchase, days without spending, weekdays and places.
- **Week, month or year**: switch the period at the top; tap a day for its entries, a month to open it.
- **Month-end forecast**: what is spent, the recurring payments still due and your usual pace add up to an estimate, with how much a day is left before last month's total. It waits for the 8th, or for enough entries.
- **What changed**: once a month is over, which categories went above the previous month and which did not, with the number of purchases behind it. While the month is running, that place in Statistics shows how much is left until the salary.
- **What is behind a number**: tap a category or a place in Statistics to see its last six months and the entries of any of them, and correct an entry right there.
- **Salary pocket**: the app finds the salary among incoming payments by itself (the word for salary in the bank SMS or its payment purpose, in Georgian, Latin letters or English, or the same sender paying a similar sum about monthly, from the second one). A pocket of banknotes gets emptier as you spend: it shows what is left, how much a day that makes and until which day it lasts. Recurring payments still due and cash withdrawals are counted in. Nothing is typed in, and there is no card until a salary is recognised.
- **Car road**: everything spent on the car this month (fuel, service, car wash, parking, insurance) is a road with a roadside board for each payment. Drag it and the car drives there and acts it out, taking petrol or a wash; a new bank SMS adds a board and the car drives to it. It only shows what is already in the diary, and there is no card in a month without car spending.
- **Recurring payments**: the app notices what repeats (internet, gym, subscriptions), asks once about each, then shows what is still to be charged this month, what is paid, what got pricier and what stopped. Any entry can also be marked by hand.
- **Own transfers don't count**: money moved between your own accounts is recognised by your name (entered in Settings) or by a matching incoming amount on the same day.
- **A home screen that smiles**: the salary is the whole arc and spending fills it with a colour per category, up to the flag. The more is spent, the flatter the smile. The eyes follow what you pick, and a new entry flies into its own colour.
- **Always dark**, with calmer motion when Reduce Motion is on.

</details>

## Screenshots

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/screenshots/voice-listening.jpg" alt="The bottom bar turned purple while listening" /><br /><sub><b>Listening</b></sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/voice-result.jpg" alt="After speaking: petrol 60 lari and coffee 5 lari rise above the bottom bar" /><br /><sub><b>What it understood</b></sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/add.jpg" alt="Adding an entry by hand" /><br /><sub><b>Adding by hand</b></sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/months.jpg" alt="Choosing a month from columns with totals" /><br /><sub><b>Choosing a month</b></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><img src="docs/screenshots/statistics.jpg" alt="Spending through the month compared with the previous one" /><br /><sub><b>Statistics</b></sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/category.jpg" alt="One category: its six months, the average and the entries" /><br /><sub><b>One category</b></sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/forecast.jpg" alt="The month-end estimate and what it is made of" /><br /><sub><b>Month-end forecast</b></sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/recurring.jpg" alt="Recurring payments: what is still due and what is paid" /><br /><sub><b>Recurring payments</b></sub></td>
  </tr>
</table>

> The names and amounts in the screenshots are made up.

## Quick start

You need [Node.js](https://nodejs.org) LTS on the computer and **Expo Go** on the phone.

```bash
git clone https://github.com/rkirrtadze/money-moves.git
cd money-moves
npm install
npm start
```

Scan the QR code: with the camera on an iPhone, from Expo Go on Android. The phone and the computer must be on the same Wi-Fi.

In Windows PowerShell use `npm.cmd` instead of `npm` if scripts are blocked.

### Turn on the voice

iPhone dictation has no Georgian, so the app records the phrase and Google's Gemini turns it into text.

1. Create a free key in [Google AI Studio](https://aistudio.google.com/apikey).
2. In the app open **პარამეტრები** (Settings) → **ხმით ჩაწერა** and paste it.

The key is stored in the phone's Keychain and never goes into the code. Everything else works without it.

## Open it without the computer

The app can be published to Expo's servers (EAS Update) and opened in Expo Go from any network.

```mermaid
flowchart LR
    A["npm run publish:phone"] -->|JavaScript and images| B["EAS Update"]
    B -->|any network| C["📱 Expo Go"]
    C --> D[("Diary stays<br/>on the phone")]
```

```bash
npx eas-cli@latest login        # once
npx eas-cli@latest init         # once: links the project to your Expo account
npm run publish:phone           # after every change
```

Then open `exp://u.expo.dev/<projectId>?channel-name=phone` on the phone. Expo Go opens a published project only for the account that owns it, so sign in there with the same one.

> [!NOTE]
> Expo Go keeps the published app's data apart from the one started from the computer.

## Install it as a real app

Expo Go can't take messages from Shortcuts; the installed app can. The **iPhone app** workflow in GitHub Actions builds an unsigned `MoneyMoves.ipa` on a cloud Mac, so no Mac of your own is needed.

1. Run the workflow (**Actions** → **iPhone app** → **Run workflow**) and download the `MoneyMoves-ipa` artifact.
2. Install the file with [Sideloadly](https://sideloadly.io) and your own Apple ID. A free Apple ID signs an app for 7 days; Sideloadly can renew it.
3. In the app open **პარამეტრები** (Settings) → **ბანკის SMS-ები** and press **Shortcut-ის დაყენება**. The app makes the shortcut, with its automation, and hands it to Shortcuts; add it there and turn it on once.

> iPhones only accept signed shortcuts, and signing needs a Mac, so the app sends the shortcut to [Shortcuty](https://github.com/Shortcuty/Signing-Server-API-Documentation) to be signed. It contains the app's name, bundle identifier and Apple team identifier, never messages or entries.

The installed app also picks up what `npm run publish:phone` publishes. Only a change in native code (a new native package, `plugins/`, the icon) needs a new `.ipa`.

## How it works

### From a phrase to an entry

```mermaid
flowchart LR
    V["🎙️ Voice"] --> G["Gemini<br/>speech to text"]
    G --> P["Phrase parser<br/>numbers, names, dates"]
    S["💬 Bank SMS"] --> Q["SMS parser<br/>on the phone"]
    F["➕ Form"] --> C
    P --> C{"Category known?"}
    Q --> C
    C -->|"yes: dictionary or learned"| D[("SQLite")]
    C -->|"no: saved as Other"| D
    D -.->|the name only| A["Gemini<br/>picks from the list"]
    A -.-> D
```

Parsing amounts, dates and bank messages happens on the phone. If the amount in a phrase is unclear, the form opens with what was understood instead of guessing.

### What a bank SMS becomes

| Message | Saved as |
| :-- | :-- |
| Card payment | Spending, category from the shop's name |
| Transfer to a person | Spending under their name, category **გადარიცხვა** (Transfer) unless you taught the app another one for that name |
| Transfer that names nobody | Spending, category **გადარიცხვა** (Transfer) |
| Card payment that names no shop | Spending, category **უცნობი** (Unknown) until you pick one |
| Incoming money | Income, category **ჩარიცხვა** (Received); a salary stays **შემოსავალი** (Income) |
| Any of the 42 currencies the National Bank quotes | Spending or income in lari, at the National Bank's rate for that day |
| Refund from a shop | Taken off the purchase it belongs to; skipped with a note if that purchase isn't in the diary |
| Between your own accounts, cash, currencies without a rate | Skipped, with a note saying so |

iOS doesn't let apps read SMS. In the installed app a Shortcuts automation hands each message over instead:

```mermaid
flowchart LR
    M["💬 New SMS"] --> S["Shortcuts<br/>automation"]
    S --> I["App action in the background<br/>keeps texts that name money"]
    I --> F[("sms-inbox<br/>on the phone")]
    F -->|"when the app opens"| Q["SMS parser"]
    Q --> D[("SQLite")]
```

In Expo Go, copy the messages and paste them together.

## Privacy

| | Where it is |
| :-- | :-- |
| 📒 **The diary** | In SQLite on the phone. There is no account, sync or backup yet: deleting the app deletes the diary |
| 💬 **SMS text** | Read on the phone and not sent anywhere. What Shortcuts hands over is deleted once it is in the diary |
| 🎙️ **Recordings** | Sent to Gemini with your own key, only to be turned into text |
| 🏷️ **Unknown names** | A shop's name the app doesn't know goes to Gemini to choose a category; amounts and the diary don't |
| 💱 **Exchange rates** | Come from the National Bank of Georgia; the request holds only a date |
| 🔑 **The key** | In the iOS Keychain |

## Architecture

```mermaid
flowchart TB
    UI["<b>src/ui</b><br/>screens, sheets, motion"]
    Hooks["<b>src/hooks</b><br/>state and actions"]
    Logic["<b>src</b>: parser · summary · stats<br/>plain functions, no React"]
    Data["<b>src/db</b><br/>SQLite and migrations"]
    AI["<b>src/speech · src/gemini</b><br/>recording and recognition"]
    UI --> Hooks
    UI --> Logic
    Hooks --> Logic
    Hooks --> Data
    Hooks --> AI
```

| | |
| :-- | :-- |
| Framework | Expo SDK 58, React Native 0.88, React 19 |
| Language | TypeScript 6 |
| Data | expo-sqlite, versioned with `PRAGMA user_version` |
| Motion | Reanimated 4, Gesture Handler |
| Drawing | react-native-svg, own components (no UI kit) |
| Voice | expo-audio, Gemini |
| Tests | `node:test` for the logic, Jest and Testing Library for the screens on a real SQLite |

### Repository layout

```text
.
├── App.tsx                 Fonts and the first screen
├── src/
│   ├── parser/             Georgian phrases, numbers, bank SMS, categories
│   ├── hooks/              Entries, voice, clipboard, messages
│   ├── ui/                 Diary, statistics, sheets, theme, motion
│   ├── db.ts               SQLite (db.web.ts: localStorage, for a look in the browser)
│   ├── migrations.ts       Database versions
│   ├── rates.ts            National Bank exchange rates
│   ├── salary.ts           Finds the salary; what is left, the next payday, will it last
│   ├── car.ts              The car's expenses of a month, by kind
│   ├── recurring.ts        Which payments repeat and when the next one is due
│   ├── summary.ts          Month totals and comparison
│   └── stats.ts            Statistics
├── plugins/                The Shortcuts action (Swift) and its Expo config plugin
├── assets/                 Fonts, shop logos, icons
├── docs/                   Images in this README
└── tests/                  Logic tests, and screens in tests/ui
```

Three rules that keep old data safe:

- **Money is a whole number of tetri**, never a fraction of a lari. A foreign currency entry also keeps its own amount and rate; entered offline, it uses the last known rate until the real one arrives.
- **Migrations are only added.** To change a table, append a step to `MIGRATIONS`; released steps stay as they are.
- **`slug` in `app.json` stays as it is.** Expo Go separates data by `slug`, so renaming it would hide existing entries.

## Development

```bash
npm start            # Expo Go
npm run web          # a quick look in the browser
npm run check        # types, ESLint and all tests
npm run test:logic   # parser, totals, statistics, migrations
npm run test:ui      # the screens
```

GitHub runs `npm run check` on every pull request.

A new word for a category goes into `src/parser/categories.ts`, a new shop into `src/parser/sms.ts`. Use made-up names and amounts in tests.

## Troubleshooting

<details>
<summary><b>Expo Go can't reach the computer</b></summary>

<br />

Check that both are on the same Wi-Fi and that Windows Firewall allows Node.js on private networks. If the network blocks it, run `npm start -- --tunnel`, or [publish the app](#open-it-without-the-computer).

</details>

<details>
<summary><b>Expo Go says the project is incompatible</b></summary>

<br />

The project needs an Expo Go that supports SDK 58. Update Expo Go from the store.

</details>

<details>
<summary><b>The voice doesn't work</b></summary>

<br />

Check the microphone permission, the internet connection and the key in **პარამეტრები** → **ხმით ჩაწერა**. The free Gemini plan has a limit; if it is reached, wait a little or add the entry with **+**.

</details>

## Credits

- **AFChunky** font: [Rubik](https://github.com/googlefonts/rubik) and [FiraGO](https://github.com/bBoxType/FiraGO) merged into one file, SIL Open Font License 1.1 ([licences](assets/fonts/)).
