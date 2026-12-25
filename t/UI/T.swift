import XCTest
final class T: XCTestCase {
  func dump(_ n: String, _ a: XCUIApplication) { print("@@ \(n)"); for e in a.descendants(matching: .any).allElementsBoundByIndex.prefix(140) where !e.label.isEmpty { print("@@ \(e.elementType.rawValue) \(e.label)") } }
  func testIt() {
    let a = XCUIApplication(); a.launch(); a.buttons["Share"].tap(); sleep(6)
    dump("sheet", a)
    let c = a.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'Shortcuts'")).firstMatch
    XCTAssert(c.waitForExistence(timeout: 10)); c.tap(); sleep(7)
    let s = XCUIApplication(bundleIdentifier: "com.apple.shortcuts"); dump("import", s)
    for n in ["Continue", "Add Shortcut"] { let b = s.buttons[n].firstMatch; if b.waitForExistence(timeout: 6) { b.tap(); sleep(4); dump("after \(n)", s) } }
    let t = s.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'MoneyMoves'")).firstMatch
    if t.waitForExistence(timeout: 5) { t.press(forDuration: 1.5); sleep(2); dump("menu", s)
      let e = s.buttons["Edit"].firstMatch; if e.exists { e.tap(); sleep(5); dump("editor", s) } }
    sleep(4)
  }
}
