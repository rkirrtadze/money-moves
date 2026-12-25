import XCTest
final class T: XCTestCase {
  func dump(_ n: String, _ a: XCUIApplication) { print("@@ == \(n)"); for l in a.debugDescription.split(separator: "\n") where l.contains("label:") || l.contains("value:") { print("@@ " + l.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: "0x[0-9a-f]+, ", with: "", options: .regularExpression)) } }
  func testIt() {
    let a = XCUIApplication(); a.launch(); a.buttons["Share"].tap(); sleep(6)
    dump("sheet", a)
    let c = a.descendants(matching: .any).matching(NSPredicate(format: "label == 'Shortcuts'")).firstMatch
    XCTAssert(c.waitForExistence(timeout: 10)); c.tap(); sleep(7)
    let s = XCUIApplication(bundleIdentifier: "com.apple.shortcuts"); dump("import", s)
    for n in ["Continue", "Add Shortcut"] { let b = s.buttons[n].firstMatch; if b.waitForExistence(timeout: 6) { b.tap(); sleep(4); dump("after \(n)", s) } }
    let t = s.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'MoneyMoves'")).firstMatch
    if t.waitForExistence(timeout: 5) { t.press(forDuration: 1.5); sleep(2); dump("menu", s)
      let e = s.buttons["Edit"].firstMatch; if e.exists { e.tap(); sleep(5); dump("editor", s) } }
    let p = s.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS[c] 'message' OR label CONTAINS[c] 'When '")).firstMatch
    if p.exists { p.tap(); sleep(4); dump("trigger", s) }
    sleep(4)
  }
}
