import SwiftUI
@main struct A: App { var body: some Scene { WindowGroup { Button("Share") { share() } } }
  func share() {
    let f = FileManager.default.temporaryDirectory.appending(path: "MoneyMoves.shortcut")
    try? FileManager.default.removeItem(at: f)
    try! FileManager.default.copyItem(at: Bundle.main.url(forResource: "MoneyMoves", withExtension: "shortcut")!, to: f)
    let s = UIApplication.shared.connectedScenes.first as! UIWindowScene
    s.windows.first!.rootViewController!.present(UIActivityViewController(activityItems: [f], applicationActivities: nil), animated: true)
  }
}
