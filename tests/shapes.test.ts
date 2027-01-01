import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fullness, NOTES, notePose, notesIn, shape } from '../src/ui/pocketShape.ts';
import { depthOf, piece, pointAt, type Frame } from '../src/ui/smileShape.ts';

const frame: Frame = { x0: 36, x1: 354, y: 206 };

test('ღიმილი: ბოლოები თავის ადგილზეა, შუა კი მით ღრმაა, რაც მეტი დარჩა', () => {
  for (const share of [0, 0.2, 0.6, 1]) {
    const depth = depthOf(share);
    const [left, middle, right] = [0, 0.5, 1].map((at) => pointAt(frame, depth, at));
    assert.ok(Math.abs(left.x - 36) < 0.01 && Math.abs(right.x - 354) < 0.01, `${share}`);
    assert.ok(Math.abs(left.y - right.y) < 0.01);
    assert.ok(Math.abs(middle.x - 195) < 0.01 && Math.abs(middle.y - left.y - depth) < 0.01);
  }
  assert.ok(depthOf(0) < depthOf(0.1) && depthOf(0.1) < depthOf(1));
  assert.equal(depthOf(-1), depthOf(0));
  assert.equal(depthOf(3), depthOf(1));
});

test('ღიმილის ნაწილი: ყველაზე მცირეც იხატება, ცარიელი კი არა', () => {
  const depth = depthOf(0.5);
  assert.equal(piece(frame, depth, 0.5, 0.5), 'M0 0');
  for (const [a, b] of [[0, 1], [0, 0.3], [0.3, 0.7], [0.4, 0.401]]) assert.match(piece(frame, depth, a, b), /^M[\d. ]+A[\d. ]+$/);
});

test('ჯიბე: კუპიურები ფულთან ერთად იკლებს, ბოლო ლარამდე ერთი მაინც ჩანს', () => {
  assert.equal(notesIn(3200, 3200), NOTES);
  assert.equal(notesIn(5000, 3200), NOTES);
  assert.equal(notesIn(1, 3200), 1);
  assert.equal(notesIn(0, 3200), 0);
  assert.equal(notesIn(-50, 3200), 0);
  assert.equal(fullness(9000, 3200), 1);
  assert.ok(fullness(100, 3200) < fullness(1500, 3200));
  // რომელიც აღარ არის, ჯიბის ქვემოთ იმალება
  assert.ok(notePose(3, 3).y > notePose(2, 3).y + 50);
  for (const full of [0, 0.5, 1]) assert.ok(!Object.values(shape(full, 4)).join().includes('NaN'));
});
