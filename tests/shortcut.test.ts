import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CURRENCIES } from '../src/currencies.ts';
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

test('Shortcut თითო ვალუტაზე ერთფილტრიან ტრიგერს და ამ აპის მოქმედებას შეიცავს', () => {
  const xml = buildShortcut({ bundleId: 'com.example.app', teamId: 'ABCDE12345' });
  assert.equal(xml.split('WFMessageTrigger<').length, 4);
  assert.equal(new Set([...xml.matchAll(/<key>WFTriggerUUID<\/key><string>(.+?)</g)].map((m) => m[1])).size, 3);
  assert.ok(xml.includes('<string>com.example.app.SaveSmsIntent</string>'));
  assert.ok(xml.includes('<key>TeamIdentifier</key><string>ABCDE12345</string>'));
  assert.ok(xml.includes('<string>WFStringContentItem</string>'));
  assert.deepEqual([...xml.matchAll(/<key>Text<\/key><string>(.+?)<\/string>/g)].map((m) => m[1]), ['GEL', 'USD', 'EUR']);
});

test('ტელეფონის მოქმედება იმავე ვალუტებს ცნობს, რასაც აპი', () => {
  const swift = readFileSync(new URL('../plugins/SaveSmsIntent.swift', import.meta.url), 'utf8');
  const codes = /codes = "([A-Z|]+)"/.exec(swift)![1].split('|');
  assert.deepEqual([...codes, 'USD', 'EUR'].sort(), [...CURRENCIES].sort());
});
