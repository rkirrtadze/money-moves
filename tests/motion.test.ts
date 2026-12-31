import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACTS, actLength, poseAt } from '../src/ui/acts.ts';
import { COLUMN, columnLights, pageLights, REST } from '../src/ui/lights.ts';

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

test('ნათება: ყოველ სვეტს შუაში თავისი ფერის შუქი აქვს და მის სიმაღლეს მიჰყვება', () => {
  const lights = columnLights([{ face: 'market', total: 40000, prev: 0 }, { face: 'fuel', total: 20000, prev: 10000 }, { face: 'cafe', total: 100, prev: 0 }], 200);
  assert.deepEqual(lights.map((l) => l.x), [54, 138, 222]);
  assert.equal(lights[1].x - lights[0].x, COLUMN.pitch);
  assert.deepEqual(lights.map((l) => l.tall), [200, 100, 72]);
  // წინა თვე თუ მეტი იყო, სვეტი და მისი შუქიც დაბალია
  assert.equal(columnLights([{ face: 'fuel', total: 20000, prev: 40000 }], 200)[0].tall, 100);
  assert.deepEqual(columnLights([], 200), []);
});

test('ნათება სვეტების გარეშე: ერთი ფერი შუაში დიდია, რამდენიმე კი ეკრანზე თანაბრად ნაწილდება', () => {
  const one = pageLights(['fuel'], 400);
  assert.equal(one[0].x, 200);
  assert.ok(one.slice(1).every((l) => l.face === 'fuel' && l.tall < one[0].tall));
  for (const width of [360, 390, 430]) {
    const lights = pageLights([...REST, 'market', 'fuel', 'cafe', 'travel'], width);
    assert.equal(lights.length, 5);
    assert.equal(new Set(lights.map((l) => l.key)).size, 5);
    assert.ok(lights.every((l, i) => l.x > 0 && l.x < width && (!i || l.x > lights[i - 1].x)));
  }
});
