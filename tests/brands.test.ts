import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { brandOf } from '../src/brands.ts';

test('კომპანია ბანკის SMS-ის სახელით', () => {
  for (const [name, brand] of [
    ["McDonald's Rustaveli", 'mcdonalds'], ['MCDONALDS', 'mcdonalds'], ['WOLT GEORGIA', 'wolt'], ['BOLT.EU/O/2612', 'bolt'], ['Bolt Food', 'bolt'],
    ['Wissol Petroleum', 'wissol'], ['MAG_FTTP', 'magti'], ['GOOGLE*YOUTUBE', 'youtube'], ['GOOGLE *Cloud', 'google'],
    ['APPLE.COM/BILL', 'apple'], ['H & M', 'handm'], ['LC Waikiki', 'lcw'], ['Booking.com', 'bookingdotcom'],
    ['LUKOIL GEORGIA', 'lukoil'],
  ]) assert.equal(brandOf(name), brand, name);
});

test('კომპანია ქართულად, ნებისმიერ ბრუნვაში', () => {
  for (const [name, brand] of [
    ['მაკდონალდსი', 'mcdonalds'], ['ყავა მაკდონალდსში', 'mcdonalds'],
    ['ბოლტით', 'bolt'], ['ვოლტის შეკვეთა', 'wolt'], ['კარფური', 'carrefour'], ['ზარაში', 'zara'], ['მაგთი', 'magti'],
    ['ლუკოილი', 'lukoil'],
  ] as const) assert.equal(brandOf(name), brand, name);
});

test('ქართულ მაღაზიებს ლოგო აღარ აქვს, დარჩენილ ხუთს აქვს', () => {
  for (const name of ['NIKORA TRADE', 'ორი ნაბიჯი', 'TELASI', 'PSP', 'გორგია', 'ALTA']) assert.equal(brandOf(name), null, name);
  for (const [name, brand] of [['Zoommer', 'zoommer'], ['მაგთი', 'magti'], ['Silknet', 'silknet'], ['სელფი', 'cellfie'], ['ვისოლი', 'wissol']] as const) assert.equal(brandOf(name), brand, name);
});

test('მსგავსი სიტყვა კომპანია არ არის', () => {
  for (const name of ['ზარი', 'ზარალი', 'ყავა', 'ბაზარი', 'Sparta Gym', 'Grape Bar', 'Booking a room', 'Hotel Boltini', 'გადარიცხვა', 'Casa Alta']) assert.equal(brandOf(name), null, name);
});

test('ყველა ლოგოს თავისი ფაილი აქვს', () => {
  const files = [...readFileSync('src/ui/logos.ts', 'utf8').matchAll(/assets\/brands\/\w+\.webp/g)].map((m) => m[0]);
  assert.ok(files.length === 62);
  for (const file of files) assert.ok(existsSync(file), file);
});
