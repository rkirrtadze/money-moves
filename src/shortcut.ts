import { CURRENCIES } from './currencies.ts';
import { HISTORY_HEAD, HISTORY_MARK, HISTORY_MONTHS } from './history.ts';

/** ვისი სახელით ირთვება მოქმედება: Shortcuts აპს ამ სამით პოულობს. Sideloadly identifier-ს ცვლის, ამიტომ ტელეფონზე იკითხება. */
export type AppIdentity = { bundleId: string; teamId: string };

/** embedded.mobileprovision ხელმოწერილი ფაილია, შიგნით ჩვეულებრივი plist ტექსტით */
export function readIdentity(profile: string): AppIdentity | null {
  const teamId = /<key>TeamIdentifier<\/key>\s*<array>\s*<string>([A-Z0-9]+)<\/string>/.exec(profile)?.[1];
  const appId = /<key>application-identifier<\/key>\s*<string>[A-Z0-9]+\.([A-Za-z0-9.-]+)<\/string>/.exec(profile)?.[1];
  return teamId && appId ? { teamId, bundleId: appId } : null;
}

type Plist = string | number | boolean | Plist[] | { [key: string]: Plist };

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function toXml(value: Plist): string {
  if (typeof value === 'string') return `<string>${escape(value)}</string>`;
  if (typeof value === 'number') return `<integer>${value}</integer>`;
  if (typeof value === 'boolean') return value ? '<true/>' : '<false/>';
  if (Array.isArray(value)) return `<array>${value.map(toXml).join('')}</array>`;
  return `<dict>${Object.entries(value).map(([k, v]) => `<key>${escape(k)}</key>${toXml(v)}`).join('')}</dict>`;
}

/** რასაც Shortcuts ახალ Shortcut-ს თავად უწერს. ცარიელ სიაზე „Receive No“ ჩანს და SMS მოქმედებამდე შეიძლება ვერ მივიდეს. */
const INPUT = [
  'WFAppContentItem', 'WFAppStoreAppContentItem', 'WFArticleContentItem', 'WFContactContentItem', 'WFDateContentItem',
  'WFEmailAddressContentItem', 'WFFolderContentItem', 'WFGenericFileContentItem', 'WFImageContentItem', 'WFiTunesProductContentItem',
  'WFLocationContentItem', 'WFDCMapsLinkContentItem', 'WFAVAssetContentItem', 'WFPDFContentItem', 'WFPhoneNumberContentItem',
  'WFRichTextContentItem', 'WFSafariWebPageContentItem', 'WFStringContentItem', 'WFURLContentItem',
];

const CODES = ['GEL', ...CURRENCIES].join('|');
/** თანხა ვალუტით, „GEL20.00“ ან „20.00 USD“: რიცხვის გარეშე „try“ და „all“ ჩვეულებრივი სიტყვებია */
export const MONEY_PATTERN = String.raw`(?i)(?<!\p{L})(?:${CODES})\s?\d|\d\s?(?:${CODES})(?!\p{L})`;

const MATCH = '3F7C52A8-9D14-4E6B-A2C7-61B80D5E93F4';
const IF = 'C81D06B5-47AF-4B29-8E53-F2096A7DC41E';

/** ტექსტი, რომელშიც ცვლადებია ჩასმული: ცვლადის ადგილას \uFFFC წერია */
function token(...parts: (string | { [key: string]: Plist })[]): Plist {
  let string = '';
  const attachmentsByRange: { [range: string]: Plist } = {};
  for (const part of parts) {
    if (typeof part === 'string') { string += part; continue; }
    attachmentsByRange[`{${string.length}, 1}`] = part;
    string += '\uFFFC';
  }
  return { WFSerializationType: 'WFTextTokenString', Value: { string, attachmentsByRange } };
}
const attachment = (value: Plist): Plist => ({ WFSerializationType: 'WFTextTokenAttachment', Value: value });
const output = (uuid: string, name: string) => ({ Type: 'ActionOutput', OutputName: name, OutputUUID: uuid });
const action = (id: string, parameters: { [key: string]: Plist }): Plist => ({ WFWorkflowActionIdentifier: id, WFWorkflowActionParameters: parameters });

/** inside სრულდება მხოლოდ მაშინ, თუ ტექსტში ვალუტიანი თანხაა */
const ifMoney = (text: Plist, inside: Plist[]): Plist[] => [
  action('is.workflow.actions.text.match', { UUID: MATCH, WFMatchTextPattern: MONEY_PATTERN, WFMatchTextCaseSensitive: false, text }),
  action('is.workflow.actions.conditional', {
    GroupingIdentifier: IF,
    WFControlFlowMode: 0,
    // 100 = „has any value“
    WFCondition: 100,
    WFInput: { Type: 'Variable', Variable: attachment(output(MATCH, 'Matches')) },
  }),
  ...inside,
  action('is.workflow.actions.conditional', { GroupingIdentifier: IF, WFControlFlowMode: 2 }),
];

const saveSms = ({ bundleId, teamId }: AppIdentity, text: Plist): Plist => action(`${bundleId}.SaveSmsIntent`, {
  UUID: 'A4E1B7C3-52D6-4F0E-8E19-7B6F2C9D1A40',
  ShowWhenRun: false,
  AppIntentDescriptor: { AppIntentIdentifier: 'SaveSmsIntent', BundleIdentifier: bundleId, Name: 'MoneyMoves', TeamIdentifier: teamId },
  text,
});

