import test from 'node:test';
import assert from 'node:assert/strict';
import { createEnvironment, terrainSurfaceAt } from '../organisms/environment.js';
import { applySubstrateResponse } from '../organisms/centipede-physics.js';

test('terrain surface query is finite and bounded at world edges', () => {
  const env = createEnvironment(1200, 800, 42, { cols: 12, rows: 8 });
  for (const [x, y] of [[0, 0], [1200, 800], [600, 400], [-20, 900]]) {
    const s = terrainSurfaceAt(env, x, y);
    assert.ok(Number.isFinite(s.elevation));
    assert.ok(Number.isFinite(s.slopeX));
    assert.ok(Number.isFinite(s.slopeY));
    assert.ok(s.traction >= 0.08 && s.traction <= 0.96);
  }
});

test('terrain surface query interpolates elevation between field samples', () => {
  const env = { width: 10, height: 10, cols: 2, rows: 2, fields: [
    { elevation: 0, moisture: .2, biome: 'rocky-arid', water: false },
    { elevation: 1, moisture: .2, biome: 'rocky-arid', water: false },
    { elevation: 0, moisture: .2, biome: 'rocky-arid', water: false },
    { elevation: 1, moisture: .2, biome: 'rocky-arid', water: false }
  ] };
  assert.ok(Math.abs(terrainSurfaceAt(env, 5, 5).elevation - .5) < 1e-9);
});

test('substrate response preserves direction and records grip state', () => {
  const agent = { vx: 2, vy: 1 };
  const result = applySubstrateResponse(agent, { traction: .4, slope: 0 }, 1);
  assert.ok(agent.vx > 0 && agent.vy > 0);
  assert.ok(Math.hypot(agent.vx, agent.vy) < Math.hypot(2, 1));
  assert.equal(agent.surfaceTraction, .4);
  assert.equal(result.slip, .6);
});

test('high traction terrain barely damps motion', () => {
  const agent = { vx: 2, vy: -1 };
  applySubstrateResponse(agent, { traction: .95, slope: 0 }, 1);
  assert.ok(Math.abs(agent.vx - 2) < .01);
  assert.ok(Math.abs(agent.vy + 1) < .01);
});
