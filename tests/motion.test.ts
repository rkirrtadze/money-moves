import assert from 'node:assert/strict';
import { test } from 'node:test';
import { skyTime } from '../src/skyTime.ts';
import { ACTS, actLength, poseAt } from '../src/ui/acts.ts';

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
