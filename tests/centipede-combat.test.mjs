import test from 'node:test';
import assert from 'node:assert/strict';
import { createCombatState, beginCombatMove, advanceCombatState, evaluateMeleeHit, applyCombatDamage, resolveParry } from '../organisms/centipede-combat.js';

const fighter = (id, x, y, extra = {}) => ({ id, x, y, heading: 0, radius: 2, health: 100, armour: 0.1, alive: true, ...extra });

test('combat move has deterministic startup, active and recovery windows', () => {
  const started = beginCombatMove(createCombatState(), 'bite', 10, { actorId: 'a' });
  assert.equal(started.action.startTick, 10);
  assert.equal(evaluateMeleeHit(fighter('a', 0, 0), fighter('b', 3, 0), started.action, 14).reason, 'inactive-window');
  assert.equal(evaluateMeleeHit(fighter('a', 0, 0), fighter('b', 3, 0), started.action, 15).hit, true);
  assert.equal(advanceCombatState(started, 100).action, null);
});

test('move cannot start while stunned, cooling down, or already active', () => {
  assert.equal(beginCombatMove({ ...createCombatState(), stun: 2 }, 'bite', 0), null);
  assert.equal(beginCombatMove({ ...createCombatState(), cooldown: 2 }, 'bite', 0), null);
  assert.equal(beginCombatMove({ ...createCombatState(), action: {} }, 'bite', 0), null);
});

test('melee hit rejects duplicate, dead, out-of-range and rear targets', () => {
  const action = { move: 'bite', startTick: 0, startup: 0, active: 5, reach: 1.35, damage: 10, hitIds: ['b'] };
  assert.equal(evaluateMeleeHit(fighter('a', 0, 0), fighter('b', 3, 0), action, 1).reason, 'already-hit');
  assert.equal(evaluateMeleeHit(fighter('a', 0, 0), fighter('c', 50, 0), { ...action, hitIds: [] }, 1).reason, 'out-of-range');
  assert.equal(evaluateMeleeHit(fighter('a', 0, 0), fighter('d', -3, 0), { ...action, hitIds: [] }, 1).reason, 'outside-arc');
});

test('damage applies bounded armour mitigation and reports defeat', () => {
  const result = applyCombatDamage(fighter('b', 2, 0, { health: 1, currentHp: 10, maxHealth: 10, armour: 0.5 }), { move: 'slam', damage: 20, armourPen: 0.5 });
  assert.ok(result.damage > 0 && result.damage < 20);
  assert.equal(result.target.dead, true);
  assert.equal(result.events.at(-1).type, 'defeated');
});

test('segment damage can sever only non-head segments when host permits it', () => {
  const target = fighter('b', 2, 0, { segments: [{ hp: 20 }, { hp: 1 }, { hp: 20 }] });
  const result = applyCombatDamage(target, { move: 'bite', damage: 2, segmentScale: 1 }, { segmentIndex: 1, allowSever: true });
  assert.equal(result.target.segments.length, 1);
  assert.equal(result.events.some(event => event.type === 'segment-severed'), true);
});

test('parry only succeeds during an explicitly active window', () => {
  const defender = { id: 'd', parryActive: true, parryStartTick: 10 };
  const attacker = { id: 'a' };
  assert.equal(resolveParry({ defender, attacker, tick: 30 }).parried, true);
  assert.equal(resolveParry({ defender: { ...defender, parryActive: false }, attacker, tick: 30 }).parried, false);
});

test('combat damage preserves the main simulation normalized health scale', () => {
  const target = fighter('boids-agent', 2, 0, { health: 1, maxHealth: undefined });
  const result = applyCombatDamage(target, { move: 'bite', damage: 12, armourPen: 1 });
  assert.ok(result.target.health < 1 && result.target.health > 0.8);
  assert.equal(result.target.dead, false);
});

test('combat start anchors the action clock to the simulation tick', () => {
  const started = beginCombatMove(createCombatState(), 'bite', 100);
  const advanced = advanceCombatState(started, 100);
  assert.equal(advanced.action, null);
});

test('Centi arena special moves expose portable timing, cost and effect descriptors', () => {
  for (const move of ['venomSpit', 'tailHook', 'seismicStomp', 'grappleWrench', 'pounce']) {
    const started = beginCombatMove(createCombatState(), move, 25, { actorId: 'hunter', charge: 0.5 });
    assert.ok(started, move + ' should start');
    assert.ok(started.action.startup > 0);
    assert.ok(started.action.staminaCost > 0);
    assert.ok(started.action.effect);
  }
  assert.equal(beginCombatMove(createCombatState(), 'not-a-move', 0), null);
});

test('special combat hits emit data-only host effects for venom, hooks, tremors, grapples and mounts', () => {
  const target = fighter('victim', 2, 0, { health: 1, currentHp: 100, maxHealth: 100 });
  const effects = [
    ['venomSpit', 'venom-applied'],
    ['tailHook', 'hook-pull'],
    ['seismicStomp', 'seismic-impact'],
    ['grappleWrench', 'grapple-start'],
    ['pounce', 'mount-attempt']
  ];
  for (const [move, expected] of effects) {
    const descriptor = beginCombatMove(createCombatState(), move, 0, { actorId: 'attacker' }).action;
    const result = applyCombatDamage(target, descriptor);
    assert.equal(result.events.some(event => event.type === expected), true, move);
  }
});
