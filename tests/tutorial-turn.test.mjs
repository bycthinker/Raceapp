import assert from 'node:assert/strict';
import test from 'node:test';
import {createPractice, practiceMove, practiceOptions, turningStep} from '../tutorial-core.mjs';

test('a wrong choice leaves each part of the guided turn reachable', () => {
  const practice = createPractice(3);
  for (const [index, [vx, vy]] of [[1,-1], [0,-1], [0,-1]].entries()) {
    const options = practiceOptions(practice);
    const target = options.find(move => move.vx === vx && move.vy === vy);
    assert.ok(target, 'the engine offers the requested move');
    assert.deepEqual([turningStep(practice).vx, turningStep(practice).vy], [vx, vy]);
    const before = structuredClone(practice.room);
    for (const other of options.filter(move => move !== target)) {
      assert.equal(practiceMove(practice, other.x, other.y), false);
      assert.deepEqual(practice.room, before);
      assert.equal(practice.count, index);
    }
    assert.equal(practiceMove(practice, target.x, target.y), true);
    assert.equal(practice.done, index === 2);
  }
  assert.equal(turningStep(practice), undefined);
  const freeMove = practiceOptions(practice).find(move => move.vx !== 0);
  assert.ok(practiceMove(practice, freeMove.x, freeMove.y));
});
