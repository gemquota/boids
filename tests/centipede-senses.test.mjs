import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleCentipedeAntennae } from '../organisms/centipede-senses.js';

const agent = () => ({ id: 1, x: 0, y: 0, vx: 1, vy: 0, traits: { antennaLength: 1 } });

test('antennae independently detect nearby targets on each side', () => {
  const a = agent();
  const values = sampleCentipedeAntennae(a, [
    { id: 2, x: 12, y: -5, radius: 3, kind: 'boid' },
    { id: 3, x: 12, y: 5, radius: 3, kind: 'boid' }
  ]);
  assert.equal(values.length, 4);
  assert.ok(values[0] > 0);
  assert.ok(values[1] > 0);
});

test('plant chemical cues produce a directional gradient', () => {
  const a = agent();
  const values = sampleCentipedeAntennae(a, [
    { id: -2, x: 30, y: 0, kind: 'plant', traits: { leafSize: 2 } }
  ]);
  assert.ok(values[2] > 0);
  assert.ok(Math.abs(values[3]) < 0.001);
});

test('chemical memory decays without fresh plant cues', () => {
  const a = agent();
  sampleCentipedeAntennae(a, [{ id: -2, x: 30, y: 0, kind: 'plant', traits: { leafSize: 2 } }]);
  const before = Math.hypot(a.chemicalMemory.x, a.chemicalMemory.y);
  sampleCentipedeAntennae(a, [], { dt: 2, memoryDecay: 0.5 });
  const after = Math.hypot(a.chemicalMemory.x, a.chemicalMemory.y);
  assert.ok(after < before);
  assert.ok(after > 0);
});

test('dead centipedes have no active antenna inputs', () => {
  assert.deepEqual(sampleCentipedeAntennae({ dead: true }), [0, 0, 0, 0]);
});
