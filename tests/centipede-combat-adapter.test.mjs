import test from 'node:test';
import assert from 'node:assert/strict';
import { createCentipedeCombatAdapter } from '../organisms/centipede-combat-adapter.js';

test('adapter keeps combat state outside host organism and returns damage snapshots', () => {
  const adapter = createCentipedeCombatAdapter();
  const attacker = { id: 'a', x: 0, y: 0, heading: 0, radius: 2, health: 100, alive: true };
  const target = { id: 'b', x: 3, y: 0, radius: 2, health: 100, armour: 0, alive: true };
  assert.ok(adapter.beginMove(attacker, 'bite', 0));
  assert.equal(attacker.health, 100);
  const hit = adapter.tryHit(attacker, target, 5);
  assert.equal(hit.hit, true);
  assert.ok(hit.damage.target.health < target.health);
  assert.equal(target.health, 100);
  assert.equal(adapter.tryHit(attacker, target, 6).reason, 'already-hit');
});

test('adapter retains terrain-grounded foot state across frames', () => {
  const adapter = createCentipedeCombatAdapter();
  const organism = { id: 'c', segments: [{ x: 0, y: 0, r: 2, angle: 0 }] };
  const terrain = (x, y) => ({ height: x * 0.1, slopeX: 0.1, traction: 0.8 });
  const first = adapter.groundFeet(organism, 4, terrain);
  const second = adapter.groundFeet({ ...organism, segments: [{ ...organism.segments[0], x: 2 }] }, 5, terrain);
  assert.equal(first.length, 2);
  assert.ok(second.every(foot => Number.isFinite(foot.z)));
});

test('forget clears per-organism adapter state', () => {
  const adapter = createCentipedeCombatAdapter();
  adapter.beginMove({ id: 7 }, 'bite', 0);
  adapter.forget(7);
  assert.equal(adapter.getState(7).action, null);
});
