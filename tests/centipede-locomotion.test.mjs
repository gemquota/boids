import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceGroundedFoot, buildGroundedLegTargets } from '../organisms/centipede-locomotion.js';

test('foot remains world-anchored during stance and follows terrain height', () => {
  const terrain = (x, y) => ({ height: 4 + x * 0.1, slopeX: 0.1, traction: 0.7, material: 'soil' });
  const planted = advanceGroundedFoot({ anchor: { x: 0, y: 0 }, phase: 0.2, previous: { x: 3, y: 2, phase: 0.1, planted: true }, sampleTerrain: terrain });
  const held = advanceGroundedFoot({ anchor: { x: 10, y: 0 }, phase: 0.3, previous: planted, sampleTerrain: terrain });
  assert.equal(held.x, planted.x);
  assert.equal(held.y, planted.y);
  assert.ok(held.z > 0 && held.normal.z > 0);
  assert.equal(held.material, 'soil');
});

test('swing foot interpolates toward a terrain-adapted touchdown target', () => {
  const prior = { x: 0, y: 0, phase: 0.5, planted: true };
  const swing = advanceGroundedFoot({ anchor: { x: 2, y: 0 }, phase: 0.8, previous: prior, strideLength: 2, liftHeight: 1 });
  assert.equal(swing.planted, false);
  assert.ok(swing.swing > 0);
});

test('segment rig receives two alternating feet per segment', () => {
  const feet = buildGroundedLegTargets({ segments: [{ x: 0, y: 0, r: 2 }, { x: 4, y: 0, r: 1.5 }], tick: 5 });
  assert.equal(feet.length, 4);
  assert.equal(feet[0].side, -1);
  assert.equal(feet[1].side, 1);
  assert.ok(feet.every(foot => Number.isFinite(foot.z) && foot.normal.z > 0));
});

test('foot solver does not mutate the previous frame state', () => {
  const previous = { x: 2, y: 3, phase: 0.5, planted: true };
  const before = JSON.stringify(previous);
  advanceGroundedFoot({ anchor: { x: 4, y: 0 }, phase: 0.8, previous, strideLength: 2 });
  assert.equal(JSON.stringify(previous), before);
});
