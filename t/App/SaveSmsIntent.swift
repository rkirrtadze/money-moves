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
  private static let money = ["GEL", "₾", "ლარი", "lari", "USD", "$", "დოლარი", "EUR", "€", "ევრო"]

  func perform() async throws -> some IntentResult {
    guard Self.money.contains(where: { text.localizedCaseInsensitiveContains($0) }) else { return .result() }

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
