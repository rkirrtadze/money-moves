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

/** მხოლოდ ამ სიტყვიანი SMS-ები გადაეცემა აპს, დანარჩენს (კოდებს, პირად მიმოწერას) ის ვერ ხედავს */
const WATCHED = [
  { code: 'GEL', id: '6D0C2F0E-8B1B-4B53-9C0B-3C0E5A7D9F21' },
  { code: 'USD', id: 'B2A7D9E4-31C6-4F58-A0D3-5E8B71C4F602' },
  { code: 'EUR', id: 'E95F0B13-7C2D-4A86-B6E1-92D4A8370C5B' },
];

/**
 * მზა Shortcut: ვალუტის კოდიანი SMS-ის ტექსტი „SMS-ის ჩაწერას“ გადაეცემა.
 * iPhone ერთ ტრიგერში მხოლოდ ერთ „Message contains“-ს იღებს, ამიტომ თითო ვალუტას თავისი ტრიგერი აქვს.
 * ორვალუტიანი SMS ორჯერ მოდის: მეორეს dropRepeats აგდებს.
 */
export function buildShortcut({ bundleId, teamId }: AppIdentity): string {
  return `<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0">${toXml({
    WFWorkflowClientVersion: '3612.0.1.1',
    WFWorkflowMinimumClientVersion: 1106,
    WFWorkflowMinimumClientVersionString: '1106',
    WFWorkflowIcon: { WFWorkflowIconStartColor: 463140863, WFWorkflowIconGlyphNumber: 61467 },
    WFWorkflowHasShortcutInputVariables: true,
    WFWorkflowHasOutputFallback: false,
    WFWorkflowInputContentItemClasses: INPUT,
    WFWorkflowOutputContentItemClasses: [],
    WFWorkflowTypes: ['WFWorkflowTypeShowInSearch'],
    WFQuickActionSurfaces: [],
    WFWorkflowTriggers: WATCHED.map(({ code, id }) => ({
      WFTriggerIdentifier: 'WFMessageTrigger',
      WFTriggerUUID: id,
      WFTriggerSerializedParameters: {
        WFMessageConditions: {
          WFSerializationType: 'WFContentPredicateTableTemplate',
          Value: {
            WFContentPredicateBoundedDate: false,
            WFActionParameterFilterPrefix: 1,
            WFActionParameterFilterTemplates: [{ Operator: 1, Property: 'Message', Removable: false, Values: { Text: code } }],
          },
        },
      },
    })),
    WFWorkflowActions: [{
      WFWorkflowActionIdentifier: `${bundleId}.SaveSmsIntent`,
      WFWorkflowActionParameters: {
        UUID: 'A4E1B7C3-52D6-4F0E-8E19-7B6F2C9D1A40',
        ShowWhenRun: false,
        AppIntentDescriptor: { AppIntentIdentifier: 'SaveSmsIntent', BundleIdentifier: bundleId, Name: 'MoneyMoves', TeamIdentifier: teamId },
        text: {
          WFSerializationType: 'WFTextTokenString',
          Value: {
            string: '\uFFFC',
            attachmentsByRange: { '{0, 1}': { Type: 'ExtensionInput' } },
          },
        },
      },
    }],
  })}</plist>`;
}