const workflow = (rest: { [key: string]: Plist }): string =>
  `<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0">${toXml({
    WFWorkflowClientVersion: '3612.0.1.1',
    WFWorkflowMinimumClientVersion: 1106,
    WFWorkflowMinimumClientVersionString: '1106',
    WFWorkflowIcon: { WFWorkflowIconStartColor: 463140863, WFWorkflowIconGlyphNumber: 61467 },
    WFWorkflowHasOutputFallback: false,
    WFWorkflowInputContentItemClasses: INPUT,
    WFWorkflowOutputContentItemClasses: [],
    WFWorkflowTypes: ['WFWorkflowTypeShowInSearch'],
    WFQuickActionSurfaces: [],
    ...rest,
  })}</plist>`;

/**
 * მზა Shortcut: Match Text ტექსტში ვალუტიან თანხას ეძებს და SMS „SMS-ის ჩაწერას“ მხოლოდ მაშინ გადაეცემა, თუ იპოვა.
 * კოდებსა და პირად მიმოწერას აპი ვერ ხედავს: ისინი Shortcut-ში ჩერდება.
 * ტრიგერის ფილტრი ცარიელი ვერ იქნება და iPhone მხოლოდ ერთ „Message contains“-ს იღებს, ამიტომ იქ წერტილია და ვალუტებს მოქმედება ამოწმებს.
 */
export function buildShortcut(app: AppIdentity): string {
  const sms = token({ Type: 'ExtensionInput' });
  return workflow({
    WFWorkflowHasShortcutInputVariables: true,
    WFWorkflowTriggers: [{
      WFTriggerIdentifier: 'WFMessageTrigger',
      WFTriggerUUID: '6D0C2F0E-8B1B-4B53-9C0B-3C0E5A7D9F21',
      WFTriggerSerializedParameters: {
        WFMessageConditions: {
          WFSerializationType: 'WFContentPredicateTableTemplate',
          Value: {
            WFContentPredicateBoundedDate: false,
            WFActionParameterFilterPrefix: 1,
            WFActionParameterFilterTemplates: [{ Operator: 1, Property: 'Message', Removable: false, Values: { Text: '.' } }],
          },
        },
      },
    }],
    WFWorkflowActions: ifMoney(sms, [saveSms(app, sms)]),
  });
}

const FIND = '0B9E4D27-6C1A-4F58-9D3E-A17C52F60B84';
const LOOP = '5E2A91C6-D83B-47F0-B6A4-9C0D7E13F258';
const DAY = '91F4C0AE-27B5-4D6C-8A39-E5D2036B7C1F';
const LINE = 'D7A3586E-0F92-4C1B-95E8-4B6A1C7D20F9';
const ALL = '28C6F1B9-E4A0-4573-8D2F-70B95E3CA64D';

/**
 * მეორე Shortcut, ხელით გასაშვები: ბოლო თვეების შეტყობინებებიდან თანხიანებს თავისი მოსვლის დროით ერთ ტექსტად აგროვებს (history.ts კითხულობს).
 * შემოწმება აქაც აპამდეა, და „SMS-ის ჩაწერა“ ერთხელ ეშვება, თუნდაც ვერაფერი იპოვოს.
 * მოქმედებისა და თვისებების სახელები iOS 27-ისაა: Find Message უფრო ადრე არ არსებობდა.
 */
export function buildHistoryShortcut(app: AppIdentity): string {
  const item = (property: string) => ({ Type: 'Variable', VariableName: 'Repeat Item', Aggrandizements: [{ Type: 'WFPropertyVariableAggrandizement', PropertyName: property }] });
  return workflow({
    WFWorkflowHasShortcutInputVariables: false,
    WFWorkflowActions: [
      action('com.apple.MobileSMS.MessageEntity', {
        UUID: FIND,
        AppIntentDescriptor: { AppIntentIdentifier: 'MessageEntity', BundleIdentifier: 'com.apple.MobileSMS', Name: 'Messages', TeamIdentifier: '0000000000' },
        WFContentItemFilter: {
          WFSerializationType: 'WFContentPredicateTableTemplate',
          Value: {
            WFActionParameterFilterPrefix: 1,
            WFContentPredicateBoundedDate: false,
            // 1001 = „is in the last“, 8 = თვე
            WFActionParameterFilterTemplates: [{ Property: 'date', Operator: 1001, Removable: true, Values: { Number: HISTORY_MONTHS, Unit: 8 } }],
          },
        },
        // თუ iPhone-მა სია სადმე მოჭრა, ახლები მაინც დარჩება
        WFContentItemSortProperty: 'date',
        WFContentItemSortOrder: 'Latest First',
        WFContentItemLimitEnabled: false,
      }),
      action('is.workflow.actions.repeat.each', { GroupingIdentifier: LOOP, WFControlFlowMode: 0, WFInput: attachment(output(FIND, 'Message')) }),
      ...ifMoney(token(item('body')), [
        action('is.workflow.actions.format.date', { UUID: DAY, WFDateFormatStyle: 'ISO 8601', WFISO8601IncludeTime: true, WFDate: token(item('date')) }),
        action('is.workflow.actions.gettext', { UUID: LINE, WFTextActionText: token(HISTORY_MARK, output(DAY, 'Formatted Date'), '\n', item('body')) }),
        action('is.workflow.actions.appendvariable', { WFVariableName: 'SMS', WFInput: attachment(output(LINE, 'Text')) }),
      ]),
      action('is.workflow.actions.repeat.each', { GroupingIdentifier: LOOP, WFControlFlowMode: 2 }),
      action('is.workflow.actions.gettext', { UUID: ALL, WFTextActionText: token(`${HISTORY_HEAD}\n`, { Type: 'Variable', VariableName: 'SMS' }) }),
      saveSms(app, token(output(ALL, 'Text'))),
    ],
  });
}
