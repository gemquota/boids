import test from "node:test";
import assert from "node:assert/strict";
import { createCombatFrame, createCombatCommand, toCombatantState, COMBAT_PORT_API } from "../organisms/centi-combat-adapter.js";
import { toCombatVisualFrame, COMBAT_VISUAL_API } from "../organisms/combat-visual-state.js";

test("combat adapter snapshots Boids body segments and combat state", () => {
  const source = {
    id: 7, x: 2, y: 3, vx: 4, vy: 5, health: 0.7, hp: 7, maxHp: 10,
    traits: { defense: 0.8 }, bodySegments: [{ x: 1, y: 2, r: 3, angle: 0.4 }],
    segmentHealth: [1, 0.4], jawLatch: { mode: "grip" }, pounceState: { phase: "airborne" }
  };
  const frame = createCombatFrame({ tick: 12, organisms: [source] });
  assert.equal(frame.api, COMBAT_PORT_API);
  assert.equal(frame.organisms[0].id, "7");
  assert.equal(frame.organisms[0].body[0].radius, 3);
  assert.equal(frame.organisms[0].state.grappled, true);
  assert.equal(frame.organisms[0].state.airborne, true);
  source.bodySegments[0].x = 99;
  assert.equal(frame.organisms[0].body[0].x, 1);
});

test("combat adapter rejects missing identities and creates data-only commands", () => {
  assert.equal(createCombatFrame({ organisms: [{ x: 1 }] }).organisms[0].id, "0");
  assert.throws(() => toCombatantState({ x: 1 }), /stable id/);
  const command = createCombatCommand("grapple", 2, 3, { force: 0.5 });
  assert.deepEqual(command, {
    api: COMBAT_PORT_API, type: "grapple", actorId: "2", targetId: "3", data: { force: 0.5 }
  });
  assert.throws(() => createCombatCommand("", 2), /type/);
});

test("visual adapter maps attack timing and grapple deformation to parametric channels", () => {
  const organism = {
    id: "centi-1", health: 0.6, segments: 4,
    bodySegments: [{}, {}, {}, {}], segmentHealth: [1, 0.8, 0.5, 1],
    jawLatch: { mode: "neck-wrestle" }, constrictingId: "prey-2"
  };
  const frame = toCombatVisualFrame(organism, {
    tick: 14,
    combatState: { action: { move: "slam", startTick: 10, startup: 2, active: 4, recovery: 8 } },
    events: [{ type: "segment-damage", segmentIndex: 2, amount: 0.3 }]
  });
  assert.equal(frame.api, COMBAT_VISUAL_API);
  assert.equal(frame.pose.attackPhase, "active");
  assert.equal(frame.pose.recoil, 1);
  assert.equal(frame.pose.bodyCurl, 0.9);
  assert.equal(frame.anatomy.damagedSegments.length, 2);
  assert.equal(frame.effects[0].segmentIndex, 2);
});

test("visual adapter handles idle and pounce states without mutating the organism", () => {
  const organism = { id: 1, health: 1, pounceState: { phase: "airborne" } };
  const frame = toCombatVisualFrame(organism, { tick: 3 });
  assert.equal(frame.pose.attackPhase, "idle");
  assert.equal(frame.pose.airborne, 1);
  assert.equal(organism.combatState, undefined);
});

test("visual adapter reads Centi arena progress-based attack animation", () => {
  const organism = {
    id: "arena-centi", health: 1,
    attackAnim: {
      type: "hook", variant: "riposte", progress: 0.5, duration: 44,
      active: true, dmgMult: 1.6, reachMult: 1.2, pierceGuard: true, applyAcid: true
    },
    combo: { count: 3 }, parryTimer: 4, isShielding: true
  };
  const frame = toCombatVisualFrame(organism, { tick: 20 });
  assert.equal(frame.pose.attackPhase, "active");
  assert.equal(frame.pose.attackVariant, "riposte");
  assert.equal(frame.pose.attackDamageMultiplier, 1.6);
  assert.equal(frame.pose.attackReachMultiplier, 1.2);
  assert.equal(frame.pose.attackPiercesGuard, true);
  assert.equal(frame.pose.attackAppliesAcid, true);
  assert.ok(frame.pose.attackWeight > 0.9);
  assert.ok(frame.surface.acidAttack > 0.9);
});

test("visual adapter maps defensive and traversal states from the arena", () => {
  const organism = {
    id: "arena-defender", health: 1, isShielding: true, parryTimer: 6,
    feintTimer: 3, dashInvuln: 2, mutualRoll: { partnerId: "other" },
    isBurrowed: true, rearingLift: 0.6
  };
  const frame = toCombatVisualFrame(organism, { tick: 30 });
  assert.equal(frame.pose.shieldWeight, 1);
  assert.equal(frame.pose.parryWeight, 1);
  assert.equal(frame.pose.feintWeight, 1);
  assert.equal(frame.pose.dashWeight, 1);
  assert.equal(frame.pose.rollWeight, 1);
  assert.equal(frame.pose.burrowWeight, 1);
  assert.equal(frame.pose.rearingWeight, 0.6);
});
