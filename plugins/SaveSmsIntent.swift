import AppIntents
import Foundation

/// The action Shortcuts runs when a message arrives. It works in the background, with the phone
/// locked too, and only leaves the text in Documents/sms-inbox; src/inbox.ts picks it up.
struct SaveSmsIntent: AppIntent {
  static let title: LocalizedStringResource = "SMS-ის ჩაწერა"
  static let description = IntentDescription("ბანკის SMS-ს MoneyMoves-ში წერს. სხვა შეტყობინებებს გამოტოვებს.")
  static let openAppWhenRun = false
  static let authenticationPolicy: IntentAuthenticationPolicy = .alwaysAllowed

  @Parameter(title: "SMS")
  var text: String

  static var parameterSummary: some ParameterSummary {
    Summary("ჩაწერე \(\.$text)")
  }

  /// Messages that name no money are dropped here and never stored.
  private static let money = ["GEL", "₾", "ლარი", "lari", "USD", "$", "დოლარი", "EUR", "€", "ევრო", "£"]
  /// Other currencies of the National Bank (src/currencies.ts), only next to a number: "try" is also a word.
  private static let codes = "GBP|TRY|RUB|CHF|AED|AMD|AUD|AZN|BRL|BYN|CAD|CNY|CZK|DKK|EGP|HKD|HUF|ILS|INR|IRR|ISK|JPY|KGS|KRW|KWD|KZT|MDL|NOK|NZD|PLN|QAR|RON|RSD|SEK|SGD|TJS|TMT|UAH|UZS|ZAR"

  private static func namesMoney(_ text: String) -> Bool {
    money.contains { text.localizedCaseInsensitiveContains($0) }
      || text.range(of: "(?<!\\p{L})(?:\(codes))\\s?\\d|\\d\\s?(?:\(codes))(?!\\p{L})", options: [.regularExpression, .caseInsensitive]) != nil
  }

  func perform() async throws -> some IntentResult {
    guard Self.namesMoney(text) else { return .result() }

    let inbox = URL.documentsDirectory.appending(path: "sms-inbox", directoryHint: .isDirectory)
    try FileManager.default.createDirectory(at: inbox, withIntermediateDirectories: true)
    // The name keeps the order and the time of arrival
    let name = "\(Int(Date().timeIntervalSince1970 * 1000))-\(UUID().uuidString).txt"
    try Data(text.utf8).write(
      to: inbox.appending(path: name),
      options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication]
    )
    return .result()
  }
}
