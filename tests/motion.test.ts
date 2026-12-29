import assert from 'node:assert/strict';
import { test } from 'node:test';
import { skyTime } from '../src/skyTime.ts';
import { ACTS, actLength, poseAt } from '../src/ui/acts.ts';
import { GROUPS, knotAt, SILK_HEIGHT, strands } from '../src/ui/strands.ts';

test('ცის ფერი დღის დროს მიჰყვება, შუაღამის გადასვლითაც', () => {
  assert.deepEqual([0, 5, 6, 10, 11, 17, 18, 21, 22, 23].map(skyTime), ['night', 'night', 'dawn', 'dawn', 'day', 'day', 'evening', 'evening', 'night', 'night']);
});

test('ყველა ხატულა მოძრაობას იწყებს და ამთავრებს თავის ადგილზე', () => {
  for (const [face, act] of Object.entries(ACTS)) {
    for (const end of [0, 1]) {
      const { x, y, turn, wide, tall, fade } = poseAt(act.poses, end);
      assert.deepEqual([x, y, Math.abs(turn) % 360, wide, tall, fade], [0, 0, 0, 1, 1, 1], `${face} ${end}`);
    }
    assert.ok(act.poses.every((p, i) => i === 0 || p.at > act.poses[i - 1].at), `${face}: პოზები რიგით`);
    assert.ok(actLength(act) >= act.ms && actLength(act) < 2000, face);
  }
});

test('აბრეშუმი: კვანძი თანხების წილზეა, ძაფები იქ იკრიბება და თავის ადგილს არ სცდება', () => {
  assert.equal(knotAt(5000, 5000, 390), 195);
  assert.ok(knotAt(1, 100000, 390) >= 44 && knotAt(100000, 1, 390) <= 346);
  assert.ok(knotAt(5000, 0, 390) > 390 && knotAt(0, 5000, 390) < 0);
  for (const t of [0, 9, 40, 1234.5]) {
    const ends = GROUPS.flatMap((g) => [...strands(g, 0, 195, 195, t).matchAll(/L(195\.0 [\d.]+)(?=M|$)/g)].map((m) => m[1]));
    const starts = GROUPS.flatMap((g) => [...strands(g, 195, 390, 195, t).matchAll(/M(195\.0 [\d.]+)/g)].map((m) => m[1]));
    assert.equal(ends.length, 9);
    assert.equal(new Set([...ends, ...starts]).size, 1);
    const ys = GROUPS.flatMap((g) => (strands(g, 0, 390, 700, t).match(/-?[\d.]+/g) ?? []).map(Number).filter((_, i) => i % 2));
    assert.ok(Math.min(...ys) >= 0 && Math.max(...ys) <= SILK_HEIGHT, `${t}`);
  }
  assert.equal(strands(0, 0, 1, 1, 0), '');
});
