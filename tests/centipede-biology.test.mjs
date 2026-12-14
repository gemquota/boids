import test from 'node:test';
import assert from 'node:assert/strict';
import { terrainFootPlacement, substrateTraction, evaluateFootSlip, bodyUndulation, createVibrationPulse, sampleSubstrateVibration, depositPheromone, diffusePheromone, samplePheromoneGradient, sampleOcelli, feedingMechanics, defensivePosture, updateSegmentInjury } from '../organisms/centipede-biology.js';

test('foot placement follows terrain elevation and surface normal', () => {
  const foot = terrainFootPlacement({ x: 4, y: 8 }, () => ({ elevation: 3, slopeX: 0.2, slopeY: -0.1 }));
  assert.equal(foot.z, 3); assert.equal(foot.normalX, -0.2); assert.equal(foot.planted, true);
});
test('substrate moisture and water reduce traction while rock improves it', () => {
  assert.ok(substrateTraction({ moisture: 0.9, sediment: 1, waterDepth: 0.8 }) < substrateTraction({ rockiness: 1, moisture: 0 }));
});
test('low traction increases stance slip', () => {
  const foot = { x: 0, y: 0, targetX: 4, targetY: 0 };
  assert.ok(evaluateFootSlip(foot, 0.1).slip > evaluateFootSlip(foot, 1).slip);
});
test('body undulation responds to flexibility and turning', () => {
  assert.notEqual(bodyUndulation(1, 1, 0), bodyUndulation(1, 1.7, 0));
  assert.notEqual(bodyUndulation(1, 1, 0), bodyUndulation(1, 1, 0.8));
});
test('footstep vibration is directional and attenuates with distance', () => {
  const pulse = createVibrationPulse(20, 0, 1, 2), agent = { id: 1, x: 0, y: 0, vx: 1, vy: 0 };
  const near = sampleSubstrateVibration(agent, [pulse]);
  pulse.x = 160; const far = sampleSubstrateVibration(agent, [pulse]);
  assert.ok(near[0] > far[0]);
});
test('pheromone deposition diffuses by decay and yields a gradient', () => {
  const field = new Map(); depositPheromone(field, 30, 5, 0.6);
  assert.ok(samplePheromoneGradient(field, 30, 5).strength > 0);
  const before = field.get('1:0'); diffusePheromone(field, 0.5);
  assert.ok(field.get('1:0') < before);
});
test('paired ocelli report intensity and left-right light direction', () => {
  const result = sampleOcelli({ x: 0, y: 0, vx: 1, vy: 0 }, (x, y) => y > 0 ? 0.9 : 0.1);
  assert.ok(result.intensity > 0); assert.notEqual(result.direction, 0);
});
test('feeding mechanics only grip nearby living prey', () => {
  const agent = { x: 0, y: 0, radius: 3 }, prey = { x: 2, y: 0 };
  assert.equal(feedingMechanics(agent, prey).gripping, true);
  assert.equal(feedingMechanics(agent, { ...prey, x: 100 }).gripping, false);
});
test('threat proximity deploys defensive posture', () => {
  const posture = defensivePosture({ radius: 3 }, { dead: false }, 5);
  assert.equal(posture.deployForcipules, true); assert.ok(posture.curl > 0);
});
test('segment injury is local and supports staged regrowth', () => {
  const hurt = updateSegmentInjury({ integrity: 1 }, 0.9, 100);
  assert.equal(hurt.appendageLost, true);
  assert.ok(updateSegmentInjury(hurt, 0, 100).regrowth > hurt.regrowth);
});
