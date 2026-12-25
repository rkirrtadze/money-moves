import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildShortcut, readIdentity } from '../src/shortcut.ts';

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

test('Shortcut ერთ ტრიგერს და ამ აპის მოქმედებას შეიცავს', () => {
  const xml = buildShortcut({ bundleId: 'com.example.app', teamId: 'ABCDE12345' });
  assert.equal(xml.split('WFMessageTrigger<').length, 2);
  assert.ok(xml.includes('<string>com.example.app.SaveSmsIntent</string>'));
  assert.ok(xml.includes('<key>TeamIdentifier</key><string>ABCDE12345</string>'));
  assert.ok(xml.includes('<string>WFStringContentItem</string>'));
  assert.ok(xml.includes('<key>Text</key><string>.</string>'));
});
