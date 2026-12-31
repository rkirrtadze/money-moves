import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { brandOf } from '../src/brands.ts';

test('კომპანია ბანკის SMS-ის სახელით', () => {
  for (const [name, brand] of [
    ["McDonald's Rustaveli", 'mcdonalds'], ['MCDONALDS', 'mcdonalds'], ['WOLT GEORGIA', 'wolt'], ['BOLT.EU/O/2612', 'bolt'], ['Bolt Food', 'bolt'], ['ORI NABIJI', 'nabiji'],
    ['2 Nabiji', 'nabiji'], ['NIKORA TRADE', 'nikora'], ['Wissol Petroleum', 'wissol'], ['MAG_FTTP', 'magti'], ['GOOGLE*YOUTUBE', 'youtube'], ['GOOGLE *Cloud', 'google'],
    ['APPLE.COM/BILL', 'apple'], ['H & M', 'handm'], ['LC Waikiki', 'lcw'], ['Booking.com', 'bookingdotcom'],
    ['MAGNITI 40', 'magniti'], ['Europroduct', 'europroduct'], ['GOODWILL', 'goodwill'], ['LUKOIL GEORGIA', 'lukoil'], ['ALTA', 'alta'], ['Megatechnica', 'megatechnica'], ['TELASI', 'telasi'],
  ]) assert.equal(brandOf(name), brand, name);
});

test('კომპანია ქართულად, ნებისმიერ ბრუნვაში', () => {
  for (const [name, brand] of [
    ['მაკდონალდსი', 'mcdonalds'], ['ყავა მაკდონალდსში', 'mcdonalds'], ['ორი ნაბიჯი', 'nabiji'], ['ორ ნაბიჯში', null], ['2 ნაბიჯი', 'nabiji'], ['ნიკორა', 'nikora'], ['ნიკორაში', 'nikora'],
    ['ბოლტით', 'bolt'], ['ვოლტის შეკვეთა', 'wolt'], ['კარფური', 'carrefour'], ['ზარაში', 'zara'], ['მაგთი', 'magti'],
    ['მაგნიტში', 'magniti'], ['ევროპროდუქტი', 'europroduct'], ['გუდვილში', 'goodwill'], ['ლუკოილი', 'lukoil'], ['ალტაში', 'alta'], ['მეგატექნიკა', 'megatechnica'], ['თელასი', 'telasi'],
  ] as const) assert.equal(brandOf(name), brand, name);
});

test('მსგავსი სიტყვა კომპანია არ არის', () => {
  for (const name of ['ზარი', 'ზარალი', 'ყავა', 'ბაზარი', 'Sparta Gym', 'Grape Bar', 'Booking a room', 'Hotel Boltini', 'გადარიცხვა', 'Casa Alta']) assert.equal(brandOf(name), null, name);
});

test('ყველა ლოგოს თავისი ფაილი აქვს', () => {
  const files = [...readFileSync('src/ui/logos.ts', 'utf8').matchAll(/assets\/brands\/\w+\.webp/g)].map((m) => m[0]);
  assert.ok(files.length === 77);
  for (const file of files) assert.ok(existsSync(file), file);
});
