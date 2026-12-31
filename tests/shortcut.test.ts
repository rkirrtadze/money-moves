import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CURRENCIES } from '../src/currencies.ts';
import { buildShortcut, MONEY_PATTERN, readIdentity } from '../src/shortcut.ts';

const profile = (appId: string) => `0\u0082binary<?xml version="1.0"?><plist><dict>
<key>ApplicationIdentifierPrefix</key>
<array>
<string>ABCDE12345</string>
</array>
<key>Entitlements</key>
<dict>
  <key>application-identifier</key>
  <string>${appId}</string>
  <key>com.apple.developer.team-identifier</key>
  <string>ABCDE12345</string>
</dict>
<key>TeamIdentifier</key>
<array>
  <string>ABCDE12345</string>
</array></dict></plist>\u0000\u00ff`;

test('აპის იდენტიფიკატორი ხელმოწერიდან იკითხება, Sideloadly-ს შეცვლილიც', () => {
  assert.deepEqual(readIdentity(profile('ABCDE12345.com.example.app.ABCDE12345')), { teamId: 'ABCDE12345', bundleId: 'com.example.app.ABCDE12345' });
  assert.equal(readIdentity(profile('ABCDE12345.*')), null);
  assert.equal(readIdentity('სხვა ფაილი'), null);
});

test('Shortcut ერთ ტრიგერს, ერთ ფილტრს და ამ აპის მოქმედებას შეიცავს', () => {
  const xml = buildShortcut({ bundleId: 'com.example.app', teamId: 'ABCDE12345' });
  assert.equal(xml.split('WFMessageTrigger<').length, 2);
  assert.ok(xml.includes('<string>com.example.app.SaveSmsIntent</string>'));
  assert.ok(xml.includes('<key>TeamIdentifier</key><string>ABCDE12345</string>'));
  assert.ok(xml.includes('<string>WFStringContentItem</string>'));
  assert.deepEqual([...xml.matchAll(/<key>Text<\/key><string>(.+?)<\/string>/g)].map((m) => m[1]), ['.']);
});

test('ტელეფონის მოქმედება იმავე ვალუტებს ცნობს, რასაც აპი', () => {
  const swift = readFileSync(new URL('../plugins/SaveSmsIntent.swift', import.meta.url), 'utf8');
  const codes = /codes = "([A-Z|]+)"/.exec(swift)![1].split('|');
  assert.deepEqual([...codes, 'USD', 'EUR'].sort(), [...CURRENCIES].sort());
});

test('აპს მხოლოდ ვალუტიანი SMS გადაეცემა: შემოწმება მოქმედებამდეა', () => {
  const xml = buildShortcut({ bundleId: 'com.example.app', teamId: 'ABCDE12345' });
  const order = [...xml.matchAll(/<key>WFWorkflowActionIdentifier<\/key><string>(.+?)</g)].map((m) => m[1]);
  assert.deepEqual(order, ['is.workflow.actions.text.match', 'is.workflow.actions.conditional', 'com.example.app.SaveSmsIntent', 'is.workflow.actions.conditional']);
  const uuid = /<key>UUID<\/key><string>(.+?)</.exec(xml)![1];
  assert.ok(xml.includes(`<key>OutputUUID</key><string>${uuid}</string>`));

  // iPhone-ის რეგექსი (?i)-ით იწყება, JavaScript-ს იგივე ალმით ეწერება
  const money = new RegExp(MONEY_PATTERN.replace('(?i)', ''), 'iu');
  for (const code of ['GEL', ...CURRENCIES]) {
    assert.ok(money.test(`Purchase: ${code}20.00\nCard:***2222`), code);
    assert.ok(money.test(`Payment 20.00 ${code}. SHOP`), code);
  }
  for (const text of ['Your code is 123456.', 'ხვალ 5-ზე შევხვდეთ.', 'angel, 5 წუთში მოვალ.', 'Try again. 20 trying', '20 people. All good.']) assert.ok(!money.test(text), text);
});
